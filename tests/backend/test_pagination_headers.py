import pytest


@pytest.mark.parametrize(
    "endpoint",
    [
        "/api/v1/audit",
        "/api/v1/notifications",
        "/api/v1/assets",
        "/api/v1/vendors",
        "/api/v1/vendors/licenses",
    ],
)
def test_pagination_headers_and_bounds(client, admin_token_headers, endpoint):
    ok_resp = client.get(f"{endpoint}?skip=0&limit=10", headers=admin_token_headers)
    assert ok_resp.status_code == 200
    assert "x-total-count" in ok_resp.headers
    assert int(ok_resp.headers["x-total-count"]) >= 0

    too_large = client.get(f"{endpoint}?limit=5000", headers=admin_token_headers)
    assert too_large.status_code == 422

    negative_skip = client.get(f"{endpoint}?skip=-1", headers=admin_token_headers)
    assert negative_skip.status_code == 422
