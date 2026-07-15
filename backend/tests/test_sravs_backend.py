"""
Backend regression tests for SravsOS iteration 2:
- Cloud sync (push/pull)
- Push public-key + subscribe/unsubscribe
- Service worker served by frontend
"""
import os
import uuid
import base64
import requests
import pytest

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL") or "https://sravs-companion.preview.emergentagent.com"
BASE_URL = BASE_URL.rstrip("/")


# ---------- Health ----------
class TestHealth:
    def test_root(self):
        r = requests.get(f"{BASE_URL}/api/", timeout=15)
        assert r.status_code == 200
        assert "message" in r.json()


# ---------- Cloud sync ----------
class TestSync:
    sync_id = "TEST_" + uuid.uuid4().hex[:8]

    def test_push_snapshot(self):
        payload = {
            "sync_id": self.sync_id,
            "data": {"sravsos:tasks": [{"id": "t1", "title": "TEST_from_pytest"}]},
        }
        r = requests.post(f"{BASE_URL}/api/sync/push", json=payload, timeout=15)
        assert r.status_code == 200, r.text
        j = r.json()
        assert j["ok"] is True
        assert "updated_at" in j and j["updated_at"]

    def test_pull_returns_pushed_data(self):
        r = requests.get(f"{BASE_URL}/api/sync/pull", params={"sync_id": self.sync_id}, timeout=15)
        assert r.status_code == 200, r.text
        j = r.json()
        assert j["sync_id"] == self.sync_id
        assert j["data"] is not None
        assert j["data"]["sravsos:tasks"][0]["title"] == "TEST_from_pytest"
        assert j["updated_at"]

    def test_pull_unknown_returns_null_data(self):
        r = requests.get(
            f"{BASE_URL}/api/sync/pull",
            params={"sync_id": "TEST_unknown_" + uuid.uuid4().hex[:6]},
            timeout=15,
        )
        assert r.status_code == 200
        assert r.json()["data"] is None

    def test_pull_rejects_short_id(self):
        r = requests.get(f"{BASE_URL}/api/sync/pull", params={"sync_id": "abc"}, timeout=15)
        assert r.status_code == 400

    def test_push_rejects_short_id(self):
        r = requests.post(
            f"{BASE_URL}/api/sync/push",
            json={"sync_id": "abc", "data": {}},
            timeout=15,
        )
        assert r.status_code == 400

    def test_push_overwrites(self):
        # last-write-wins
        payload = {"sync_id": self.sync_id, "data": {"sravsos:tasks": [{"id": "t2", "title": "TEST_updated"}]}}
        r = requests.post(f"{BASE_URL}/api/sync/push", json=payload, timeout=15)
        assert r.status_code == 200
        r2 = requests.get(f"{BASE_URL}/api/sync/pull", params={"sync_id": self.sync_id}, timeout=15)
        assert r2.json()["data"]["sravsos:tasks"][0]["title"] == "TEST_updated"


# ---------- Push notifications ----------
class TestPush:
    endpoint = f"https://fake.push.local/{uuid.uuid4().hex}"
    # Fake but format-valid keys (URL-safe b64, right lengths)
    keys = {
        "p256dh": base64.urlsafe_b64encode(b"\x04" + b"\x11" * 64).rstrip(b"=").decode(),
        "auth": base64.urlsafe_b64encode(b"\x22" * 16).rstrip(b"=").decode(),
    }

    def test_public_key(self):
        r = requests.get(f"{BASE_URL}/api/push/public-key", timeout=15)
        assert r.status_code == 200
        j = r.json()
        assert isinstance(j.get("public_key"), str) and len(j["public_key"]) > 40

    def test_subscribe(self):
        payload = {
            "endpoint": self.endpoint,
            "keys": self.keys,
            "reminders": {"notifyWater": True, "notifySleep": False},
            "timezone_offset_minutes": -330,
            "user_name": "TEST_Sravs",
            "sync_id": "TEST_sync_" + uuid.uuid4().hex[:6],
        }
        r = requests.post(f"{BASE_URL}/api/push/subscribe", json=payload, timeout=15)
        assert r.status_code == 200, r.text
        assert r.json() == {"ok": True}

    def test_subscribe_idempotent(self):
        payload = {
            "endpoint": self.endpoint,
            "keys": self.keys,
            "reminders": {"notifyWater": True},
        }
        r = requests.post(f"{BASE_URL}/api/push/subscribe", json=payload, timeout=15)
        assert r.status_code == 200

    def test_unsubscribe(self):
        r = requests.post(
            f"{BASE_URL}/api/push/unsubscribe",
            json={"endpoint": self.endpoint},
            timeout=15,
        )
        assert r.status_code == 200
        assert r.json() == {"ok": True}

    def test_test_push_unknown_endpoint_404(self):
        r = requests.post(
            f"{BASE_URL}/api/push/test",
            json={"endpoint": "https://fake.push.local/nonexistent-xyz"},
            timeout=15,
        )
        assert r.status_code == 404


# ---------- Service worker ----------
class TestServiceWorker:
    def test_sw_js_served(self):
        r = requests.get(f"{BASE_URL}/sw.js", timeout=15)
        assert r.status_code == 200
        body = r.text
        assert "showNotification" in body
        assert "push" in body.lower()


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
