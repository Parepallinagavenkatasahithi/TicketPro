from app.models.department import Department
from app.models.ticket import TicketCategory
from app.models.user import User


def _setup_ticket_and_approvers(client, db, employee_token_headers):
    dept = db.query(Department).first()
    cat = db.query(TicketCategory).first()
    if not dept:
        dept = Department(name="Approvals Ops", code="APP")
        db.add(dept)
        db.flush()
    if not cat:
        cat = TicketCategory(name="Access Req", default_priority="HIGH")
        db.add(cat)
        db.flush()
    db.commit()

    t_res = client.post(
        "/api/v1/tickets",
        json={
            "title": "Need Prod K8s Access",
            "description": "Multi-step approval test",
            "category_id": cat.id,
            "priority": "HIGH",
            "department_id": dept.id,
        },
        headers=employee_token_headers,
    )
    assert t_res.status_code == 201
    ticket = t_res.json()

    admin_user = db.query(User).filter(User.role_name == "ADMIN").first()
    emp_user = db.query(User).filter(User.role_name == "EMPLOYEE").first()
    return ticket, emp_user, admin_user


def test_multi_step_sequential_approval_and_finalized_guard(
    client, db, employee_token_headers, admin_token_headers
):
    ticket, emp_user, admin_user = _setup_ticket_and_approvers(
        client, db, employee_token_headers
    )

    # Create 2-step workflow: step 1 = employee, step 2 = admin
    req_res = client.post(
        "/api/v1/approvals",
        json={
            "ticket_id": ticket["id"],
            "title": "Two-Stage Access",
            "rationale": "Production incident response",
            "approver_ids": [emp_user.id, admin_user.id],
        },
        headers=admin_token_headers,
    )
    assert req_res.status_code == 201
    steps = sorted(req_res.json()["steps"], key=lambda s: s["step_number"])
    step1, step2 = steps[0], steps[1]

    # Out-of-order decision on step 2 before step 1 is approved must be rejected
    out_of_order = client.put(
        f"/api/v1/approvals/steps/{step2['id']}/decide",
        json={"decision": "APPROVED", "notes": "Skipping ahead"},
        headers=admin_token_headers,
    )
    assert out_of_order.status_code == 400
    assert "Step 1" in out_of_order.json()["error"]["message"]

    # Wrong approver cannot decide step 1 (unless ADMIN; use a non-matching check by rejecting via emp -> wait emp IS step 1)
    # Employee approves step 1 -> request stays PENDING
    ok1 = client.put(
        f"/api/v1/approvals/steps/{step1['id']}/decide",
        json={"decision": "APPROVED", "notes": "Manager signed off"},
        headers=employee_token_headers,
    )
    assert ok1.status_code == 200

    # Admin rejects step 2 -> finalizes request as REJECTED and cancels ticket
    rej2 = client.put(
        f"/api/v1/approvals/steps/{step2['id']}/decide",
        json={"decision": "REJECTED", "notes": "Missing SOC2 evidence"},
        headers=admin_token_headers,
    )
    assert rej2.status_code == 200
    assert rej2.json()["status"] == "REJECTED"

    # Cannot re-decide step 2 after finalization
    retry = client.put(
        f"/api/v1/approvals/steps/{step2['id']}/decide",
        json={"decision": "APPROVED", "notes": "Retry"},
        headers=admin_token_headers,
    )
    assert retry.status_code == 400
