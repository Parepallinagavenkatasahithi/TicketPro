def test_problem_update_and_known_error_search(client, admin_token_headers, employee_token_headers):
    created = client.post(
        "/api/v1/problems",
        json={
            "title": "Redis Eviction Storm",
            "description": "Cache keys evicted prematurely during peak load",
            "impact": "HIGH",
        },
        headers=admin_token_headers,
    )
    assert created.status_code == 201
    prb_id = created.json()["id"]

    assert (
        client.put(
            f"/api/v1/problems/{prb_id}",
            json={"status": "KNOWN_ERROR"},
            headers=employee_token_headers,
        ).status_code
        == 403
    )

    bad = client.put(
        f"/api/v1/problems/{prb_id}",
        json={"status": "BOGUS"},
        headers=admin_token_headers,
    )
    assert bad.status_code == 422

    updated = client.put(
        f"/api/v1/problems/{prb_id}",
        json={
            "status": "KNOWN_ERROR",
            "root_cause": "maxmemory-policy set to allkeys-lru without TTL",
            "workaround": "Increase maxmemory to 16GB and set volatile-lru",
        },
        headers=admin_token_headers,
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "KNOWN_ERROR"

    matches = client.get("/api/v1/problems/known-errors?q=volatile-lru", headers=admin_token_headers)
    assert matches.status_code == 200
    assert any(p["id"] == prb_id for p in matches.json())
