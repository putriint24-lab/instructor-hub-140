# Seed/cleanup TEST_ trainings for VIP UI checks: python ui_seed_vip.py create|delete
import os, sys, json, requests
from pymongo import MongoClient

BASE = os.environ["REACT_APP_BACKEND_URL"].rstrip("/") + "/api"
IDS = "/tmp/ui_vip_ids.json"
env = dict(l.strip().split("=", 1) for l in open("/app/backend/.env") if "=" in l)

def login():
    r = requests.post(f"{BASE}/auth/login", json={"email": "admin@plnupdlsemarang.com", "password": "Admin@2026"})
    s = requests.Session(); s.headers["Authorization"] = f"Bearer {r.json()['token']}"
    return s

def mk(s, name, d1, d2, names):
    body = {"kode_judul": f"TEST_{name}", "nm_judul": f"TEST_{name}", "jenis_diklat": "ACADEMY", "metode": "SL",
            "tgl_mulai": d1, "tgl_selesai": d2, "jp": 16, "rencana_peserta": 10, "status": "Selesai",
            "instruktur": [{"nama": n, "nip": "", "periode": [{"tgl_mulai": dd, "tgl_selesai": dd, "jp": 8} for dd in (d1, d2)]} for n in names]}
    r = s.post(f"{BASE}/trainings", json=body); assert r.status_code == 200, r.text
    t = r.json(); body["status"] = "Terjadwal"
    r = s.put(f"{BASE}/trainings/{t['id']}", json=body); assert r.status_code == 200, r.text
    return r.json()

if sys.argv[1] == "create":
    s = login()
    t1 = mk(s, "VIPUI_ONE", "2026-04-07", "2026-04-08", ["TEST_VIPUI_X"])
    t2 = mk(s, "VIPUI_TWO", "2026-04-14", "2026-04-15", ["TEST_VIPUI_Y"])
    p = lambda d, on, k: {"tgl_mulai": d, "tgl_selesai": d, "jp": 8, "diproses": on, "kode_transaksi": k if on else "", "status_bayar": "Dibayar Penuh", "nilai_bruto": 50000}
    r = s.post(f"{BASE}/trainings/{t1['id']}/honor/process", json={"pic_pembuat_honor": "TEST_PIC", "pembayaran": [
        {"nama": "TEST_VIPUI_X", "nip": "", "periode": [p("2026-04-07", True, "TRXUI1"), p("2026-04-08", False, "")]}]})
    print("process", r.status_code, r.json().get("honor_status"))
    json.dump({"t1": t1["id"], "t2": t2["id"]}, open(IDS, "w"))
    print(t1["id"], t2["id"])
else:
    s = login()
    db = MongoClient(env["MONGO_URL"].strip('"'))[env["DB_NAME"].strip('"')]
    for k, i in json.load(open(IDS)).items():
        print(k, s.delete(f"{BASE}/trainings/{i}").status_code)
        db.activity_log.delete_many({"training_id": i}); db.honor_history.delete_many({"training_id": i}); db.honor_instruktur_history.delete_many({"training_id": i})
