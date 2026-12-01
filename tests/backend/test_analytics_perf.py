from sqlalchemy import event


def test_trends_and_departments_use_constant_sql_queries(client, db, admin_token_headers):
    for idx in range(3):
        dept_resp = client.post(
            "/api/v1/departments",
            json={"name": f"Ops Team {idx}", "code": f"OPS{idx}", "description": "Operations"},
            headers=admin_token_headers,
        )
        assert dept_resp.status_code == 201

    client.post(
        "/api/v1/tickets",
        json={
            "title": "Trend Aggregation Ticket",
            "description": "Checks SQL GROUP BY trends",
            "category_id": 1,
            "priority": "MEDIUM",
        },
        headers=admin_token_headers,
    )

    db.expire_all()
    queries = []

    def _capture(conn, cursor, statement, parameters, context, executemany):
        if statement.lstrip().upper().startswith("SELECT"):
            queries.append(statement)

    bind = db.get_bind()
    event.listen(bind, "before_cursor_execute", _capture)
    try:
        trends_resp = client.get("/api/v1/analytics/trends?days=30", headers=admin_token_headers)
        assert trends_resp.status_code == 200
        assert len(trends_resp.json()) == 30
        assert len(queries) <= 3

        queries.clear()
        dept_list = client.get("/api/v1/departments", headers=admin_token_headers)
        assert dept_list.status_code == 200
        assert len(dept_list.json()) >= 4
        assert len(queries) <= 5
    finally:
        event.remove(bind, "before_cursor_execute", _capture)
