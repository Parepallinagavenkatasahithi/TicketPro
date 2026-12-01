from datetime import datetime, timedelta, timezone


def test_on_call_shift_overlap_and_active_responder_lookup(client, admin_token_headers):
    rot_resp = client.post(
        "/api/v1/on-call",
        json={
            "name": "SRE Primary",
            "department_id": 1,
            "rotation_type": "WEEKLY",
            "start_time": "09:00",
            "time_zone": "UTC",
        },
        headers=admin_token_headers,
    )
    assert rot_resp.status_code == 201
    rot_id = rot_resp.json()["id"]

    now = datetime.now(timezone.utc)
    start_iso = (now - timedelta(hours=2)).isoformat()
    end_iso = (now + timedelta(hours=4)).isoformat()

    # Invalid inverted window rejected
    inverted = client.post(
        "/api/v1/on-call/shifts",
        json={"rotation_id": rot_id, "user_id": 1, "start_at": end_iso, "end_at": start_iso},
        headers=admin_token_headers,
    )
    assert inverted.status_code == 422

    # Valid current shift succeeds
    first = client.post(
        "/api/v1/on-call/shifts",
        json={"rotation_id": rot_id, "user_id": 1, "start_at": start_iso, "end_at": end_iso},
        headers=admin_token_headers,
    )
    assert first.status_code == 201

    # Overlapping shift on same rotation rejected with 422
    overlap = client.post(
        "/api/v1/on-call/shifts",
        json={
            "rotation_id": rot_id,
            "user_id": 2,
            "start_at": now.isoformat(),
            "end_at": (now + timedelta(hours=6)).isoformat(),
        },
        headers=admin_token_headers,
    )
    assert overlap.status_code == 422

    # Active responder lookup includes the current shift
    active = client.get("/api/v1/on-call/active", headers=admin_token_headers)
    assert active.status_code == 200
    assert any(s["rotation_id"] == rot_id for s in active.json())
