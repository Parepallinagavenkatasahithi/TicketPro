from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def test_docker_and_nginx_hardening():
    backend_df = (ROOT / "Dockerfile.backend").read_text(encoding="utf-8")
    assert "USER ticketpro" in backend_df
    assert "HEALTHCHECK" in backend_df

    frontend_df = (ROOT / "Dockerfile.frontend").read_text(encoding="utf-8")
    assert "frontend/nginx.conf" in frontend_df
    assert "HEALTHCHECK" in frontend_df

    nginx_conf = (ROOT / "frontend" / "nginx.conf").read_text(encoding="utf-8")
    assert "server_tokens off;" in nginx_conf
    assert "try_files $uri $uri/ /index.html;" in nginx_conf
    assert "proxy_pass http://backend:8000/api/;" in nginx_conf

    compose = (ROOT / "docker-compose.yml").read_text(encoding="utf-8")
    assert "condition: service_healthy" in compose
    assert "restart: unless-stopped" in compose
