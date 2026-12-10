from app.models.department import Department
from app.models.ticket import TicketCategory


def _create_ticket(client, db, headers):
    dept = db.query(Department).first()
    cat = db.query(TicketCategory).first()
    if not dept:
        dept = Department(name="Comments Dept", code="CMT")
        db.add(dept)
        db.flush()
    if not cat:
        cat = TicketCategory(name="Comments Cat", default_priority="MEDIUM")
        db.add(cat)
        db.flush()
    db.commit()

    res = client.post(
        "/api/v1/tickets",
        json={
            "title": "Email sync error",
            "description": "Outlook asks for password repeatedly",
            "category_id": cat.id,
            "priority": "MEDIUM",
            "department_id": dept.id,
        },
        headers=headers,
    )
    assert res.status_code == 201
    return res.json()


def test_internal_comment_privacy_and_audit_log_rbac(
    client, db, admin_token_headers, employee_token_headers
):
    ticket = _create_ticket(client, db, employee_token_headers)
    ticket_id = ticket["id"]

    # Employees cannot post internal notes
    emp_internal = client.post(
        f"/api/v1/tickets/{ticket_id}/comments",
        json={"content": "Trying internal note", "is_internal_note": True},
        headers=employee_token_headers,
    )
    assert emp_internal.status_code in (400, 403)

    # Admin posts an internal note and a public reply
    admin_internal = client.post(
        f"/api/v1/tickets/{ticket_id}/comments",
        json={"content": "Root cause: expired OAuth secret", "is_internal_note": True},
        headers=admin_token_headers,
    )
    assert admin_internal.status_code == 201

    admin_public = client.post(
        f"/api/v1/tickets/{ticket_id}/comments",
        json={"content": "Please restart Outlook and re-sign in.", "is_internal_note": False},
        headers=admin_token_headers,
    )
    assert admin_public.status_code == 201

    # Employee sees only public comment
    emp_view = client.get(f"/api/v1/tickets/{ticket_id}", headers=employee_token_headers)
    assert emp_view.status_code == 200
    emp_contents = [c["content"] for c in emp_view.json()["comments"]]
    assert "Please restart Outlook and re-sign in." in emp_contents
    assert "Root cause: expired OAuth secret" not in emp_contents

    # Admin sees both public and internal notes
    admin_view = client.get(f"/api/v1/tickets/{ticket_id}", headers=admin_token_headers)
    assert admin_view.status_code == 200
    admin_contents = [c["content"] for c in admin_view.json()["comments"]]
    assert len(admin_contents) >= 2
    assert "Root cause: expired OAuth secret" in admin_contents

    # Audit endpoint is restricted to audit.view (forbidden for employee)
    assert client.get("/api/v1/audit", headers=employee_token_headers).status_code == 403

    # Admin fetches filtered audit logs with X-Total-Count
    audit_res = client.get("/api/v1/audit?resource_type=TICKET", headers=admin_token_headers)
    assert audit_res.status_code == 200
    assert "X-Total-Count" in audit_res.headers
    assert int(audit_res.headers["X-Total-Count"]) >= 1
    assert all(entry["resource_type"] == "TICKET" for entry in audit_res.json())
