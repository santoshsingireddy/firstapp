"""Backend tests for iteration 3 — JWT auth + per-account data isolation.

Covers:
- POST /api/auth/register  (happy path, duplicate email, short password)
- POST /api/auth/login     (happy path, wrong password, unknown email)
- GET  /api/auth/me        (no token, bad token, valid token)
- Authorization gate on /api/sync/push, /api/sync/pull, /api/push/{subscribe,unsubscribe,test}
- Data isolation between two users (A pushes, B must not see A's data)
- Regression: /api/push/public-key still public (no auth required)
"""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ["EXPO_PUBLIC_BACKEND_URL"].rstrip("/") if "EXPO_PUBLIC_BACKEND_URL" in os.environ else \
           "https://sravs-companion.preview.emergentagent.com"

TIMEOUT = 30


def _rand_email(tag: str = "user") -> str:
    return f"TEST_{tag}_{uuid.uuid4().hex[:10]}@example.com"


@pytest.fixture(scope="module")
def s():
    sess = requests.Session()
    sess.headers.update({"Content-Type": "application/json"})
    return sess


# ---------------- Auth: register ----------------
class TestAuthRegister:
    def test_register_success(self, s):
        email = _rand_email("reg")
        r = s.post(f"{BASE_URL}/api/auth/register", json={"email": email, "password": "softpetals123", "name": "Sravs A"}, timeout=TIMEOUT)
        assert r.status_code == 200, r.text
        body = r.json()
        assert "access_token" in body and isinstance(body["access_token"], str) and len(body["access_token"]) > 20
        assert body.get("token_type") == "bearer"
        u = body.get("user") or {}
        assert u.get("email") == email.lower()
        assert u.get("name") == "Sravs A"
        assert "id" in u and "created_at" in u
        # password_hash must not leak
        assert "password_hash" not in u

    def test_register_duplicate_email(self, s):
        email = _rand_email("dup")
        r1 = s.post(f"{BASE_URL}/api/auth/register", json={"email": email, "password": "softpetals123"}, timeout=TIMEOUT)
        assert r1.status_code == 200
        r2 = s.post(f"{BASE_URL}/api/auth/register", json={"email": email, "password": "softpetals123"}, timeout=TIMEOUT)
        assert r2.status_code == 400
        assert "already" in r2.json().get("detail", "").lower()

    def test_register_short_password(self, s):
        r = s.post(f"{BASE_URL}/api/auth/register", json={"email": _rand_email("short"), "password": "short"}, timeout=TIMEOUT)
        assert r.status_code == 400
        assert "8" in r.json().get("detail", "")

    def test_register_default_name_from_email(self, s):
        email = _rand_email("noname")
        r = s.post(f"{BASE_URL}/api/auth/register", json={"email": email, "password": "softpetals123"}, timeout=TIMEOUT)
        assert r.status_code == 200
        # Default name derived from email local-part
        assert r.json()["user"]["name"] == email.split("@")[0].lower()


# ---------------- Auth: login ----------------
class TestAuthLogin:
    @pytest.fixture(scope="class")
    def creds(self, s):
        email = _rand_email("login")
        pw = "softpetals123"
        r = s.post(f"{BASE_URL}/api/auth/register", json={"email": email, "password": pw, "name": "LoginTest"}, timeout=TIMEOUT)
        assert r.status_code == 200
        return {"email": email, "password": pw}

    def test_login_success(self, s, creds):
        r = s.post(f"{BASE_URL}/api/auth/login", json=creds, timeout=TIMEOUT)
        assert r.status_code == 200, r.text
        body = r.json()
        assert "access_token" in body and len(body["access_token"]) > 20
        assert body["user"]["email"] == creds["email"].lower()

    def test_login_wrong_password(self, s, creds):
        r = s.post(f"{BASE_URL}/api/auth/login", json={"email": creds["email"], "password": "wrongwrongwrong"}, timeout=TIMEOUT)
        assert r.status_code == 401

    def test_login_unknown_email(self, s):
        r = s.post(f"{BASE_URL}/api/auth/login", json={"email": _rand_email("ghost"), "password": "softpetals123"}, timeout=TIMEOUT)
        assert r.status_code == 401


# ---------------- Auth: me ----------------
class TestAuthMe:
    @pytest.fixture(scope="class")
    def token(self, s):
        email = _rand_email("me")
        r = s.post(f"{BASE_URL}/api/auth/register", json={"email": email, "password": "softpetals123", "name": "MeUser"}, timeout=TIMEOUT)
        assert r.status_code == 200
        return r.json()["access_token"]

    def test_me_no_token(self, s):
        r = requests.get(f"{BASE_URL}/api/auth/me", timeout=TIMEOUT)
        assert r.status_code == 401

    def test_me_bad_token(self, s):
        r = requests.get(f"{BASE_URL}/api/auth/me", headers={"Authorization": "Bearer not.a.jwt"}, timeout=TIMEOUT)
        assert r.status_code == 401

    def test_me_valid_token(self, s, token):
        r = requests.get(f"{BASE_URL}/api/auth/me", headers={"Authorization": f"Bearer {token}"}, timeout=TIMEOUT)
        assert r.status_code == 200
        body = r.json()
        assert body.get("email", "").startswith("test_me_") or "test_me_" in body.get("email", "")
        assert body.get("name") == "MeUser"
        assert "id" in body


