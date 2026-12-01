def test_time_tracking_effort_summary_aggregation(client, admin_token_headers, employee_token_headers):
    t_resp = client.post(
        "/api/v1/tickets",
        json={
            "title": "Database Index Tuning",
            "description": "Track effort by activity",
            "category_id": 1,
            "priority": "MEDIUM",
        },
        headers=admin_token_headers,
    )
    assert t_resp.status_code == 201
    t_id = t_resp.json()["id"]

    assert (
        client.post(
            "/api/v1/time-tracking",
            json={"ticket_id": t_id, "hours_spent": 1.5, "activity_type": "INVESTIGATION"},
            headers=admin_token_headers,
        ).status_code
        == 201
    )
    assert (
        client.post(
            "/api/v1/time-tracking",
            json={"ticket_id": t_id, "hours_spent": 2.25, "activity_type": "RESOLUTION"},
            headers=admin_token_headers,
        ).status_code
        == 201
    )

    assert client.get(f"/api/v1/time-tracking/tickets/{t_id}/summary", headers=employee_token_headers).status_code == 403

    summary = client.get(f"/api/v1/time-tracking/tickets/{t_id}/summary", headers=admin_token_headers)
    assert summary.status_code == 200
    data = summary.json()
    assert data["total_hours"] == 3.75
    assert data["entry_count"] == 2
    assert data["by_activity"]["INVESTIGATION"] == 1.5
    assert data["by_activity"]["RESOLUTION"] == 2.25
