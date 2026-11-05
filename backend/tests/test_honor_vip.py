# VIP marking feature: POST /api/honorarium/vip, export only_new filter, column R, vip preservation on re-process
import io
import os
import openpyxl
import pytest
import requests
from pymongo import MongoClient

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"


def _env(key):
    for line in open("/app/backend/.env"):
        if line.startswith(key + "="):
            return line.split("=", 1)[1].strip().strip('"')


@pytest.fixture(scope="module")
def s():
    r = requests.post(f"{API}/auth/login", json={"email": "admin@plnupdlsemarang.com", "password": "Admin@2026"}, timeout=20)
    assert r.status_code == 200
    ss = requests.Session()
    ss.headers["Authorization"] = f"Bearer {r.json()['token']}"
    return ss


@pytest.fixture(scope="module")
def tr(s):
    """TEST_ training, 2 instructors; A has 2 periods, B has 1 period."""
    body = {"kode_judul": "TEST_VIPK", "nm_judul": "TEST_VIP Training", "jenis_diklat": "ACADEMY", "metode": "SL",
            "tgl_mulai": "2025-03-03", "tgl_selesai": "2025-03-07", "jp": 30, "rencana_peserta": 10, "status": "Selesai",
            "instruktur": [
                {"nama": "TEST_VIP_A", "nip": "", "periode": [
                    {"tgl_mulai": "2025-03-03", "tgl_selesai": "2025-03-03", "jp": 8},
                    {"tgl_mulai": "2025-03-05", "tgl_selesai": "2025-03-05", "jp": 8}]},
                {"nama": "TEST_VIP_B", "nip": "", "jam_mengajar": 8, "tgl_mulai_mengajar": "2025-03-06", "tgl_selesai_mengajar": "2025-03-06",
                 "periode": [{"tgl_mulai": "2025-03-06", "tgl_selesai": "2025-03-06", "jp": 8}]},
            ]}
    r = s.post(f"{API}/trainings", json=body, timeout=20)
    assert r.status_code == 200, r.text
    t = r.json()
    yield t
    s.delete(f"{API}/trainings/{t['id']}", timeout=20)
    db = MongoClient(_env("MONGO_URL"))[_env("DB_NAME")]
    db.activity_log.delete_many({"training_id": t["id"]})
    db.honor_history.delete_many({"training_id": t["id"]})
    db.honor_instruktur_history.delete_many({"training_id": t["id"]})


def per(m, sl, proc, kode):
    return {"tgl_mulai": m, "tgl_selesai": sl, "jp": 8, "diproses": proc, "kode_transaksi": kode,
            "status_bayar": "Dibayar Penuh", "nilai_bruto": 100000}


def pay_body(a2_proc=False):
    return {"pic_pembuat_honor": "TEST_PIC", "pembayaran": [
        {"nama": "TEST_VIP_A", "nip": "", "periode": [per("2025-03-03", "2025-03-03", True, "TRXA1"),
                                                    per("2025-03-05", "2025-03-05", a2_proc, "TRXA2" if a2_proc else "")]},
        {"nama": "TEST_VIP_B", "nip": "", "periode": [per("2025-03-06", "2025-03-06", True, "TRXB1")]}]}


def get_t(s, tid):
    return next(x for x in s.get(f"{API}/trainings", timeout=20).json() if x["id"] == tid)


def export(s, tid, only_new):
    r = s.post(f"{API}/honorarium/export", json={"ids": [tid], "only_new": only_new}, timeout=30)
    assert r.status_code == 200, r.text
    ws = openpyxl.load_workbook(io.BytesIO(r.content)).active
    rows = [[c.value for c in row] for row in ws.iter_rows(min_row=5) if row[0].value is not None and isinstance(row[0].value, int)]
    return ws, rows


def vipflags(t):
    return {(p["nama"], pp["tgl_mulai"]): bool(pp.get("vip")) for p in t["honor_pembayaran"] for pp in p["periode"]}


