# Activity log (Riwayat Perubahan Data) regression tests
import io
import os
import time
from datetime import datetime, timezone

import openpyxl
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
ADMIN = ("admin@plnupdlsemarang.com", "Admin@2026")
PENGAJARAN = ("pengajaran01@plnupdlsemarang.com", "SaCRYHq9RP")
UMUM = ("umum01@plnupdlsemarang.com", "VY5U4d9b9T")
TAG = f"TEST_LOG_{int(time.time())}"
STATE = {"ids": []}


def _login(cred):
    r = requests.post(f"{API}/auth/login", json={"email": cred[0], "password": cred[1]}, timeout=15)
    if r.status_code != 200:
        pytest.skip(f"login failed {cred[0]}: {r.status_code}")
    return {"Authorization": f"Bearer {r.json()['token']}"}


@pytest.fixture(scope="module")
def admin():
    return _login(ADMIN)


@pytest.fixture(scope="module")
def peng():
    return _login(PENGAJARAN)


@pytest.fixture(scope="module")
def umum():
    return _login(UMUM)


def _payload(name, **kw):
    p = {"kode_judul": "TEST-K", "nm_judul": name, "jenis_diklat": "REGULER", "metode": "SL",
         "tgl_mulai": "2031-03-02", "tgl_selesai": "2031-03-06", "rencana_peserta": 10}
    p.update(kw)
    return p


def _logs(h, **params):
    r = requests.get(f"{API}/activity-log", headers=h, params=params, timeout=15)
    assert r.status_code == 200, r.text
    return r.json()


def _create(h, name, **kw):
    r = requests.post(f"{API}/trainings", headers=h, json=_payload(name, **kw), timeout=15)
    assert r.status_code == 200, r.text
    STATE["ids"].append(r.json()["id"])
    return r.json()


# --- Tambah
def test_create_logs_tambah(peng):
    t = _create(peng, f"{TAG}_A")
    STATE["a"] = t
    d = _logs(peng, q=f"{TAG}_A", action="Tambah")
    assert d["total"] == 1
    it = d["items"][0]
    assert it["user_email"] == PENGAJARAN[0]
    assert it["user_role"] == "pengajaran"
    assert it["user_name"]
    assert it["training_id"] == t["id"]
    assert it["nm_judul"] == f"{TAG}_A"
    assert "_id" not in it


# --- Edit with diff
def test_edit_logs_changed_fields_only(umum):
    t = STATE["a"]
    body = {k: v for k, v in t.items() if k not in ("id", "created_at", "updated_at", "peserta_online_calc",
                                                     "peserta_offline_calc", "peserta_mess", "mess_sumber")}
    body["rencana_peserta"] = 25
    r = requests.put(f"{API}/trainings/{t['id']}", headers=umum, json=body, timeout=15)
    assert r.status_code == 200, r.text
    d = _logs(umum, q=f"{TAG}_A", action="Edit")
    assert d["total"] == 1
    it = d["items"][0]
    assert it["user_email"] == UMUM[0] and it["user_role"] == "umum"
    print("Edit changes:", it["changes"])
    assert it["changes"] == [{"field": "Rencana Peserta", "from": "10", "to": "25"}]
    STATE["body"] = body


def test_edit_no_change_no_log(umum):
    t = STATE["a"]
    r = requests.put(f"{API}/trainings/{t['id']}", headers=umum, json=STATE["body"], timeout=15)
    assert r.status_code == 200
    assert _logs(umum, q=f"{TAG}_A", action="Edit")["total"] == 1


# --- Status Surat
def test_surat_logs(admin):
    t = STATE["a"]
    r = requests.patch(f"{API}/trainings/{t['id']}/surat", headers=admin,
                       json={"jenis": "peserta", "status": "Sudah", "nomor": "TEST/001"}, timeout=15)
    assert r.status_code == 200, r.text
    r = requests.patch(f"{API}/trainings/{t['id']}/surat", headers=admin,
                       json={"jenis": "instruktur", "status": "Diproses"}, timeout=15)
    assert r.status_code == 200, r.text
    d = _logs(admin, q=f"{TAG}_A", action="Status Surat")
    assert d["total"] == 2
    ch = {c["field"]: c for it in d["items"] for c in it["changes"]}
    print("Surat changes:", ch)
    assert ch["Srt Peserta"]["from"] == "Belum" and ch["Srt Peserta"]["to"] == "Sudah (TEST/001)"
    assert ch["Srt Instruktur"]["from"] == "Belum" and ch["Srt Instruktur"]["to"] == "Diproses"
    # same status again -> no new log
    requests.patch(f"{API}/trainings/{t['id']}/surat", headers=admin,
                   json={"jenis": "instruktur", "status": "Diproses"}, timeout=15)
    assert _logs(admin, q=f"{TAG}_A", action="Status Surat")["total"] == 2


# --- Status Honor
def test_honor_status_logs(admin):
    t = STATE["a"]
    r = requests.patch(f"{API}/trainings/{t['id']}/honor", headers=admin,
                       json={"honor_status": "Diproses Sebagian", "catatan": "TEST catatan"}, timeout=15)
    assert r.status_code == 200, r.text
    d = _logs(admin, q=f"{TAG}_A", action="Status Honor")
    assert d["total"] == 1
    it = d["items"][0]
    assert it["changes"][0] == {"field": "Status Honor", "from": "Belum Diproses", "to": "Diproses Sebagian"}
    assert it["detail"] == "TEST catatan"


