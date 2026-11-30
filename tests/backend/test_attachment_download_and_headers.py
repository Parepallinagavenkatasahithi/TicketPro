import io


def test_security_headers_and_no_unauthenticated_uploads_mount(client):
    health = client.get("/health")
    assert health.status_code == 200
    assert health.headers["x-content-type-options"] == "nosniff"
    assert health.headers["x-frame-options"] == "DENY"
    assert health.headers["referrer-policy"] == "strict-origin-when-cross-origin"
    assert "permissions-policy" in health.headers

    assert client.get("/uploads/nonexistent.txt").status_code == 404


def test_attachment_idor_traversal_and_authenticated_download(client, employee_token_headers, admin_token_headers):
    t_resp = client.post(
        "/api/v1/tickets",
        json={
            "title": "Admin confidential ticket",
            "description": "Contains attachment",
            "category_id": 1,
            "priority": "MEDIUM",
        },
        headers=admin_token_headers,
    )
    assert t_resp.status_code == 201
    t_id = t_resp.json()["id"]

    blocked_up = client.post(
        f"/api/v1/tickets/{t_id}/attachments",
        files={"file": ("note.txt", io.BytesIO(b"hello"), "text/plain")},
        headers=employee_token_headers,
    )
    assert blocked_up.status_code == 403

    empty_up = client.post(
        f"/api/v1/tickets/{t_id}/attachments",
        files={"file": ("empty.txt", io.BytesIO(b""), "text/plain")},
        headers=admin_token_headers,
    )
    assert empty_up.status_code == 400

    traversal_up = client.post(
        f"/api/v1/tickets/{t_id}/attachments",
        files={"file": ("..\\..\\evil.txt", io.BytesIO(b"data"), "text/plain")},
        headers=admin_token_headers,
    )
    assert traversal_up.status_code == 400

    ok_up = client.post(
        f"/api/v1/tickets/{t_id}/attachments",
        files={"file": ("report.txt", io.BytesIO(b"safe-content"), "text/plain")},
        headers=admin_token_headers,
    )
    assert ok_up.status_code == 201
    att_id = ok_up.json()["id"]
    dl_path = ok_up.json()["storage_path"]
    assert dl_path.endswith(f"/tickets/{t_id}/attachments/{att_id}/download")

    assert client.get(dl_path).status_code == 401
    assert client.get(dl_path, headers=employee_token_headers).status_code == 403

    dl_ok = client.get(dl_path, headers=admin_token_headers)
    assert dl_ok.status_code == 200
    assert dl_ok.content == b"safe-content"
    assert "attachment;" in dl_ok.headers.get("content-disposition", "")
