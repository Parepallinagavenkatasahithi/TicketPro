import io


def test_attachment_magic_byte_verification(client, admin_token_headers):
    t_resp = client.post(
        "/api/v1/tickets",
        json={
            "title": "Magic bytes ticket",
            "description": "Upload validation check",
            "category_id": 1,
            "priority": "MEDIUM",
        },
        headers=admin_token_headers,
    )
    assert t_resp.status_code == 201
    t_id = t_resp.json()["id"]

    # Spoofed HTML disguised as PNG -> rejected
    bad_png = client.post(
        f"/api/v1/tickets/{t_id}/attachments",
        files={"file": ("avatar.png", io.BytesIO(b"<script>alert(1)</script>"), "image/png")},
        headers=admin_token_headers,
    )
    assert bad_png.status_code == 400

    # Spoofed PE executable disguised as PDF -> rejected
    bad_exe = client.post(
        f"/api/v1/tickets/{t_id}/attachments",
        files={"file": ("invoice.pdf", io.BytesIO(b"MZ\x90\x00\x03\x00"), "application/pdf")},
        headers=admin_token_headers,
    )
    assert bad_exe.status_code == 400

    # Binary null bytes inside .txt -> rejected
    bad_txt = client.post(
        f"/api/v1/tickets/{t_id}/attachments",
        files={"file": ("notes.txt", io.BytesIO(b"\x00\x01\x02binary"), "text/plain")},
        headers=admin_token_headers,
    )
    assert bad_txt.status_code == 400

    # Valid PNG header -> accepted
    good_png = client.post(
        f"/api/v1/tickets/{t_id}/attachments",
        files={"file": ("screenshot.png", io.BytesIO(b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR"), "image/png")},
        headers=admin_token_headers,
    )
    assert good_png.status_code == 201

    # Valid PDF header -> accepted
    good_pdf = client.post(
        f"/api/v1/tickets/{t_id}/attachments",
        files={"file": ("report.pdf", io.BytesIO(b"%PDF-1.7\n1 0 obj\n"), "application/pdf")},
        headers=admin_token_headers,
    )
    assert good_pdf.status_code == 201
