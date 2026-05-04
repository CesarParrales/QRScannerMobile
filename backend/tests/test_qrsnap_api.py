"""QRSnap backend API tests - health, URL security heuristics, reports, stats."""
import os
import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://app-analysis-report-3.preview.emergentagent.com").rstrip("/")


@pytest.fixture(scope="module")
def api():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


# ============ Health ============
class TestHealth:
    def test_health_ok(self, api):
        r = api.get(f"{BASE_URL}/api/health", timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert data.get("status") == "ok"
        assert "ts" in data

    def test_root(self, api):
        r = api.get(f"{BASE_URL}/api/", timeout=15)
        assert r.status_code == 200
        assert r.json().get("app") == "QRSnap"


# ============ URL security heuristics ============
class TestSecurityCheckUrl:
    def test_safe_known_domain(self, api):
        r = api.post(f"{BASE_URL}/api/security/check-url",
                     json={"url": "https://google.com"}, timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert data["verdict"] == "safe"
        assert data["domain"] == "google.com"

    def test_blacklisted_danger(self, api):
        r = api.post(f"{BASE_URL}/api/security/check-url",
                     json={"url": "https://verify-account-now.click"}, timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert data["verdict"] == "danger"
        assert len(data["reasons"]) >= 1

    def test_ip_at_suspicious_tld_danger(self, api):
        # IP host with @ redirect to suspicious TLD -> several risk signals
        r = api.post(f"{BASE_URL}/api/security/check-url",
                     json={"url": "http://user@192.168.1.1/login.tk"}, timeout=15)
        assert r.status_code == 200
        data = r.json()
        # IP host = +3, @ = +3 => score >= 4 -> danger
        assert data["verdict"] == "danger"

    def test_shortener_mentioned(self, api):
        r = api.post(f"{BASE_URL}/api/security/check-url",
                     json={"url": "https://bit.ly/abc"}, timeout=15)
        assert r.status_code == 200
        data = r.json()
        reasons_joined = " ".join(data["reasons"]).lower()
        assert "acortador" in reasons_joined

    def test_invalid_url_warning(self, api):
        r = api.post(f"{BASE_URL}/api/security/check-url",
                     json={"url": ""}, timeout=15)
        assert r.status_code == 200
        assert r.json()["verdict"] == "warning"


# ============ Report + stats ============
class TestReportAndStats:
    def test_report_and_stats_increments(self, api):
        pre = api.get(f"{BASE_URL}/api/stats", timeout=15)
        assert pre.status_code == 200
        pre_count = int(pre.json().get("reports", 0))

        r = api.post(f"{BASE_URL}/api/security/report",
                     json={"url": "https://TEST_malicious.example",
                           "reason": "TEST_report"}, timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert data["received"] is True
        assert isinstance(data["id"], str) and len(data["id"]) > 0

        post = api.get(f"{BASE_URL}/api/stats", timeout=15)
        assert post.status_code == 200
        post_count = int(post.json().get("reports", 0))
        assert post_count == pre_count + 1
