from datetime import datetime, timedelta, timezone


def test_license_seat_allocation_and_expiring_contracts(client, admin_token_headers):
    v_resp = client.post(
        "/api/v1/vendors",
        json={"name": "Cloudflare", "code": "CF-NET"},
        headers=admin_token_headers,
    )
    assert v_resp.status_code == 201
    v_id = v_resp.json()["id"]

    upd_v = client.put(
        f"/api/v1/vendors/{v_id}",
        json={"rating": 4.8},
        headers=admin_token_headers,
    )
    assert upd_v.status_code == 200
    assert upd_v.json()["rating"] == 4.8

    lic = client.post(
        "/api/v1/vendors/licenses",
        json={"vendor_id": v_id, "software_name": "Zero Trust", "total_seats": 5, "allocated_seats": 2},
        headers=admin_token_headers,
    )
    assert lic.status_code == 201
    lic_id = lic.json()["id"]

    # Over-allocation rejected
    assert (
        client.post(
            f"/api/v1/vendors/licenses/{lic_id}/allocate",
            json={"seats": 10},
            headers=admin_token_headers,
        ).status_code
        == 422
    )

    ok_alloc = client.post(
        f"/api/v1/vendors/licenses/{lic_id}/allocate",
        json={"seats": 3},
        headers=admin_token_headers,
    )
    assert ok_alloc.status_code == 200
    assert ok_alloc.json()["allocated_seats"] == 5

    now = datetime.now(timezone.utc)
    # Inverted contract dates rejected
    assert (
        client.post(
            "/api/v1/contracts",
            json={
                "contract_number": "CNT-BAD-01",
                "title": "Bad Contract",
                "vendor_id": v_id,
                "contract_type": "SAAS",
                "status": "ACTIVE",
                "annual_cost": 1000.0,
                "start_date": now.isoformat(),
                "end_date": (now - timedelta(days=5)).isoformat(),
            },
            headers=admin_token_headers,
        ).status_code
        == 422
    )

    exp_c = client.post(
        "/api/v1/contracts",
        json={
            "contract_number": "CNT-EXP-15",
            "title": "Expiring Soon",
            "vendor_id": v_id,
            "contract_type": "SAAS",
            "status": "ACTIVE",
            "annual_cost": 12000.0,
            "start_date": (now - timedelta(days=300)).isoformat(),
            "end_date": (now + timedelta(days=15)).isoformat(),
        },
        headers=admin_token_headers,
    )
    assert exp_c.status_code == 201

    exp_list = client.get("/api/v1/contracts/expiring?days=30", headers=admin_token_headers)
    assert exp_list.status_code == 200
    assert any(c["contract_number"] == "CNT-EXP-15" for c in exp_list.json())
