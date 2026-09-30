"""Tests for Honor Payment per Instruktur feature.

Each training now requires N kode_transaksi + status_bayar entries (one per instruktur)
plus a single PIC to move honor_status -> Selesai.
"""
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
ADMIN_EMAIL = "admin@plnupdlsemarang.com"
ADMIN_PASSWORD = "Admin@2026"

STATUS_OPTS = ["Dibayar Penuh", "Dibayar Sebagian", "Tidak Dibayar", "Ditunda"]


@pytest.fixture(scope="module")
def auth():
    r = requests.post(f"{BASE_URL}/api/auth/login",
                      json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=15)
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


def _make_training(auth, n_instr=2, tag="HP2"):
    payload = {
        "kd_pembelajaran": f"TEST_{tag}",
        "kode_judul": "TEST_JD",
        "nm_judul": f"TEST_ Honor per-instr ({n_instr})",
        "jenis_diklat": "",
        "tgl_mulai": "2026-02-01",
        "tgl_selesai": "2026-02-03",
        "jp": 16,
        "metode": "DL",
        "status": "Terjadwal",
        "honor_status": "Belum Diproses",
        "instruktur": [
            {"nama": f"TEST_INS_{i}", "nip": f"N{i}", "jam_mengajar": 4}
            for i in range(n_instr)
        ],
    }
    r = requests.post(f"{BASE_URL}/api/trainings", json=payload, headers=auth, timeout=15)
    assert r.status_code == 200, r.text
    return r.json()


@pytest.fixture()
def t2(auth):
    """A training with 2 instructors."""
    t = _make_training(auth, n_instr=2, tag="HP2")
    yield t
    requests.post(f"{BASE_URL}/api/trainings/bulk-delete",
                  json={"ids": [t["id"]]}, headers=auth, timeout=15)


@pytest.fixture()
def t3(auth):
    t = _make_training(auth, n_instr=3, tag="HP3")
    yield t
    requests.post(f"{BASE_URL}/api/trainings/bulk-delete",
                  json={"ids": [t["id"]]}, headers=auth, timeout=15)


# ---- validation tests

def test_training_created_with_2_instr(t2):
    assert len(t2["instruktur"]) == 2
    assert t2["honor_status"] == "Belum Diproses"


def test_process_empty_pic_400(auth, t2):
    body = {
        "pic_pembuat_honor": "   ",
        "pembayaran": [
            {"nama": t2["instruktur"][0]["nama"], "kode_transaksi": "TRX1", "status_bayar": "Dibayar Penuh"},
            {"nama": t2["instruktur"][1]["nama"], "kode_transaksi": "TRX2", "status_bayar": "Dibayar Penuh"},
        ],
    }
    r = requests.post(f"{BASE_URL}/api/trainings/{t2['id']}/honor/process",
                      json=body, headers=auth, timeout=15)
    assert r.status_code == 400
    assert "PIC" in r.json().get("detail", "")


def test_process_mismatch_count_400(auth, t2):
    body = {
        "pic_pembuat_honor": "Admin",
        "pembayaran": [
            {"nama": t2["instruktur"][0]["nama"], "kode_transaksi": "TRX1", "status_bayar": "Dibayar Penuh"},
        ],
    }
    r = requests.post(f"{BASE_URL}/api/trainings/{t2['id']}/honor/process",
                      json=body, headers=auth, timeout=15)
    assert r.status_code == 400
    assert "2" in r.json().get("detail", "")


def test_process_empty_kode_400(auth, t2):
    body = {
        "pic_pembuat_honor": "Admin",
        "pembayaran": [
            {"nama": t2["instruktur"][0]["nama"], "kode_transaksi": "TRX1", "status_bayar": "Dibayar Penuh"},
            {"nama": t2["instruktur"][1]["nama"], "kode_transaksi": "  ", "status_bayar": "Dibayar Sebagian"},
        ],
    }
    r = requests.post(f"{BASE_URL}/api/trainings/{t2['id']}/honor/process",
                      json=body, headers=auth, timeout=15)
    assert r.status_code == 400
    assert "Kode Transaksi" in r.json().get("detail", "")


