from app.services.change_management_service import calculate_cab_risk_score


def test_cab_risk_score_and_change_request_status_workflow(client, admin_token_headers, employee_token_headers):
    assert calculate_cab_risk_score("EMERGENCY", "CRITICAL") == 16
    assert calculate_cab_risk_score("STANDARD", "LOW") == 1

    created = client.post(
        "/api/v1/change-requests",
        json={
            "title": "Database Primary Failover Test",
            "description": "Scheduled DR failover drill",
            "reason_for_change": "Annual compliance drill",
            "impact_analysis": "Zero downtime expected",
            "rollback_plan": "Promote original primary",
            "category": "INFRASTRUCTURE",
            "risk_level": "HIGH",
        },
        headers=admin_token_headers,
    )
    assert created.status_code == 201
    chg_id = created.json()["id"]

    assert client.get(f"/api/v1/change-requests/{chg_id}", headers=employee_token_headers).status_code == 403
    assert client.get(f"/api/v1/change-requests/{chg_id}", headers=admin_token_headers).status_code == 200

    bad = client.put(
        f"/api/v1/change-requests/{chg_id}/status",
        json={"status": "INVALID_STATE"},
        headers=admin_token_headers,
    )
    assert bad.status_code == 422

    approved = client.put(
        f"/api/v1/change-requests/{chg_id}/status",
        json={"status": "APPROVED", "decision_notes": "CAB signed off"},
        headers=admin_token_headers,
    )
    assert approved.status_code == 200
    assert approved.json()["status"] == "APPROVED"