class TestVip:
    def test_vip_requires_auth(self):
        r = requests.post(f"{API}/honorarium/vip", json={"items": [], "vip": True}, timeout=20)
        assert r.status_code in (401, 403)

    def test_process_and_header(self, s, tr):
        r = s.post(f"{API}/trainings/{tr['id']}/honor/process", json=pay_body(), timeout=20)
        assert r.status_code == 200, r.text
        assert r.json()["honor_status"] == "Diproses Sebagian"
        ws, rows = export(s, tr["id"], False)
        assert ws.cell(4, 18).value == "Sudah Input VIP"
        assert len(rows) == 3
        assert all(rw[17] == "Belum" for rw in rows)

    def test_mark_only_diproses(self, s, tr):
        items = [{"training_id": tr["id"], "nama": "TEST_VIP_A", "tgl_mulai": "2025-03-03", "tgl_selesai": "2025-03-03"},
                 {"training_id": tr["id"], "nama": "TEST_VIP_A", "tgl_mulai": "2025-03-05", "tgl_selesai": "2025-03-05"},
                 {"training_id": "badid", "nama": "x", "tgl_mulai": "", "tgl_selesai": ""}]
        r = s.post(f"{API}/honorarium/vip", json={"items": items, "vip": True}, timeout=20)
        assert r.status_code == 200, r.text
        assert r.json()["updated"] == 1  # unprocessed A2 ignored
        f = vipflags(get_t(s, tr["id"]))
        assert f[("TEST_VIP_A", "2025-03-03")] is True
        assert f[("TEST_VIP_A", "2025-03-05")] is False
        assert f[("TEST_VIP_B", "2025-03-06")] is False
        # idempotent
        r = s.post(f"{API}/honorarium/vip", json={"items": items[:1], "vip": True}, timeout=20)
        assert r.json()["updated"] == 0

    def test_export_only_new(self, s, tr):
        _, rows_all = export(s, tr["id"], False)
        assert len(rows_all) == 3
        vip_map = {(rw[13] or "")[-30:]: rw[17] for rw in rows_all}
        assert sorted(rw[17] for rw in rows_all) == ["Belum", "Belum", "Sudah"]
        _, rows_new = export(s, tr["id"], True)
        assert len(rows_new) == 2
        assert all(rw[17] == "Belum" for rw in rows_new)
        assert all("03-03-2025 s.d 03-03-2025" not in (rw[13] or "") for rw in rows_new)

    def test_reprocess_preserves_vip(self, s, tr):
        r = s.post(f"{API}/trainings/{tr['id']}/honor/process", json=pay_body(a2_proc=True), timeout=20)
        assert r.status_code == 200, r.text
        assert r.json()["honor_status"] == "Selesai"
        f = vipflags(get_t(s, tr["id"]))
        assert f[("TEST_VIP_A", "2025-03-03")] is True
        assert f[("TEST_VIP_A", "2025-03-05")] is False

    def test_unprocess_drops_vip(self, s, tr):
        b = pay_body(a2_proc=True)
        b["pembayaran"][0]["periode"][0]["diproses"] = False
        r = s.post(f"{API}/trainings/{tr['id']}/honor/process", json=b, timeout=20)
        assert r.status_code == 200
        f = vipflags(get_t(s, tr["id"]))
        assert f[("TEST_VIP_A", "2025-03-03")] is False
        # restore
        r = s.post(f"{API}/trainings/{tr['id']}/honor/process", json=pay_body(a2_proc=True), timeout=20)
        assert r.status_code == 200

    def test_unmark_and_activity_log(self, s, tr):
        items = [{"training_id": tr["id"], "nama": "TEST_VIP_B", "tgl_mulai": "2025-03-06", "tgl_selesai": "2025-03-06"}]
        assert s.post(f"{API}/honorarium/vip", json={"items": items, "vip": True}, timeout=20).json()["updated"] == 1
        assert s.post(f"{API}/honorarium/vip", json={"items": items, "vip": False}, timeout=20).json()["updated"] == 1
        assert vipflags(get_t(s, tr["id"]))[("TEST_VIP_B", "2025-03-06")] is False
        r = s.get(f"{API}/activity-log", params={"action": "Input VIP", "q": "TEST_VIP", "limit": 50}, timeout=20)
        assert r.status_code == 200
        items = [x for x in r.json()["items"] if x["training_id"] == tr["id"]]
        assert len(items) >= 3
        assert all(x["action"] == "Input VIP" for x in items)
        assert "Input VIP" in r.json()["actions"]

    def test_export_all_vip_only_new_empty(self, s, tr):
        items = [{"training_id": tr["id"], "nama": n, "tgl_mulai": d, "tgl_selesai": d}
                 for n, d in [("TEST_VIP_A", "2025-03-03"), ("TEST_VIP_A", "2025-03-05"), ("TEST_VIP_B", "2025-03-06")]]
        s.post(f"{API}/honorarium/vip", json={"items": items, "vip": True}, timeout=20)
        _, rows = export(s, tr["id"], True)
        assert rows == []
        _, rows = export(s, tr["id"], False)
        assert [rw[17] for rw in rows] == ["Sudah"] * 3
