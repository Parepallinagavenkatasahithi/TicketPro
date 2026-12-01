def test_patch_ticket_and_update_priority_recalculates_sla(
    client, employee_token_headers, admin_token_headers
):
    create_resp = client.post(
        "/api/v1/tickets",
        json={
            "title": "Initial laptop issue",
            "description": "Screen flickers occasionally",
            "category_id": 1,
            "priority": "MEDIUM",
        },
        headers=employee_token_headers,
    )
    assert create_resp.status_code == 201
    created = create_resp.json()
    t_id = created["id"]
    orig_due = created["resolution_due_at"]

    # Employee can edit their own ticket title/description
    patch_emp = client.patch(
        f"/api/v1/tickets/{t_id}",
        json={"title": "Updated laptop display issue"},
        headers=employee_token_headers,
    )
    assert patch_emp.status_code == 200
    assert patch_emp.json()["title"] == "Updated laptop display issue"

    # Employee cannot change priority via PATCH or PUT /priority
    assert (
        client.patch(
            f"/api/v1/tickets/{t_id}",
            json={"priority": "CRITICAL"},
            headers=employee_token_headers,
        ).status_code
        == 403
    )
    assert (
        client.put(
            f"/api/v1/tickets/{t_id}/priority",
            json={"priority": "CRITICAL", "reason": "Urgent"},
            headers=employee_token_headers,
        ).status_code
        == 403
    )

    # Admin updates priority -> recalculates SLA due date and records history
    prio_resp = client.put(
        f"/api/v1/tickets/{t_id}/priority",
        json={"priority": "CRITICAL", "reason": "Executive outage"},
        headers=admin_token_headers,
    )
    assert prio_resp.status_code == 200
    assert prio_resp.json()["priority"] == "CRITICAL"
    assert prio_resp.json()["resolution_due_at"] != orig_due

    detail = client.get(f"/api/v1/tickets/{t_id}", headers=admin_token_headers).json()
    assert any(h["event_type"] == "PRIORITY_CHANGED" for h in detail["history"])
