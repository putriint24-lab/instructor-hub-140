"""Backend API tests for Rendiklat"""
import os
import pytest
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://instructor-hub-140.preview.emergentagent.com').rstrip('/')
ADMIN_EMAIL = "admin@plnupdlsemarang.com"
ADMIN_PASSWORD = "Admin@2026"


@pytest.fixture(scope="session")
def token():
    r = requests.post(f"{BASE_URL}/api/auth/login",
                      json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=15)
    assert r.status_code == 200, r.text
    data = r.json()
    assert "token" in data and data["user"]["email"] == ADMIN_EMAIL
    return data["token"]


@pytest.fixture(scope="session")
def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}


# ---------- Auth ----------
def test_login_invalid():
    r = requests.post(f"{BASE_URL}/api/auth/login",
                      json={"email": ADMIN_EMAIL, "password": "wrong"}, timeout=15)
    assert r.status_code == 401


def test_me(auth_headers):
    r = requests.get(f"{BASE_URL}/api/auth/me", headers=auth_headers, timeout=15)
    assert r.status_code == 200
    assert r.json()["email"] == ADMIN_EMAIL


def test_me_unauth():
    r = requests.get(f"{BASE_URL}/api/auth/me", timeout=15)
    assert r.status_code == 401


# ---------- Trainings ----------
def test_list_trainings_seeded(auth_headers):
    r = requests.get(f"{BASE_URL}/api/trainings", headers=auth_headers, timeout=20)
    assert r.status_code == 200
    data = r.json()
    assert isinstance(data, list) and len(data) >= 30, f"expected >=30 seeded, got {len(data)}"
    # each has instructors list
    assert any(len(t.get("instruktur", [])) > 0 for t in data)


def test_dashboard_stats(auth_headers):
    r = requests.get(f"{BASE_URL}/api/dashboard/stats", headers=auth_headers, timeout=20)
    assert r.status_code == 200
    d = r.json()
    for k in ["total_kelas", "total_jp", "total_peserta", "total_instruktur", "total_jam_mengajar", "by_jenis", "by_status"]:
        assert k in d
    assert d["total_kelas"] >= 30
    assert d["total_jp"] > 0


def test_filter_jenis(auth_headers):
    r = requests.get(f"{BASE_URL}/api/trainings?jenis=ACADEMY", headers=auth_headers, timeout=20)
    assert r.status_code == 200
    for t in r.json():
        assert t["jenis_diklat"] == "ACADEMY"


def test_search_query(auth_headers):
    # first fetch one training and search by part of its name
    r = requests.get(f"{BASE_URL}/api/trainings", headers=auth_headers, timeout=20).json()
    if not r:
        pytest.skip("no trainings")
    sample = r[0]["nm_judul"][:5]
    r2 = requests.get(f"{BASE_URL}/api/trainings", params={"q": sample}, headers=auth_headers, timeout=20)
    assert r2.status_code == 200
    assert len(r2.json()) >= 1


# ---------- CRUD ----------
def _payload(instructors=None):
    return {
        "kode_judul": "TEST_KODE_01",
        "nm_judul": "TEST_ Judul Pembelajaran",
        "jenis_diklat": "ACADEMY",
        "metode": "SL",
        "tgl_mulai": "2026-02-01",
        "tgl_selesai": "2026-02-05",
        "angkatan": 1,
        "jumlah_peserta": 20,
        "ruang": "R-1",
        "jp": 40,
        "status": "Terjadwal",
        "instruktur": instructors if instructors is not None else [
            {"nama": "TEST Instr 1", "nip": "111", "no_hp": "0812", "jam_mengajar": 10},
            {"nama": "TEST Instr 2", "nip": "222", "no_hp": "0813", "jam_mengajar": 15},
        ],
    }


@pytest.fixture
def created_id(auth_headers):
    r = requests.post(f"{BASE_URL}/api/trainings", json=_payload(), headers=auth_headers, timeout=20)
    assert r.status_code == 200, r.text
    tid = r.json()["id"]
    yield tid
    requests.delete(f"{BASE_URL}/api/trainings/{tid}", headers=auth_headers, timeout=15)


def test_create_and_get(auth_headers, created_id):
    r = requests.get(f"{BASE_URL}/api/trainings/{created_id}", headers=auth_headers, timeout=15)
    assert r.status_code == 200
    d = r.json()
    assert d["nm_judul"] == "TEST_ Judul Pembelajaran"
    assert len(d["instruktur"]) == 2
    assert d["instruktur"][0]["jam_mengajar"] == 10


def test_update(auth_headers, created_id):
    p = _payload()
    p["nm_judul"] = "TEST_ Updated"
    p["instruktur"].append({"nama": "TEST Instr 3", "jam_mengajar": 5})
    r = requests.put(f"{BASE_URL}/api/trainings/{created_id}", json=p, headers=auth_headers, timeout=15)
    assert r.status_code == 200
    assert r.json()["nm_judul"] == "TEST_ Updated"
    # verify persisted
    r2 = requests.get(f"{BASE_URL}/api/trainings/{created_id}", headers=auth_headers, timeout=15)
    assert len(r2.json()["instruktur"]) == 3


def test_max_10_instructors(auth_headers):
    instr = [{"nama": f"I{i}", "jam_mengajar": 1} for i in range(11)]
    r = requests.post(f"{BASE_URL}/api/trainings", json=_payload(instructors=instr), headers=auth_headers, timeout=15)
    assert r.status_code == 400
    assert "10" in r.json().get("detail", "")


def test_exactly_10_instructors_ok(auth_headers):
    instr = [{"nama": f"TEST_I{i}", "jam_mengajar": 2} for i in range(10)]
    r = requests.post(f"{BASE_URL}/api/trainings", json=_payload(instructors=instr), headers=auth_headers, timeout=15)
    assert r.status_code == 200
    tid = r.json()["id"]
    assert len(r.json()["instruktur"]) == 10
    requests.delete(f"{BASE_URL}/api/trainings/{tid}", headers=auth_headers, timeout=15)


def test_delete(auth_headers):
    r = requests.post(f"{BASE_URL}/api/trainings", json=_payload(), headers=auth_headers, timeout=15)
    tid = r.json()["id"]
    d = requests.delete(f"{BASE_URL}/api/trainings/{tid}", headers=auth_headers, timeout=15)
    assert d.status_code == 200
    g = requests.get(f"{BASE_URL}/api/trainings/{tid}", headers=auth_headers, timeout=15)
    assert g.status_code == 404
