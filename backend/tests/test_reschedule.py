# Rekap Peserta Reschedule: CRUD, validation, filters, Excel export
import io
import os
import pytest
import requests
import openpyxl

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"


@pytest.fixture(scope="module")
def client():
    s = requests.Session()
    r = s.post(f"{API}/auth/login", json={"email": "admin@plnupdlsemarang.com", "password": "Admin@2026"})
    if r.status_code != 200:
        pytest.skip("login failed")
    s.headers.update({"Authorization": f"Bearer {r.json()['token']}"})
    created = []
    s.created = created
    yield s
    for rid in created:
        s.delete(f"{API}/reschedule/{rid}")


def payload(**kw):
    p = {"nip": "TEST_9001", "nama_peserta": "TEST_Budi", "unit_asal": "TEST_UnitX", "nm_judul": "TEST_Judul A",
         "semula_mulai": "2026-03-01", "semula_selesai": "2026-03-03",
         "baru_mulai": "2026-04-01", "baru_selesai": "2026-04-03", "alasan": "TEST_sakit"}
    p.update(kw)
    return p


def test_requires_auth():
    assert requests.get(f"{API}/reschedule").status_code in (401, 403)


def test_create_and_list(client):
    r = client.post(f"{API}/reschedule", json=payload())
    assert r.status_code == 200, r.text
    d = r.json()
    assert "_id" not in d and isinstance(d["id"], str)
    assert d["nama_peserta"] == "TEST_Budi" and d["baru_mulai"] == "2026-04-01"
    client.created.append(d["id"])
    lst = client.get(f"{API}/reschedule", params={"year": 2026}).json()
    assert any(x["id"] == d["id"] for x in lst)


@pytest.mark.parametrize("over", [{"nip": " "}, {"nama_peserta": ""}, {"nm_judul": ""}, {"semula_mulai": ""},
                                   {"baru_selesai": ""}, {"baru_selesai": "2026-03-20"},
                                   {"semula_selesai": "2026-02-01"}])
def test_validation(client, over):
    r = client.post(f"{API}/reschedule", json=payload(**over))
    assert r.status_code == 400, r.text
    assert isinstance(r.json()["detail"], str)


def test_missing_field_422(client):
    p = payload(); p.pop("nip")
    assert client.post(f"{API}/reschedule", json=p).status_code == 422


def test_update(client):
    rid = client.post(f"{API}/reschedule", json=payload(nama_peserta="TEST_Upd")).json()["id"]
    client.created.append(rid)
    r = client.put(f"{API}/reschedule/{rid}", json=payload(nama_peserta="TEST_Upd2", alasan="TEST_dinas"))
    assert r.status_code == 200 and r.json()["nama_peserta"] == "TEST_Upd2"
    lst = client.get(f"{API}/reschedule", params={"q": "TEST_Upd2"}).json()
    assert len(lst) == 1 and lst[0]["alasan"] == "TEST_dinas"


def test_update_bad_validation(client):
    rid = client.created[0]
    assert client.put(f"{API}/reschedule/{rid}", json=payload(baru_selesai="2026-01-01")).status_code == 400


def test_update_not_found(client):
    r = client.put(f"{API}/reschedule/000000000000000000000000", json=payload())
    assert r.status_code == 404


def test_invalid_objectid(client):
    r = client.put(f"{API}/reschedule/not-an-id", json=payload())
    print("PUT invalid id ->", r.status_code)
    r2 = client.delete(f"{API}/reschedule/not-an-id")
    print("DELETE invalid id ->", r2.status_code)
    assert r.status_code in (400, 404) and r2.status_code in (400, 404)


def test_search(client):
    for q in ["TEST_9001", "test_budi", "TEST_Judul A", "TEST_UnitX"]:
        lst = client.get(f"{API}/reschedule", params={"q": q}).json()
        assert any(x["nama_peserta"] == "TEST_Budi" for x in lst), q
    assert client.get(f"{API}/reschedule", params={"q": "zzz_nomatch_zzz"}).json() == []


def test_year_filter(client):
    rid = client.post(f"{API}/reschedule", json=payload(nama_peserta="TEST_Y25", semula_mulai="2025-12-01",
                      semula_selesai="2025-12-02", baru_mulai="2025-12-10", baru_selesai="2025-12-11")).json()["id"]
    client.created.append(rid)
    ids26 = [x["id"] for x in client.get(f"{API}/reschedule", params={"year": 2026}).json()]
    ids25 = [x["id"] for x in client.get(f"{API}/reschedule", params={"year": 2025}).json()]
    all_ids = [x["id"] for x in client.get(f"{API}/reschedule").json()]
    assert rid not in ids26 and rid in ids25 and rid in all_ids


def test_export(client):
    r = client.get(f"{API}/reschedule/export", params={"year": 2026})
    assert r.status_code == 200
    assert "spreadsheetml" in r.headers["content-type"]
    assert "rekap_peserta_reschedule_2026.xlsx" in r.headers.get("content-disposition", "")
    ws = openpyxl.load_workbook(io.BytesIO(r.content)).active
    assert [ws.cell(4, c).value for c in range(1, 11)] == ["No", "NIP", "Nama Peserta", "Unit Asal", "Judul Pembelajaran",
                                                           "Mulai", "Selesai", "Mulai", "Selesai", "Alasan Reschedule"]
    assert ws.cell(3, 6).value == "Jadwal Semula" and ws.cell(3, 8).value == "Jadwal Terbaru"
    names = [ws.cell(rr, 3).value for rr in range(5, ws.max_row + 1)]
    assert "TEST_Budi" in names and "TEST_Y25" not in names


def test_export_all(client):
    r = client.get(f"{API}/reschedule/export")
    assert r.status_code == 200
    ws = openpyxl.load_workbook(io.BytesIO(r.content)).active
    names = [ws.cell(rr, 3).value for rr in range(5, ws.max_row + 1)]
    assert "TEST_Y25" in names


def test_delete(client):
    rid = client.post(f"{API}/reschedule", json=payload(nama_peserta="TEST_Del")).json()["id"]
    assert client.delete(f"{API}/reschedule/{rid}").status_code == 200
    assert not any(x["id"] == rid for x in client.get(f"{API}/reschedule").json())
    assert client.put(f"{API}/reschedule/{rid}", json=payload()).status_code == 404
