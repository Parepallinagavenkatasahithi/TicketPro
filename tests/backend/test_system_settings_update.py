from app.models.system import SystemSetting


def test_update_system_setting_requires_admin_and_returns_404_when_missing(
    client, db, admin_token_headers, employee_token_headers
):
    setting = SystemSetting(
        key="organization.name",
        value="TicketPro Corp",
        description="Display name",
        category="general",
    )
    db.add(setting)
    db.commit()

    emp_resp = client.put(
        "/api/v1/system/settings/organization.name",
        json={"value": "Hacked"},
        headers=employee_token_headers,
    )
    assert emp_resp.status_code == 403

    missing_resp = client.put(
        "/api/v1/system/settings/nonexistent.key",
        json={"value": "test"},
        headers=admin_token_headers,
    )
    assert missing_resp.status_code == 404

    ok_resp = client.put(
        "/api/v1/system/settings/organization.name",
        json={"value": "TicketPro Enterprise"},
        headers=admin_token_headers,
    )
    assert ok_resp.status_code == 200
    assert ok_resp.json()["value"] == "TicketPro Enterprise"
