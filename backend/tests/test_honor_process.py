"""Tests for Honor Process feature (Belum Diproses -> Selesai)."""
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
ADMIN_EMAIL = "admin@plnupdlsemarang.com"
ADMIN_PASSWORD = "Admin@2026"


@pytest.fixture(scope="module")
def auth():
    r = requests.post(f"{BASE_URL}/api/auth/login",
                      json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=15)
    assert r.status_code == 200
    return {"Authorization": f"Bearer {r.json()['token']}"}


@pytest.fixture()
def test_training(auth):
    """Create a fresh training to test honor process on."""
    payload = {
        "kd_pembelajaran": "TEST_HP_001",
        "kode_judul": "TEST_JD",
        "nm_judul": "TEST_ Honor Process Training",
        "jenis_diklat": "IKP-KKJ",
        "tgl_mulai": "2026-02-01",
        "tgl_selesai": "2026-02-03",
        "jp": 16,
        "metode": "DL",
        "status": "Terjadwal",
        "honor_status": "Belum Diproses",
        "instrukturs": [{"nama": "Test Inst", "nip": "N1", "jam_mengajar": 8}],
    }
    r = requests.post(f"{BASE_URL}/api/trainings", json=payload, headers=auth, timeout=15)
    assert r.status_code == 200, r.text
    t = r.json()
    yield t
    requests.delete(f"{BASE_URL}/api/trainings/{t['id']}", headers=auth, timeout=15)


def test_default_honor_status_belum(test_training):
    assert test_training["honor_status"] == "Belum Diproses"
    assert test_training.get("honor_processed_at") in (None, "")


def test_process_empty_kode_returns_400(auth, test_training):
    r = requests.post(
        f"{BASE_URL}/api/trainings/{test_training['id']}/honor/process",
        json={"kode_transaksi": "", "pic_pembuat_honor": "Somebody"},
        headers=auth, timeout=15,
    )
    assert r.status_code == 400


def test_process_empty_pic_returns_400(auth, test_training):
    r = requests.post(
        f"{BASE_URL}/api/trainings/{test_training['id']}/honor/process",
        json={"kode_transaksi": "TX1", "pic_pembuat_honor": "   "},
        headers=auth, timeout=15,
    )
    assert r.status_code == 400


def test_process_success_sets_selesai_and_persists(auth, test_training):
    tid = test_training["id"]
    r = requests.post(
        f"{BASE_URL}/api/trainings/{tid}/honor/process",
        json={"kode_transaksi": "TX-TEST-123", "pic_pembuat_honor": "Admin Test"},
        headers=auth, timeout=15,
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["honor_status"] == "Selesai"
    assert body["kode_transaksi"] == "TX-TEST-123"
    assert body["pic_pembuat_honor"] == "Admin Test"
    assert body["honor_processed_at"]

    # GET verify
    r2 = requests.get(f"{BASE_URL}/api/trainings", headers=auth, timeout=15)
    t = next(x for x in r2.json() if x["id"] == tid)
    assert t["honor_status"] == "Selesai"
    assert t["kode_transaksi"] == "TX-TEST-123"
    assert t["pic_pembuat_honor"] == "Admin Test"

    # honor history
    h = requests.get(f"{BASE_URL}/api/trainings/{tid}/honor-history", headers=auth, timeout=15)
    assert h.status_code == 200
    entries = h.json()
    assert any("TX-TEST-123" in (e.get("catatan") or "") and "Admin Test" in (e.get("catatan") or "")
               for e in entries)
    assert any(e.get("to_status") == "Selesai" for e in entries)


def test_dashboard_stats_honor_keys(auth):
    r = requests.get(f"{BASE_URL}/api/dashboard/stats", headers=auth, timeout=15)
    assert r.status_code == 200
    d = r.json()
    for k in ("honor_belum", "honor_selesai", "honor_overdue"):
        assert k in d, f"missing {k}"
        assert isinstance(d[k], int)


def test_notifications_excludes_selesai(auth, test_training):
    tid = test_training["id"]
    # process
    requests.post(f"{BASE_URL}/api/trainings/{tid}/honor/process",
                  json={"kode_transaksi": "TX-N", "pic_pembuat_honor": "PIC-N"},
                  headers=auth, timeout=15)
    r = requests.get(f"{BASE_URL}/api/notifications/honor", headers=auth, timeout=15)
    assert r.status_code == 200
    ids = [n["id"] for n in r.json().get("items", [])]
    assert tid not in ids
