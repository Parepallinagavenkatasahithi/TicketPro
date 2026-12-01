import pytest


@pytest.mark.parametrize(
    "endpoint",
    [
        "/api/v1/assets",
        "/api/v1/vendors",
        "/api/v1/vendors/licenses",
        "/api/v1/contracts",
        "/api/v1/change-requests",
        "/api/v1/problems",
        "/api/v1/email-templates",
        "/api/v1/on-call",
    ],
)
def test_employee_blocked_from_internal_itil_endpoints(client, employee_token_headers, admin_token_headers, endpoint):
    emp_resp = client.get(endpoint, headers=employee_token_headers)
    assert emp_resp.status_code == 403

    admin_resp = client.get(endpoint, headers=admin_token_headers)
    assert admin_resp.status_code == 200
