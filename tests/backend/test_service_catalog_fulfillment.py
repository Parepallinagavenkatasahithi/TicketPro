def test_service_catalog_item_request_creates_ticket_and_approval(
    client, admin_token_headers, employee_token_headers
):
    cat = client.post(
        "/api/v1/service-catalog/categories",
        json={"name": "Software Access", "description": "App licenses"},
        headers=admin_token_headers,
    )
    assert cat.status_code == 201
    cat_id = cat.json()["id"]

    item = client.post(
        "/api/v1/service-catalog/items",
        json={
            "category_id": cat_id,
            "name": "JetBrains All Products Pack",
            "short_description": "Developer IDE license",
            "estimated_fulfillment_hours": 12.0,
            "requires_approval": True,
        },
        headers=admin_token_headers,
    )
    assert item.status_code == 201
    item_id = item.json()["id"]

    req_resp = client.post(
        f"/api/v1/service-catalog/items/{item_id}/request",
        json={"notes": "Needed for backend sprint"},
        headers=employee_token_headers,
    )
    assert req_resp.status_code == 201
    data = req_resp.json()
    assert data["ticket_id"] > 0
    assert data["requires_approval"] is True
    assert data["approval_id"] is not None