# ---------------- Authorization gate on data endpoints ----------------
class TestDataAuthGate:
    @pytest.fixture(scope="class")
    def token(self, s):
        r = s.post(f"{BASE_URL}/api/auth/register",
                   json={"email": _rand_email("gate"), "password": "softpetals123"}, timeout=TIMEOUT)
        assert r.status_code == 200
        return r.json()["access_token"]

    def test_sync_push_requires_auth(self, s):
        r = requests.post(f"{BASE_URL}/api/sync/push", json={"data": {"x": 1}}, timeout=TIMEOUT)
        assert r.status_code == 401

    def test_sync_pull_requires_auth(self, s):
        r = requests.get(f"{BASE_URL}/api/sync/pull", timeout=TIMEOUT)
        assert r.status_code == 401

    def test_push_subscribe_requires_auth(self, s):
        r = requests.post(f"{BASE_URL}/api/push/subscribe",
                          json={"endpoint": "https://x.example/z", "keys": {"p256dh": "a", "auth": "b"}}, timeout=TIMEOUT)
        assert r.status_code == 401

    def test_push_unsubscribe_requires_auth(self, s):
        r = requests.post(f"{BASE_URL}/api/push/unsubscribe", json={"endpoint": "https://x.example/z"}, timeout=TIMEOUT)
        assert r.status_code == 401

    def test_push_test_requires_auth(self, s):
        r = requests.post(f"{BASE_URL}/api/push/test", json={}, timeout=TIMEOUT)
        assert r.status_code == 401

    def test_sync_push_with_token(self, s, token):
        hdrs = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
        r = requests.post(f"{BASE_URL}/api/sync/push", json={"data": {"hello": "auth"}}, headers=hdrs, timeout=TIMEOUT)
        assert r.status_code == 200
        assert r.json().get("ok") is True
        assert "updated_at" in r.json()

    def test_sync_pull_new_user_returns_null(self, s):
        # Fresh user with never-pushed snapshot
        r_reg = s.post(f"{BASE_URL}/api/auth/register",
                       json={"email": _rand_email("empty"), "password": "softpetals123"}, timeout=TIMEOUT)
        tok = r_reg.json()["access_token"]
        r = requests.get(f"{BASE_URL}/api/sync/pull", headers={"Authorization": f"Bearer {tok}"}, timeout=TIMEOUT)
        assert r.status_code == 200
        assert r.json().get("data") is None

    def test_push_public_key_no_auth(self, s):
        r = requests.get(f"{BASE_URL}/api/push/public-key", timeout=TIMEOUT)
        assert r.status_code == 200
        assert "public_key" in r.json() and len(r.json()["public_key"]) > 50


# ---------------- Data isolation between two users ----------------
class TestDataIsolation:
    def test_user_a_data_hidden_from_user_b(self, s):
        # Register user A
        email_a = _rand_email("iso_a")
        r_a = s.post(f"{BASE_URL}/api/auth/register",
                     json={"email": email_a, "password": "softpetals123", "name": "UserA"}, timeout=TIMEOUT)
        assert r_a.status_code == 200
        tok_a = r_a.json()["access_token"]

        # Register user B
        email_b = _rand_email("iso_b")
        r_b = s.post(f"{BASE_URL}/api/auth/register",
                     json={"email": email_b, "password": "softpetals123", "name": "UserB"}, timeout=TIMEOUT)
        assert r_b.status_code == 200
        tok_b = r_b.json()["access_token"]

        # A pushes distinctive payload
        secret = f"ONLY_A_KNOWS_{uuid.uuid4().hex}"
        payload_a = {"journal": [{"id": "TEST_a1", "note": secret}]}
        r_push = requests.post(f"{BASE_URL}/api/sync/push", json={"data": payload_a},
                               headers={"Authorization": f"Bearer {tok_a}"}, timeout=TIMEOUT)
        assert r_push.status_code == 200

        # A pulls own data — should see it
        r_pa = requests.get(f"{BASE_URL}/api/sync/pull",
                            headers={"Authorization": f"Bearer {tok_a}"}, timeout=TIMEOUT)
        assert r_pa.status_code == 200
        body_a = r_pa.json()
        assert body_a.get("data") == payload_a
        assert secret in str(body_a)

        # B pulls — must NOT see A's payload (data is null for new user)
        r_pb = requests.get(f"{BASE_URL}/api/sync/pull",
                            headers={"Authorization": f"Bearer {tok_b}"}, timeout=TIMEOUT)
        assert r_pb.status_code == 200
        body_b = r_pb.json()
        assert body_b.get("data") is None, f"Data leak! B saw: {body_b}"
        assert secret not in str(body_b)
