"""Tests for Jadwal import bug fix: jenis_diklat should be empty, metode from file."""
import io
import os
import openpyxl
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
ADMIN_EMAIL = "admin@plnupdlsemarang.com"
ADMIN_PASSWORD = "Admin@2026"

TEMPLATE_HEADERS = [
    "Kode Pembelajaran",
    "Judul Pembelajaran",
    "Tanggal Mulai",
    "Tanggal Selesai",
    "Durasi (JP)",
    "Metode",
]


@pytest.fixture(scope="module")
def token():
    r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200, f"Login failed: {r.status_code} {r.text}"
    return r.json()["token"]


@pytest.fixture(scope="module")
def headers(token):
    return {"Authorization": f"Bearer {token}"}


# --- Template download ---
def test_template_headers(headers):
    r = requests.get(f"{API}/jadwal/template", headers=headers)
    assert r.status_code == 200
    assert "spreadsheet" in r.headers.get("content-type", "").lower() or r.content[:2] == b"PK"
    wb = openpyxl.load_workbook(io.BytesIO(r.content), data_only=True)
    ws = wb.active
    got = [ws.cell(1, c).value for c in range(1, ws.max_column + 1)]
    assert got == TEMPLATE_HEADERS, f"Expected {TEMPLATE_HEADERS}, got {got}"
    # Ensure NO 'jenis' column
    assert not any("jenis" in str(h or "").lower() for h in got)


def _build_xlsx(rows):
    """rows: list of [kode, judul, mulai, selesai, jp, metode]"""
    wb = openpyxl.Workbook()
    ws = wb.active
    for c, h in enumerate(TEMPLATE_HEADERS, 1):
        ws.cell(1, c, h)
    for i, row in enumerate(rows, 2):
        for c, v in enumerate(row, 1):
            ws.cell(i, c, v)
    b = io.BytesIO()
    wb.save(b)
    b.seek(0)
    return b


# --- Import behavior ---
TEST_ROWS = [
    ["TEST-SL-01",  "TEST Import SL Row",  "2026-02-01", "2026-02-05", 24, "SL"],
    ["TEST-DL-02",  "TEST Import DL Row",  "2026-03-10", "2026-03-14", 40, "DL"],
    ["TEST-HL-03",  "TEST Import HL Row",  "2026-04-01", "2026-04-03", 16, "HL"],
    ["TEST-ICT-04", "TEST Import ICT Row", "2026-05-05", "2026-05-09", 32, "ICT"],
    ["TEST-IHT-05", "TEST Import IHT Full",  "2026-06-01", "2026-06-04", 24, "In House Training"],
    ["TEST-BL-06",  "TEST Import BL Full",  "2026-07-10", "2026-07-15", 40, "Blended Learning"],
    ["TEST-IHT-07", "TEST Import IHT Code",  "2026-08-01", "2026-08-05", 24, "IHT"],
    ["TEST-BL-08",  "TEST Import BL Code",  "2026-09-01", "2026-09-05", 24, "BL"],
]

EXPECTED_METODE = {
    "TEST Import SL Row": "SL",
    "TEST Import DL Row": "DL",
    "TEST Import HL Row": "HL",
    "TEST Import ICT Row": "ICT",
    "TEST Import IHT Full": "IHT",
    "TEST Import BL Full": "BL",
    "TEST Import IHT Code": "IHT",
    "TEST Import BL Code": "BL",
}

created_ids = []


def test_import_jadwal(headers):
    xlsx = _build_xlsx(TEST_ROWS)
    files = {"file": ("import.xlsx", xlsx, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")}
    r = requests.post(f"{API}/jadwal/import", headers=headers, files=files)
    assert r.status_code == 200, f"Import failed: {r.status_code} {r.text}"
    data = r.json()
    # Fetch trainings to verify
    r2 = requests.get(f"{API}/trainings", headers=headers)
    assert r2.status_code == 200
    items = r2.json()
    if isinstance(items, dict):
        items = items.get("items") or items.get("data") or []
    by_name = {it["nm_judul"]: it for it in items if it.get("nm_judul", "").startswith("TEST Import")}
    assert len(by_name) >= len(TEST_ROWS), f"Only found {len(by_name)} imported rows"

    for row in TEST_ROWS:
        name = row[1]
        it = by_name.get(name)
        assert it, f"Row not found: {name}"
        created_ids.append(it["id"])
        # KEY CHECK: jenis_diklat must be empty, NOT 'IKP-KKJ'
        assert it.get("jenis_diklat", "") == "", f"{name}: jenis_diklat should be '' got '{it.get('jenis_diklat')}'"
        assert it.get("metode") == EXPECTED_METODE[name], f"{name}: metode expected {EXPECTED_METODE[name]} got {it.get('metode')}"
        assert it.get("tgl_mulai") == row[2], f"{name}: tgl_mulai mismatch"
        assert it.get("tgl_selesai") == row[3], f"{name}: tgl_selesai mismatch"
        assert int(it.get("jp") or 0) == row[4], f"{name}: jp mismatch"
        assert it.get("kode_judul") == row[0]


def test_manual_add_training(headers):
    payload = {
        "kode_judul": "TEST-MAN-01",
        "nm_judul": "TEST Manual Add",
        "jenis_diklat": "IKP",
        "metode": "IHT",
        "tgl_mulai": "2026-10-01",
        "tgl_selesai": "2026-10-05",
        "angkatan": 1,
        "jumlah_peserta": 10,
        "ruang": "",
        "jp": 24,
        "status": "Terjadwal",
        "honor_status": "Belum Diproses",
        "instruktur": [],
    }
    r = requests.post(f"{API}/trainings", headers=headers, json=payload)
    assert r.status_code in (200, 201), f"Manual add failed: {r.status_code} {r.text}"
    d = r.json()
    assert d["nm_judul"] == "TEST Manual Add"
    assert d["metode"] == "IHT"
    created_ids.append(d["id"])


def test_zzz_cleanup(headers):
    """Cleanup all TEST_ trainings created."""
    if not created_ids:
        return
    r = requests.post(f"{API}/trainings/bulk-delete", headers=headers, json={"ids": created_ids})
    # Accept a few possible outcomes but require success
    assert r.status_code in (200, 204), f"cleanup failed {r.status_code} {r.text}"
