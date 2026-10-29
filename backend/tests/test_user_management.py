# User management (Kelola Akun) + staff account login/RBAC tests
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
ADMIN = ("admin@plnupdlsemarang.com", "Admin@2026")
STAFF = {
    "pengajaran01@plnupdlsemarang.com": "SaCRYHq9RP", "pengajaran02@plnupdlsemarang.com": "GYT8RkDfzX",
    "pengajaran03@plnupdlsemarang.com": "Mls26Y4nJT", "pengajaran04@plnupdlsemarang.com": "FCyGv8oI2N",
    "pengajaran05@plnupdlsemarang.com": "Oanvs5b1wv", "pengajaran06@plnupdlsemarang.com": "JmDe5gPHjg",
    "pengajaran07@plnupdlsemarang.com": "nSNVKKwlHS", "pengajaran08@plnupdlsemarang.com": "29qAgN9LOC",
    "pengajaran09@plnupdlsemarang.com": "bQd8yRwPCz", "pengajaran10@plnupdlsemarang.com": "FQcEXdOfAP",
    "umum01@plnupdlsemarang.com": "VY5U4d9b9T", "umum02@plnupdlsemarang.com": "KvRMcCkbiW",
    "umum03@plnupdlsemarang.com": "tFYQeWk970",
}


def login(email, pw):
    return requests.post(f"{API}/auth/login", json={"email": email, "password": pw})


def H(t):
    return {"Authorization": f"Bearer {t}"}


@pytest.fixture(scope="module")
def admin_token():
    r = login(*ADMIN)
    assert r.status_code == 200, r.text
    return r.json()["token"]


@pytest.fixture(scope="module")
def admin_id(admin_token):
    return requests.get(f"{API}/auth/me", headers=H(admin_token)).json()["id"]


@pytest.fixture(scope="module")
def staff_token():
    return login("pengajaran01@plnupdlsemarang.com", STAFF["pengajaran01@plnupdlsemarang.com"]).json()["token"]


@pytest.fixture(scope="module", autouse=True)
def cleanup(admin_token):
    yield
    for u in requests.get(f"{API}/users", headers=H(admin_token)).json():
        if u["email"].startswith("test_") or u["name"].startswith("TEST_"):
            requests.delete(f"{API}/users/{u['id']}", headers=H(admin_token))


def make_user(admin_token, suffix, role="umum"):
    r = requests.post(f"{API}/users", headers=H(admin_token),
                      json={"email": f"test_{suffix}@plnupdlsemarang.com", "name": f"TEST_{suffix}", "role": role})
    assert r.status_code == 200, r.text
    return r.json()


# --- staff logins
@pytest.mark.parametrize("email", list(STAFF))
def test_staff_login(email):
    r = login(email, STAFF[email])
    assert r.status_code == 200, r.text
    u = r.json()["user"]
    assert u["role"] == ("pengajaran" if email.startswith("pengajaran") else "umum")
    assert u["email"] == email


# --- RBAC for non-admin
@pytest.mark.parametrize("email", ["pengajaran01@plnupdlsemarang.com", "umum01@plnupdlsemarang.com"])
def test_non_admin_forbidden_on_users(email, admin_id):
    t = login(email, STAFF[email]).json()["token"]
    assert requests.get(f"{API}/users", headers=H(t)).status_code == 403
    assert requests.post(f"{API}/users", headers=H(t), json={"email": "test_x@plnupdlsemarang.com", "name": "TEST_x", "role": "umum"}).status_code == 403
    assert requests.put(f"{API}/users/{admin_id}", headers=H(t), json={"name": "x", "role": "admin", "active": True}).status_code == 403
    assert requests.delete(f"{API}/users/{admin_id}", headers=H(t)).status_code == 403
    assert requests.post(f"{API}/users/{admin_id}/reset-password", headers=H(t)).status_code == 403


def test_non_admin_can_use_other_endpoints(staff_token):
    for path in ["/trainings", "/dashboard/stats", "/auth/me"]:
        r = requests.get(f"{API}{path}", headers=H(staff_token))
        assert r.status_code == 200, f"{path}: {r.status_code} {r.text[:200]}"


def test_admin_list_users(admin_token):
    r = requests.get(f"{API}/users", headers=H(admin_token))
    assert r.status_code == 200
    data = r.json()
    emails = {u["email"] for u in data}
    assert set(STAFF) <= emails and ADMIN[0] in emails
    assert len([u for u in data if not u["email"].startswith("test_")]) == 14
    assert all("password_hash" not in u and "_id" not in u for u in data)


