# Rekap per Bidang + Pemberi Penugasan / Sumber Anggaran regression tests
import os
import time

import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
ADMIN = ("admin@plnupdlsemarang.com", "Admin@2026")
UMUM = ("umum01@plnupdlsemarang.com", "VY5U4d9b9T")
TAG = f"TEST_BID_{int(time.time())}"
STATE = {"ids": []}
BIDANG = ["Bidang PMP", "Bidang PKP", "Bidang P&K", "Bidang OEA1", "Bidang OEA2", "Bidang OEA3",
          "Bidang EA1", "Bidang EA2", "Bidang SA"]


def _login(cred):
    r = requests.post(f"{API}/auth/login", json={"email": cred[0], "password": cred[1]}, timeout=15)
    if r.status_code != 200:
        pytest.skip(f"login failed {cred[0]}")
    return {"Authorization": f"Bearer {r.json()['token']}"}


@pytest.fixture(scope="module")
def admin():
    h = _login(ADMIN)
    yield h
    for i in STATE["ids"]:
        requests.delete(f"{API}/trainings/{i}", headers=h, timeout=15)


def _payload(name, **kw):
    p = {"kode_judul": "TEST-K", "nm_judul": name, "jenis_diklat": "PURNABAKTI", "metode": "SL",
         "tgl_mulai": "2026-11-02", "tgl_selesai": "2026-11-04", "rencana_peserta": 7, "realisasi_peserta": 5}
    p.update(kw)
    return p


def _create(h, name, **kw):
    r = requests.post(f"{API}/trainings", headers=h, json=_payload(name, **kw), timeout=15)
    assert r.status_code == 200, r.text
    STATE["ids"].append(r.json()["id"])
    return r.json()


def _rekap(h, year=2026):
    r = requests.get(f"{API}/rekap/bidang", headers=h, params={"year": year}, timeout=15)
    assert r.status_code == 200, r.text
    d = r.json()
    return d, {it["bidang"]: it for it in d["items"]}


class TestRekapBidang:
    def test_structure_and_auth(self, admin):
        assert requests.get(f"{API}/rekap/bidang", params={"year": 2026}, timeout=15).status_code == 401
        d, m = _rekap(admin)
        assert d["year"] == 2026
        assert [it["bidang"] for it in d["items"]] == BIDANG + ["Belum diisi"]
        for it in d["items"]:
            for k in ("penugasan", "anggaran"):
                assert set(it[k]) == {"kelas", "rencana", "realisasi"}
        assert sum(it["penugasan"]["kelas"] for it in d["items"]) == d["total_kelas"]
        assert sum(it["anggaran"]["kelas"] for it in d["items"]) == d["total_kelas"]
        assert requests.get(f"{API}/rekap/bidang", headers=_login(UMUM), params={"year": 2026}, timeout=15).status_code == 200

    def test_missing_or_bad_year(self, admin):
        assert requests.get(f"{API}/rekap/bidang", headers=admin, timeout=15).status_code == 422
        assert requests.get(f"{API}/rekap/bidang", headers=admin, params={"year": "abc"}, timeout=15).status_code == 422

    def test_counts_and_exclusions(self, admin):
        before, bm = _rekap(admin)
        t = _create(admin, f"{TAG}_PB", pemberi_penugasan="Bidang P&K", sumber_anggaran="Bidang SA")
        assert t["pemberi_penugasan"] == "Bidang P&K" and t["sumber_anggaran"] == "Bidang SA"
        ikp = _create(admin, f"{TAG}_IKP", jenis_diklat="IKP-KKJ", pemberi_penugasan="Bidang PMP", sumber_anggaran="Bidang PMP")
        assert ikp["pemberi_penugasan"] == "" and ikp["sumber_anggaran"] == ""
        # other year should not count
        _create(admin, f"{TAG}_2027", tgl_mulai="2027-01-05", tgl_selesai="2027-01-06", pemberi_penugasan="Bidang P&K")
        after, am = _rekap(admin)
        assert after["total_kelas"] == before["total_kelas"] + 1
        assert am["Bidang P&K"]["penugasan"]["kelas"] == bm["Bidang P&K"]["penugasan"]["kelas"] + 1
        assert am["Bidang P&K"]["penugasan"]["rencana"] == bm["Bidang P&K"]["penugasan"]["rencana"] + 7
        assert am["Bidang P&K"]["penugasan"]["realisasi"] == bm["Bidang P&K"]["penugasan"]["realisasi"] + 5
        assert am["Bidang SA"]["anggaran"]["kelas"] == bm["Bidang SA"]["anggaran"]["kelas"] + 1
        assert am["Bidang P&K"]["anggaran"] == bm["Bidang P&K"]["anggaran"]
        assert am["Bidang PMP"] == bm["Bidang PMP"]
        assert am["Belum diisi"] == bm["Belum diisi"]

    def test_blank_counts_belum_diisi(self, admin):
        before, bm = _rekap(admin)
        _create(admin, f"{TAG}_BLANK", pemberi_penugasan="Bidang EA1")
        after, am = _rekap(admin)
        assert am["Bidang EA1"]["penugasan"]["kelas"] == bm["Bidang EA1"]["penugasan"]["kelas"] + 1
        assert am["Belum diisi"]["anggaran"]["kelas"] == bm["Belum diisi"]["anggaran"]["kelas"] + 1
        assert am["Belum diisi"]["penugasan"] == bm["Belum diisi"]["penugasan"]

    def test_invalid_bidang_rejected(self, admin):
        r = requests.post(f"{API}/trainings", headers=admin, json=_payload(f"{TAG}_BAD", pemberi_penugasan="Bidang XYZ"), timeout=15)
        assert r.status_code == 400
        assert "Pemberi Penugasan" in r.text

    def test_update_and_switch_to_pinjam_sewa_clears(self, admin):
        t = _create(admin, f"{TAG}_UPD", pemberi_penugasan="Bidang OEA1", sumber_anggaran="Bidang OEA2")
        body = _payload(f"{TAG}_UPD", pemberi_penugasan="Bidang OEA3", sumber_anggaran="Bidang EA2")
        r = requests.put(f"{API}/trainings/{t['id']}", headers=admin, json=body, timeout=15)
        assert r.status_code == 200, r.text
        g = requests.get(f"{API}/trainings/{t['id']}", headers=admin, timeout=15).json()
        assert g["pemberi_penugasan"] == "Bidang OEA3" and g["sumber_anggaran"] == "Bidang EA2"
        body["jenis_diklat"] = "PINJAM-SEWA"
        r = requests.put(f"{API}/trainings/{t['id']}", headers=admin, json=body, timeout=15)
        assert r.status_code == 200, r.text
        g = requests.get(f"{API}/trainings/{t['id']}", headers=admin, timeout=15).json()
        assert g["pemberi_penugasan"] == "" and g["sumber_anggaran"] == ""

    def test_list_contains_fields(self, admin):
        r = requests.get(f"{API}/trainings", headers=admin, timeout=30)
        assert r.status_code == 200
        items = r.json() if isinstance(r.json(), list) else r.json().get("items", [])
        mine = [x for x in items if x.get("nm_judul") == f"{TAG}_PB"]
        assert mine and mine[0]["pemberi_penugasan"] == "Bidang P&K"
