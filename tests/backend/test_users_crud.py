def test_admin_create_update_and_role_validation(client, admin_token_headers, employee_token_headers):
    # Invalid role should return 422 rather than silently falling back
    bad_role = client.post(
        "/api/v1/users",
        json={
            "email": "invalidrole@ticketpro.internal",
            "password": "StrongPassword!123",
            "full_name": "Bad Role User",
            "role_name": "SUPER_GOD",
        },
        headers=admin_token_headers,
    )
    assert bad_role.status_code == 422

    created = client.post(
        "/api/v1/users",
        json={
            "email": "Alice.Ops@ticketpro.internal",
            "password": "StrongPassword!123",
            "full_name": "Alice Ops",
            "job_title": "SRE",
            "role_name": "AGENT",
        },
        headers=admin_token_headers,
    )
    assert created.status_code == 201
    user_data = created.json()
    assert user_data["email"] == "alice.ops@ticketpro.internal"
    assert user_data["role_name"] == "AGENT"

    # Case-insensitive duplicate email check
    dup = client.post(
        "/api/v1/users",
        json={
            "email": "ALICE.OPS@ticketpro.internal",
            "password": "StrongPassword!123",
            "full_name": "Duplicate Alice",
            "role_name": "AGENT",
        },
        headers=admin_token_headers,
    )
    assert dup.status_code == 422

    # Employee cannot create or list other users
    assert (
        client.post(
            "/api/v1/users",
            json={
                "email": "unauth@ticketpro.internal",
                "password": "StrongPassword!123",
                "full_name": "No Access",
            },
            headers=employee_token_headers,
        ).status_code
        == 403
    )
    assert client.get(f"/api/v1/users/{user_data['id']}", headers=employee_token_headers).status_code == 403

    # Update user role & deactivate
    updated = client.put(
        f"/api/v1/users/{user_data['id']}",
        json={"role_name": "MANAGER", "is_active": False},
        headers=admin_token_headers,
    )
    assert updated.status_code == 200
    assert updated.json()["role_name"] == "MANAGER"
    assert updated.json()["is_active"] is False

    # Updating to invalid role raises 422
    bad_update = client.put(
        f"/api/v1/users/{user_data['id']}",
        json={"role_name": "UNKNOWN_ROLE"},
        headers=admin_token_headers,
    )
    assert bad_update.status_code == 422
