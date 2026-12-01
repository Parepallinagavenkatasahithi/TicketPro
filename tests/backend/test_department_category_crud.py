def test_department_and_category_update_and_delete(
    client, admin_token_headers, employee_token_headers
):
    # Create empty department, update it, then delete it
    dept_resp = client.post(
        "/api/v1/departments",
        json={"name": "Facilities", "code": "FAC", "description": "Facilities Ops"},
        headers=admin_token_headers,
    )
    assert dept_resp.status_code == 201
    dept_id = dept_resp.json()["id"]

    assert (
        client.put(
            f"/api/v1/departments/{dept_id}",
            json={"name": "Facilities Management"},
            headers=employee_token_headers,
        ).status_code
        == 403
    )

    upd_dept = client.put(
        f"/api/v1/departments/{dept_id}",
        json={"name": "Workplace Facilities", "code": "WFL"},
        headers=admin_token_headers,
    )
    assert upd_dept.status_code == 200
    assert upd_dept.json()["code"] == "WFL"

    # Cannot delete primary IT department (id=1) which has seeded members
    assert client.delete("/api/v1/departments/1", headers=admin_token_headers).status_code == 422
    assert client.delete(f"/api/v1/departments/{dept_id}", headers=admin_token_headers).status_code == 204
    assert client.delete(f"/api/v1/departments/{dept_id}", headers=admin_token_headers).status_code == 404

    # Create category, update it, and soft-deactivate it
    cat_resp = client.post(
        "/api/v1/tickets/categories",
        json={"name": "Peripherals", "default_priority": "LOW"},
        headers=admin_token_headers,
    )
    assert cat_resp.status_code == 201
    cat_id = cat_resp.json()["id"]

    upd_cat = client.put(
        f"/api/v1/tickets/categories/{cat_id}",
        json={"default_priority": "MEDIUM", "description": "Keyboards & mice"},
        headers=admin_token_headers,
    )
    assert upd_cat.status_code == 200
    assert upd_cat.json()["default_priority"] == "MEDIUM"

    assert client.delete(f"/api/v1/tickets/categories/{cat_id}", headers=admin_token_headers).status_code == 204
    active_cats = client.get("/api/v1/tickets/categories", headers=employee_token_headers).json()
    assert all(c["id"] != cat_id for c in active_cats)
