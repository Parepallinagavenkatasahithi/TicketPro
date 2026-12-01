from datetime import datetime, timedelta, timezone


def test_announcement_update_delete_and_scheduled_visibility(
    client, admin_token_headers, employee_token_headers
):
    future_time = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
    future_resp = client.post(
        "/api/v1/announcements",
        json={
            "title": "Future Maintenance",
            "content": "Scheduled outage notice",
            "priority": "HIGH",
            "status": "PUBLISHED",
            "scheduled_for": future_time,
        },
        headers=admin_token_headers,
    )
    assert future_resp.status_code == 201
    ann_id = future_resp.json()["id"]

    # Employees do not see future-scheduled announcements
    emp_list = client.get("/api/v1/announcements", headers=employee_token_headers)
    assert emp_list.status_code == 200
    assert all(a["id"] != ann_id for a in emp_list.json())

    # Employee cannot update or delete announcements
    assert (
        client.put(
            f"/api/v1/announcements/{ann_id}",
            json={"title": "Hacked"},
            headers=employee_token_headers,
        ).status_code
        == 403
    )
    assert client.delete(f"/api/v1/announcements/{ann_id}", headers=employee_token_headers).status_code == 403

    # Admin updates scheduled_for to the past -> employee can see it
    past_time = (datetime.now(timezone.utc) - timedelta(minutes=5)).isoformat()
    upd = client.put(
        f"/api/v1/announcements/{ann_id}",
        json={"title": "Immediate Maintenance", "scheduled_for": past_time},
        headers=admin_token_headers,
    )
    assert upd.status_code == 200
    assert upd.json()["title"] == "Immediate Maintenance"

    emp_list_after = client.get("/api/v1/announcements", headers=employee_token_headers)
    assert any(a["id"] == ann_id for a in emp_list_after.json())

    # Admin deletes announcement
    assert client.delete(f"/api/v1/announcements/{ann_id}", headers=admin_token_headers).status_code == 204
    assert client.delete(f"/api/v1/announcements/{ann_id}", headers=admin_token_headers).status_code == 404
