# Helper: create / delete TEST_ trainings for UI testing of Rekap per Bidang (usage: python ui_seed_bidang.py create|delete)
import json, os, sys, requests
API = os.environ["REACT_APP_BACKEND_URL"].rstrip("/") + "/api"
h = {"Authorization": "Bearer " + requests.post(f"{API}/auth/login", json={"email": "admin@plnupdlsemarang.com", "password": "Admin@2026"}).json()["token"]}
F = "/tmp/ui_bidang_ids.json"
if sys.argv[1] == "create":
    ids = []
    for name, kw in [("TEST_UIBID_PK", {"jenis_diklat": "PURNABAKTI", "pemberi_penugasan": "Bidang P&K", "sumber_anggaran": "Bidang SA"}),
                     ("TEST_UIBID_PMP", {"jenis_diklat": "PURNABAKTI", "pemberi_penugasan": "Bidang PMP", "sumber_anggaran": "Bidang SA"}),
                     ("TEST_UIBID_IKP", {"jenis_diklat": "IKP-KKJ"})]:
        p = {"kode_judul": "TEST-K", "nm_judul": name, "metode": "SL", "tgl_mulai": "2026-01-20", "tgl_selesai": "2026-01-22",
             "rencana_peserta": 9, "realisasi_peserta": 4, **kw}
        r = requests.post(f"{API}/trainings", headers=h, json=p); print(r.status_code, r.text[:120]); ids.append(r.json()["id"])
    json.dump(ids, open(F, "w"))
    print(requests.get(f"{API}/rekap/bidang", headers=h, params={"year": 2026}).json())
else:
    for i in json.load(open(F)):
        print(requests.delete(f"{API}/trainings/{i}", headers=h).status_code)
