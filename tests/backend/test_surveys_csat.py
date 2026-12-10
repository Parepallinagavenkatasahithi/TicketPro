from app.models.department import Department
from app.models.ticket import TicketCategory


def _create_ticket(client, db, headers, title="CSAT Ticket"):
    dept = db.query(Department).first()
    cat = db.query(TicketCategory).first()
    if not dept:
        dept = Department(name="CSAT Dept", code="CST")
        db.add(dept)
        db.flush()
    if not cat:
        cat = TicketCategory(name="CSAT Cat", default_priority="LOW")
        db.add(cat)
        db.flush()
    db.commit()

    res = client.post(
        "/api/v1/tickets",
        json={
            "title": title,
            "description": "Survey workflow verification",
            "category_id": cat.id,
            "priority": "LOW",
            "department_id": dept.id,
        },
        headers=headers,
    )
    assert res.status_code == 201
    return res.json()["id"]


def test_survey_duplicate_guard_validation_and_csat_summary(
    client, db, admin_token_headers, employee_token_headers
):
    t1 = _create_ticket(client, db, employee_token_headers, "Ticket One")
    t2 = _create_ticket(client, db, employee_token_headers, "Ticket Two")

    # Out-of-range ratings rejected
    bad_low = client.post(
        "/api/v1/surveys",
        json={"ticket_id": t1, "rating": 0, "feedback_text": "Invalid"},
        headers=employee_token_headers,
    )
    assert bad_low.status_code == 422

    bad_high = client.post(
        "/api/v1/surveys",
        json={"ticket_id": t1, "rating": 6, "feedback_text": "Invalid"},
        headers=employee_token_headers,
    )
    assert bad_high.status_code == 422

    # Valid submission succeeds
    ok1 = client.post(
        "/api/v1/surveys",
        json={"ticket_id": t1, "rating": 5, "feedback_text": "Fast resolution"},
        headers=employee_token_headers,
    )
    assert ok1.status_code == 201

    # Duplicate submission for the same ticket by the same user is rejected
    dup = client.post(
        "/api/v1/surveys",
        json={"ticket_id": t1, "rating": 4, "feedback_text": "Second attempt"},
        headers=employee_token_headers,
    )
    assert dup.status_code == 422

    # Second ticket submission with lower rating to exercise average + CSAT %
    ok2 = client.post(
        "/api/v1/surveys",
        json={"ticket_id": t2, "rating": 2, "feedback_text": "Slow turnaround"},
        headers=employee_token_headers,
    )
    assert ok2.status_code == 201

    # Employee cannot view organization-wide CSAT summary
    assert client.get("/api/v1/surveys/summary", headers=employee_token_headers).status_code == 403

    summary = client.get("/api/v1/surveys/summary", headers=admin_token_headers)
    assert summary.status_code == 200
    payload = summary.json()
    assert payload["total_responses"] == 2
    assert payload["average_rating"] == 3.5
    assert payload["satisfaction_percent"] == 50.0