def test_process_invalid_status_400(auth, t2):
    body = {
        "pic_pembuat_honor": "Admin",
        "pembayaran": [
            {"nama": t2["instruktur"][0]["nama"], "kode_transaksi": "TRX1", "status_bayar": "INVALID"},
            {"nama": t2["instruktur"][1]["nama"], "kode_transaksi": "TRX2", "status_bayar": "Dibayar Penuh"},
        ],
    }
    r = requests.post(f"{BASE_URL}/api/trainings/{t2['id']}/honor/process",
                      json=body, headers=auth, timeout=15)
    assert r.status_code == 400


# ---- happy path

def test_process_success_2_instr_persists(auth, t2):
    tid = t2["id"]
    nA = t2["instruktur"][0]["nama"]
    nB = t2["instruktur"][1]["nama"]
    body = {
        "pic_pembuat_honor": "Admin TEST",
        "pembayaran": [
            {"nama": nA, "kode_transaksi": "TRX-A", "status_bayar": "Dibayar Penuh"},
            {"nama": nB, "kode_transaksi": "TRX-B", "status_bayar": "Dibayar Sebagian"},
        ],
    }
    r = requests.post(f"{BASE_URL}/api/trainings/{tid}/honor/process",
                      json=body, headers=auth, timeout=15)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["honor_status"] == "Selesai"
    assert d["pic_pembuat_honor"] == "Admin TEST"
    assert d["honor_processed_at"]
    assert len(d["honor_pembayaran"]) == 2
    pay_map = {p["nama"]: p for p in d["honor_pembayaran"]}
    assert pay_map[nA]["kode_transaksi"] == "TRX-A"
    assert pay_map[nA]["status_bayar"] == "Dibayar Penuh"
    assert pay_map[nB]["kode_transaksi"] == "TRX-B"
    assert pay_map[nB]["status_bayar"] == "Dibayar Sebagian"

    # GET verify persistence
    r2 = requests.get(f"{BASE_URL}/api/trainings", headers=auth, timeout=15)
    t = next(x for x in r2.json() if x["id"] == tid)
    assert t["honor_status"] == "Selesai"
    assert len(t["honor_pembayaran"]) == 2
    assert {p["kode_transaksi"] for p in t["honor_pembayaran"]} == {"TRX-A", "TRX-B"}

    # honor-history
    h = requests.get(f"{BASE_URL}/api/trainings/{tid}/honor-history",
                     headers=auth, timeout=15)
    assert h.status_code == 200
    entries = h.json()
    catatans = " ".join(e.get("catatan", "") or "" for e in entries)
    assert "Admin TEST" in catatans
    assert "TRX-A" in catatans and "TRX-B" in catatans
    assert "Dibayar Penuh" in catatans and "Dibayar Sebagian" in catatans


def test_process_3_instr_requires_3(auth, t3):
    tid = t3["id"]
    # try 2 -> 400
    body_bad = {
        "pic_pembuat_honor": "Admin",
        "pembayaran": [
            {"nama": t3["instruktur"][0]["nama"], "kode_transaksi": "T1", "status_bayar": "Dibayar Penuh"},
            {"nama": t3["instruktur"][1]["nama"], "kode_transaksi": "T2", "status_bayar": "Dibayar Penuh"},
        ],
    }
    r = requests.post(f"{BASE_URL}/api/trainings/{tid}/honor/process",
                      json=body_bad, headers=auth, timeout=15)
    assert r.status_code == 400

    # correct 3 -> ok, all 4 status opts allowed
    body_ok = {
        "pic_pembuat_honor": "Admin",
        "pembayaran": [
            {"nama": t3["instruktur"][0]["nama"], "kode_transaksi": "T1", "status_bayar": "Dibayar Penuh"},
            {"nama": t3["instruktur"][1]["nama"], "kode_transaksi": "T2", "status_bayar": "Tidak Dibayar"},
            {"nama": t3["instruktur"][2]["nama"], "kode_transaksi": "T3", "status_bayar": "Ditunda"},
        ],
    }
    r = requests.post(f"{BASE_URL}/api/trainings/{tid}/honor/process",
                      json=body_ok, headers=auth, timeout=15)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["honor_status"] == "Selesai"
    statuses = {p["status_bayar"] for p in d["honor_pembayaran"]}
    assert statuses == {"Dibayar Penuh", "Tidak Dibayar", "Ditunda"}
