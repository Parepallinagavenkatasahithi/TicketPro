from datetime import datetime, timedelta, timezone
from app.services.asset_service import calculate_straight_line_book_value


def test_straight_line_depreciation_calculation():
    purchased = datetime(2024, 1, 1, tzinfo=timezone.utc)
    after_two_years = purchased + timedelta(days=730)
    val = calculate_straight_line_book_value(
        purchase_cost=4000.0,
        purchase_date=purchased,
        useful_life_years=4,
        salvage_value=400.0,
        as_of=after_two_years,
    )
    assert 2195.0 <= val <= 2205.0
    assert calculate_straight_line_book_value(4000.0, purchased, 4, 400.0, purchased + timedelta(days=3650)) == 400.0


def test_asset_get_update_and_delete_endpoints(client, admin_token_headers, employee_token_headers):
    created = client.post(
        "/api/v1/assets",
        json={"asset_tag": "AST-LIFE-01", "name": "ThinkPad X1", "category": "HARDWARE", "purchase_cost": 2200.0},
        headers=admin_token_headers,
    )
    assert created.status_code == 201
    asset_id = created.json()["id"]

    assert client.get(f"/api/v1/assets/{asset_id}", headers=employee_token_headers).status_code == 403
    assert client.get(f"/api/v1/assets/{asset_id}", headers=admin_token_headers).status_code == 200

    bad_status = client.put(
        f"/api/v1/assets/{asset_id}",
        json={"status": "BOGUS"},
        headers=admin_token_headers,
    )
    assert bad_status.status_code == 422

    updated = client.put(
        f"/api/v1/assets/{asset_id}",
        json={"status": "MAINTENANCE", "location": "Repair Bench 2"},
        headers=admin_token_headers,
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "MAINTENANCE"

    assert client.delete(f"/api/v1/assets/{asset_id}", headers=admin_token_headers).status_code == 204
    assert client.get(f"/api/v1/assets/{asset_id}", headers=admin_token_headers).status_code == 404
