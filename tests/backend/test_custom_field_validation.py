import json


def test_custom_field_typed_validation_and_upsert(client, admin_token_headers, employee_token_headers):
    num_cf = client.post(
        "/api/v1/custom-fields",
        json={
            "name": "Estimated Cost",
            "field_key": "estimated_cost",
            "field_type": "NUMBER",
            "is_required": True,
            "target_entity": "TICKET",
        },
        headers=admin_token_headers,
    )
    assert num_cf.status_code == 201
    num_id = num_cf.json()["id"]

    sel_cf = client.post(
        "/api/v1/custom-fields",
        json={
            "name": "Region",
            "field_key": "region_code",
            "field_type": "SELECT",
            "options_json": json.dumps(["US-EAST", "EU-WEST"]),
            "target_entity": "TICKET",
        },
        headers=admin_token_headers,
    )
    assert sel_cf.status_code == 201
    sel_id = sel_cf.json()["id"]

    # Non-numeric value rejected
    assert (
        client.post(
            "/api/v1/custom-fields/values",
            json={"custom_field_id": num_id, "entity_id": 101, "field_value": "not-a-number"},
            headers=employee_token_headers,
        ).status_code
        == 422
    )

    # Disallowed SELECT option rejected
    assert (
        client.post(
            "/api/v1/custom-fields/values",
            json={"custom_field_id": sel_id, "entity_id": 101, "field_value": "AP-SOUTH"},
            headers=employee_token_headers,
        ).status_code
        == 422
    )

    # Valid number accepted and upserted cleanly
    assert (
        client.post(
            "/api/v1/custom-fields/values",
            json={"custom_field_id": num_id, "entity_id": 101, "field_value": "250.50"},
            headers=employee_token_headers,
        ).status_code
        == 201
    )
    assert (
        client.post(
            "/api/v1/custom-fields/values",
            json={"custom_field_id": num_id, "entity_id": 101, "field_value": "300"},
            headers=employee_token_headers,
        ).status_code
        == 201
    )

    vals = client.get("/api/v1/custom-fields/values/101", headers=employee_token_headers).json()
    assert len(vals) == 1
    assert vals[0]["field_value"] == "300"