# --- Pembayaran Honor
def test_honor_process_logs(admin):
    instr = [{"nama": f"{TAG}_INSTR", "nip": "999", "jam_mengajar": 8,
              "periode": [{"tgl_mulai": "2031-04-01", "tgl_selesai": "2031-04-02", "jp": 8}]}]
    t = _create(admin, f"{TAG}_H", tgl_mulai="2031-04-01", tgl_selesai="2031-04-03", instruktur=instr)
    body = {"pic_pembuat_honor": "TEST PIC", "pembayaran": [{
        "nama": f"{TAG}_INSTR", "nip": "999",
        "periode": [{"tgl_mulai": "2031-04-01", "tgl_selesai": "2031-04-02", "jp": 8, "diproses": True,
                     "kode_transaksi": "TRX-LOG", "status_bayar": "Dibayar Penuh", "nilai_bruto": 1000}]}]}
    r = requests.post(f"{API}/trainings/{t['id']}/honor/process", headers=admin, json=body, timeout=15)
    assert r.status_code == 200, r.text
    assert r.json()["honor_status"] == "Selesai"
    d = _logs(admin, q=f"{TAG}_H", action="Pembayaran Honor")
    assert d["total"] == 1
    it = d["items"][0]
    print("Pay changes:", it["changes"], it["detail"])
    assert it["detail"] == "PIC: TEST PIC"
    assert it["changes"][0] == {"field": "Status Honor", "from": "Belum Diproses", "to": "Selesai"}
    assert any(c["field"] == f"Honor {TAG}_INSTR" and "TRX-LOG" in c["to"] for c in it["changes"])


# --- Import
def test_import_logs(admin):
    r = requests.get(f"{API}/jadwal/template", headers=admin, timeout=15)
    assert r.status_code == 200
    wb = openpyxl.load_workbook(io.BytesIO(r.content))
    ws = wb.active
    headers = [ws.cell(1, c).value for c in range(1, ws.max_column + 1)]
    wb2 = openpyxl.Workbook()
    w = wb2.active
    for c, h in enumerate(headers, 1):
        w.cell(1, c, h)
    rows = [["TEST-I1", f"{TAG}_IMP1", "2031-05-04", "2031-05-06", 12],
            ["TEST-I2", f"{TAG}_IMP2", "2031-05-11", "2031-05-13", 15]]
    for i, row in enumerate(rows, 2):
        for c, v in enumerate(row[:len(headers)], 1):
            w.cell(i, c, v)
    b = io.BytesIO(); wb2.save(b); b.seek(0)
    r = requests.post(f"{API}/jadwal/import", headers=admin,
                      files={"file": ("TEST_log.xlsx", b, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")}, timeout=30)
    assert r.status_code == 200, r.text
    assert r.json()["imported"] == 2
    d = _logs(admin, q=f"{TAG}_IMP", action="Import")
    assert d["total"] == 2
    assert all(it["detail"] == "File: TEST_log.xlsx" for it in d["items"])
    assert all(it["training_id"] for it in d["items"]), "Import log missing training_id"
    STATE["ids"] += [it["training_id"] for it in d["items"]]


# --- Hapus (single + bulk)
def test_delete_and_bulk_delete_logs(admin):
    a_id = STATE["a"]["id"]
    r = requests.delete(f"{API}/trainings/{a_id}", headers=admin, timeout=15)
    assert r.status_code == 200
    d = _logs(admin, q=f"{TAG}_A", action="Hapus")
    assert d["total"] == 1 and d["items"][0]["detail"] == ""
    rest = [i for i in STATE["ids"] if i != a_id]
    r = requests.post(f"{API}/trainings/bulk-delete", headers=admin, json={"ids": rest}, timeout=15)
    assert r.status_code == 200
    assert r.json()["deleted"] == len(rest)
    d = _logs(admin, q=TAG, action="Hapus")
    bulk = [it for it in d["items"] if it["detail"] == "Hapus massal"]
    assert len(bulk) == len(rest)
    STATE["ids"] = []


# --- Filters / pagination / ordering
def test_filters_pagination(admin):
    d = _logs(admin, q=TAG)
    assert d["total"] >= 10
    ats = [it["at"] for it in d["items"]]
    assert ats == sorted(ats, reverse=True), "not newest first"
    assert set(["Tambah", "Edit", "Hapus", "Import", "Status Honor", "Pembayaran Honor", "Status Surat"]) <= set(d["actions"])
    assert ADMIN[0] in d["users"] and PENGAJARAN[0] in d["users"] and UMUM[0] in d["users"]
    u = _logs(admin, q=TAG, user=UMUM[0])
    assert u["total"] >= 1 and all(it["user_email"] == UMUM[0] for it in u["items"])
    p1 = _logs(admin, q=TAG, skip=0, limit=3)
    p2 = _logs(admin, q=TAG, skip=3, limit=3)
    assert len(p1["items"]) == 3 and p1["total"] == d["total"]
    assert [i["at"] for i in p1["items"]] + [i["at"] for i in p2["items"]] == ats[:3 + len(p2["items"])]
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    assert _logs(admin, q=TAG, date_from=today, date_to=today)["total"] == d["total"]
    assert _logs(admin, q=TAG, date_to="2000-01-01")["total"] == 0
    assert _logs(admin, q=TAG, date_from="2099-01-01")["total"] == 0
    assert _logs(admin, q=TAG, action="ALL", user="ALL")["total"] == d["total"]
    # regex special chars should not crash
    assert requests.get(f"{API}/activity-log", headers=admin, params={"q": "(["}, timeout=15).status_code == 200


def test_access_all_roles(admin, peng, umum):
    for h in (admin, peng, umum):
        assert requests.get(f"{API}/activity-log", headers=h, timeout=15).status_code == 200
    assert requests.get(f"{API}/activity-log", timeout=15).status_code in (401, 403)
