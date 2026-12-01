def test_kb_article_create_update_publish_delete_and_unique_slugs(
    client, admin_token_headers, employee_token_headers
):
    # Create two articles with the same title -> unique slugs
    a1 = client.post(
        "/api/v1/knowledge-base",
        json={"title": "VPN Setup Guide", "content": "Install client", "status": "DRAFT"},
        headers=admin_token_headers,
    )
    assert a1.status_code == 201
    a2 = client.post(
        "/api/v1/knowledge-base",
        json={"title": "VPN Setup Guide", "content": "Mac instructions", "status": "PUBLISHED"},
        headers=admin_token_headers,
    )
    assert a2.status_code == 201
    assert a1.json()["slug"] != a2.json()["slug"]

    art_id = a1.json()["id"]

    # Employee cannot update or delete KB articles
    assert (
        client.put(
            f"/api/v1/knowledge-base/{art_id}",
            json={"status": "PUBLISHED"},
            headers=employee_token_headers,
        ).status_code
        == 403
    )
    assert client.delete(f"/api/v1/knowledge-base/{art_id}", headers=employee_token_headers).status_code == 403

    # Admin updates & publishes draft article
    upd = client.put(
        f"/api/v1/knowledge-base/{art_id}",
        json={"content": "Install client v2", "status": "PUBLISHED"},
        headers=admin_token_headers,
    )
    assert upd.status_code == 200
    assert upd.json()["status"] == "PUBLISHED"
    assert upd.json()["content"] == "Install client v2"

    # List returns X-Total-Count header
    listed = client.get("/api/v1/knowledge-base?status=PUBLISHED", headers=employee_token_headers)
    assert listed.status_code == 200
    assert int(listed.headers["x-total-count"]) >= 2

    # Delete article -> subsequent GET returns 404
    assert client.delete(f"/api/v1/knowledge-base/{art_id}", headers=admin_token_headers).status_code == 204
    assert client.get(f"/api/v1/knowledge-base/{art_id}", headers=admin_token_headers).status_code == 404
