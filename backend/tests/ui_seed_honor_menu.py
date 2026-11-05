# Seed/cleanup TEST_ trainings for Pembayaran Honorarium menu UI checks: python ui_seed_honor_menu.py create|delete
import os, sys, json, requests
from datetime import datetime, timedelta, timezone

BASE = os.environ["REACT_APP_BACKEND_URL"].rstrip("/") + "/api"
IDS = "/tmp/ui_honor_menu_ids.json"

def login():
    r = requests.post(f"{BASE}/auth/login", json={"email": "admin@plnupdlsemarang.com", "password": "Admin@2026"})
    r.raise_for_status()
    s = requests.Session(); s.headers["Authorization"] = f"Bearer {r.json()['token']}"
    return s

def d(n):
    return ((datetime.now(timezone.utc) + timedelta(hours=7)).date() + timedelta(days=n)).isoformat()

def mk(s, name, jenis, mulai, selesai, jp, instr=True):
    body = {"kode_judul": f"TEST_{name}", "nm_judul": f"TEST_{name}", "jenis_diklat": jenis, "metode": "SL",
            "tgl_mulai": mulai, "tgl_selesai": selesai, "jp": jp, "rencana_peserta": 10}
    if instr:
        body["instruktur"] = [{"nama": f"TEST_Instr_{name}", "nip": "", "jam_mengajar": 8,
                               "tgl_mulai_mengajar": mulai, "tgl_selesai_mengajar": mulai}]
    r = s.post(f"{BASE}/trainings", json=body); assert r.status_code == 200, r.text
    t = r.json()
    body["status"] = "Terjadwal"
    r = s.put(f"{BASE}/trainings/{t['id']}", json=body); assert r.status_code == 200, r.text
    return r.json()

if sys.argv[1] == "create":
    s = login()
    out = {
        "berl100": mk(s, "HM_BERL100", "ACADEMY", d(-3), d(10), 100),
        "berl40": mk(s, "HM_BERL40", "ACADEMY", d(-1), d(2), 40),
        "sewa": mk(s, "HM_SEWA", "PINJAM-SEWA", d(-20), d(-18), 10, instr=False),
        "selesai": mk(s, "HM_SELESAI", "ACADEMY", d(-30), d(-25), 20),
        "terjadwal": mk(s, "HM_FUTURE", "ACADEMY", d(20), d(25), 20),
    }
    for k, v in out.items():
        print(k, v["id"], v["status"], v["jp"], v["jenis_diklat"])
    json.dump({k: v["id"] for k, v in out.items()}, open(IDS, "w"))
else:
    s = login()
    for k, i in json.load(open(IDS)).items():
        print(k, s.delete(f"{BASE}/trainings/{i}").status_code)
