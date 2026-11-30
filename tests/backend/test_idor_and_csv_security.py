def _login(client, email: str, password: str = "TestPassword123!") -> dict:
    resp = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200
    return resp.json()


def test_user_profile_idor_blocked_for_employee(client):
    emp_data = _login(client, "employee.test@ticketpro.internal")
    admin_data = _login(client, "admin.test@ticketpro.internal")

    emp_headers = {"Authorization": f"Bearer {emp_data['access_token']}"}
    assert client.get(f"/api/v1/users/{emp_data['user']['id']}", headers=emp_headers).status_code == 200
    assert client.get(f"/api/v1/users/{admin_data['user']['id']}", headers=emp_headers).status_code == 403


def test_csv_formula_injection_mitigated(client, admin_token_headers):
    t_resp = client.post(
        "/api/v1/tickets",
        json={
            "title": "=CMD|' /C calc'!A0",
            "description": "Formula injection payload test",
            "category_id": 1,
            "priority": "LOW",
        },
        headers=admin_token_headers,
    )
    assert t_resp.status_code == 201

    csv_resp = client.get("/api/v1/reports/export/csv", headers=admin_token_headers)
    assert csv_resp.status_code == 200
    assert "'=CMD|" in csv_resp.text


def test_approval_time_tracking_survey_analytics_and_integration_guards(
    client, employee_token_headers, admin_token_headers
):
    missing_integ = client.put(
        "/api/v1/system/integrations/999999",
        json={"is_active": False},
        headers=admin_token_headers,
    )
    assert missing_integ.status_code == 404

    assert client.get("/api/v1/analytics/agents/workload", headers=employee_token_headers).status_code == 403
    assert client.get("/api/v1/analytics/trends?days=3650", headers=admin_token_headers).status_code == 422

    t_resp = client.post(
        "/api/v1/tickets",
        json={
            "title": "Security regression test ticket",
            "description": "Testing approval, survey, and time tracking bounds",
            "category_id": 1,
            "priority": "MEDIUM",
        },
        headers=admin_token_headers,
    )
    t_id = t_resp.json()["id"]

    emp_time = client.post(
        "/api/v1/time-tracking",
        json={"ticket_id": t_id, "hours_spent": 1.0, "activity_type": "RESEARCH"},
        headers=employee_token_headers,
    )
    assert emp_time.status_code == 403

    bad_survey = client.post(
        "/api/v1/surveys",
        json={"ticket_id": t_id, "rating": 99},
        headers=admin_token_headers,
    )
    assert bad_survey.status_code == 422

    bad_app = client.post(
        "/api/v1/approvals",
        json={"ticket_id": t_id, "title": "Empty", "approver_ids": []},
        headers=admin_token_headers,
    )
    assert bad_app.status_code == 400

    admin_id = _login(client, "admin.test@ticketpro.internal")["user"]["id"]
    good_app = client.post(
        "/api/v1/approvals",
        json={"ticket_id": t_id, "title": "Valid", "approver_ids": [admin_id]},
        headers=admin_token_headers,
    )
    assert good_app.status_code == 201
    step_id = good_app.json()["steps"][0]["id"]

    assert client.put(
        f"/api/v1/approvals/steps/{step_id}/decide",
        json={"decision": "APPROVED"},
        headers=admin_token_headers,
    ).status_code == 200

    assert client.put(
        f"/api/v1/approvals/steps/{step_id}/decide",
        json={"decision": "REJECTED"},
        headers=admin_token_headers,
    ).status_code == 400
