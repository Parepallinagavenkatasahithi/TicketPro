import os
import sys
import uuid
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("SECRET_KEY", "e2e-ephemeral-signing-key-minimum-32-chars-ok")

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..", "backend")))

from app.core.database import Base, get_db  # noqa: E402
from app.core.security import get_password_hash  # noqa: E402
from app.main import app  # noqa: E402
from app.models.department import Department  # noqa: E402
from app.models.sla import SLAPolicy  # noqa: E402
from app.models.ticket import TicketCategory  # noqa: E402
from app.models.user import Role, User  # noqa: E402


@pytest.fixture()
def e2e_client(tmp_path):
    db_file = tmp_path / "e2e_ticketpro.db"
    engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
    )
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    db = TestingSession()
    try:
        roles = {
            name: Role(name=name, description=f"{name} role")
            for name in ("ADMIN", "MANAGER", "AGENT", "EMPLOYEE")
        }
        db.add_all(roles.values())
        db.flush()

        it_dept = Department(name="Information Technology", code="IT", description="IT Support")
        db.add(it_dept)
        db.flush()

        sla_high = SLAPolicy(
            name="High Priority SLA",
            priority="HIGH",
            max_first_response_minutes=60,
            max_resolution_minutes=240,
            is_default=True,
        )
        db.add(sla_high)
        db.flush()

        category = TicketCategory(
            name="Hardware",
            description="Hardware issues",
            default_priority="HIGH",
            default_department_id=it_dept.id,
        )
        db.add(category)
        db.flush()

        agent_user = User(
            employee_id="EMP-8001",
            email="agent.alex@ticketpro.internal",
            hashed_password=get_password_hash("Password123!"),
            full_name="Alex Agent",
            role_id=roles["AGENT"].id,
            role_name="AGENT",
            department_id=it_dept.id,
            is_active=True,
            is_verified=True,
        )
        db.add(agent_user)
        db.commit()
    finally:
        db.close()

    def _override_get_db():
        session = TestingSession()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = _override_get_db
    try:
        with TestClient(app) as client:
            yield client
    finally:
        app.dependency_overrides.clear()
        engine.dispose()


def test_full_end_to_end_ticket_lifecycle(e2e_client: TestClient):
    unique_email = f"e2e.{uuid.uuid4().hex[:6]}@ticketpro.internal"

    # 1. Register Employee
    reg_resp = e2e_client.post(
        "/api/v1/auth/register",
        json={
            "email": unique_email,
            "password": "Password123!",
            "full_name": "E2E Employee",
            "job_title": "QA Engineer",
        },
    )
    assert reg_resp.status_code == 201

    # 2. Login Employee
    login_resp = e2e_client.post(
        "/api/v1/auth/login",
        json={"email": unique_email, "password": "Password123!"},
    )
    assert login_resp.status_code == 200
    emp_token = login_resp.json()["access_token"]
    emp_headers = {"Authorization": f"Bearer {emp_token}"}

    # 3. Create Ticket
    create_t_resp = e2e_client.post(
        "/api/v1/tickets",
        json={
            "title": "E2E Full Ticket Lifecycle Test",
            "description": "Verifying complete lifecycle from creation to closure",
            "category_id": 1,
            "priority": "HIGH",
        },
        headers=emp_headers,
    )
    assert create_t_resp.status_code == 201
    ticket = create_t_resp.json()
    t_id = ticket["id"]

    # 4. Login Agent
    agent_login = e2e_client.post(
        "/api/v1/auth/login",
        json={"email": "agent.alex@ticketpro.internal", "password": "Password123!"},
    )
    assert agent_login.status_code == 200
    agent_headers = {"Authorization": f"Bearer {agent_login.json()['access_token']}"}

    # 5. Agent posts public response comment
    c_resp = e2e_client.post(
        f"/api/v1/tickets/{t_id}/comments",
        json={"content": "I am working on this ticket right now.", "is_internal_note": False},
        headers=agent_headers,
    )
    assert c_resp.status_code == 201

    # 6. Agent posts internal note (must stay hidden from employee)
    note_resp = e2e_client.post(
        f"/api/v1/tickets/{t_id}/comments",
        json={"content": "Internal agent note: root cause identified", "is_internal_note": True},
        headers=agent_headers,
    )
    assert note_resp.status_code == 201

    emp_view = e2e_client.get(f"/api/v1/tickets/{t_id}", headers=emp_headers)
    assert emp_view.status_code == 200
    assert all(not c["is_internal_note"] for c in emp_view.json()["comments"])

    # 7. Agent resolves ticket
    res_resp = e2e_client.put(
        f"/api/v1/tickets/{t_id}/status",
        json={"status": "RESOLVED", "reason": "Fixed root cause"},
        headers=agent_headers,
    )
    assert res_resp.status_code == 200
    assert res_resp.json()["status"] == "RESOLVED"

    # 8. Employee closes resolved ticket
    close_resp = e2e_client.put(
        f"/api/v1/tickets/{t_id}/status",
        json={"status": "CLOSED"},
        headers=emp_headers,
    )
    assert close_resp.status_code == 200
    assert close_resp.json()["status"] == "CLOSED"
