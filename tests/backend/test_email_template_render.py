def test_email_template_preview_escapes_html_injection(client, admin_token_headers):
    created = client.post(
        "/api/v1/email-templates",
        json={
            "name": "Ticket Created Alert",
            "event_trigger": "TICKET_CREATED",
            "subject_template": "New Ticket {{ ticket_number }}",
            "body_template": "<p>Hello {{ user_name }}, issue: {{ title }}</p>",
        },
        headers=admin_token_headers,
    )
    assert created.status_code == 201
    tmpl_id = created.json()["id"]

    preview = client.post(
        f"/api/v1/email-templates/{tmpl_id}/preview",
        json={
            "variables": {
                "ticket_number": "TKT-2026-1055",
                "user_name": "<script>alert(1)</script>",
                "title": "Laptop & Dock \"Issue\"",
            }
        },
        headers=admin_token_headers,
    )
    assert preview.status_code == 200
    data = preview.json()
    assert data["subject"] == "New Ticket TKT-2026-1055"
    assert "<script>" not in data["body"]
    assert "&lt;script&gt;alert(1)&lt;/script&gt;" in data["body"]
    assert "&amp;" in data["body"]
