from datetime import datetime, timezone
from app.domain.sla_calculator import add_business_minutes, calculate_sla_due_dates


def test_business_hours_rollover_over_weekend():
    # Friday 16:30 UTC + 60 business minutes (business hours 09:00-17:00) -> Monday 09:30 UTC
    friday_late = datetime(2026, 9, 4, 16, 30, tzinfo=timezone.utc)
    due = add_business_minutes(friday_late, 60)
    assert due == datetime(2026, 9, 7, 9, 30, tzinfo=timezone.utc)

    first_resp, res_due = calculate_sla_due_dates(friday_late, "HIGH", business_hours_only=True)
    assert first_resp == datetime(2026, 9, 4, 17, 0, tzinfo=timezone.utc)
    assert res_due == datetime(2026, 9, 7, 12, 30, tzinfo=timezone.utc)

    friday_rollover = datetime(2026, 9, 4, 16, 45, tzinfo=timezone.utc)
    first_resp_mon, _ = calculate_sla_due_dates(friday_rollover, "HIGH", business_hours_only=True)
    assert first_resp_mon == datetime(2026, 9, 7, 9, 15, tzinfo=timezone.utc)


def test_update_sla_policy_endpoint_and_validation(client, admin_token_headers, employee_token_headers):
    # Employee cannot update SLA policy
    assert (
        client.put(
            "/api/v1/sla/policies/1",
            json={"max_first_response_minutes": 90},
            headers=employee_token_headers,
        ).status_code
        == 403
    )

    # Invalid bounds rejected
    bad_resp = client.put(
        "/api/v1/sla/policies/1",
        json={"max_first_response_minutes": 600, "max_resolution_minutes": 100},
        headers=admin_token_headers,
    )
    assert bad_resp.status_code == 422

    # Admin updates policy cleanly
    ok_resp = client.put(
        "/api/v1/sla/policies/1",
        json={"name": "Updated Medium SLA", "max_first_response_minutes": 90, "max_resolution_minutes": 360},
        headers=admin_token_headers,
    )
    assert ok_resp.status_code == 200
    assert ok_resp.json()["name"] == "Updated Medium SLA"
    assert ok_resp.json()["max_first_response_minutes"] == 90
