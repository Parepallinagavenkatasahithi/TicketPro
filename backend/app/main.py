from contextlib import asynccontextmanager
import os
import time
from fastapi import FastAPI, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.core.config import settings, validate_startup_configuration
from app.core.database import engine, Base
from app.core.exceptions import TicketProException
from app.core.logging import (
    configure_logging,
    metrics_registry,
    request_id_ctx,
    sanitize_request_id,
)
from app.api.v1.router import api_router

logger = configure_logging(settings.APP_ENV)

# Create database tables if using SQLite / fallback
Base.metadata.create_all(bind=engine)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    validate_startup_configuration(settings)
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    logger.info("TicketPro API started in %s environment", settings.APP_ENV)
    yield


app = FastAPI(
    title=settings.APP_NAME,
    description="Employee Ticket Management & IT Service Operations Platform API",
    version="1.0.0",
    docs_url=None if settings.is_production_like else "/docs",
    redoc_url=None if settings.is_production_like else "/redoc",
    openapi_url=None if settings.is_production_like else f"{settings.API_V1_STR}/openapi.json",
    lifespan=lifespan,
)

# CORS Middleware Setup
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept", "X-Requested-With"],
)

if settings.is_production_like:
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=settings.TRUSTED_HOSTS)


# Security headers, correlation ID & request timing middleware
@app.middleware("http")
async def add_security_and_timing_headers(request: Request, call_next):
    req_id = sanitize_request_id(request.headers.get("X-Request-ID"))
    token = request_id_ctx.set(req_id)
    start_time = time.time()
    try:
        response = await call_next(request)
    finally:
        request_id_ctx.reset(token)
    process_time = time.time() - start_time
    metrics_registry.record_request(response.status_code)

    response.headers["X-Request-ID"] = req_id
    response.headers["X-Process-Time"] = f"{process_time:.6f}"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
    response.headers["X-XSS-Protection"] = "0"

    if request.url.path.startswith(f"{settings.API_V1_STR}/auth"):
        response.headers["Cache-Control"] = "no-store"
        response.headers["Pragma"] = "no-cache"

    if settings.is_production_like:
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"

    return response


# Global Exception Handlers
@app.exception_handler(TicketProException)
async def ticketpro_exception_handler(request: Request, exc: TicketProException):
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": {
                "code": exc.code,
                "message": exc.detail,
                "status_code": exc.status_code
            }
        },
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error while processing %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "error": {
                "code": "INTERNAL_SERVER_ERROR",
                "message": "An unexpected internal error occurred",
                "status_code": status.HTTP_500_INTERNAL_SERVER_ERROR,
            }
        },
    )


# Include V1 API Router (attachments served exclusively via authenticated download endpoints)
app.include_router(api_router, prefix=settings.API_V1_STR)


@app.get("/health", tags=["Health"])
async def health_check():
    return {
        "status": "healthy",
        "app": settings.APP_NAME,
        "environment": settings.APP_ENV,
        "version": "1.0.0"
    }


@app.get("/live", tags=["Health"])
async def liveness_check():
    return {"status": "alive"}


@app.get("/ready", tags=["Health"])
async def readiness_check():
    t0 = time.perf_counter()
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        db_status = "connected"
    except Exception:
        logger.exception("Readiness database check failed")
        db_status = "unavailable"
    latency_ms = round((time.perf_counter() - t0) * 1000, 2)

    return {
        "status": "ready" if db_status == "connected" else "degraded",
        "database": db_status,
        "latency_ms": latency_ms,
    }


@app.get("/metrics", tags=["Observability"], include_in_schema=False)
async def prometheus_metrics():
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        db_up = True
    except Exception:
        db_up = False
    return Response(
        content=metrics_registry.render_prometheus(db_up=db_up),
        media_type="text/plain; version=0.0.4",
    )
