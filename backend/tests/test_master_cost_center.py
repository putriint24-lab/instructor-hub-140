# Master Kode Cost Center: list/seed, create/update validation, honor export names, old-count
import io
import os
import pytest
import requests
import openpyxl
from pymongo import MongoClient
from bson import ObjectId

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
STAFF = {"email": "umum02@plnupdlsemarang.com", "password": "KvRMcCkbiW"}

EXPECTED = {"IKP-KKJ": 2, "Bidang PMP": 6, "Bidang EA2": 6, "Bidang P&K": 6, "Bidang OEA1": 5,
            "Bidang OEA2": 4, "Bidang OEA3": 4, "Bidang EA1": 6, "Bidang SA": 5}


def _mongo():
    env = {}
    for line in open("/app/backend/.env"):
        if "=" in line:
            k, v = line.strip().split("=", 1)
            env[k] = v.strip('"')
    return MongoClient(env["MONGO_URL"])[env["DB_NAME"]]


@pytest.fixture(scope="module")
def client():
    s = requests.Session()
    r = s.post(f"{API}/auth/login", json=STAFF)
    if r.status_code != 200:
        pytest.skip("staff login failed")
    s.headers.update({"Authorization": f"Bearer {r.json()['token']}"})
    yield s
    db = _mongo()
    db.master_cost_center.delete_many({"kode": {"$in": ["TEST999", "TEST998", "TESTDUP"]}})
    db.trainings.delete_many({"nm_judul": "TEST_CC_Export"})


def _find(client, kode, grup=None):
    for c in client.get(f"{API}/master/cost-center").json():
        if c["kode"] == kode and (grup is None or c["grup"] == grup):
            return c
    return None


def test_unauth_list_rejected():
    assert requests.get(f"{API}/master/cost-center").status_code in (401, 403)


def test_list_seeded(client):
    r = client.get(f"{API}/master/cost-center")
    assert r.status_code == 200
    data = [c for c in r.json() if not c["kode"].startswith("TEST")]
    assert len(data) == 44
    counts = {}
    for c in data:
        counts[c["grup"]] = counts.get(c["grup"], 0) + 1
        assert "_id" not in c and isinstance(c["id"], str)
    assert counts == EXPECTED
    ikp = [c["kode"] for c in data if c["grup"] == "IKP-KKJ"]
    assert ikp == ["82201330", "82201332"]
    inactive = [c["kode"] for c in data if not c["aktif"]]
    assert inactive == ["82200115"]
    assert next(c for c in data if c["kode"] == "82200115")["grup"] == "Bidang PMP"


def test_create_validation(client):
    assert client.post(f"{API}/master/cost-center", json={"kode": "TEST998", "nama": "x", "grup": "Bidang XYZ"}).status_code == 400
    assert client.post(f"{API}/master/cost-center", json={"kode": "  ", "nama": "x", "grup": "Bidang OEA2"}).status_code == 400
    assert client.post(f"{API}/master/cost-center", json={"kode": "TEST998", "nama": " ", "grup": "Bidang OEA2"}).status_code == 400


def test_create_update_duplicate(client):
    r = client.post(f"{API}/master/cost-center", json={"kode": " TEST999 ", "nama": "TEST Kode Baru", "grup": "Bidang OEA2", "aktif": True})
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["kode"] == "TEST999" and d["nama"] == "TEST Kode Baru" and d["aktif"] is True and d["urutan"] == 4
    got = _find(client, "TEST999", "Bidang OEA2")
    assert got and got["id"] == d["id"]
    # duplicate same grup
    dup = client.post(f"{API}/master/cost-center", json={"kode": "TEST999", "nama": "dup", "grup": "Bidang OEA2"})
    assert dup.status_code == 400 and "sudah ada" in dup.json()["detail"]
    # rename + disable
    u = client.put(f"{API}/master/cost-center/{d['id']}", json={"kode": "TEST999", "nama": "TEST Kode Renamed", "grup": "Bidang OEA2", "aktif": False})
    assert u.status_code == 200 and u.json()["nama"] == "TEST Kode Renamed" and u.json()["aktif"] is False
    got = _find(client, "TEST999", "Bidang OEA2")
    assert got["nama"] == "TEST Kode Renamed" and got["aktif"] is False
    u = client.put(f"{API}/master/cost-center/{d['id']}", json={"kode": "TEST999", "nama": "TEST Kode Renamed", "grup": "Bidang OEA2", "aktif": True})
    assert u.json()["aktif"] is True


def test_update_404_and_invalid_id(client):
    r = client.put(f"{API}/master/cost-center/{ObjectId()}", json={"kode": "TEST997", "nama": "x", "grup": "Bidang OEA2"})
    assert r.status_code == 404
    r2 = client.put(f"{API}/master/cost-center/not-an-id", json={"kode": "TEST997", "nama": "x", "grup": "Bidang OEA2"})
    print("invalid id status", r2.status_code)
    assert r2.status_code in (400, 404), f"invalid id returned {r2.status_code}"


def test_old_count(client):
    r = client.get(f"{API}/cost-center/old-count")
    assert r.status_code == 200 and isinstance(r.json()["count"], int)


def test_honor_export_uses_master_name(client):
    t = client.post(f"{API}/trainings", json={"kode_judul": "TEST_K1", "nm_judul": "TEST_CC_Export", "jenis_diklat": "ACADEMY",
                                               "metode": "Online", "tgl_mulai": "2026-12-01", "tgl_selesai": "2026-12-02",
                                               "sumber_anggaran": "Bidang OEA2", "pemberi_penugasan": "Bidang OEA2",
                                               "kode_cost_center": "TEST999"})
    assert t.status_code in (200, 201), t.text
    tid = t.json()["id"]
    try:
        r = client.post(f"{API}/honorarium/export", json={"ids": [tid]})
        assert r.status_code == 200
        ws = openpyxl.load_workbook(io.BytesIO(r.content)).active
        cells = [str(c.value) for row in ws.iter_rows() for c in row if c.value is not None]
        assert "Nama Cost Center" in cells
        assert "TEST Kode Renamed" in cells
    finally:
        client.delete(f"{API}/trainings/{tid}")
