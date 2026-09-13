"""Backend tests for jadwal import/template + master clear/import/template."""
import io
import os
import openpyxl
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://instructor-hub-140.preview.emergentagent.com").rstrip("/")
ADMIN_EMAIL = "admin@plnupdlsemarang.com"
ADMIN_PASSWORD = "Admin@2026"


@pytest.fixture(scope="module")
def auth_headers():
    r = requests.post(f"{BASE_URL}/api/auth/login",
                      json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=15)
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


def _load_xlsx(content: bytes):
    return openpyxl.load_workbook(io.BytesIO(content), data_only=True)


def _make_xlsx(headers, rows):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.append(headers)
    for row in rows:
        ws.append(row)
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return buf


# --- Jadwal template ---
def test_jadwal_template_headers(auth_headers):
    r = requests.get(f"{BASE_URL}/api/jadwal/template", headers=auth_headers, timeout=15)
    assert r.status_code == 200
    wb = _load_xlsx(r.content)
    ws = wb.active
    headers = [ws.cell(1, c).value for c in range(1, ws.max_column + 1)]
    expected = ["Kode Pembelajaran", "Judul Pembelajaran", "Tanggal Mulai",
                "Tanggal Selesai", "Durasi (JP)", "Metode"]
    assert headers == expected, f"headers={headers}"


# --- Jadwal import ---
def test_jadwal_import_inserts_rows(auth_headers):
    buf = _make_xlsx(
        ["Kode Pembelajaran", "Judul Pembelajaran", "Tanggal Mulai",
         "Tanggal Selesai", "Durasi (JP)", "Metode"],
        [
            ["TEST_IMP_A", "TEST_ Import Jadwal A", "2026-04-01", "2026-04-03", 16, "DL"],
            ["TEST_IMP_B", "TEST_ Import Jadwal B", "2026-05-10", "2026-05-14", 40, "HL"],
        ],
    )
    files = {"file": ("test.xlsx", buf.getvalue(),
                      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")}
    r = requests.post(f"{BASE_URL}/api/jadwal/import", files=files,
                      headers=auth_headers, timeout=30)
    assert r.status_code == 200, r.text
    assert r.json()["imported"] == 2

    # verify GET /api/trainings shows them
    r2 = requests.get(f"{BASE_URL}/api/trainings", headers=auth_headers, timeout=20)
    assert r2.status_code == 200
    trainings = r2.json()
    a = next((t for t in trainings if t["nm_judul"] == "TEST_ Import Jadwal A"), None)
    b = next((t for t in trainings if t["nm_judul"] == "TEST_ Import Jadwal B"), None)
    assert a and b
    assert a["tgl_mulai"] == "2026-04-01"
    assert a["tgl_selesai"] == "2026-04-03"
    assert a["jp"] == 16
    assert a["metode"] == "DL"
    assert b["metode"] == "HL"
    assert b["jp"] == 40

    # cleanup
    for t in (a, b):
        requests.delete(f"{BASE_URL}/api/trainings/{t['id']}", headers=auth_headers, timeout=15)


# --- Master Judul ---
def test_master_judul_template_clear_import_roundtrip(auth_headers):
    # Clear
    r = requests.post(f"{BASE_URL}/api/master/judul/clear", headers=auth_headers, timeout=15)
    assert r.status_code == 200
    assert "deleted" in r.json()

    # Verify empty
    r = requests.get(f"{BASE_URL}/api/master/judul", headers=auth_headers, timeout=15)
    assert r.status_code == 200
    assert r.json() == []

    # Template
    r = requests.get(f"{BASE_URL}/api/master/judul/template", headers=auth_headers, timeout=15)
    assert r.status_code == 200
    wb = _load_xlsx(r.content)
    ws = wb.active
    headers = [ws.cell(1, c).value for c in range(1, ws.max_column + 1)]
    assert "Kode" in headers and any("Judul" in (h or "") for h in headers)

    # Import
    buf = _make_xlsx(
        ["Kode", "Nama Judul Pembelajaran", "Durasi (JP)"],
        [["TEST_J1", "TEST_ Judul Satu", 24],
         ["TEST_J2", "TEST_ Judul Dua", 40]],
    )
    files = {"file": ("j.xlsx", buf.getvalue(),
                      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")}
    r = requests.post(f"{BASE_URL}/api/master/judul/import", files=files,
                      headers=auth_headers, timeout=30)
    assert r.status_code == 200, r.text
    assert r.json()["imported"] == 2

    r = requests.get(f"{BASE_URL}/api/master/judul", headers=auth_headers, timeout=15)
    names = [x["nm_judul"] for x in r.json()]
    assert "TEST_ Judul Satu" in names and "TEST_ Judul Dua" in names

    # cleanup: clear again to leave empty as intended
    requests.post(f"{BASE_URL}/api/master/judul/clear", headers=auth_headers, timeout=15)


# --- Master Instruktur ---
def test_master_instruktur_template_clear_import_roundtrip(auth_headers):
    r = requests.post(f"{BASE_URL}/api/master/instruktur/clear", headers=auth_headers, timeout=15)
    assert r.status_code == 200

    r = requests.get(f"{BASE_URL}/api/master/instruktur", headers=auth_headers, timeout=15)
    assert r.json() == []

    r = requests.get(f"{BASE_URL}/api/master/instruktur/template", headers=auth_headers, timeout=15)
    assert r.status_code == 200
    wb = _load_xlsx(r.content)
    ws = wb.active
    headers = [ws.cell(1, c).value for c in range(1, ws.max_column + 1)]
    assert "Nama" in headers and "No. KTP" in headers

    buf = _make_xlsx(
        ["Nama", "NIP", "Grade", "No. HP", "No. KTP", "Nama Bank", "No. Rekening", "NPWP"],
        [["TEST_ Instr One", "N1", "G7", "0811", "KTP1", "BNI", "111", "NPWP1"],
         ["TEST_ Instr Two", "N2", "G8", "0822", "KTP2", "Mandiri", "222", "NPWP2"]],
    )
    files = {"file": ("i.xlsx", buf.getvalue(),
                      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")}
    r = requests.post(f"{BASE_URL}/api/master/instruktur/import", files=files,
                      headers=auth_headers, timeout=30)
    assert r.status_code == 200, r.text
    assert r.json()["imported"] == 2

    r = requests.get(f"{BASE_URL}/api/master/instruktur", headers=auth_headers, timeout=15)
    data = r.json()
    names = [x["nama"] for x in data]
    assert "TEST_ Instr One" in names
    # verify no_ktp persisted
    one = next(x for x in data if x["nama"] == "TEST_ Instr One")
    assert one.get("no_ktp") == "KTP1"

    # cleanup - clear to leave empty
    requests.post(f"{BASE_URL}/api/master/instruktur/clear", headers=auth_headers, timeout=15)