def test_create_duplicate_invalid(admin_token):
    u = make_user(admin_token, "create", "pengajaran")
    assert u["role"] == "pengajaran" and len(u["password"]) == 10
    assert login(u["email"], u["password"]).status_code == 200
    r = requests.post(f"{API}/users", headers=H(admin_token), json={"email": u["email"].upper(), "name": "TEST_dup", "role": "umum"})
    assert r.status_code == 400
    r = requests.post(f"{API}/users", headers=H(admin_token), json={"email": "test_badrole@plnupdlsemarang.com", "name": "TEST_bad", "role": "superuser"})
    assert r.status_code == 400
    r = requests.post(f"{API}/users", headers=H(admin_token), json={"email": "test_noname@plnupdlsemarang.com", "name": "  ", "role": "umum"})
    assert r.status_code == 400
    r = requests.post(f"{API}/users", headers=H(admin_token), json={"email": "notanemail", "name": "TEST_e", "role": "umum"})
    assert r.status_code in (400, 422)


def test_edit_name_role(admin_token):
    u = make_user(admin_token, "edit")
    r = requests.put(f"{API}/users/{u['id']}", headers=H(admin_token), json={"name": "TEST_edited", "role": "pengajaran", "active": True})
    assert r.status_code == 200 and r.json()["name"] == "TEST_edited"
    row = [x for x in requests.get(f"{API}/users", headers=H(admin_token)).json() if x["id"] == u["id"]][0]
    assert row["name"] == "TEST_edited" and row["role"] == "pengajaran"
    assert login(u["email"], u["password"]).json()["user"]["role"] == "pengajaran"


def test_deactivate_reactivate(admin_token):
    u = make_user(admin_token, "deact")
    tok = login(u["email"], u["password"]).json()["token"]
    assert requests.get(f"{API}/auth/me", headers=H(tok)).status_code == 200
    r = requests.put(f"{API}/users/{u['id']}", headers=H(admin_token), json={"name": u["name"], "role": "umum", "active": False})
    assert r.status_code == 200 and r.json()["active"] is False
    assert login(u["email"], u["password"]).status_code == 403
    assert requests.get(f"{API}/auth/me", headers=H(tok)).status_code == 401
    r = requests.put(f"{API}/users/{u['id']}", headers=H(admin_token), json={"name": u["name"], "role": "umum", "active": True})
    assert r.status_code == 200
    r = login(u["email"], u["password"])
    assert r.status_code == 200
    assert requests.get(f"{API}/auth/me", headers=H(r.json()["token"])).status_code == 200


def test_reset_password(admin_token):
    u = make_user(admin_token, "reset")
    tok = login(u["email"], u["password"]).json()["token"]
    r = requests.post(f"{API}/users/{u['id']}/reset-password", headers=H(admin_token))
    assert r.status_code == 200
    newpw = r.json()["password"]
    assert newpw != u["password"]
    assert login(u["email"], u["password"]).status_code == 401
    assert login(u["email"], newpw).status_code == 200
    assert requests.get(f"{API}/auth/me", headers=H(tok)).status_code == 401


def test_delete_user(admin_token):
    u = make_user(admin_token, "del")
    tok = login(u["email"], u["password"]).json()["token"]
    assert requests.delete(f"{API}/users/{u['id']}", headers=H(admin_token)).status_code == 200
    assert login(u["email"], u["password"]).status_code == 401
    assert requests.get(f"{API}/auth/me", headers=H(tok)).status_code == 401
    assert requests.delete(f"{API}/users/{u['id']}", headers=H(admin_token)).status_code == 404
    assert requests.delete(f"{API}/users/badid", headers=H(admin_token)).status_code == 404


def test_admin_self_protection(admin_token, admin_id):
    r = requests.put(f"{API}/users/{admin_id}", headers=H(admin_token), json={"name": "Admin", "role": "admin", "active": False})
    assert r.status_code == 400
    r = requests.put(f"{API}/users/{admin_id}", headers=H(admin_token), json={"name": "Admin", "role": "umum", "active": True})
    assert r.status_code == 400
    assert requests.delete(f"{API}/users/{admin_id}", headers=H(admin_token)).status_code == 400
    me = requests.get(f"{API}/auth/me", headers=H(admin_token)).json()
    assert me["role"] == "admin"


def test_bcrypt_hash_format():
    import json
    import pathlib
    d = json.loads((pathlib.Path(__file__).parent.parent / "users_seed.json").read_text())
    assert len(d) == 13 and all(u["password_hash"].startswith("$2b$") for u in d)
