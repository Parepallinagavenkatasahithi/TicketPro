from pathlib import Path


def test_security_workflow_contains_required_scans():
    wf = Path(__file__).resolve().parents[2] / ".github" / "workflows" / "security.yml"
    assert wf.exists()
    content = wf.read_text(encoding="utf-8")
    assert "static-security-scan" in content
    assert "S301,S307,S324" in content
    assert "PRIVATE KEY" in content
    assert "npm audit" in content
