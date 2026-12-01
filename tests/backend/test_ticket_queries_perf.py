from sqlalchemy import event


def test_list_tickets_avoids_n_plus_one_queries(client, db, admin_token_headers):
    for i in range(10):
        resp = client.post(
            "/api/v1/tickets",
            json={
                "title": f"Perf Ticket {i}",
                "description": "Testing eager loading query count",
                "category_id": 1,
                "priority": "MEDIUM",
            },
            headers=admin_token_headers,
        )
        assert resp.status_code == 201

    db.expire_all()
    queries = []

    def _count_queries(conn, cursor, statement, parameters, context, executemany):
        if statement.lstrip().upper().startswith("SELECT"):
            queries.append(statement)

    bind = db.get_bind()
    event.listen(bind, "before_cursor_execute", _count_queries)
    try:
        list_resp = client.get("/api/v1/tickets?limit=50", headers=admin_token_headers)
    finally:
        event.remove(bind, "before_cursor_execute", _count_queries)

    assert list_resp.status_code == 200
    assert len(list_resp.json()) >= 10
    # Auth user lookup + count + single joinedload query = 3 SELECTs (constant, not N+1)
    assert len(queries) <= 4
