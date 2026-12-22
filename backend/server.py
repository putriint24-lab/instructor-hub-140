from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import io
import re
import json
import logging
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Annotated

import bcrypt
import jwt
from bson import ObjectId
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, UploadFile, File
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from starlette.middleware.cors import CORSMiddleware
from starlette.responses import StreamingResponse
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr, BeforeValidator, ConfigDict

# ------------------------------------------------------------------ DB
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_ALGORITHM = "HS256"

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("rendiklat")

app = FastAPI(title="Rendiklat API")
api_router = APIRouter(prefix="/api")
bearer_scheme = HTTPBearer(auto_error=False)

# ------------------------------------------------------------------ helpers
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False

def create_access_token(user_id: str, email: str, token_version: int = 0) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "ver": token_version,
        "exp": datetime.now(timezone.utc) + timedelta(days=7),
        "type": "access",
    }
    return jwt.encode(payload, os.environ["JWT_SECRET"], algorithm=JWT_ALGORITHM)

async def get_current_user(
    creds: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> dict:
    if not creds or not creds.credentials:
        raise HTTPException(status_code=401, detail="Tidak terautentikasi")
    token = creds.credentials
    try:
        payload = jwt.decode(token, os.environ["JWT_SECRET"], algorithms=[JWT_ALGORITHM])
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User tidak ditemukan")
        if user.get("active") is False or payload.get("ver", 0) != user.get("token_version", 0):
            raise HTTPException(status_code=401, detail="Sesi berakhir, silakan login kembali")
        user["id"] = str(user["_id"])
        user.pop("_id", None)
        user.pop("password_hash", None)
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token kedaluwarsa")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token tidak valid")

async def require_admin(current=Depends(get_current_user)) -> dict:
    if current.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Hanya admin yang dapat mengelola akun")
    return current

# ------------------------------------------------------------------ models
PyObjectId = Annotated[str, BeforeValidator(str)]

class PeriodeMengajar(BaseModel):
    tgl_mulai: str = ""
    tgl_selesai: str = ""
    jp: int = 0

class Instruktur(BaseModel):
    nama: str
    nip: Optional[str] = ""
    peran: Optional[str] = ""
    no_hp: Optional[str] = ""
    jam_mengajar: int = 0
    tgl_mulai_mengajar: Optional[str] = ""
    tgl_selesai_mengajar: Optional[str] = ""
    periode: List[PeriodeMengajar] = Field(default_factory=list)

class PeriodePembayaran(BaseModel):
    tgl_mulai: str = ""
    tgl_selesai: str = ""
    jp: int = 0
    diproses: bool = False
    kode_transaksi: str = ""
    status_bayar: str = "Tidak Dibayar"
    nilai_bruto: float = 0
    vip: bool = False
    vip_at: str = ""
    vip_by: str = ""

class InstrukturPembayaran(BaseModel):
    nama: str
    nip: str = ""
    kode_transaksi: str = ""
    status_bayar: str = "Tidak Dibayar"
    nilai_bruto: float = 0
    diproses: bool = False
    tgl_mulai_mengajar: str = ""
    tgl_selesai_mengajar: str = ""
    periode: List[PeriodePembayaran] = Field(default_factory=list)

class RuangJadwal(BaseModel):
    ruang: str = ""
    tgl_mulai: str = ""
    tgl_selesai: str = ""

class SesiBL(BaseModel):
    tgl_mulai: str = ""
    tgl_selesai: str = ""

class TrainingBase(BaseModel):
    kode_judul: str
    nm_judul: str
    jenis_diklat: str
    metode: str
    tgl_mulai: str
    tgl_selesai: str
    angkatan: int = 1
    rencana_peserta: int = 0
    realisasi_peserta: int = 0
    realisasi_online: int = 0
    realisasi_offline: int = 0
    link_wag: str = ""
    link_zoom: str = ""
    no_surat_pemanggilan: str = ""
    korespondensi_bantuan_instruktur: str = ""
    no_surat_bantuan_instruktur: str = ""
    nama_penyewa: str = ""
    instansi_penyewa: str = ""
    kontak_penyewa: str = ""
    kelas_gabungan: bool = False
    kelas_utama_id: str = ""
    status_surat_peserta: str = ""
    status_surat_instruktur: str = ""
    menginap_luar: bool = False
    lokasi_menginap: str = ""
    no_surat_penugasan: str = ""
    tgl_surat_penugasan: str = ""
    pemberi_penugasan: str = ""
    sumber_anggaran: str = ""
    asal_unit_peserta: str = ""
    kode_cost_center: str = ""
    kode_gl_account: str = ""
    peserta_online: int = 0
    peserta_offline: int = 0
    sesi_teori: SesiBL = Field(default_factory=SesiBL)
    sesi_praktik: SesiBL = Field(default_factory=SesiBL)
    ruang: str = ""
    ruang_jadwal: List[RuangJadwal] = Field(default_factory=list)
    jp: int = 0
    status: str = "Terjadwal"
    honor_status: str = "Belum Diproses"
    kode_transaksi: Optional[str] = ""
    pic_pembuat_honor: Optional[str] = ""
    honor_processed_at: Optional[str] = None
    honor_pembayaran: List[InstrukturPembayaran] = Field(default_factory=list)
    instruktur: List[Instruktur] = Field(default_factory=list)

class TrainingCreate(TrainingBase):
    pass

class Training(TrainingBase):
    id: Optional[str] = None
    created_at: Optional[str] = None
    updated_at: Optional[str] = None
    peserta_online_calc: Optional[int] = None
    peserta_offline_calc: Optional[int] = None
    peserta_mess: Optional[int] = None
    mess_sumber: Optional[str] = None

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class HonorUpdate(BaseModel):
    honor_status: str
    catatan: Optional[str] = ""

class HonorProcess(BaseModel):
    pic_pembuat_honor: str
    pembayaran: List[InstrukturPembayaran] = Field(default_factory=list)

class BulkDeleteRequest(BaseModel):
    ids: List[str]

class MasterJudulBase(BaseModel):
    kode_judul: str
    nm_judul: str
    total_jp: int = 0

class MasterInstrukturBase(BaseModel):
    nama: str
    nip: Optional[str] = ""
    grade: Optional[str] = ""
    no_hp: Optional[str] = ""
    no_ktp: Optional[str] = ""
    nama_bank: Optional[str] = ""
    no_rekening: Optional[str] = ""
    npwp: Optional[str] = ""

class MasterRuangBase(BaseModel):
    nama_ruangan: str
    kapasitas: int = 0

class CostCenterBase(BaseModel):
    kode: str
    nama: str
    grup: str
    aktif: bool = True

class GlAccountBase(BaseModel):
    kode: str
    nama: str
    aktif: bool = True

# ------------------------------------------------------------------ serialization
def effective_status(doc: dict) -> str:
    base = doc.get("status") or "Draft"
    if base == "Draft":
        return "Draft"
    today = (datetime.now(timezone.utc) + timedelta(hours=7)).date().isoformat()
    tgl_mulai = (doc.get("tgl_mulai") or "").strip()
    tgl_selesai = (doc.get("tgl_selesai") or "").strip()
    if tgl_mulai and today < tgl_mulai:
        return "Terjadwal"
    if tgl_selesai and today > tgl_selesai:
        return "Selesai"
    if tgl_mulai and tgl_selesai and tgl_mulai <= today <= tgl_selesai:
        return "Berlangsung"
    return "Terjadwal"

def compute_peserta(doc: dict):
    metode = doc.get("metode") or ""
    total = int(doc.get("rencana_peserta") or 0)
    if metode == "HL":
        online = int(doc.get("peserta_online") or 0)
        offline = int(doc.get("peserta_offline") or 0)
    elif metode == "ICT":
        online, offline = 0, total
    elif metode == "BL":
        online, offline = total, total
    elif metode == "IHT":
        online, offline = 0, total
    else:  # SL, DL
        online, offline = total, 0
    mess = offline if metode in ("ICT", "BL", "HL") else 0
    if metode == "ICT" and int(doc.get("realisasi_peserta") or 0) > 0:
        mess = int(doc.get("realisasi_peserta"))
    elif metode in ("BL", "HL") and int(doc.get("realisasi_offline") or 0) > 0:
        mess = int(doc.get("realisasi_offline"))
    if doc.get("menginap_luar"):
        mess = 0
    return online, offline, mess

def _instr_pairs(d: dict) -> list:
    seen, out = set(), []
    for i in (d.get("instruktur") or []):
        n = (i.get("nama") or "").strip()
        p = (i.get("nip") or "").strip()
        if n and (n, p) not in seen:
            seen.add((n, p)); out.append((n, p))
    return out

def _shift_day(s: str, n: int) -> str:
    return (datetime.strptime(s[:10], "%Y-%m-%d") + timedelta(days=n)).strftime("%Y-%m-%d")

def mess_sumber(doc: dict) -> str:
    metode = doc.get("metode") or ""
    if metode == "ICT" and int(doc.get("realisasi_peserta") or 0) > 0:
        return "Realisasi"
    if metode in ("BL", "HL") and int(doc.get("realisasi_offline") or 0) > 0:
        return "Realisasi"
    return "Rencana"

def apply_peserta_rules(body) -> None:
    on, off = int(body.realisasi_online or 0), int(body.realisasi_offline or 0)
    if body.metode == "HL":
        body.rencana_peserta = int(body.peserta_online or 0) + int(body.peserta_offline or 0)
        if on + off > 0:
            body.realisasi_peserta = on + off
    elif body.metode == "BL":
        if on + off > 0:
            body.realisasi_peserta = max(on, off)
    else:
        body.realisasi_online = 0
        body.realisasi_offline = 0
    if body.metode not in ("DL", "BL", "HL"):
        body.link_zoom = ""
    if body.jenis_diklat == "PINJAM-SEWA":
        body.no_surat_pemanggilan = ""
        body.korespondensi_bantuan_instruktur = ""
        body.no_surat_bantuan_instruktur = ""
        body.instruktur = []
    else:
        body.nama_penyewa = ""
        body.instansi_penyewa = ""
        body.kontak_penyewa = ""

def serialize(doc: dict) -> dict:
    doc = dict(doc)
    doc["id"] = str(doc.pop("_id"))
    if "status" in doc:
        doc["status"] = effective_status(doc)
    if "metode" in doc:
        online, offline, mess = compute_peserta(doc)
        doc["peserta_online_calc"] = online
        doc["peserta_offline_calc"] = offline
        doc["peserta_mess"] = mess
        doc["mess_sumber"] = mess_sumber(doc)
    return doc

def _instr_intervals(i):
    """Return list of (start,end) date-string pairs for an Instruktur (model or dict)."""
    if isinstance(i, dict):
        per = i.get("periode") or []
        pairs = [((p.get("tgl_mulai") or "").strip(), (p.get("tgl_selesai") or "").strip()) for p in per]
        if not pairs:
            pairs = [((i.get("tgl_mulai_mengajar") or "").strip(), (i.get("tgl_selesai_mengajar") or "").strip())]
    else:
        per = i.periode or []
        pairs = [((p.tgl_mulai or "").strip(), (p.tgl_selesai or "").strip()) for p in per]
        if not pairs:
            pairs = [((i.tgl_mulai_mengajar or "").strip(), (i.tgl_selesai_mengajar or "").strip())]
    return [(s, e) for (s, e) in pairs if s and e]

def derive_instruktur_periode(body: "TrainingCreate"):
    """Keep legacy tgl_mulai/selesai in sync with periode list (min/max)."""
    for i in body.instruktur:
        if i.periode:
            starts = [(p.tgl_mulai or "").strip() for p in i.periode if (p.tgl_mulai or "").strip()]
            ends = [(p.tgl_selesai or "").strip() for p in i.periode if (p.tgl_selesai or "").strip()]
            if starts:
                i.tgl_mulai_mengajar = min(starts)
            if ends:
                i.tgl_selesai_mengajar = max(ends)
            i.jam_mengajar = sum(int(p.jp or 0) for p in i.periode)
        elif (i.tgl_mulai_mengajar or "").strip() and (i.tgl_selesai_mengajar or "").strip():
            i.periode = [PeriodeMengajar(tgl_mulai=i.tgl_mulai_mengajar, tgl_selesai=i.tgl_selesai_mengajar, jp=i.jam_mengajar)]

def validate_instructors(instr: List[Instruktur], tgl_mulai: Optional[str] = None, tgl_selesai: Optional[str] = None):
    for i in instr:
        if i.jam_mengajar < 0 or i.jam_mengajar > 150:
            raise HTTPException(status_code=400, detail="Jam mengajar per instruktur maksimal 150 dalam satu judul pembelajaran")
        for (tm, ts) in _instr_intervals(i):
            if tm > ts:
                raise HTTPException(status_code=400, detail=f"Periode mengajar '{i.nama}': tanggal mulai tidak boleh melewati tanggal selesai")
            if tgl_mulai and tm < tgl_mulai:
                raise HTTPException(status_code=400, detail=f"Periode mengajar '{i.nama}' di luar periode pembelajaran ({tgl_mulai} s/d {tgl_selesai})")
            if tgl_selesai and ts > tgl_selesai:
                raise HTTPException(status_code=400, detail=f"Periode mengajar '{i.nama}' di luar periode pembelajaran ({tgl_mulai} s/d {tgl_selesai})")

def validate_ruang_jadwal(items, tgl_mulai=None, tgl_selesai=None):
    for rj in items:
        tm = (rj.tgl_mulai or "").strip()
        ts = (rj.tgl_selesai or "").strip()
        label = rj.ruang or "ruangan"
        if tm and ts and tm > ts:
            raise HTTPException(status_code=400, detail=f"Jadwal {label}: tanggal mulai tidak boleh melewati tanggal selesai")
        if tgl_mulai and tm and tm < tgl_mulai:
            raise HTTPException(status_code=400, detail=f"Jadwal penggunaan {label} di luar periode pembelajaran ({tgl_mulai} s/d {tgl_selesai})")
        if tgl_selesai and ts and ts > tgl_selesai:
            raise HTTPException(status_code=400, detail=f"Jadwal penggunaan {label} di luar periode pembelajaran ({tgl_mulai} s/d {tgl_selesai})")

# ------------------------------------------------------------------ auth routes
@api_router.post("/auth/login")
async def login(body: LoginRequest):
    email = body.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Email atau kata sandi salah")
    if user.get("active") is False:
        raise HTTPException(status_code=403, detail="Akun dinonaktifkan. Hubungi admin.")
    token = create_access_token(str(user["_id"]), email, user.get("token_version", 0))
    return {
        "token": token,
        "user": {"id": str(user["_id"]), "email": user["email"], "name": user.get("name"), "role": user.get("role")},
    }

@api_router.get("/auth/me")
async def me(current=Depends(get_current_user)):
    return current

# ------------------------------------------------------------------ user management (admin)
USER_ROLES = {"admin", "pengajaran", "umum"}

class UserCreate(BaseModel):
    email: EmailStr
    name: str
    role: str

class UserUpdate(BaseModel):
    name: str
    role: str
    active: bool = True

def _gen_password() -> str:
    import secrets, string
    al = string.ascii_letters + string.digits
    return "".join(secrets.choice(al) for _ in range(10))

def _user_out(u: dict) -> dict:
    return {"id": str(u["_id"]), "email": u["email"], "name": u.get("name", ""), "role": u.get("role", ""),
            "active": u.get("active", True), "created_at": u.get("created_at", "")}

def _check_role(role: str):
    if role not in USER_ROLES:
        raise HTTPException(status_code=400, detail="Peran tidak valid")

@api_router.get("/users")
async def list_users(_=Depends(require_admin)):
    rows = await db.users.find({}).sort("email", 1).to_list(1000)
    return [_user_out(u) for u in rows]

@api_router.post("/users")
async def create_user(body: UserCreate, _=Depends(require_admin)):
    _check_role(body.role)
    email = body.email.lower()
    if not body.name.strip():
        raise HTTPException(status_code=400, detail="Nama wajib diisi")
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="Email sudah terdaftar")
    pw = _gen_password()
    doc = {"email": email, "name": body.name.strip(), "role": body.role, "active": True,
           "password_hash": hash_password(pw), "created_at": datetime.now(timezone.utc).isoformat()}
    res = await db.users.insert_one(doc)
    doc["_id"] = res.inserted_id
    return {**_user_out(doc), "password": pw}

async def _get_user_or_404(uid: str) -> dict:
    try:
        u = await db.users.find_one({"_id": ObjectId(uid)})
    except Exception:
        u = None
    if not u:
        raise HTTPException(status_code=404, detail="Akun tidak ditemukan")
    return u

@api_router.put("/users/{uid}")
async def update_user(uid: str, body: UserUpdate, current=Depends(require_admin)):
    _check_role(body.role)
    u = await _get_user_or_404(uid)
    if uid == current["id"] and (not body.active or body.role != "admin"):
        raise HTTPException(status_code=400, detail="Tidak dapat menonaktifkan atau menurunkan peran akun sendiri")
    upd = {"name": body.name.strip() or u.get("name", ""), "role": body.role, "active": body.active}
    ops = {"$set": upd}
    if not body.active:
        ops["$inc"] = {"token_version": 1}
    await db.users.update_one({"_id": u["_id"]}, ops)
    return _user_out({**u, **upd})

@api_router.post("/users/{uid}/reset-password")
async def reset_user_password(uid: str, _=Depends(require_admin)):
    u = await _get_user_or_404(uid)
    pw = _gen_password()
    await db.users.update_one({"_id": u["_id"]}, {"$set": {"password_hash": hash_password(pw)}, "$inc": {"token_version": 1}})
    return {"email": u["email"], "password": pw}

@api_router.delete("/users/{uid}")
async def delete_user(uid: str, current=Depends(require_admin)):
    u = await _get_user_or_404(uid)
    if uid == current["id"]:
        raise HTTPException(status_code=400, detail="Tidak dapat menghapus akun sendiri")
    await db.users.delete_one({"_id": u["_id"]})
    return {"ok": True}

# ------------------------------------------------------------------ training routes
@api_router.get("/trainings", response_model=List[Training])
async def list_trainings(
    jenis: Optional[str] = None,
    status: Optional[str] = None,
    honor: Optional[str] = None,
    q: Optional[str] = None,
    current=Depends(get_current_user),
):
    query: dict = {}
    if jenis and jenis != "ALL":
        query["jenis_diklat"] = jenis
    if status and status != "ALL":
        pass  # status difilter setelah derivasi (lihat bawah)
    if honor and honor != "ALL":
        if honor == "PENDING":
            query["honor_status"] = {"$ne": "Selesai"}
        elif honor == "Belum Diproses":
            query["honor_status"] = {"$in": [None, "", "Belum Diproses"]}
        else:
            query["honor_status"] = honor
    if q:
        query["$or"] = [
            {"nm_judul": {"$regex": q, "$options": "i"}},
            {"kode_judul": {"$regex": q, "$options": "i"}},
        ]
    docs = await db.trainings.find(query).sort("tgl_mulai", 1).to_list(1000)
    result = [serialize(d) for d in docs]
    if status and status != "ALL":
        result = [r for r in result if r["status"] == status]
    return result

# ------------------------------------------------------------------ activity log
LOG_FIELDS = {
    "kode_judul": "Kode Judul", "nm_judul": "Judul", "jenis_diklat": "Jenis Diklat", "metode": "Metode",
    "tgl_mulai": "Tanggal Mulai", "tgl_selesai": "Tanggal Selesai", "angkatan": "Angkatan", "jp": "JP",
    "rencana_peserta": "Rencana Peserta", "asal_unit_peserta": "Asal Unit Peserta", "realisasi_peserta": "Realisasi Peserta",
    "realisasi_online": "Realisasi Online", "realisasi_offline": "Realisasi Offline",
    "peserta_online": "Rencana Online", "peserta_offline": "Rencana Offline",
    "sesi_teori": "Sesi Teori", "sesi_praktik": "Sesi Praktik", "ruang": "Ruang", "ruang_jadwal": "Jadwal Ruang",
    "instruktur": "Instruktur", "link_wag": "Link WAG", "link_zoom": "Link Zoom",
    "no_surat_penugasan": "No. Surat Penugasan", "tgl_surat_penugasan": "Tanggal Surat Penugasan", "pemberi_penugasan": "Pemberi Penugasan", "sumber_anggaran": "Sumber Anggaran",
    "kode_cost_center": "Kode Cost Center", "kode_gl_account": "Kode GL Account",
    "no_surat_pemanggilan": "No. Srt Peserta",
    "status_surat_peserta": "Status Srt Peserta", "korespondensi_bantuan_instruktur": "Korespondensi Bantuan Instruktur",
    "no_surat_bantuan_instruktur": "No. Srt Instruktur", "status_surat_instruktur": "Status Srt Instruktur",
    "nama_penyewa": "Nama Penyewa", "instansi_penyewa": "Instansi Penyewa", "kontak_penyewa": "Kontak Penyewa",
    "kelas_gabungan": "Kelas Gabungan", "kelas_utama_id": "Kelas Utama", "menginap_luar": "Menginap di Luar UPDL",
    "lokasi_menginap": "Lokasi Menginap", "status": "Status", "honor_status": "Status Honor",
}

def _log_val(field: str, v) -> str:
    if field == "instruktur":
        return ", ".join(f"{i.get('nama', '')}" + (f" ({i.get('nip')})" if i.get("nip") else "") for i in (v or []))
    if field == "ruang_jadwal":
        return "; ".join(f"{r.get('ruang', '')} {r.get('tgl_mulai', '')}–{r.get('tgl_selesai', '')}" for r in (v or []))
    if isinstance(v, dict):
        return " ".join(str(x) for x in v.values() if x not in (None, "", 0))
    if isinstance(v, bool):
        return "Ya" if v else "Tidak"
    return "" if v is None else str(v)

def diff_training(old: dict, new: dict) -> list:
    out = []
    for f, label in LOG_FIELDS.items():
        if f not in new:
            continue
        a, b = _log_val(f, old.get(f)), _log_val(f, new.get(f))
        if a.strip() != b.strip() and not (a in ("", "0", "Tidak") and b in ("", "0", "Tidak")):
            out.append({"field": label, "from": a, "to": b})
    return out

async def log_activity(user: dict, action: str, training: dict, changes: Optional[list] = None, detail: str = ""):
    await db.activity_log.insert_one({
        "training_id": str(training.get("_id", "")),
        "nm_judul": training.get("nm_judul", ""),
        "tgl_mulai": training.get("tgl_mulai", ""),
        "action": action,
        "detail": detail,
        "changes": changes or [],
        "user_email": user.get("email", ""),
        "user_name": user.get("name", ""),
        "user_role": user.get("role", ""),
        "at": datetime.now(timezone.utc).isoformat(),
    })

LOG_ACTIONS = ["Tambah", "Edit", "Hapus", "Import", "Status Honor", "Pembayaran Honor", "Status Surat", "Input VIP"]

@api_router.get("/activity-log")
async def list_activity_log(q: Optional[str] = None, action: Optional[str] = None, user: Optional[str] = None,
                            date_from: Optional[str] = None, date_to: Optional[str] = None,
                            skip: int = 0, limit: int = 50, current=Depends(get_current_user)):
    query = _log_query(q, action, user, date_from, date_to)
    limit = max(1, min(limit, 200))
    total = await db.activity_log.count_documents(query)
    rows = await db.activity_log.find(query, {"_id": 0}).sort("at", -1).skip(max(0, skip)).limit(limit).to_list(limit)
    users = await db.activity_log.distinct("user_email")
    return {"total": total, "items": rows, "users": sorted(users), "actions": LOG_ACTIONS}

WIB = timezone(timedelta(hours=7))
ROLE_NAMES = {"admin": "Admin", "pengajaran": "Bagian Pengajaran", "umum": "Bagian Umum"}

@api_router.get("/activity-log/export")
async def export_activity_log(q: Optional[str] = None, action: Optional[str] = None, user: Optional[str] = None,
                              date_from: Optional[str] = None, date_to: Optional[str] = None, current=Depends(get_current_user)):
    query = _log_query(q, action, user, date_from, date_to)
    rows = await db.activity_log.find(query, {"_id": 0}).sort("at", -1).to_list(20000)
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Riwayat Perubahan"
    thin = Side(style="thin", color="CBD5E1")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    ws.cell(1, 1, "RIWAYAT PERUBAHAN DATA JADWAL PEMBELAJARAN").font = Font(bold=True, size=14, color="0A2463")
    flt = [f"Periode: {date_from or 'awal'} s/d {date_to or 'sekarang'}"]
    if action and action != "ALL":
        flt.append(f"Aksi: {action}")
    if user and user != "ALL":
        flt.append(f"Akun: {user}")
    if q:
        flt.append(f"Judul: {q}")
    ws.cell(2, 1, " | ".join(flt) + f" | Dicetak: {datetime.now(WIB).strftime('%d/%m/%Y %H:%M')} WIB").font = Font(italic=True, color="475569")
    headers = ["No", "Waktu (WIB)", "Aksi", "Judul Pembelajaran", "Tgl Mulai Jadwal", "Nama Akun", "Email", "Bagian", "Rincian Perubahan", "Keterangan"]
    for ci, h in enumerate(headers, 1):
        c = ws.cell(4, ci, h)
        c.fill = PatternFill("solid", fgColor="0A2463"); c.font = Font(color="FFFFFF", bold=True)
        c.border = border; c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
    for ri, it in enumerate(rows, start=5):
        at = datetime.fromisoformat(it["at"]).astimezone(WIB).replace(tzinfo=None)
        tgl = datetime.strptime(it["tgl_mulai"][:10], "%Y-%m-%d") if it.get("tgl_mulai") else "-"
        changes = "\n".join(f"{c['field']}: {c.get('from') or '(kosong)'} → {c.get('to') or '(kosong)'}" for c in it.get("changes") or [])
        vals = [ri - 4, at, it.get("action"), it.get("nm_judul") or "-", tgl, it.get("user_name") or "-", it.get("user_email"),
                ROLE_NAMES.get(it.get("user_role"), it.get("user_role") or "-"), changes or "-", it.get("detail") or "-"]
        for ci, v in enumerate(vals, 1):
            c = ws.cell(ri, ci, v); c.border = border
            c.alignment = Alignment(vertical="top", wrap_text=ci in (4, 9, 10))
        ws.cell(ri, 2).number_format = "DD/MM/YYYY HH:MM"
        ws.cell(ri, 5).number_format = "DD/MM/YYYY"
    if not rows:
        ws.cell(5, 1, "Tidak ada riwayat perubahan untuk filter ini.")
    for ci, w in enumerate([5, 17, 16, 40, 13, 24, 32, 18, 60, 30], 1):
        ws.column_dimensions[openpyxl.utils.get_column_letter(ci)].width = w
    ws.freeze_panes = "A5"
    ws.auto_filter.ref = f"A4:J{max(4, len(rows) + 4)}"
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    fname = f"riwayat_perubahan_{date_from or 'awal'}_{date_to or 'sekarang'}.xlsx"
    return StreamingResponse(buf, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                             headers={"Content-Disposition": f'attachment; filename="{fname}"'})

def _log_query(q, action, user, date_from, date_to) -> dict:
    query: dict = {}
    if q:
        query["nm_judul"] = {"$regex": re.escape(q), "$options": "i"}
    if action and action != "ALL":
        query["action"] = action
    if user and user != "ALL":
        query["user_email"] = user
    if date_from or date_to:
        rng = {}
        wib = timezone(timedelta(hours=7))
        try:
            if date_from:
                rng["$gte"] = datetime.fromisoformat(date_from).replace(tzinfo=wib).astimezone(timezone.utc).isoformat()
            if date_to:
                end = datetime.fromisoformat(date_to).replace(tzinfo=wib) + timedelta(days=1)
                rng["$lt"] = end.astimezone(timezone.utc).isoformat()
        except ValueError:
            raise HTTPException(status_code=400, detail="Format tanggal tidak valid")
        query["at"] = rng
    return query

BIDANG_OPTIONS = ["Bidang PMP", "Bidang PKP", "Bidang P&K", "Bidang OEA1", "Bidang OEA2", "Bidang OEA3", "Bidang EA1", "Bidang EA2", "Bidang SA"]

NO_COST_JENIS = ("PINJAM-SEWA",)
OLD_CC_NAMES = {
    "8820101024A": "SRM PMP",
    "8220230": "ManajerUdiklat8213", "82201332": "MB PLKSN PMBJ8213",
    "82200110": "SRM PMP", "82200111": "Man Ren, Eva Pemb, & Kin", "82200112": "Man Ren dan Eva Pemb Anak Prshn",
    "82200113": "Man Lola Pemb, Ass, & Sert", "82200114": "Man Manj Mutu & Sist Manj Trntgrs", "82200115": "Man Manj Pengetahuan",
    "82200120": "SRM OEA 1", "82200121": "Man Acd Konstr & Manj Proyk", "82200122": "Man Acd Supply Chain",
    "82200123": "Man Acd Manj Kit", "82200124": "Man Acd Enrg Primer",
    "82200130": "SRM Enabler Academy 2", "82200131": "Man Acd Leadership", "82200132": "Man Acd Bus Dev",
    "82200133": "Man Acd Ris & Kepth", "82200134": "Man Acd Legal & Reg", "82200135": "Man Acd Keu",
    "82200140": "SRM Pngmbgn & Kmtrn", "82200141": "Man Lola Kmitrn & Rnt Psk", "82200142": "Man Pngmbgn Instr, Assr, & Kons",
    "82200143": "Man Pngmbgn Mat Dig", "82200144": "Man Pngmbgn Prajab & Purna", "82200145": "Man Pngmbngn Lab",
    "82200150": "SRM OEA 2", "82200151": "Man Acd Transm", "82200152": "Man Acd OpSis & Fasop", "82200153": "Man Acd Ren Sist & Aset Manj",
    "82200160": "SRM OEA 3", "82200161": "Man Acd Distr", "82200162": "Man Acd Niaga, Sar, & Penj", "82200163": "Man Acd Cust Exp dan YanGan",
    "82200170": "SRM SA", "82200171": "Man Acd Smrt Grd & Dkrbn Sist Erg", "82200172": "Man Acd Erg Baru & Erg Strg Syst",
    "82200173": "Man Acd Erg Trbrkn", "82200174": "Man Acd Non Tech Sust",
    "82200180": "SRM EA 1", "82200181": "Man Acd HC & GA", "82200182": "Man Acd Pnlt & Pngmbngn, HarList & Sert",
    "82200183": "Man Acd Corp Secrtry", "82200184": "Man Acd Dig & TI", "82200185": "Man Acd HSSE",
    "821300024I": "ManajerUdiklat8213", "821300064I": "MB PLKSN PMBJ8213",
    "820101024A": "SRM PMP", "820101054A": "Man Ren, Eva Pemb, & Kin", "820101044A": "Man Ren dan Eva Pemb Anak Prshn",
    "820101014A": "Man Lola Pemb, Ass, & Sert", "820101064A": "Man Manj Mutu & Sist Manj Trntgrs",
    "820103064I": "SRM Enabler Academy 2", "820103024I": "Man Acd Leadership", "820103014I": "Man Acd Bus Dev",
    "820103054I": "Man Acd Ris & Kepth", "820103034I": "Man Acd Legal & Reg", "820103044I": "Man Acd Keu",
    "820104064I": "SRM Pngmbgn & Kmtrn", "820104024I": "Man Lola Kmitrn & Rnt Psk", "820104054I": "Man Pngmbgn Instr, Assr, & Kons",
    "820104034I": "Man Pngmbgn Mat Dig", "820104014I": "Man Pngmbgn Prajab & Purna", "820104044I": "Man Pngmbngn Lab",
    "820102064I": "SRM OEA 1", "820102024I": "Man Acd Konstr & Manj Proyk", "820102034I": "Man Acd Supply Chain",
    "820102054I": "Man Acd Manj Kit", "820102044I": "Man Acd Enrg Primer",
    "820109044I": "SRM OEA 2", "820109034I": "Man Acd Transm", "820109014I": "Man Acd OpSis & Fasop", "820109024I": "Man Acd Ren Sist & Aset Manj",
    "820106044A": "SRM OEA 3", "820106034A": "Man Acd Distr", "820106014I": "Man Acd Niaga, Sar, & Penj", "820106024I": "Man Acd Cust Exp dan YanGan",
    "820108064I": "SRM EA 1", "820100184I": "Man Acd HC & GA", "820108024I": "Man Acd Pnlt & Pngmbngn, HarList & Sert",
    "820108034I": "Man Acd Corp Secrtry", "820108044I": "Man Acd Dig & TI", "820108054I": "Man Acd HSSE",
    "820107054I": "SRM SA", "820107014I": "Man Acd Smrt Grd & Dkrbn Sist Erg", "820107024I": "Man Acd Erg Baru & Erg Strg Syst",
    "820107034I": "Man Acd Erg Trbrkn", "820107044I": "Man Acd Non Tech Sust",
}
CURRENT_CC = {
    "82201330": "ManajerUdiklat8213", "82201332": "MB PLKSN PMBJ8213",
    "8212110": "SRM PMP", "8212111": "Man Ren, Eva Pemb, & Kin", "8212112": "Man Ren dan Eva Pemb Anak Prshn",
    "8212113": "Man Lola Pemb, Ass, & Sert", "82120112": "Man Manj Mutu & Sist Manj Trntgrs", "82200115": "Man Manj Pengetahuan",
    "8220130": "SRM Enabler Academy 2", "8220131": "Man Acd Leadership", "8220132": "Man Acd Bus Dev",
    "8220133": "Man Acd Ris & Kepth", "8220134": "Man Acd Legal & Reg", "8220135": "Man Acd Keu",
    "8220140": "SRM Pngmbgn & Kmtrn", "8220141": "Man Lola Kmitrn & Rnt Psk", "8220142": "Man Pngmbgn Instr, Assr, & Kons",
    "8220143": "Man Pngmbgn Mat Dig", "8220144": "Man Pngmbgn Prajab & Purna", "8220145": "Man Pngmbngn Lab",
    "8220120": "SRM OEA 1", "8220121": "Man Acd Konstr & Manj Proyk", "8220122": "Man Acd Supply Chain",
    "8220123": "Man Acd Manj Kit", "8220124": "Man Acd Enrg Primer",
    "82200150": "SRM OEA 2", "82200151": "Man Acd Transm", "82200152": "Man Acd OpSis & Fasop", "82200153": "Man Acd Ren Sist & Aset Manj",
    "8212160": "SRM OEA 3", "8220161": "Man Acd Distr", "82200160": "Man Acd Niaga, Sar, & Penj", "82200161": "Man Acd Cust Exp dan YanGan",
    "82200180": "SRM EA 1", "82200181": "Man Acd HC & GA", "82200182": "Man Acd Pnlt & Pngmbngn, HarList & Sert",
    "82200183": "Man Acd Corp Secrtry", "82200184": "Man Acd Dig & TI", "82200185": "Man Acd HSSE",
    "82200170": "SRM SA", "82200171": "Man Acd Smrt Grd & Dkrbn Sist Erg", "82200172": "Man Acd Erg Baru & Erg Strg Syst",
    "82200173": "Man Acd Erg Trbrkn", "82200174": "Man Acd Non Tech Sust",
}
CC_NAMES = {**OLD_CC_NAMES, **CURRENT_CC}
CC_GROUPS = ["IKP-KKJ", "Bidang PMP", "Bidang EA2", "Bidang P&K", "Bidang OEA1", "Bidang OEA2", "Bidang OEA3", "Bidang EA1", "Bidang SA"]
_CC_GROUP_SIZES = [2, 6, 6, 6, 5, 4, 4, 6, 5]


def _cc_seed_rows():
    items, rows, i = list(CURRENT_CC.items()), [], 0
    for grup, n in zip(CC_GROUPS, _CC_GROUP_SIZES):
        for urutan, (kode, nama) in enumerate(items[i:i + n]):
            rows.append({"kode": kode, "nama": nama, "grup": grup, "aktif": kode != "82200115", "urutan": urutan})
        i += n
    return rows


async def seed_cost_centers():
    if await db.master_cost_center.count_documents({}) == 0:
        await db.master_cost_center.insert_many(_cc_seed_rows())
    if await db.master_gl_account.count_documents({}) == 0:
        await db.master_gl_account.insert_one({"kode": "6105300200", "nama": "Beban Jasdik", "aktif": True})


async def cc_names() -> dict:
    docs = await db.master_cost_center.find({}, {"kode": 1, "nama": 1}).to_list(2000)
    return {**OLD_CC_NAMES, **{d["kode"]: d["nama"] for d in docs}}


async def old_cc_map() -> dict:
    docs = await db.master_cost_center.find({}, {"kode": 1, "nama": 1, "aktif": 1}).to_list(2000)
    codes = {d["kode"] for d in docs}
    by_name = {d["nama"]: d["kode"] for d in docs if d.get("aktif")}
    return {k: by_name[n] for k, n in OLD_CC_NAMES.items() if k not in codes and n in by_name}

def normalize_penugasan(body: TrainingCreate):
    if body.jenis_diklat in NO_COST_JENIS:
        body.kode_cost_center = ""
        body.kode_gl_account = ""
    body.kode_cost_center = body.kode_cost_center.strip()
    body.kode_gl_account = body.kode_gl_account.strip()
    if body.jenis_diklat == "IKP-KKJ":
        body.no_surat_penugasan = ""
        body.tgl_surat_penugasan = ""
    if body.jenis_diklat in ("IKP-KKJ", "PINJAM-SEWA"):
        body.pemberi_penugasan = ""
        body.sumber_anggaran = ""
    for f, label in (("pemberi_penugasan", "Pemberi Penugasan"), ("sumber_anggaran", "Sumber Anggaran")):
        if getattr(body, f) and getattr(body, f) not in BIDANG_OPTIONS:
            raise HTTPException(status_code=400, detail=f"{label} tidak valid")

@api_router.post("/trainings", response_model=Training)
async def create_training(body: TrainingCreate, current=Depends(get_current_user)):
    derive_instruktur_periode(body)
    normalize_penugasan(body)
    if body.jenis_diklat == "PINJAM-SEWA" or body.kelas_gabungan:
        body.instruktur = []
    if not body.menginap_luar:
        body.lokasi_menginap = ""
    elif not body.lokasi_menginap.strip():
        raise HTTPException(status_code=400, detail="Lokasi menginap peserta wajib diisi")
    if not body.kelas_gabungan:
        body.kelas_utama_id = ""
    validate_instructors(body.instruktur, body.tgl_mulai, body.tgl_selesai)
    validate_ruang_jadwal(body.ruang_jadwal, body.tgl_mulai, body.tgl_selesai)
    await check_instruktur_conflicts(body)
    apply_peserta_rules(body)
    doc = body.model_dump()
    await honor_from_main(doc)
    doc["status"] = "Draft"
    now = datetime.now(timezone.utc).isoformat()
    doc["created_at"] = now
    doc["updated_at"] = now
    res = await db.trainings.insert_one(doc)
    created = await db.trainings.find_one({"_id": res.inserted_id})
    await log_activity(current, "Tambah", created)
    return serialize(created)

@api_router.post("/trainings/bulk-delete")
async def bulk_delete_trainings(body: BulkDeleteRequest, current=Depends(get_current_user)):
    oids = []
    for i in body.ids:
        try:
            oids.append(ObjectId(i))
        except Exception:
            continue
    if not oids:
        return {"deleted": 0}
    gone = await db.trainings.find({"_id": {"$in": oids}}, {"nm_judul": 1, "tgl_mulai": 1}).to_list(len(oids))
    res = await db.trainings.delete_many({"_id": {"$in": oids}})
    for g in gone:
        await log_activity(current, "Hapus", g, detail="Hapus massal")
    await db.honor_history.delete_many({"training_id": {"$in": body.ids}})
    await db.honor_instruktur_history.delete_many({"training_id": {"$in": body.ids}})
    return {"deleted": res.deleted_count}


@api_router.get("/cost-center/old-count")
async def old_cost_center_count(current=Depends(get_current_user)):
    return {"count": await db.trainings.count_documents({"kode_cost_center": {"$in": list(await old_cc_map())}})}


@api_router.post("/cost-center/migrate")
async def migrate_old_cost_center(current=Depends(get_current_user)):
    cmap = await old_cc_map()
    docs = await db.trainings.find({"kode_cost_center": {"$in": list(cmap)}}, {"nm_judul": 1, "tgl_mulai": 1, "kode_cost_center": 1}).to_list(5000)
    for d in docs:
        old, new = d["kode_cost_center"], cmap[d["kode_cost_center"]]
        await db.trainings.update_one({"_id": d["_id"]}, {"$set": {"kode_cost_center": new}})
        await log_activity(current, "Edit", d, [{"field": "Kode Cost Center", "from": old, "to": new}], detail="Ganti kode lama massal")
    return {"updated": len(docs)}

@api_router.get("/trainings/{tid}", response_model=Training)
async def get_training(tid: str, current=Depends(get_current_user)):
    doc = await db.trainings.find_one({"_id": ObjectId(tid)})
    if not doc:
        raise HTTPException(status_code=404, detail="Judul pembelajaran tidak ditemukan")
    return serialize(doc)

def is_overdue(d: dict) -> bool:
    return effective_status(d) == "Selesai" and d.get("honor_status", "Belum Diproses") != "Selesai"

async def check_instruktur_conflicts(body: TrainingCreate, exclude_id: Optional[str] = None):
    """Block the same instructor from teaching in two DIFFERENT trainings on overlapping dates."""
    for i in body.instruktur:
        nama = (i.nama or "").strip()
        if not nama:
            continue
        my = _instr_intervals(i) or [((body.tgl_mulai or ""), (body.tgl_selesai or ""))]
        my = [(s, e) for (s, e) in my if s and e]
        if not my:
            continue
        query: dict = {"instruktur.nama": nama}
        if exclude_id:
            query["_id"] = {"$ne": ObjectId(exclude_id)}
        others = await db.trainings.find(query).to_list(3000)
        for o in others:
            for oi in (o.get("instruktur", []) or []):
                if (oi.get("nama") or "").strip() != nama:
                    continue
                other = _instr_intervals(oi) or [(o.get("tgl_mulai", ""), o.get("tgl_selesai", ""))]
                for (istart, iend) in my:
                    for (ostart, oend) in other:
                        if not ostart or not oend:
                            continue
                        if istart <= oend and ostart <= iend:
                            raise HTTPException(
                                status_code=400,
                                detail=f"Instruktur '{nama}' bentrok jadwal: sudah mengajar di diklat lain '{o.get('nm_judul')}' ({ostart} s/d {oend}). Seorang instruktur tidak dapat mengajar di 2 diklat berbeda pada tanggal yang sama.",
                            )

async def record_honor_history(training: dict, frm, to, user: dict, catatan: str = ""):
    await db.honor_history.insert_one({
        "training_id": str(training["_id"]),
        "nm_judul": training.get("nm_judul"),
        "from_status": frm,
        "to_status": to,
        "catatan": catatan or "",
        "changed_by": user.get("email"),
        "changed_by_name": user.get("name"),
        "changed_at": datetime.now(timezone.utc).isoformat(),
    })

async def record_instruktur_history(training: dict, entry: dict, action: str, user: dict, pic: str = ""):
    await db.honor_instruktur_history.insert_one({
        "training_id": str(training["_id"]),
        "instruktur_nama": entry["nama"],
        "action": action,
        "kode_transaksi": entry.get("kode_transaksi", ""),
        "status_bayar": entry.get("status_bayar", ""),
        "nilai_bruto": entry.get("nilai_bruto", 0),
        "tgl_mulai_mengajar": entry.get("tgl_mulai_mengajar", ""),
        "tgl_selesai_mengajar": entry.get("tgl_selesai_mengajar", ""),
        "pic": pic or "",
        "changed_by": user.get("email"),
        "changed_by_name": user.get("name"),
        "changed_at": datetime.now(timezone.utc).isoformat(),
    })

async def honor_from_main(doc: dict) -> None:
    if doc.get("kelas_gabungan") and doc.get("kelas_utama_id"):
        try:
            main = await db.trainings.find_one({"_id": ObjectId(doc["kelas_utama_id"])})
        except Exception:
            main = None
        if main:
            doc["honor_status"] = main.get("honor_status") or "Belum Diproses"

async def sync_gabungan_honor(main_id: str) -> None:
    main = await db.trainings.find_one({"_id": ObjectId(main_id)})
    if main:
        await db.trainings.update_many(
            {"kelas_gabungan": True, "kelas_utama_id": main_id},
            {"$set": {"honor_status": main.get("honor_status") or "Belum Diproses"}},
        )

@api_router.put("/trainings/{tid}", response_model=Training)
async def update_training(tid: str, body: TrainingCreate, current=Depends(get_current_user)):
    derive_instruktur_periode(body)
    normalize_penugasan(body)
    if body.jenis_diklat == "PINJAM-SEWA" or body.kelas_gabungan:
        body.instruktur = []
    if not body.menginap_luar:
        body.lokasi_menginap = ""
    elif not body.lokasi_menginap.strip():
        raise HTTPException(status_code=400, detail="Lokasi menginap peserta wajib diisi")
    if not body.kelas_gabungan:
        body.kelas_utama_id = ""
    validate_instructors(body.instruktur, body.tgl_mulai, body.tgl_selesai)
    validate_ruang_jadwal(body.ruang_jadwal, body.tgl_mulai, body.tgl_selesai)
    await check_instruktur_conflicts(body, exclude_id=tid)
    existing = await db.trainings.find_one({"_id": ObjectId(tid)})
    if not existing:
        raise HTTPException(status_code=404, detail="Judul pembelajaran tidak ditemukan")
    apply_peserta_rules(body)
    doc = body.model_dump()
    await honor_from_main(doc)
    doc["updated_at"] = datetime.now(timezone.utc).isoformat()
    await db.trainings.update_one({"_id": ObjectId(tid)}, {"$set": doc})
    changes = diff_training(existing, doc)
    if changes:
        await log_activity(current, "Edit", {**existing, **doc}, changes)
    await sync_gabungan_honor(tid)
    old_honor = existing.get("honor_status", "Belum Diproses")
    if doc.get("honor_status") != old_honor:
        await record_honor_history(existing, old_honor, doc.get("honor_status"), current)
    updated = await db.trainings.find_one({"_id": ObjectId(tid)})
    return serialize(updated)

@api_router.delete("/trainings/{tid}")
async def delete_training(tid: str, current=Depends(get_current_user)):
    existing = await db.trainings.find_one({"_id": ObjectId(tid)})
    if not existing:
        raise HTTPException(status_code=404, detail="Judul pembelajaran tidak ditemukan")
    await db.trainings.delete_one({"_id": existing["_id"]})
    await log_activity(current, "Hapus", existing)
    await db.honor_history.delete_many({"training_id": tid})
    await db.honor_instruktur_history.delete_many({"training_id": tid})
    return {"ok": True}

@api_router.patch("/trainings/{tid}/honor", response_model=Training)
async def update_honor(tid: str, body: HonorUpdate, current=Depends(get_current_user)):
    if body.honor_status == "Selesai":
        raise HTTPException(status_code=400, detail="Gunakan proses pembayaran honor (Kode Transaksi & PIC) untuk menandai Selesai")
    existing = await db.trainings.find_one({"_id": ObjectId(tid)})
    if not existing:
        raise HTTPException(status_code=404, detail="Judul pembelajaran tidak ditemukan")
    old_honor = existing.get("honor_status", "Belum Diproses")
    await db.trainings.update_one(
        {"_id": ObjectId(tid)},
        {"$set": {"honor_status": body.honor_status, "updated_at": datetime.now(timezone.utc).isoformat()}},
    )
    if body.honor_status != old_honor:
        await record_honor_history(existing, old_honor, body.honor_status, current, body.catatan)
        await log_activity(current, "Status Honor", existing, [{"field": "Status Honor", "from": old_honor, "to": body.honor_status}], body.catatan or "")
    await sync_gabungan_honor(tid)
    updated = await db.trainings.find_one({"_id": ObjectId(tid)})
    return serialize(updated)

STATUS_BAYAR_OPTS = {"Dibayar Penuh", "Dibayar Sebagian", "Tidak Dibayar", "Ditunda", "Tidak Diproses"}

@api_router.post("/trainings/{tid}/honor/process", response_model=Training)
async def process_honor(tid: str, body: HonorProcess, current=Depends(get_current_user)):
    if not body.pic_pembuat_honor.strip():
        raise HTTPException(status_code=400, detail="PIC Pembuat Honor wajib diisi")
    existing = await db.trainings.find_one({"_id": ObjectId(tid)})
    if not existing:
        raise HTTPException(status_code=404, detail="Judul pembelajaran tidak ditemukan")
    jumlah_instruktur = len(existing.get("instruktur", []) or [])
    if len(body.pembayaran) != jumlah_instruktur:
        raise HTTPException(status_code=400, detail=f"Jumlah data pembayaran harus sama dengan jumlah instruktur ({jumlah_instruktur})")
    old_list = existing.get("honor_pembayaran", []) or []
    old_pay = {(p.get("nama"), p.get("nip") or ""): p for p in old_list}
    old_pay_nama = {p.get("nama"): p for p in old_list if not p.get("nip")}
    pic = body.pic_pembuat_honor.strip()
    pembayaran = []
    total_periode = 0
    processed_periode = 0
    changed_entries = []
    for p in body.pembayaran:
        o = old_pay.get((p.nama, (p.nip or "").strip())) or old_pay_nama.get(p.nama) or {}
        old_periods = {(pp.get("tgl_mulai", ""), pp.get("tgl_selesai", "")): pp for pp in (o.get("periode") or [])}
        periode_entries = []
        proc_codes, proc_status, proc_starts, proc_ends = [], [], [], []
        proc_bruto = 0.0
        for pp in p.periode:
            total_periode += 1
            diproses = bool(pp.diproses)
            tidak_diproses = pp.status_bayar == "Tidak Diproses"
            if diproses:
                if not tidak_diproses and not pp.kode_transaksi.strip():
                    raise HTTPException(status_code=400, detail=f"Kode Transaksi untuk instruktur '{p.nama}' (periode {pp.tgl_mulai} s/d {pp.tgl_selesai}) wajib diisi")
                if pp.status_bayar not in STATUS_BAYAR_OPTS:
                    raise HTTPException(status_code=400, detail=f"Status pembayaran tidak valid untuk instruktur '{p.nama}'")
                if not (pp.tgl_mulai or "").strip() or not (pp.tgl_selesai or "").strip():
                    raise HTTPException(status_code=400, detail=f"Tanggal periode mengajar wajib diisi untuk instruktur '{p.nama}'")
                processed_periode += 1
            pentry = {
                "tgl_mulai": (pp.tgl_mulai or "").strip(),
                "tgl_selesai": (pp.tgl_selesai or "").strip(),
                "jp": int(pp.jp or 0),
                "diproses": diproses,
                "kode_transaksi": "" if tidak_diproses else pp.kode_transaksi.strip(),
                "status_bayar": pp.status_bayar,
                "nilai_bruto": 0.0 if tidak_diproses else float(pp.nilai_bruto or 0),
            }
            periode_entries.append(pentry)
            if diproses:
                prev = old_periods.get((pentry["tgl_mulai"], pentry["tgl_selesai"])) or {}
                if prev.get("vip"):
                    pentry.update(vip=True, vip_at=prev.get("vip_at", ""), vip_by=prev.get("vip_by", ""))
            if diproses:
                if pentry["kode_transaksi"]:
                    proc_codes.append(pentry["kode_transaksi"])
                proc_status.append(pentry["status_bayar"])
                proc_starts.append(pentry["tgl_mulai"])
                proc_ends.append(pentry["tgl_selesai"])
                proc_bruto += pentry["nilai_bruto"]
                old_pp = old_periods.get((pentry["tgl_mulai"], pentry["tgl_selesai"]))
                was = bool(old_pp.get("diproses")) if old_pp else False
                diff = (
                    old_pp is None or not was
                    or (old_pp.get("kode_transaksi") or "") != pentry["kode_transaksi"]
                    or (old_pp.get("status_bayar") or "") != pentry["status_bayar"]
                    or float(old_pp.get("nilai_bruto", 0) or 0) != pentry["nilai_bruto"]
                )
                if diff:
                    changed_entries.append(({
                        "nama": p.nama,
                        "kode_transaksi": pentry["kode_transaksi"],
                        "status_bayar": pentry["status_bayar"],
                        "nilai_bruto": pentry["nilai_bruto"],
                        "tgl_mulai_mengajar": pentry["tgl_mulai"],
                        "tgl_selesai_mengajar": pentry["tgl_selesai"],
                        "_from": f"{old_pp.get('status_bayar', '')} {old_pp.get('kode_transaksi', '')}".strip() if (old_pp and was) else "",
                    }, "Diproses" if (old_pp is None or not was) else "Diubah"))
        any_proc = len(proc_status) > 0
        agg_status = (proc_status[0] if len(set(proc_status)) == 1 else "Dibayar Sebagian") if proc_status else "Tidak Dibayar"
        entry = {
            "nama": p.nama,
            "nip": (p.nip or "").strip(),
            "kode_transaksi": "; ".join(proc_codes),
            "status_bayar": agg_status,
            "nilai_bruto": proc_bruto,
            "diproses": any_proc,
            "tgl_mulai_mengajar": min(proc_starts) if proc_starts else "",
            "tgl_selesai_mengajar": max(proc_ends) if proc_ends else "",
            "periode": periode_entries,
        }
        pembayaran.append(entry)
    if processed_periode == 0:
        new_status = "Belum Diproses"
    elif total_periode > 0 and processed_periode == total_periode:
        new_status = "Selesai"
    else:
        new_status = "Diproses Sebagian"
    processed_count = processed_periode
    now = datetime.now(timezone.utc).isoformat()
    old_honor = existing.get("honor_status", "Belum Diproses")
    await db.trainings.update_one(
        {"_id": ObjectId(tid)},
        {"$set": {
            "honor_status": new_status,
            "kode_transaksi": "; ".join(e["kode_transaksi"] for e in pembayaran if e["diproses"] and e["kode_transaksi"]),
            "pic_pembuat_honor": pic,
            "honor_pembayaran": pembayaran,
            "honor_processed_at": now if processed_count > 0 else None,
            "updated_at": now,
        }},
    )
    for entry, action in changed_entries:
        await record_instruktur_history(existing, entry, action, current, pic)
    pay_changes = [{"field": f"Honor {e['nama']}", "from": e.get("_from", ""), "to": f"{e.get('status_bayar', '')} {e.get('kode_transaksi', '')}".strip()} for e, _a in changed_entries]
    if new_status != old_honor:
        pay_changes.insert(0, {"field": "Status Honor", "from": old_honor, "to": new_status})
    if pay_changes:
        await log_activity(current, "Pembayaran Honor", existing, pay_changes, f"PIC: {pic}")
    if new_status != old_honor:
        kode_gabungan = "; ".join(f"{e['nama']}:{e['kode_transaksi']} ({e['status_bayar']})" for e in pembayaran if e["diproses"])
        await record_honor_history(
            existing, old_honor, new_status, current,
            f"PIC: {pic}; Diproses {processed_periode}/{total_periode} periode" + (f"; {kode_gabungan}" if kode_gabungan else ""),
        )
    await sync_gabungan_honor(tid)
    updated = await db.trainings.find_one({"_id": ObjectId(tid)})
    return serialize(updated)

@api_router.get("/trainings/{tid}/instruktur-history")
async def instruktur_history(tid: str, nama: Optional[str] = None, current=Depends(get_current_user)):
    query: dict = {"training_id": tid}
    if nama:
        query["instruktur_nama"] = nama
    docs = await db.honor_instruktur_history.find(query).sort("changed_at", -1).to_list(500)
    return [
        {
            "instruktur_nama": d.get("instruktur_nama"),
            "action": d.get("action"),
            "kode_transaksi": d.get("kode_transaksi", ""),
            "status_bayar": d.get("status_bayar", ""),
            "nilai_bruto": d.get("nilai_bruto", 0),
            "tgl_mulai_mengajar": d.get("tgl_mulai_mengajar", ""),
            "tgl_selesai_mengajar": d.get("tgl_selesai_mengajar", ""),
            "pic": d.get("pic", ""),
            "changed_by": d.get("changed_by"),
            "changed_by_name": d.get("changed_by_name"),
            "changed_at": d.get("changed_at"),
        }
        for d in docs
    ]

@api_router.get("/trainings/{tid}/honor-history")
async def honor_history(tid: str, current=Depends(get_current_user)):
    docs = await db.honor_history.find({"training_id": tid}).sort("changed_at", -1).to_list(500)
    return [
        {
            "from_status": d.get("from_status"),
            "to_status": d.get("to_status"),
            "catatan": d.get("catatan", ""),
            "changed_by": d.get("changed_by"),
            "changed_by_name": d.get("changed_by_name"),
            "changed_at": d.get("changed_at"),
        }
        for d in docs
    ]

@api_router.get("/notifications/honor")
async def honor_notifications(current=Depends(get_current_user)):
    docs = await db.trainings.find({"honor_status": {"$ne": "Selesai"}, "kelas_gabungan": {"$ne": True}}).sort("tgl_selesai", 1).to_list(1000)
    items = [
        {
            "id": str(d["_id"]),
            "nm_judul": d.get("nm_judul"),
            "kode_judul": d.get("kode_judul"),
            "honor_status": d.get("honor_status", "Belum Diproses"),
            "tgl_selesai": d.get("tgl_selesai"),
            "overdue": is_overdue(d),
        }
        for d in docs
    ]
    overdue = sum(1 for i in items if i["overdue"])
    return {"count": len(items), "overdue": overdue, "items": items}

class SuratUpdate(BaseModel):
    jenis: str
    status: str
    nomor: str = ""

@api_router.patch("/trainings/{tid}/surat", response_model=Training)
async def update_surat(tid: str, body: SuratUpdate, current=Depends(get_current_user)):
    fields = {"peserta": ("no_surat_pemanggilan", "status_surat_peserta"),
              "instruktur": ("no_surat_bantuan_instruktur", "status_surat_instruktur")}
    if body.jenis not in fields or body.status not in ("Belum", "Diproses", "Sudah"):
        raise HTTPException(status_code=400, detail="Jenis atau status surat tidak valid")
    existing = await db.trainings.find_one({"_id": ObjectId(tid)})
    if not existing:
        raise HTTPException(status_code=404, detail="Judul pembelajaran tidak ditemukan")
    if existing.get("jenis_diklat") == "PINJAM-SEWA":
        raise HTTPException(status_code=400, detail="Surat tidak berlaku untuk PINJAM-SEWA")
    if body.status == "Sudah" and not body.nomor.strip():
        raise HTTPException(status_code=400, detail="Nomor surat wajib diisi untuk status Sudah")
    nomor_f, status_f = fields[body.jenis]
    upd = {nomor_f: body.nomor.strip() if body.status == "Sudah" else "",
           status_f: "" if body.status == "Belum" else body.status,
           "updated_at": datetime.now(timezone.utc).isoformat()}
    await db.trainings.update_one({"_id": ObjectId(tid)}, {"$set": upd})
    label = "Srt Peserta" if body.jenis == "peserta" else "Srt Instruktur"
    old_st = existing.get(status_f) or ("Sudah" if existing.get(nomor_f) else "Belum")
    old_txt = old_st + (f" ({existing.get(nomor_f)})" if existing.get(nomor_f) else "")
    new_txt = body.status + (f" ({upd[nomor_f]})" if upd[nomor_f] else "")
    if old_txt != new_txt:
        await log_activity(current, "Status Surat", existing, [{"field": label, "from": old_txt, "to": new_txt}])
    return serialize(await db.trainings.find_one({"_id": ObjectId(tid)}))

class RescheduleBase(BaseModel):
    nip: str
    nama_peserta: str
    unit_asal: str = ""
    nm_judul: str
    kode_judul: str = ""
    training_semula_id: str = ""
    semula_mulai: str
    semula_selesai: str
    training_baru_id: str = ""
    baru_mulai: str
    baru_selesai: str
    alasan: str = ""

def _validate_reschedule(b: RescheduleBase):
    if not b.nip.strip() or not b.nama_peserta.strip() or not b.nm_judul.strip():
        raise HTTPException(status_code=400, detail="NIP, Nama Peserta, dan Judul Pembelajaran wajib diisi")
    if not all([b.semula_mulai, b.semula_selesai, b.baru_mulai, b.baru_selesai]):
        raise HTTPException(status_code=400, detail="Tanggal jadwal semula dan terbaru wajib diisi")
    if b.semula_selesai < b.semula_mulai or b.baru_selesai < b.baru_mulai:
        raise HTTPException(status_code=400, detail="Tanggal selesai tidak boleh lebih awal dari tanggal mulai")

async def _list_reschedule(year: Optional[int], q: Optional[str]):
    query: dict = {}
    if year:
        y = str(year)
        query["$or"] = [{"semula_mulai": {"$regex": f"^{y}"}}, {"baru_mulai": {"$regex": f"^{y}"}}]
    docs = await db.reschedule.find(query).sort("semula_mulai", -1).to_list(5000)
    items = [serialize(d) for d in docs]
    if q:
        s = q.lower()
        items = [i for i in items if s in f"{i.get('nip','')} {i.get('nama_peserta','')} {i.get('nm_judul','')} {i.get('unit_asal','')}".lower()]
    return items

@api_router.get("/reschedule")
async def list_reschedule(year: Optional[int] = None, q: Optional[str] = None, current=Depends(get_current_user)):
    return await _list_reschedule(year, q)

@api_router.post("/reschedule")
async def create_reschedule(body: RescheduleBase, current=Depends(get_current_user)):
    _validate_reschedule(body)
    doc = body.model_dump()
    doc["created_at"] = doc["updated_at"] = datetime.now(timezone.utc).isoformat()
    res = await db.reschedule.insert_one(doc)
    return serialize(await db.reschedule.find_one({"_id": res.inserted_id}))

def _rs_oid(rid: str) -> ObjectId:
    if not ObjectId.is_valid(rid):
        raise HTTPException(status_code=404, detail="Data reschedule tidak ditemukan")
    return ObjectId(rid)

@api_router.put("/reschedule/{rid}")
async def update_reschedule(rid: str, body: RescheduleBase, current=Depends(get_current_user)):
    _validate_reschedule(body)
    oid = _rs_oid(rid)
    doc = body.model_dump()
    doc["updated_at"] = datetime.now(timezone.utc).isoformat()
    res = await db.reschedule.update_one({"_id": oid}, {"$set": doc})
    if not res.matched_count:
        raise HTTPException(status_code=404, detail="Data reschedule tidak ditemukan")
    return serialize(await db.reschedule.find_one({"_id": oid}))

@api_router.delete("/reschedule/{rid}")
async def delete_reschedule(rid: str, current=Depends(get_current_user)):
    res = await db.reschedule.delete_one({"_id": _rs_oid(rid)})
    if not res.deleted_count:
        raise HTTPException(status_code=404, detail="Data reschedule tidak ditemukan")
    return {"ok": True}

@api_router.get("/reschedule/export")
async def export_reschedule(year: Optional[int] = None, current=Depends(get_current_user)):
    items = await _list_reschedule(year, None)
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Rekap Reschedule"
    thin = Side(style="thin", color="CBD5E1")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    ws.cell(1, 1, f"REKAP PESERTA RESCHEDULE{f' TAHUN {year}' if year else ''}").font = Font(bold=True, size=14, color="0A2463")
    ws.merge_cells(start_row=3, start_column=6, end_row=3, end_column=7)
    ws.merge_cells(start_row=3, start_column=8, end_row=3, end_column=9)
    ws.cell(3, 6, "Jadwal Semula"); ws.cell(3, 8, "Jadwal Terbaru")
    headers = ["No", "NIP", "Nama Peserta", "Unit Asal", "Judul Pembelajaran", "Mulai", "Selesai", "Mulai", "Selesai", "Alasan Reschedule"]
    for ci, h in enumerate(headers, 1):
        c = ws.cell(4, ci, h)
        for cell in (c, ws.cell(3, ci)):
            cell.fill = PatternFill("solid", fgColor="0A2463"); cell.font = Font(color="FFFFFF", bold=True)
            cell.border = border; cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
    for ri, it in enumerate(items, start=5):
        vals = [ri - 4, it.get("nip"), it.get("nama_peserta"), it.get("unit_asal") or "-", it.get("nm_judul"),
                *[datetime.strptime(it[k][:10], "%Y-%m-%d") if it.get(k) else "-" for k in ("semula_mulai", "semula_selesai", "baru_mulai", "baru_selesai")],
                it.get("alasan") or "-"]
        for ci, v in enumerate(vals, 1):
            c = ws.cell(ri, ci, v); c.border = border
            if 6 <= ci <= 9:
                c.number_format = "DD/MM/YYYY"
    if not items:
        ws.cell(5, 1, "Belum ada data reschedule.")
    for ci, w in enumerate([5, 18, 28, 24, 44, 12, 12, 12, 12, 40], 1):
        ws.column_dimensions[openpyxl.utils.get_column_letter(ci)].width = w
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    fname = f"rekap_peserta_reschedule{'_' + str(year) if year else ''}.xlsx"
    return StreamingResponse(buf, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                             headers={"Content-Disposition": f'attachment; filename="{fname}"'})

@api_router.get("/notifications/surat")
async def surat_notifications(current=Depends(get_current_user)):
    now = (datetime.now(timezone.utc) + timedelta(hours=7)).date()
    start, end = now.isoformat(), (now + timedelta(days=7)).isoformat()
    docs = await db.trainings.find({"tgl_mulai": {"$gte": start, "$lte": end}, "jenis_diklat": {"$ne": "PINJAM-SEWA"}}).sort("tgl_mulai", 1).to_list(1000)
    items = []
    for d in docs:
        missing = []
        if not (d.get("no_surat_pemanggilan") or "").strip():
            missing.append("Srt Peserta Diproses" if d.get("status_surat_peserta") == "Diproses" else "Srt Peserta Belum")
        if not (d.get("no_surat_bantuan_instruktur") or "").strip():
            missing.append("Srt Instruktur Diproses" if d.get("status_surat_instruktur") == "Diproses" else "Srt Instruktur Belum")
        if missing:
            items.append({
                "id": str(d["_id"]),
                "nm_judul": d.get("nm_judul"),
                "kode_judul": d.get("kode_judul"),
                "tgl_mulai": d.get("tgl_mulai"),
                "hari_lagi": (datetime.strptime(d["tgl_mulai"][:10], "%Y-%m-%d").date() - now).days,
                "missing": missing,
            })
    return {"count": len(items), "items": items}

PAID_STATUS = ("Dibayar Penuh", "Dibayar Sebagian")

@api_router.get("/dashboard/honor")
async def dashboard_honor(tahun: Optional[str] = None, bulan: Optional[str] = None, current=Depends(get_current_user)):
    docs = await db.trainings.find({"honor_pembayaran.0": {"$exists": True}}).to_list(3000)
    total = {"transaksi": 0, "nominal": 0.0}
    vip_total = {"transaksi": 0, "nominal": 0.0}
    by_jenis: dict = {}
    vip_jenis: dict = {}
    by_peran: dict = {}
    years: set = set()
    prefix = f"{tahun}-{int(bulan):02d}" if tahun and bulan else (tahun or "")

    def add(bucket: dict, key: str, val: float):
        b = bucket.setdefault(key, {"name": key, "transaksi": 0, "nominal": 0.0})
        b["transaksi"] += 1
        b["nominal"] += val

    for d in docs:
        jenis = d.get("jenis_diklat") or "Lainnya"
        peran_map = {(i.get("nama"), i.get("nip") or ""): i.get("peran") or "" for i in d.get("instruktur") or []}
        peran_nama = {i.get("nama"): i.get("peran") or "" for i in d.get("instruktur") or []}
        for p in d.get("honor_pembayaran") or []:
            peran = peran_map.get((p.get("nama"), p.get("nip") or "")) or peran_nama.get(p.get("nama")) or "Belum diisi"
            for per in p.get("periode") or [p]:
                if not per.get("diproses") or per.get("status_bayar") not in PAID_STATUS:
                    continue
                tgl = per.get("tgl_mulai") or d.get("tgl_mulai") or ""
                if len(tgl) >= 4:
                    years.add(tgl[:4])
                if prefix and not tgl.startswith(prefix):
                    continue
                if bulan and not tahun and tgl[5:7] != f"{int(bulan):02d}":
                    continue
                val = float(per.get("nilai_bruto") or 0)
                total["transaksi"] += 1
                total["nominal"] += val
                add(by_jenis, jenis, val)
                add(by_peran, peran, val)
                if per.get("vip"):
                    vip_total["transaksi"] += 1
                    vip_total["nominal"] += val
                    add(vip_jenis, jenis, val)
    srt = lambda b: sorted(b.values(), key=lambda x: -x["nominal"])
    return {"total": total, "vip_total": vip_total, "by_jenis": srt(by_jenis), "vip_jenis": srt(vip_jenis), "by_peran": srt(by_peran), "years": sorted(years, reverse=True)}


@api_router.get("/dashboard/stats")
async def dashboard_stats(current=Depends(get_current_user)):
    docs = await db.trainings.find({}).to_list(2000)
    total_kelas = len(docs)
    total_jp = sum(int(d.get("jp") or 0) for d in docs)
    total_peserta = sum(int(d.get("rencana_peserta") or 0) for d in docs)
    instr_set = set()
    total_jam_mengajar = 0
    by_jenis: dict = {}
    by_status: dict = {}
    honor_selesai = 0
    honor_overdue = 0
    for d in docs:
        for i in d.get("instruktur", []) or []:
            instr_set.add((i.get("nama") or "").upper())
            total_jam_mengajar += int(i.get("jam_mengajar") or 0)
        j = d.get("jenis_diklat", "Lainnya")
        by_jenis[j] = by_jenis.get(j, 0) + 1
        s = effective_status(d)
        by_status[s] = by_status.get(s, 0) + 1
        if d.get("honor_status", "Belum Diproses") == "Selesai":
            honor_selesai += 1
        if is_overdue(d):
            honor_overdue += 1
    honor_belum = total_kelas - honor_selesai
    MONTHS_ABBR = ["", "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]
    mess_by_month: dict = {}
    total_mess = 0
    menginap_luar = []
    for d in docs:
        if d.get("menginap_luar"):
            _, off, _ = compute_peserta({**d, "menginap_luar": False})
            menginap_luar.append({"id": str(d["_id"]), "nm_judul": d.get("nm_judul"), "lokasi": d.get("lokasi_menginap") or "-",
                                  "tgl_mulai": d.get("tgl_mulai"), "tgl_selesai": d.get("tgl_selesai"), "peserta": off})
        _, _, mess = compute_peserta(d)
        if mess <= 0:
            continue
        total_mess += mess
        if d.get("metode") == "BL" and (d.get("sesi_praktik") or {}).get("tgl_mulai"):
            ref = d["sesi_praktik"]["tgl_mulai"]
        else:
            ref = d.get("tgl_mulai") or ""
        key = ref[:7] if len(ref) >= 7 else "?"
        mess_by_month[key] = mess_by_month.get(key, 0) + mess
    mess_series = []
    for k in sorted(x for x in mess_by_month if x != "?"):
        y, m = k.split("-")
        mess_series.append({"name": f"{MONTHS_ABBR[int(m)]} {y[2:]}", "value": mess_by_month[k], "key": k})
    return {
        "total_kelas": total_kelas,
        "total_jp": total_jp,
        "total_peserta": total_peserta,
        "total_instruktur": len(instr_set),
        "total_jam_mengajar": total_jam_mengajar,
        "total_mess": total_mess,
        "mess_by_month": mess_series,
        "menginap_luar": sorted(menginap_luar, key=lambda x: x["tgl_mulai"] or ""),
        "honor_belum": honor_belum,
        "honor_selesai": honor_selesai,
        "honor_overdue": honor_overdue,
        "by_jenis": [{"name": k, "value": v} for k, v in by_jenis.items()],
        "by_status": [{"name": k, "value": v} for k, v in by_status.items()],
        "by_honor": [{"name": "Belum Diproses", "value": honor_belum}, {"name": "Selesai", "value": honor_selesai}],
    }

async def _rekap_data(start: str, end: str):
    query = {"tgl_mulai": {"$lte": end}, "tgl_selesai": {"$gte": start}}
    docs = await db.trainings.find(query).sort("tgl_mulai", 1).to_list(2000)
    rooms: dict = {}
    by_jenis: dict = {}
    total_jp = 0
    total_peserta = 0
    total_realisasi = 0
    items = []
    for d in docs:
        room = d.get("ruang") or "Tanpa Ruang"
        rooms[room] = rooms.get(room, 0) + 1
        j = d.get("jenis_diklat", "Lainnya")
        by_jenis[j] = by_jenis.get(j, 0) + 1
        total_jp += int(d.get("jp") or 0)
        total_peserta += int(d.get("rencana_peserta") or 0)
        total_realisasi += int(d.get("realisasi_peserta") or 0)
        items.append({
            "id": str(d["_id"]),
            "kode_judul": d.get("kode_judul"),
            "nm_judul": d.get("nm_judul"),
            "jenis_diklat": d.get("jenis_diklat"),
            "metode": d.get("metode"),
            "tgl_mulai": d.get("tgl_mulai"),
            "tgl_selesai": d.get("tgl_selesai"),
            "angkatan": d.get("angkatan"),
            "rencana_peserta": d.get("rencana_peserta"),
            "realisasi_peserta": d.get("realisasi_peserta"),
            "realisasi_online": d.get("realisasi_online") or 0,
            "realisasi_offline": d.get("realisasi_offline") or 0,
            "ruang": room,
            "ruang_jadwal": d.get("ruang_jadwal", []) or [],
            "jp": d.get("jp"),
            "status": effective_status(d),
            "instruktur_nama": ", ".join(n for n, _ in _instr_pairs(d)),
            "instruktur_nip": ", ".join(p or "-" for _, p in _instr_pairs(d)),
            "link_wag": d.get("link_wag") or "",
            "link_zoom": d.get("link_zoom") or "",
            "no_surat_pemanggilan": d.get("no_surat_pemanggilan") or "",
            "korespondensi_bantuan_instruktur": d.get("korespondensi_bantuan_instruktur") or "",
            "no_surat_bantuan_instruktur": d.get("no_surat_bantuan_instruktur") or "",
            "nama_penyewa": d.get("nama_penyewa") or "",
            "instansi_penyewa": d.get("instansi_penyewa") or "",
            "kontak_penyewa": d.get("kontak_penyewa") or "",
            "lokasi_menginap": (d.get("lokasi_menginap") or "") if d.get("menginap_luar") else "",
            "no_surat_penugasan": d.get("no_surat_penugasan") or "",
            "tgl_surat_penugasan": d.get("tgl_surat_penugasan") or "",
            "pemberi_penugasan": d.get("pemberi_penugasan") or "",
            "sumber_anggaran": d.get("sumber_anggaran") or "",
            "asal_unit_peserta": d.get("asal_unit_peserta") or "",
        })
    rooms_list = sorted(
        [{"name": k, "count": v} for k, v in rooms.items()],
        key=lambda x: (-x["count"], x["name"]),
    )
    return {
        "start": start,
        "end": end,
        "total_kelas": len(docs),
        "total_ruang": len(rooms),
        "total_jp": total_jp,
        "total_peserta": total_peserta,
        "total_realisasi": total_realisasi,
        "rooms": rooms_list,
        "by_jenis": [{"name": k, "value": v} for k, v in by_jenis.items()],
        "items": items,
    }

@api_router.get("/rekap/bidang")
async def rekap_bidang(year: int, current=Depends(get_current_user)):
    return await _bidang_data(year)

@api_router.get("/rekap/bidang/export")
async def rekap_bidang_export(year: int, current=Depends(get_current_user)):
    data = await _bidang_data(year)
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = f"Penugasan {year}"
    thin = Side(style="thin", color="CBD5E1")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    center = Alignment(horizontal="center", vertical="center", wrap_text=True)
    ws.cell(1, 1, f"REKAP PENUGASAN PER BIDANG TAHUN {year}").font = Font(bold=True, size=14, color="0A2463")
    ws.cell(2, 1, f"{data['total_kelas']} kelas (di luar IKP-KKJ & PINJAM-SEWA) | Dicetak: {datetime.now(timezone(timedelta(hours=7))).strftime('%d/%m/%Y %H:%M')} WIB").font = Font(italic=True, color="475569")
    ws.merge_cells("A4:A5"); ws.merge_cells("B4:D4"); ws.merge_cells("E4:G4")
    ws.cell(4, 1, "Bidang"); ws.cell(4, 2, "Pemberi Penugasan"); ws.cell(4, 5, "Sumber Anggaran")
    for ci, h in enumerate(["Kelas", "Rencana Peserta", "Realisasi Peserta"] * 2, 2):
        ws.cell(5, ci, h)
    for r in (4, 5):
        for ci in range(1, 8):
            c = ws.cell(r, ci)
            c.fill = PatternFill("solid", fgColor="0A2463" if r == 4 else "007AFF"); c.font = Font(color="FFFFFF", bold=True)
            c.border = border; c.alignment = center
    keys = [("penugasan", f) for f in ("kelas", "rencana", "realisasi")] + [("anggaran", f) for f in ("kelas", "rencana", "realisasi")]
    r = 6
    for it in data["items"]:
        ws.cell(r, 1, it["bidang"]).border = border
        if it["bidang"] == "Belum diisi":
            ws.cell(r, 1).font = Font(italic=True)
        for ci, (k, f) in enumerate(keys, 2):
            c = ws.cell(r, ci, it[k][f]); c.border = border; c.alignment = Alignment(horizontal="center")
        r += 1
    ws.cell(r, 1, "Total").font = Font(bold=True)
    ws.cell(r, 1).border = border
    for ci, (k, f) in enumerate(keys, 2):
        c = ws.cell(r, ci, sum(it[k][f] for it in data["items"]))
        c.font = Font(bold=True); c.border = border; c.alignment = Alignment(horizontal="center")
        c.fill = PatternFill("solid", fgColor="E2E8F0")
    ws.cell(r, 1).fill = PatternFill("solid", fgColor="E2E8F0")
    ws.column_dimensions["A"].width = 18
    for col in "BCDEFG":
        ws.column_dimensions[col].width = 16
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(buf, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                             headers={"Content-Disposition": f'attachment; filename="rekap_penugasan_bidang_{year}.xlsx"'})

async def _bidang_data(year: int) -> dict:
    docs = await db.trainings.find(
        {"tgl_mulai": {"$gte": f"{year}-01-01", "$lte": f"{year}-12-31"}, "jenis_diklat": {"$nin": ["IKP-KKJ", "PINJAM-SEWA"]}},
        {"pemberi_penugasan": 1, "sumber_anggaran": 1, "rencana_peserta": 1, "realisasi_peserta": 1}).to_list(10000)
    blank = lambda: {"kelas": 0, "rencana": 0, "realisasi": 0}
    rows = {b: {"bidang": b, "penugasan": blank(), "anggaran": blank()} for b in BIDANG_OPTIONS + ["Belum diisi"]}
    for d in docs:
        for key, f in (("penugasan", "pemberi_penugasan"), ("anggaran", "sumber_anggaran")):
            agg = rows[d.get(f) if d.get(f) in BIDANG_OPTIONS else "Belum diisi"][key]
            agg["kelas"] += 1
            agg["rencana"] += int(d.get("rencana_peserta") or 0)
            agg["realisasi"] += int(d.get("realisasi_peserta") or 0)
    return {"year": year, "total_kelas": len(docs), "items": list(rows.values())}

@api_router.get("/rekap/periode")
async def rekap_periode(start: str, end: str, current=Depends(get_current_user)):
    return await _rekap_data(start, end)

@api_router.get("/rekap/periode/export")
async def rekap_export(start: str, end: str, current=Depends(get_current_user)):
    data = await _rekap_data(start, end)
    wb = openpyxl.Workbook()
    blue = PatternFill("solid", fgColor="0A2463")
    head = PatternFill("solid", fgColor="007AFF")
    white = Font(color="FFFFFF", bold=True)
    bold = Font(bold=True)
    thin = Side(style="thin", color="CBD5E1")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    center = Alignment(horizontal="center", vertical="center")

    # Sheet 1: Ringkasan
    ws = wb.active
    ws.title = "Ringkasan"
    ws["A1"] = "REKAP JADWAL PEMBELAJARAN"
    ws["A1"].font = Font(bold=True, size=14, color="0A2463")
    ws["A2"] = f"Periode: {data['start']} s/d {data['end']}"
    ws["A2"].font = Font(italic=True, color="475569")
    summary = [
        ("Jumlah Kelas", data["total_kelas"]),
        ("Ruang Terpakai", data["total_ruang"]),
        ("Total Peserta", data["total_peserta"]),
        ("Total JP", data["total_jp"]),
    ]
    r = 4
    for label, val in summary:
        ws.cell(r, 1, label).font = bold
        ws.cell(r, 2, val)
        r += 1
    r += 1
    ws.cell(r, 1, "PEMAKAIAN RUANG").font = Font(bold=True, color="0A2463")
    r += 1
    ws.cell(r, 1, "Ruang").fill = head; ws.cell(r, 1).font = white; ws.cell(r, 1).border = border
    ws.cell(r, 2, "Jumlah Kelas").fill = head; ws.cell(r, 2).font = white; ws.cell(r, 2).border = border
    r += 1
    for room in data["rooms"]:
        ws.cell(r, 1, room["name"]).border = border
        c = ws.cell(r, 2, room["count"]); c.border = border; c.alignment = center
        r += 1
    ws.column_dimensions["A"].width = 32
    ws.column_dimensions["B"].width = 18

    # Sheet 2: Daftar Kelas
    ws2 = wb.create_sheet("Daftar Kelas")
    headers = ["No", "Kode", "Nama Judul", "Jenis Diklat", "Metode", "Tgl Mulai",
               "Tgl Selesai", "Angkatan", "Rencana Peserta", "Realisasi Peserta", "Realisasi Online/Teori (DL)", "Realisasi Offline/Praktik (ICT)", "Ruang", "JP", "Status", "Instruktur", "NIP Instruktur", "Link WAG Peserta", "Link Zoom", "No. Surat Pemanggilan Peserta", "Korespondensi Bantuan Instruktur", "No. Surat Bantuan Instruktur", "Nama Penyewa", "Instansi Penyewa", "Kontak Penyewa", "Lokasi Menginap (Luar UPDL)", "No. Surat Penugasan", "Tanggal Surat Penugasan", "Pemberi Penugasan", "Sumber Anggaran", "Asal Unit Peserta"]
    for ci, h in enumerate(headers, 1):
        cell = ws2.cell(1, ci, h)
        cell.fill = head; cell.font = white; cell.border = border; cell.alignment = center
    for ri, it in enumerate(data["items"], start=2):
        row = [ri - 1, it["kode_judul"], it["nm_judul"], it["jenis_diklat"], it["metode"],
               it["tgl_mulai"], it["tgl_selesai"], it["angkatan"], it["rencana_peserta"], it["realisasi_peserta"],
               *((it["realisasi_online"], it["realisasi_offline"]) if it["metode"] in ("BL", "HL") else ("-", "-")),
               it["ruang"], it["jp"], it["status"], it["instruktur_nama"] or "-", it["instruktur_nip"] or "-",
               it["link_wag"] or "-", it["link_zoom"] or "-", it["no_surat_pemanggilan"] or "-",
               it["korespondensi_bantuan_instruktur"] or "-", it["no_surat_bantuan_instruktur"] or "-",
               it["nama_penyewa"] or "-", it["instansi_penyewa"] or "-", it["kontak_penyewa"] or "-", it["lokasi_menginap"] or "-",
               it["no_surat_penugasan"] or "-", it["tgl_surat_penugasan"] or "-", it["pemberi_penugasan"] or "-", it["sumber_anggaran"] or "-", it["asal_unit_peserta"] or "-"]
        for ci, val in enumerate(row, 1):
            cell = ws2.cell(ri, ci, val)
            cell.border = border
    widths = [5, 16, 40, 14, 9, 12, 12, 10, 9, 9, 14, 16, 16, 6, 13, 50, 36, 40, 40, 28, 36, 28, 26, 30, 30, 30, 28, 16, 20, 20, 28]
    for ci, w in enumerate(widths, 1):
        ws2.column_dimensions[openpyxl.utils.get_column_letter(ci)].width = w
    ws2.freeze_panes = "A2"

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    filename = f"rekap_diklat_{start}_sd_{end}.xlsx"
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )

# ------------------------------------------------------------------ rekap pembayaran honor
async def _rekap_honor_data(start: Optional[str], end: Optional[str], nama: Optional[str], status: Optional[str], peran: Optional[str] = None):
    query: dict = {"honor_status": {"$in": ["Selesai", "Diproses Sebagian"]}}
    docs = await db.trainings.find(query).sort("honor_processed_at", -1).to_list(3000)
    rows = []
    for d in docs:
        pembayaran = d.get("honor_pembayaran", []) or []
        if not pembayaran:
            continue
        # skip by periode (tgl_mulai within range)
        tm = d.get("tgl_mulai", "")
        if start and tm and tm < start:
            continue
        if end and tm and tm > end:
            continue
        jam_map = {i.get("nama"): i.get("jam_mengajar", 0) for i in (d.get("instruktur", []) or [])}
        nip_map = {i.get("nama"): i.get("nip") or "" for i in (d.get("instruktur", []) or [])}
        peran_map = {i.get("nama"): i.get("peran") or "" for i in (d.get("instruktur", []) or [])}
        for p in pembayaran:
            nm = p.get("nama", "")
            if nama and nama.lower() not in nm.lower():
                continue
            if peran and (peran_map.get(nm) or "Belum diisi") != peran:
                continue
            base_row = {
                "kode_judul": d.get("kode_judul", ""),
                "nm_judul": d.get("nm_judul", ""),
                "jenis_diklat": d.get("jenis_diklat", ""),
                "metode": d.get("metode", ""),
                "pemberi_penugasan": d.get("pemberi_penugasan", ""),
                "sumber_anggaran": d.get("sumber_anggaran", ""),
                "kode_cost_center": d.get("kode_cost_center", ""),
                "kode_gl_account": d.get("kode_gl_account", ""),
                "angkatan": d.get("angkatan"),
                "tgl_mulai": d.get("tgl_mulai", ""),
                "tgl_selesai": d.get("tgl_selesai", ""),
                "nama_instruktur": nm,
                "nip_instruktur": p.get("nip") or nip_map.get(nm, ""),
                "peran": peran_map.get(nm, ""),
                "honor_processed_at": d.get("honor_processed_at"),
            }
            periods = p.get("periode") or []
            if periods:
                for pp in periods:
                    if not pp.get("diproses"):
                        continue
                    if status and pp.get("status_bayar") != status:
                        continue
                    rows.append({
                        **base_row,
                        "jam_mengajar": int(pp.get("jp", 0) or 0),
                        "nilai_bruto": float(pp.get("nilai_bruto", 0) or 0),
                        "kode_transaksi": pp.get("kode_transaksi", ""),
                        "tgl_mulai_mengajar": pp.get("tgl_mulai", ""),
                        "tgl_selesai_mengajar": pp.get("tgl_selesai", ""),
                        "status_bayar": pp.get("status_bayar", ""),
                    })
            else:
                if not p.get("diproses", True):
                    continue
                if status and p.get("status_bayar") != status:
                    continue
                rows.append({
                    **base_row,
                    "jam_mengajar": jam_map.get(nm, 0),
                    "nilai_bruto": float(p.get("nilai_bruto", 0) or 0),
                    "kode_transaksi": p.get("kode_transaksi", ""),
                    "tgl_mulai_mengajar": p.get("tgl_mulai_mengajar", ""),
                    "tgl_selesai_mengajar": p.get("tgl_selesai_mengajar", ""),
                    "status_bayar": p.get("status_bayar", ""),
                })
    total_bruto = sum(r["nilai_bruto"] for r in rows)
    total_jp = sum(int(r.get("jam_mengajar") or 0) for r in rows)
    by_jenis_map: dict = {}
    for r in rows:
        j = r.get("jenis_diklat") or "Lainnya"
        agg = by_jenis_map.setdefault(j, {"jenis": j, "total_bruto": 0.0, "count": 0})
        agg["total_bruto"] += r["nilai_bruto"]
        agg["count"] += 1
    by_jenis = sorted(by_jenis_map.values(), key=lambda x: -x["total_bruto"])
    return {"items": rows, "total_instruktur": len(rows), "total_bruto": total_bruto, "total_jp": total_jp, "by_jenis": by_jenis}

def kontrak_text(it: dict) -> str:
    def dmy(s):
        return "-".join(reversed(s[:10].split("-"))) if s else ""
    parts = ["HONOR", it.get("jenis_diklat"), "-", it.get("nm_judul"), "Angkatan", it.get("angkatan"), it.get("nama_instruktur"),
             f"({dmy(it.get('tgl_mulai_mengajar') or it.get('tgl_mulai'))} s.d {dmy(it.get('tgl_selesai_mengajar') or it.get('tgl_selesai'))})"]
    return " ".join(str(p) for p in parts if p is not None and str(p).strip())

SAP_LABEL = {"IKP-KKJ": "PROF", "LEADERSHIP": "KPM", "PIL": "PIL", "ACADEMY": "TNA", "PENUGASAN LCM": "LCM",
             "PENUGASAN ILSAM": "ILSAM", "PENUGASAN HCBP": "ILSAM", "PURNABAKTI": "PURNA", "PRAJABATAN": "PRAJAB", "OJT PRAJABATAN": "OJT"}

class HonorariumExport(BaseModel):
    ids: List[str]
    only_new: bool = False
    peran: str = ""

class VipItem(BaseModel):
    training_id: str
    nama: str
    tgl_mulai: str
    tgl_selesai: str

class VipMark(BaseModel):
    items: List[VipItem]
    vip: bool = True

@api_router.post("/honorarium/vip")
async def mark_vip(body: VipMark, current=Depends(get_current_user)):
    by_tid: dict = {}
    for it in body.items:
        by_tid.setdefault(it.training_id, set()).add((it.nama, it.tgl_mulai, it.tgl_selesai))
    now = datetime.now(timezone.utc).isoformat()
    updated = 0
    for tid, keys in by_tid.items():
        if not ObjectId.is_valid(tid):
            continue
        d = await db.trainings.find_one({"_id": ObjectId(tid)})
        if not d:
            continue
        pays = d.get("honor_pembayaran") or []
        changes = []
        for p in pays:
            for pp in p.get("periode") or []:
                if (p.get("nama"), pp.get("tgl_mulai"), pp.get("tgl_selesai")) in keys and pp.get("diproses") and pp.get("status_bayar") != "Tidak Diproses" and d.get("honor_status") != "Tidak Diproses" and bool(pp.get("vip")) != body.vip:
                    pp.update(vip=body.vip, vip_at=now if body.vip else "", vip_by=current.get("email", "") if body.vip else "")
                    updated += 1
                    changes.append({"field": f"VIP {p.get('nama')} {pp.get('tgl_mulai')}", "from": "Belum" if body.vip else "Sudah", "to": "Sudah" if body.vip else "Belum"})
        if changes:
            await db.trainings.update_one({"_id": d["_id"]}, {"$set": {"honor_pembayaran": pays}})
            await log_activity(current, "Input VIP", d, changes)
    return {"updated": updated}

def _dmy_date(s):
    try:
        return datetime.strptime((s or "")[:10], "%Y-%m-%d")
    except ValueError:
        return s or "-"

@api_router.post("/honorarium/export")
async def export_honorarium(body: HonorariumExport, current=Depends(get_current_user)):
    oids = [ObjectId(i) for i in body.ids if ObjectId.is_valid(i)]
    docs = {str(d["_id"]): d for d in await db.trainings.find({"_id": {"$in": oids}}).to_list(len(oids) or 1)}
    rows = []
    for tid in body.ids:
        d = docs.get(tid)
        if not d:
            continue
        ikp = d.get("jenis_diklat") == "IKP-KKJ"
        base = {"kode_judul": d.get("kode_judul", ""), "nm_judul": d.get("nm_judul", ""), "jenis_diklat": d.get("jenis_diklat", ""),
                "pemberi": "" if ikp else d.get("pemberi_penugasan", ""), "sumber": "" if ikp else d.get("sumber_anggaran", ""),
                "metode": d.get("metode", ""), "tgl_mulai": d.get("tgl_mulai", ""), "tgl_selesai": d.get("tgl_selesai", ""),
                "kode_cost_center": d.get("kode_cost_center", ""), "kode_gl_account": d.get("kode_gl_account", ""),
                "angkatan": d.get("angkatan")}
        pay = {p.get("nama"): p for p in d.get("honor_pembayaran") or []}
        tidak = d.get("honor_status") == "Tidak Diproses"
        instr = d.get("instruktur") or []
        if not instr:
            rows.append({**base, "nama_instruktur": "", "jp": None, "nilai": None, "kode": "", "proc": None, "status": d.get("honor_status") or "Belum Diproses"})
        for ins in instr:
            if body.peran and (ins.get("peran") or "Belum diisi") != body.peran:
                continue
            p = pay.get(ins.get("nama"), {})
            pp_map = {(x.get("tgl_mulai"), x.get("tgl_selesai")): x for x in p.get("periode") or []}
            periods = ins.get("periode") or [{"tgl_mulai": d.get("tgl_mulai"), "tgl_selesai": d.get("tgl_selesai"), "jp": ins.get("jam_mengajar", 0)}]
            for per in periods:
                pp = pp_map.get((per.get("tgl_mulai"), per.get("tgl_selesai")), {})
                done = bool(pp.get("diproses"))
                if body.only_new and (tidak or (done and (pp.get("vip") or pp.get("status_bayar") == "Tidak Diproses"))):
                    continue
                rows.append({**base, "nama_instruktur": ins.get("nama", ""), "nip_instruktur": ins.get("nip") or p.get("nip") or "", "peran": ins.get("peran") or "",
                             "tgl_mulai_mengajar": per.get("tgl_mulai"),
                             "tgl_selesai_mengajar": per.get("tgl_selesai"), "jp": int(per.get("jp") or 0),
                             "nilai": float(pp.get("nilai_bruto") or 0) if done else 0, "kode": pp.get("kode_transaksi", "") if done else "",
                             "proc": d.get("honor_processed_at") if done else None,
                             "status": "Tidak Diproses" if tidak else (pp.get("status_bayar") or "-") if done else "Belum Diproses"})
    wib = timezone(timedelta(hours=7))
    return _honor_xlsx(rows, "Pembayaran Honorarium", "PEMBAYARAN HONORARIUM INSTRUKTUR", "",
                       f"pembayaran_honorarium_{datetime.now(wib).strftime('%Y%m%d')}.xlsx", await cc_names())

def _honor_xlsx(rows: list, sheet: str, title: str, note: str, filename: str, names: dict):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = sheet
    thin = Side(style="thin", color="CBD5E1")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    wib = timezone(timedelta(hours=7))
    ws.cell(1, 1, title).font = Font(bold=True, size=14, color="0A2463")
    ws.cell(2, 1, f"{note}{len({(r['kode_judul'], r['nm_judul'], r['tgl_mulai']) for r in rows})} pembelajaran, {len(rows)} baris | Dicetak: {datetime.now(wib).strftime('%d/%m/%Y %H:%M')} WIB").font = Font(italic=True, color="475569")
    headers = ["Nomor", "Kode Pembelajaran", "Judul Pembelajaran", "Jenis Diklat", "Pemberi Penugasan", "Sumber Anggaran",
               "Kode Cost Center", "Nama Cost Center", "Kode GL Account", "Metode",
               "Tanggal Mulai Pembelajaran", "Tanggal Selesai Pembelajaran", "Angkatan", "Nama Instruktur", "NIP", "Peran", "Durasi JP Mengajar", "Jumlah Honor (Rp)",
               "Kode Transaksi", "Text Nama Kontrak", "Catatan Text SAP", "Tgl. Diproses", "Status Bayar"]
    for ci, h in enumerate(headers, 1):
        c = ws.cell(4, ci, h)
        c.fill = PatternFill("solid", fgColor="0A2463"); c.font = Font(color="FFFFFF", bold=True)
        c.border = border; c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
    for ri, it in enumerate(rows, start=5):
        proc = "-"
        if it.get("proc"):
            try:
                proc = datetime.fromisoformat(it["proc"]).astimezone(wib).replace(tzinfo=None)
            except ValueError:
                proc = it["proc"]
        named = bool(it.get("nama_instruktur"))
        vals = [ri - 4, it["kode_judul"], it["nm_judul"], it["jenis_diklat"], it["pemberi"], it["sumber"], it.get("kode_cost_center") or "", names.get(it.get("kode_cost_center") or "", ""), it.get("kode_gl_account") or "", it["metode"],
                _dmy_date(it["tgl_mulai"]), _dmy_date(it["tgl_selesai"]), it["angkatan"], it.get("nama_instruktur") or "-", it.get("nip_instruktur") or "-", it.get("peran") or "-",
                it["jp"], it["nilai"], it["kode"],
                kontrak_text(it) if named else "", sap_text(it) if named else "", proc, it["status"]]
        for ci, v in enumerate(vals, 1):
            c = ws.cell(ri, ci, v); c.border = border
            c.alignment = Alignment(vertical="top", wrap_text=ci in (3, 20))
        ws.cell(ri, 7).number_format = ws.cell(ri, 9).number_format = "@"
        ws.cell(ri, 11).number_format = ws.cell(ri, 12).number_format = "DD/MM/YYYY"
        ws.cell(ri, 15).number_format = "@"
        ws.cell(ri, 18).number_format = "#,##0"
        ws.cell(ri, 22).number_format = "DD/MM/YYYY HH:MM"
    tr = len(rows) + 5
    ws.cell(tr, 17, "Total").font = Font(bold=True)
    c = ws.cell(tr, 18, sum(r["nilai"] or 0 for r in rows)); c.font = Font(bold=True); c.number_format = "#,##0"
    for ci, w in enumerate([8, 16, 42, 16, 18, 18, 16, 34, 16, 9, 14, 14, 10, 28, 22, 18, 12, 16, 18, 70, 52, 17, 16], 1):
        ws.column_dimensions[openpyxl.utils.get_column_letter(ci)].width = w
    ws.freeze_panes = "D5"
    ws.auto_filter.ref = f"A4:W{max(4, len(rows) + 4)}"
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(buf, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                             headers={"Content-Disposition": f'attachment; filename="{filename}"'})

def sap_text(it: dict) -> str:
    jenis = it.get("jenis_diklat") or ""
    label = SAP_LABEL.get(jenis) or ("ILSAM" if jenis.startswith("PENUGASAN") else "")
    cut = lambda s, n: (s or "").upper().strip()[:max(0, n)].strip()
    tm = (it.get("tgl_mulai") or "")[:10]
    tgl = f"{tm[8:10]}-{tm[5:7]}-{tm[2:4]}" if len(tm) == 10 else ""
    head = [p for p in (label, cut(it.get("nama_instruktur"), 8), "INST") if p]
    room = 50 - len("-".join(p for p in head + [tgl] if p)) - 1
    return "-".join(p for p in head + [cut(it.get("nm_judul"), min(21, room)), tgl] if p)[:50]

@api_router.get("/rekap/pembayaran-honor")
async def rekap_pembayaran_honor(start: Optional[str] = None, end: Optional[str] = None,
                                 nama: Optional[str] = None, status: Optional[str] = None, peran: Optional[str] = None,
                                 current=Depends(get_current_user)):
    return await _rekap_honor_data(start, end, nama, status, peran)

@api_router.get("/rekap/pembayaran-honor/export")
async def rekap_pembayaran_honor_export(start: Optional[str] = None, end: Optional[str] = None,
                                        nama: Optional[str] = None, status: Optional[str] = None, peran: Optional[str] = None,
                                        current=Depends(get_current_user)):
    data = await _rekap_honor_data(start, end, nama, status, peran)
    rows = []
    for it in data["items"]:
        ikp = it.get("jenis_diklat") == "IKP-KKJ"
        rows.append({**it, "pemberi": "" if ikp else it.get("pemberi_penugasan", ""), "sumber": "" if ikp else it.get("sumber_anggaran", ""),
                     "jp": it.get("jam_mengajar"), "nilai": it.get("nilai_bruto") or 0, "kode": it.get("kode_transaksi", ""),
                     "proc": it.get("honor_processed_at"), "status": it.get("status_bayar") or "-"})
    note = f"Periode: {start or 'Semua'} s/d {end or 'Semua'}" + (f" | Instruktur: {nama}" if nama else "") + (f" | Status: {status}" if status else "") + " | "
    return _honor_xlsx(rows, "Rekap Pembayaran Honor", "REKAP PEMBAYARAN HONOR INSTRUKTUR", note,
                       f"rekap_pembayaran_honor_{start or 'all'}_sd_{end or 'all'}.xlsx", await cc_names())

# ------------------------------------------------------------------ master data
@api_router.get("/master/judul")
async def list_master_judul(q: Optional[str] = None, current=Depends(get_current_user)):
    query: dict = {}
    if q:
        query["$or"] = [
            {"nm_judul": {"$regex": q, "$options": "i"}},
            {"kode_judul": {"$regex": q, "$options": "i"}},
        ]
    docs = await db.master_judul.find(query).sort("nm_judul", 1).to_list(3000)
    return [serialize(d) for d in docs]

@api_router.post("/master/judul")
async def create_master_judul(body: MasterJudulBase, current=Depends(get_current_user)):
    doc = body.model_dump()
    doc["created_at"] = datetime.now(timezone.utc).isoformat()
    res = await db.master_judul.insert_one(doc)
    return serialize(await db.master_judul.find_one({"_id": res.inserted_id}))

@api_router.put("/master/judul/{mid}")
async def update_master_judul(mid: str, body: MasterJudulBase, current=Depends(get_current_user)):
    res = await db.master_judul.update_one({"_id": ObjectId(mid)}, {"$set": body.model_dump()})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Data tidak ditemukan")
    return serialize(await db.master_judul.find_one({"_id": ObjectId(mid)}))

@api_router.delete("/master/judul/{mid}")
async def delete_master_judul(mid: str, current=Depends(get_current_user)):
    res = await db.master_judul.delete_one({"_id": ObjectId(mid)})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Data tidak ditemukan")
    return {"ok": True}

@api_router.get("/master/instruktur")
async def list_master_instruktur(q: Optional[str] = None, current=Depends(get_current_user)):
    query: dict = {}
    if q:
        query["$or"] = [
            {"nama": {"$regex": q, "$options": "i"}},
            {"nip": {"$regex": q, "$options": "i"}},
        ]
    docs = await db.master_instruktur.find(query).sort("nama", 1).to_list(5000)
    return [serialize(d) for d in docs]

@api_router.post("/master/instruktur")
async def create_master_instruktur(body: MasterInstrukturBase, current=Depends(get_current_user)):
    doc = body.model_dump()
    doc["created_at"] = datetime.now(timezone.utc).isoformat()
    res = await db.master_instruktur.insert_one(doc)
    return serialize(await db.master_instruktur.find_one({"_id": res.inserted_id}))

@api_router.put("/master/instruktur/{mid}")
async def update_master_instruktur(mid: str, body: MasterInstrukturBase, current=Depends(get_current_user)):
    res = await db.master_instruktur.update_one({"_id": ObjectId(mid)}, {"$set": body.model_dump()})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Data tidak ditemukan")
    return serialize(await db.master_instruktur.find_one({"_id": ObjectId(mid)}))

@api_router.delete("/master/instruktur/{mid}")
async def delete_master_instruktur(mid: str, current=Depends(get_current_user)):
    res = await db.master_instruktur.delete_one({"_id": ObjectId(mid)})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Data tidak ditemukan")
    return {"ok": True}

def _norm_header(v):
    return re.sub(r"[^a-z0-9]+", " ", str(v or "").lower()).strip()

def _val(cell):
    if cell is None:
        return ""
    if isinstance(cell, float) and cell.is_integer():
        return str(int(cell))
    return str(cell).strip()

@api_router.post("/master/judul/import")
async def import_master_judul(file: UploadFile = File(...), current=Depends(get_current_user)):
    try:
        wb = openpyxl.load_workbook(io.BytesIO(await file.read()), data_only=True)
    except Exception:
        raise HTTPException(status_code=400, detail="File tidak dapat dibaca. Pastikan format .xlsx")
    ws = wb.active
    cols = {}
    for c in range(1, ws.max_column + 1):
        h = _norm_header(ws.cell(1, c).value)
        if not h:
            continue
        if "kode" in h:
            cols["kode"] = c
        elif "jp" in h or "durasi" in h:
            cols["jp"] = c
        elif "judul" in h or "nama" in h:
            cols["nama"] = c
    if "nama" not in cols:
        raise HTTPException(status_code=400, detail="Kolom judul/nama pembelajaran tidak ditemukan pada baris pertama")
    rows = []
    now = datetime.now(timezone.utc).isoformat()
    for r in range(2, ws.max_row + 1):
        nama = _val(ws.cell(r, cols["nama"]).value)
        if not nama:
            continue
        jp_raw = _val(ws.cell(r, cols["jp"]).value) if "jp" in cols else "0"
        try:
            jp = int(float(jp_raw)) if jp_raw else 0
        except ValueError:
            jp = 0
        rows.append({
            "kode_judul": _val(ws.cell(r, cols["kode"]).value) if "kode" in cols else "",
            "nm_judul": nama,
            "total_jp": jp,
            "created_at": now,
        })
    if rows:
        await db.master_judul.insert_many(rows)
    return {"imported": len(rows)}

@api_router.post("/master/instruktur/import")
async def import_master_instruktur(file: UploadFile = File(...), current=Depends(get_current_user)):
    try:
        wb = openpyxl.load_workbook(io.BytesIO(await file.read()), data_only=True)
    except Exception:
        raise HTTPException(status_code=400, detail="File tidak dapat dibaca. Pastikan format .xlsx")
    ws = wb.active
    cols = {}
    for c in range(1, ws.max_column + 1):
        h = _norm_header(ws.cell(1, c).value)
        if not h:
            continue
        if "npwp" in h:
            cols["npwp"] = c
        elif "rekening" in h:
            cols["no_rekening"] = c
        elif "bank" in h:
            cols["nama_bank"] = c
        elif "ktp" in h or "nik" in h:
            cols["no_ktp"] = c
        elif "nip" in h:
            cols["nip"] = c
        elif "grade" in h:
            cols["grade"] = c
        elif "hp" in h or "telp" in h or "telepon" in h or "phone" in h or "handphone" in h:
            cols["no_hp"] = c
        elif "nama" in h:
            cols["nama"] = c
    if "nama" not in cols:
        raise HTTPException(status_code=400, detail="Kolom 'Nama' tidak ditemukan pada baris pertama")
    rows = []
    now = datetime.now(timezone.utc).isoformat()
    for r in range(2, ws.max_row + 1):
        nama = _val(ws.cell(r, cols["nama"]).value)
        if not nama:
            continue
        rows.append({
            "nama": nama,
            "nip": _val(ws.cell(r, cols["nip"]).value) if "nip" in cols else "",
            "grade": _val(ws.cell(r, cols["grade"]).value) if "grade" in cols else "",
            "no_hp": _val(ws.cell(r, cols["no_hp"]).value) if "no_hp" in cols else "",
            "no_ktp": _val(ws.cell(r, cols["no_ktp"]).value) if "no_ktp" in cols else "",
            "nama_bank": _val(ws.cell(r, cols["nama_bank"]).value) if "nama_bank" in cols else "",
            "no_rekening": _val(ws.cell(r, cols["no_rekening"]).value) if "no_rekening" in cols else "",
            "npwp": _val(ws.cell(r, cols["npwp"]).value) if "npwp" in cols else "",
            "created_at": now,
        })
    if rows:
        await db.master_instruktur.insert_many(rows)
    return {"imported": len(rows)}

def _template_response(headers, examples, sheet_name, filename):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = sheet_name
    head_fill = PatternFill("solid", fgColor="007AFF")
    white = Font(color="FFFFFF", bold=True)
    thin = Side(style="thin", color="CBD5E1")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    for ci, h in enumerate(headers, 1):
        cell = ws.cell(1, ci, h)
        cell.fill = head_fill
        cell.font = white
        cell.border = border
        ws.column_dimensions[openpyxl.utils.get_column_letter(ci)].width = max(16, len(h) + 4)
    for ri, row in enumerate(examples, start=2):
        for ci, val in enumerate(row, 1):
            ws.cell(ri, ci, val).border = border
    ws.freeze_panes = "A2"
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )

@api_router.get("/master/judul/template")
async def template_master_judul(current=Depends(get_current_user)):
    return _template_response(
        ["Kode", "Nama Judul Pembelajaran", "Durasi (JP)"],
        [["B.1.100.001.1", "TEKNIK ASESMEN RISIKO", 24],
         ["B.1.100.002.1", "DATA ANALYTICS DASAR", 40]],
        "Template Judul",
        "template_master_judul.xlsx",
    )

@api_router.get("/master/instruktur/template")
async def template_master_instruktur(current=Depends(get_current_user)):
    return _template_response(
        ["Nama", "NIP", "Grade", "No. HP", "No. KTP", "Nama Bank", "No. Rekening", "NPWP"],
        [["BUDI SANTOSA", "1990111Z", "G7", "081234567890", "3374010101900001", "BNI", "0123456789", "09.123.456.7-501.000"],
         ["SITI AMINAH", "1991222Z", "G8", "089876543210", "3374010202910002", "Mandiri", "9876543210", "08.987.654.3-502.000"]],
        "Template Instruktur",
        "template_master_instruktur.xlsx",
    )

@api_router.post("/master/judul/clear")
async def clear_master_judul(current=Depends(get_current_user)):
    res = await db.master_judul.delete_many({})
    return {"deleted": res.deleted_count}

@api_router.post("/master/instruktur/clear")
async def clear_master_instruktur(current=Depends(get_current_user)):
    res = await db.master_instruktur.delete_many({})
    return {"deleted": res.deleted_count}

BULAN_ID = {"januari": 1, "jan": 1, "februari": 2, "feb": 2, "pebruari": 2, "maret": 3, "mar": 3, "april": 4, "apr": 4,
            "mei": 5, "juni": 6, "jun": 6, "juli": 7, "jul": 7, "agustus": 8, "agu": 8, "agt": 8, "ags": 8, "aug": 8,
            "september": 9, "sep": 9, "sept": 9, "oktober": 10, "okt": 10, "oct": 10, "november": 11, "nov": 11, "nop": 11,
            "desember": 12, "des": 12, "dec": 12, "may": 5, "january": 1, "february": 2, "march": 3, "june": 6,
            "july": 7, "august": 8, "october": 10, "december": 12}

def _parse_date(v):
    import datetime as _dt
    if v is None or v == "":
        return ""
    if isinstance(v, _dt.datetime):
        return v.strftime("%Y-%m-%d")
    if isinstance(v, _dt.date):
        return v.isoformat()
    if isinstance(v, (int, float)) and 20000 < float(v) < 80000:
        return (_dt.date(1899, 12, 30) + _dt.timedelta(days=int(float(v)))).isoformat()
    s = str(v).strip()
    s = re.sub(r"[ T]\d{1,2}:\d{2}(:\d{2})?(\.\d+)?$", "", s).strip()
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y", "%d.%m.%Y", "%Y/%m/%d", "%d %m %Y", "%d/%m/%y", "%d-%m-%y"):
        try:
            return datetime.strptime(s, fmt).strftime("%Y-%m-%d")
        except ValueError:
            continue
    m = re.match(r"^(\d{1,2})[\s\-/]+([A-Za-z]+)[\s\-/,]+(\d{4})$", s)
    if m and m.group(2).lower() in BULAN_ID:
        try:
            return _dt.date(int(m.group(3)), BULAN_ID[m.group(2).lower()], int(m.group(1))).isoformat()
        except ValueError:
            return ""
    return ""

def _norm_metode(v):
    s = _norm_header(v)
    if s in ("sl", "self learning", "self", "selflearning"):
        return "SL"
    if s in ("dl", "distance learning", "distance", "daring", "online"):
        return "DL"
    if s in ("hl", "hybrid learning", "hybrid"):
        return "HL"
    if s in ("ict", "ict based learning", "ict based"):
        return "ICT"
    if s in ("iht", "in house training", "inhouse", "in house"):
        return "IHT"
    if s in ("bl", "blended learning", "blended"):
        return "BL"
    u = str(v or "").strip().upper()
    return u if u in ("SL", "DL", "HL", "ICT", "IHT", "BL") else "DL"

@api_router.get("/jadwal/template")
async def template_jadwal(current=Depends(get_current_user)):
    import datetime as _dt
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Template Jadwal"
    thin = Side(style="thin", color="CBD5E1")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    headers = ["Kode Pembelajaran", "Judul Pembelajaran", "Tanggal Mulai", "Tanggal Selesai", "Rencana Peserta"]
    widths = [20, 50, 16, 16, 16]
    for ci, h in enumerate(headers, 1):
        c = ws.cell(1, ci, h)
        c.fill = PatternFill("solid", fgColor="007AFF"); c.font = Font(color="FFFFFF", bold=True); c.border = border
        ws.column_dimensions[openpyxl.utils.get_column_letter(ci)].width = widths[ci - 1]
    examples = [["B.1.100.001.1", "TEKNIK ASESMEN RISIKO", _dt.date(2026, 2, 2), _dt.date(2026, 2, 6), 25],
                ["B.1.100.002.1", "DATA ANALYTICS DASAR", _dt.date(2026, 3, 10), _dt.date(2026, 3, 13), 30]]
    for ri, row in enumerate(examples, start=2):
        for ci, v in enumerate(row, 1):
            c = ws.cell(ri, ci, v); c.border = border
            if ci in (3, 4):
                c.number_format = "DD/MM/YYYY"
    for ri in range(4, 501):
        for ci in (3, 4):
            ws.cell(ri, ci).number_format = "DD/MM/YYYY"
    ws.freeze_panes = "A2"
    info = wb.create_sheet("Petunjuk")
    notes = [
        "PETUNJUK IMPORT JADWAL PEMBELAJARAN",
        "1. Isi data mulai baris ke-2 pada sheet 'Template Jadwal'. Jangan mengubah judul kolom di baris pertama.",
        "2. Kolom wajib: Judul Pembelajaran, Tanggal Mulai, Tanggal Selesai.",
        "3. Format tanggal: DD/MM/YYYY (contoh 02/02/2026). Juga diterima: 2026-02-02 atau 2 Februari 2026.",
        "4. Tanggal Selesai tidak boleh lebih awal dari Tanggal Mulai.",
        "5. Rencana Peserta diisi angka (boleh kosong = 0).",
        "6. Data lain (jenis diklat, metode, ruang, instruktur, JP, dll.) dilengkapi melalui fitur Edit Jadwal.",
        "7. Hapus 2 baris contoh sebelum mengimpor.",
    ]
    for i, n in enumerate(notes, 1):
        info.cell(i, 1, n).font = Font(bold=(i == 1), size=13 if i == 1 else 11)
    info.column_dimensions["A"].width = 110
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="template_jadwal_pembelajaran.xlsx"'},
    )

def _norm_status(v):
    s = str(v or "").strip().lower()
    mapping = {
        "draft": "Draft",
        "terjadwal": "Terjadwal",
        "berlangsung": "Berlangsung",
        "selesai": "Selesai",
    }
    return mapping.get(s, "Terjadwal")

@api_router.post("/jadwal/import")
async def import_jadwal(file: UploadFile = File(...), current=Depends(get_current_user)):
    try:
        wb = openpyxl.load_workbook(io.BytesIO(await file.read()), data_only=True)
    except Exception:
        raise HTTPException(status_code=400, detail="File tidak dapat dibaca. Pastikan format .xlsx")
    ws = wb["Template Jadwal"] if "Template Jadwal" in wb.sheetnames else wb.worksheets[0]
    cols = {}
    for c in range(1, ws.max_column + 1):
        h = _norm_header(ws.cell(1, c).value)
        if not h:
            continue
        if "kode" in h:
            cols["kode"] = c
        elif "judul" in h:
            cols["nama"] = c
        elif "mulai" in h:
            cols["mulai"] = c
        elif "selesai" in h or "akhir" in h:
            cols["selesai"] = c
        elif "peserta" in h:
            cols["peserta"] = c
        elif "nama" in h and "nama" not in cols:
            cols["nama"] = c
    missing_cols = [lbl for k, lbl in (("nama", "Judul Pembelajaran"), ("mulai", "Tanggal Mulai"), ("selesai", "Tanggal Selesai")) if k not in cols]
    if missing_cols:
        raise HTTPException(status_code=400, detail=f"Kolom {', '.join(missing_cols)} tidak ditemukan pada baris pertama. Gunakan template terbaru.")
    now = datetime.now(timezone.utc).isoformat()
    masters = await db.master_judul.find({}).to_list(5000)
    jp_by_kode = {(m.get("kode_judul") or "").strip(): int(m.get("total_jp") or 0) for m in masters if m.get("kode_judul")}
    jp_by_nama = {(m.get("nm_judul") or "").strip(): int(m.get("total_jp") or 0) for m in masters if m.get("nm_judul")}
    rows, errors = [], []
    for r in range(2, ws.max_row + 1):
        nama = _val(ws.cell(r, cols["nama"]).value)
        raw_m, raw_s = ws.cell(r, cols["mulai"]).value, ws.cell(r, cols["selesai"]).value
        if not nama and raw_m in (None, "") and raw_s in (None, ""):
            continue
        tm, ts = _parse_date(raw_m), _parse_date(raw_s)
        if not nama:
            errors.append(f"Baris {r}: Judul Pembelajaran kosong"); continue
        if not tm or not ts:
            errors.append(f"Baris {r}: format tanggal tidak terbaca (mulai '{raw_m}', selesai '{raw_s}')"); continue
        if ts < tm:
            errors.append(f"Baris {r}: Tanggal Selesai lebih awal dari Tanggal Mulai"); continue
        peserta_raw = _val(ws.cell(r, cols["peserta"]).value) if "peserta" in cols else "0"
        try:
            rencana = int(float(peserta_raw)) if peserta_raw else 0
        except ValueError:
            errors.append(f"Baris {r}: Rencana Peserta harus angka"); continue
        kode = _val(ws.cell(r, cols["kode"]).value) if "kode" in cols else ""
        rows.append({
            "kode_judul": kode,
            "nm_judul": nama,
            "jenis_diklat": "",
            "metode": "",
            "tgl_mulai": tm,
            "tgl_selesai": ts,
            "angkatan": 1,
            "rencana_peserta": rencana,
            "realisasi_peserta": 0,
            "ruang": "",
            "ruang_jadwal": [],
            "jp": jp_by_kode.get(kode) or jp_by_nama.get(nama) or 0,
            "status": "Draft",
            "honor_status": "Belum Diproses",
            "instruktur": [],
            "created_at": now,
            "updated_at": now,
        })
    if rows:
        await db.trainings.insert_many(rows)
        for r in rows:
            await log_activity(current, "Import", r, detail=f"File: {file.filename}")
    return {"imported": len(rows), "skipped": len(errors), "errors": errors[:20]}

@api_router.get("/kalender/export")
async def export_kalender(year: int, month: int, room: Optional[str] = "ALL", instruktur: Optional[str] = "ALL", nip: Optional[str] = None, current=Depends(get_current_user)):
    import calendar as _cal
    last_day = _cal.monthrange(year, month)[1]
    m_start = f"{year:04d}-{month:02d}-01"
    m_end = f"{year:04d}-{month:02d}-{last_day:02d}"
    MONTHS_ID = ["", "Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"]
    docs = await db.trainings.find({}).sort("tgl_mulai", 1).to_list(3000)
    rows = []
    mess_daily = {f"{year:04d}-{month:02d}-{dd:02d}": 0 for dd in range(1, last_day + 1)}
    for d in docs:
        tm = (d.get("tgl_mulai") or "").strip()
        ts = (d.get("tgl_selesai") or "").strip()
        if not tm or not ts or ts < m_start or tm > m_end:
            continue
        instruktur_list = d.get("instruktur", []) or []
        disp_mulai, disp_selesai = tm, ts
        nama_instruktur = ", ".join(i.get("nama", "") for i in instruktur_list if i.get("nama"))
        nip_instruktur = ", ".join((i.get("nip") or "-") for i in instruktur_list if i.get("nama"))
        if instruktur and instruktur != "ALL":
            match = next((i for i in instruktur_list if i.get("nama") == instruktur and (nip is None or (i.get("nip") or "") == nip)), None)
            if not match:
                continue
            periods = match.get("periode") or []
            if not periods and (match.get("tgl_mulai_mengajar") or match.get("tgl_selesai_mengajar")):
                periods = [{"tgl_mulai": match.get("tgl_mulai_mengajar"), "tgl_selesai": match.get("tgl_selesai_mengajar")}]
            starts = [p.get("tgl_mulai") for p in periods if p.get("tgl_mulai")]
            ends = [p.get("tgl_selesai") for p in periods if p.get("tgl_selesai")]
            if starts:
                disp_mulai = min(starts)
            if ends:
                disp_selesai = max(ends)
            nama_instruktur = instruktur
        segments = d.get("ruang_jadwal") or []
        room_names = [s.get("ruang", "") for s in segments if s.get("ruang")] if segments else ([d.get("ruang", "")] if d.get("ruang") else [])
        ruang_label = ", ".join(sorted(set([r for r in room_names if r]))) or "-"
        if room and room != "ALL":
            if room not in room_names and not (not room_names and room == "Tanpa Ruang"):
                continue
            ruang_label = room
        _, _, mess = compute_peserta(d)
        if mess > 0:
            if d.get("metode") == "BL":
                p = d.get("sesi_praktik") or {}
                mess_ranges = [(p.get("tgl_mulai"), p.get("tgl_selesai"))] if p.get("tgl_mulai") and p.get("tgl_selesai") else []
            else:
                mess_ranges = [(tm, ts)]
            mess_ranges = [(_shift_day(a, -1), _shift_day(b, 1)) for a, b in mess_ranges]
            for day in mess_daily:
                if any(a <= day <= b for a, b in mess_ranges):
                    mess_daily[day] += mess
        rows.append({
            "mess": mess, "mess_sumber": mess_sumber(d) if mess > 0 else "-",
            "tgl_mulai": disp_mulai, "tgl_selesai": disp_selesai, "kode": d.get("kode_judul", ""),
            "judul": d.get("nm_judul", ""), "jenis": d.get("jenis_diklat", ""), "metode": d.get("metode", ""),
            "ruang": ruang_label, "instruktur": nama_instruktur, "instruktur_nip": nip_instruktur, "jp": d.get("jp", 0), "status": effective_status(d),
        })
    rows.sort(key=lambda r: r["tgl_mulai"])
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Kalender"
    head = PatternFill("solid", fgColor="007AFF")
    white = Font(color="FFFFFF", bold=True)
    thin = Side(style="thin", color="CBD5E1")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    center = Alignment(horizontal="center", vertical="center")
    ws.cell(1, 1, f"KALENDER PEMBELAJARAN — {MONTHS_ID[month]} {year}").font = Font(bold=True, size=14, color="0A2463")
    ctx = []
    if instruktur and instruktur != "ALL":
        ctx.append(f"Instruktur: {instruktur}" + (f" (NIP {nip})" if nip else ""))
    if room and room != "ALL":
        ctx.append(f"Ruang: {room}")
    ws.cell(2, 1, " | ".join(ctx) if ctx else "Semua instruktur & ruang").font = Font(italic=True, color="64748B")
    headers = ["No", "Tgl Mulai", "Tgl Selesai", "Kode", "Judul", "Jenis", "Metode", "Ruang", "Instruktur", "NIP Instruktur", "JP", "Status", "Mess", "Sumber Mess"]
    hrow = 4
    for ci, h in enumerate(headers, 1):
        c = ws.cell(hrow, ci, h); c.fill = head; c.font = white; c.border = border; c.alignment = center
    for ri, r in enumerate(rows, start=hrow + 1):
        vals = [ri - hrow, r["tgl_mulai"], r["tgl_selesai"], r["kode"], r["judul"], r["jenis"], r["metode"], r["ruang"], r["instruktur"], r["instruktur_nip"], r["jp"], r["status"], r["mess"], r["mess_sumber"]]
        for ci, v in enumerate(vals, 1):
            ws.cell(ri, ci, v).border = border
    if not rows:
        ws.cell(hrow + 1, 1, "Tidak ada jadwal pada filter ini.")
    widths = [5, 12, 12, 16, 40, 12, 9, 22, 28, 24, 6, 14, 8, 13]
    for ci, w in enumerate(widths, 1):
        ws.column_dimensions[openpyxl.utils.get_column_letter(ci)].width = w
    ws.freeze_panes = f"A{hrow + 1}"
    ws2 = wb.create_sheet("Mess Harian")
    ws2.cell(1, 1, f"PENGGUNAAN MESS HARIAN — {MONTHS_ID[month]} {year}").font = Font(bold=True, size=14, color="0A2463")
    ws2.cell(2, 1, " | ".join(ctx) if ctx else "Semua instruktur & ruang").font = Font(italic=True, color="64748B")
    HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
    for ci, h in enumerate(["Tanggal", "Hari", "Total Mess (peserta)"], 1):
        c = ws2.cell(4, ci, h); c.fill = head; c.font = white; c.border = border; c.alignment = center
    for ri, (day, total) in enumerate(mess_daily.items(), start=5):
        hari = HARI[datetime.strptime(day, "%Y-%m-%d").weekday()]
        for ci, v in enumerate([day, hari, total], 1):
            ws2.cell(ri, ci, v).border = border
    tr = 5 + len(mess_daily)
    ws2.cell(tr, 1, "Puncak harian").font = Font(bold=True)
    ws2.cell(tr, 3, max(mess_daily.values()) if mess_daily else 0).font = Font(bold=True)
    for ci, w in enumerate([14, 10, 22], 1):
        ws2.column_dimensions[openpyxl.utils.get_column_letter(ci)].width = w
    buf = io.BytesIO(); wb.save(buf); buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="kalender_{year}_{month:02d}.xlsx"'},
    )

@api_router.get("/kalender/beban-instruktur/export")
async def export_beban_instruktur(year: int, month: int, current=Depends(get_current_user)):
    import calendar as _cal
    last_day = _cal.monthrange(year, month)[1]
    m_start = f"{year:04d}-{month:02d}-01"
    m_end = f"{year:04d}-{month:02d}-{last_day:02d}"
    MONTHS_ID = ["", "Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"]
    docs = await db.trainings.find({}).to_list(3000)
    agg = {}
    for d in docs:
        tm = (d.get("tgl_mulai") or "").strip()
        ts = (d.get("tgl_selesai") or "").strip()
        if not tm or not ts or ts < m_start or tm > m_end:
            continue
        for ins in (d.get("instruktur") or []):
            nama = ins.get("nama")
            if not nama:
                continue
            periods = ins.get("periode") or []
            jp = sum(int(p.get("jp") or 0) for p in periods) if periods else int(ins.get("jam_mengajar") or 0)
            nip = (ins.get("nip") or "").strip()
            a = agg.setdefault((nama, nip), {"nama": nama, "nip": nip, "jp": 0, "diklat": 0})
            a["jp"] += jp
            a["diklat"] += 1
    rows = sorted(agg.values(), key=lambda x: (-x["jp"], x["nama"]))
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Beban Instruktur"
    head = PatternFill("solid", fgColor="007AFF")
    white = Font(color="FFFFFF", bold=True)
    thin = Side(style="thin", color="CBD5E1")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    center = Alignment(horizontal="center", vertical="center")
    ws.cell(1, 1, f"BEBAN MENGAJAR INSTRUKTUR — {MONTHS_ID[month]} {year}").font = Font(bold=True, size=14, color="0A2463")
    headers = ["No", "Instruktur", "NIP", "Jumlah Diklat", "Total JP"]
    hrow = 3
    for ci, h in enumerate(headers, 1):
        c = ws.cell(hrow, ci, h); c.fill = head; c.font = white; c.border = border; c.alignment = center
    for ri, r in enumerate(rows, start=hrow + 1):
        for ci, v in enumerate([ri - hrow, r["nama"], r["nip"] or "-", r["diklat"], r["jp"]], 1):
            c = ws.cell(ri, ci, v); c.border = border
    total_row = hrow + 1 + len(rows)
    ws.cell(total_row, 1, "Total").font = Font(bold=True)
    ws.cell(total_row, 4, sum(r["diklat"] for r in rows)).font = Font(bold=True)
    ws.cell(total_row, 5, sum(r["jp"] for r in rows)).font = Font(bold=True)
    for ci in range(1, 6):
        ws.cell(total_row, ci).border = border
    for ci, w in enumerate([5, 32, 20, 16, 12], 1):
        ws.column_dimensions[openpyxl.utils.get_column_letter(ci)].width = w
    ws.freeze_panes = f"A{hrow + 1}"
    buf = io.BytesIO(); wb.save(buf); buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="beban_instruktur_{year}_{month:02d}.xlsx"'},
    )

@api_router.get("/rekap/mess/export")
async def export_rekap_mess(current=Depends(get_current_user)):
    MONTHS_ID = ["", "Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"]
    docs = await db.trainings.find({}).to_list(3000)
    rows = []
    for d in docs:
        _, _, mess = compute_peserta(d)
        if mess <= 0:
            continue
        metode = d.get("metode") or ""
        if metode == "BL" and (d.get("sesi_praktik") or {}).get("tgl_mulai"):
            off_mulai = d["sesi_praktik"].get("tgl_mulai", "")
            off_selesai = d["sesi_praktik"].get("tgl_selesai", "")
        else:
            off_mulai = d.get("tgl_mulai", "")
            off_selesai = d.get("tgl_selesai", "")
        key = off_mulai[:7] if len(off_mulai) >= 7 else "?"
        rows.append({
            "key": key, "kode": d.get("kode_judul", ""), "judul": d.get("nm_judul", ""),
            "metode": metode, "off_mulai": off_mulai, "off_selesai": off_selesai, "mess": mess,
        })
    rows.sort(key=lambda r: (r["key"], r["judul"]))

    def month_label(k):
        if k == "?" or "-" not in k:
            return "-"
        y, m = k.split("-")
        return f"{MONTHS_ID[int(m)]} {y}"

    summary = {}
    for r in rows:
        a = summary.setdefault(r["key"], {"peserta": 0, "diklat": 0})
        a["peserta"] += r["mess"]
        a["diklat"] += 1

    wb = openpyxl.Workbook()
    head = PatternFill("solid", fgColor="F59E0B")
    white = Font(color="FFFFFF", bold=True)
    thin = Side(style="thin", color="CBD5E1")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    center = Alignment(horizontal="center", vertical="center")

    ws = wb.active
    ws.title = "Ringkasan per Bulan"
    ws.cell(1, 1, "REKAP PESERTA MENGINAP (MESS) PER BULAN").font = Font(bold=True, size=14, color="0A2463")
    for ci, h in enumerate(["Bulan", "Jumlah Diklat", "Total Peserta Menginap"], 1):
        c = ws.cell(3, ci, h); c.fill = head; c.font = white; c.border = border; c.alignment = center
    ri = 4
    for k in sorted(x for x in summary if x != "?"):
        for ci, v in enumerate([month_label(k), summary[k]["diklat"], summary[k]["peserta"]], 1):
            ws.cell(ri, ci, v).border = border
        ri += 1
    ws.cell(ri, 1, "Total").font = Font(bold=True)
    ws.cell(ri, 2, sum(s["diklat"] for s in summary.values())).font = Font(bold=True)
    ws.cell(ri, 3, sum(s["peserta"] for s in summary.values())).font = Font(bold=True)
    for ci in range(1, 4):
        ws.cell(ri, ci).border = border
    for ci, w in enumerate([22, 16, 24], 1):
        ws.column_dimensions[openpyxl.utils.get_column_letter(ci)].width = w

    ws2 = wb.create_sheet("Detail Diklat Offline")
    headers = ["No", "Bulan", "Kode", "Judul", "Metode", "Mulai Offline", "Selesai Offline", "Peserta Menginap"]
    for ci, h in enumerate(headers, 1):
        c = ws2.cell(1, ci, h); c.fill = head; c.font = white; c.border = border; c.alignment = center
    for idx, r in enumerate(rows, start=2):
        vals = [idx - 1, month_label(r["key"]), r["kode"], r["judul"], r["metode"], r["off_mulai"], r["off_selesai"], r["mess"]]
        for ci, v in enumerate(vals, 1):
            ws2.cell(idx, ci, v).border = border
    if not rows:
        ws2.cell(2, 1, "Tidak ada diklat yang menggunakan mess.")
    for ci, w in enumerate([5, 20, 16, 40, 9, 14, 14, 18], 1):
        ws2.column_dimensions[openpyxl.utils.get_column_letter(ci)].width = w
    ws2.freeze_panes = "A2"

    buf = io.BytesIO(); wb.save(buf); buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="rekap_mess_per_bulan.xlsx"'},
    )

@api_router.get("/master/cost-center")
async def list_cost_centers(current=Depends(get_current_user)):
    docs = await db.master_cost_center.find({}).to_list(2000)
    docs.sort(key=lambda d: (CC_GROUPS.index(d["grup"]) if d["grup"] in CC_GROUPS else 99, d.get("urutan", 999), d["kode"]))
    return [serialize(d) for d in docs]


def _clean_cc(body: CostCenterBase) -> dict:
    doc = {"kode": body.kode.strip(), "nama": body.nama.strip(), "grup": body.grup, "aktif": body.aktif}
    if not doc["kode"] or not doc["nama"]:
        raise HTTPException(status_code=400, detail="Kode dan nama wajib diisi")
    if doc["grup"] not in CC_GROUPS:
        raise HTTPException(status_code=400, detail="Kelompok tidak dikenal")
    return doc


@api_router.post("/master/cost-center")
async def create_cost_center(body: CostCenterBase, current=Depends(get_current_user)):
    doc = _clean_cc(body)
    if await db.master_cost_center.find_one({"kode": doc["kode"], "grup": doc["grup"]}):
        raise HTTPException(status_code=400, detail=f"Kode {doc['kode']} sudah ada di {doc['grup']}")
    doc["urutan"] = await db.master_cost_center.count_documents({"grup": doc["grup"]})
    res = await db.master_cost_center.insert_one(doc)
    return serialize(await db.master_cost_center.find_one({"_id": res.inserted_id}))


@api_router.put("/master/cost-center/{cid}")
async def update_cost_center(cid: str, body: CostCenterBase, current=Depends(get_current_user)):
    old = await db.master_cost_center.find_one({"_id": ObjectId(cid)}) if ObjectId.is_valid(cid) else None
    if not old:
        raise HTTPException(status_code=404, detail="Data tidak ditemukan")
    doc = _clean_cc(body)
    if (doc["kode"], doc["grup"]) != (old["kode"], old["grup"]):
        raise HTTPException(status_code=400, detail="Kode dan kelompok tidak bisa diubah")
    await db.master_cost_center.update_one({"_id": old["_id"]}, {"$set": {"nama": doc["nama"], "aktif": doc["aktif"]}})
    return serialize(await db.master_cost_center.find_one({"_id": old["_id"]}))

@api_router.get("/master/gl-account")
async def list_gl_accounts(current=Depends(get_current_user)):
    docs = await db.master_gl_account.find({}).sort("kode", 1).to_list(500)
    return [serialize(d) for d in docs]


@api_router.post("/master/gl-account")
async def create_gl_account(body: GlAccountBase, current=Depends(get_current_user)):
    doc = {"kode": body.kode.strip(), "nama": body.nama.strip(), "aktif": body.aktif}
    if not doc["kode"] or not doc["nama"]:
        raise HTTPException(status_code=400, detail="Kode dan nama wajib diisi")
    if await db.master_gl_account.find_one({"kode": doc["kode"]}):
        raise HTTPException(status_code=400, detail=f"Kode {doc['kode']} sudah ada")
    res = await db.master_gl_account.insert_one(doc)
    return serialize(await db.master_gl_account.find_one({"_id": res.inserted_id}))


@api_router.put("/master/gl-account/{gid}")
async def update_gl_account(gid: str, body: GlAccountBase, current=Depends(get_current_user)):
    old = await db.master_gl_account.find_one({"_id": ObjectId(gid)}) if ObjectId.is_valid(gid) else None
    if not old:
        raise HTTPException(status_code=404, detail="Data tidak ditemukan")
    if body.kode.strip() != old["kode"]:
        raise HTTPException(status_code=400, detail="Kode tidak bisa diubah")
    if not body.nama.strip():
        raise HTTPException(status_code=400, detail="Nama wajib diisi")
    await db.master_gl_account.update_one({"_id": old["_id"]}, {"$set": {"nama": body.nama.strip(), "aktif": body.aktif}})
    return serialize(await db.master_gl_account.find_one({"_id": old["_id"]}))

@api_router.get("/master/ruang")
async def list_master_ruang(q: Optional[str] = None, current=Depends(get_current_user)):
    query: dict = {}
    if q:
        query["nama_ruangan"] = {"$regex": q, "$options": "i"}
    docs = await db.master_ruang.find(query).sort("nama_ruangan", 1).to_list(3000)
    return [serialize(d) for d in docs]

@api_router.post("/master/ruang")
async def create_master_ruang(body: MasterRuangBase, current=Depends(get_current_user)):
    doc = body.model_dump()
    doc["created_at"] = datetime.now(timezone.utc).isoformat()
    res = await db.master_ruang.insert_one(doc)
    return serialize(await db.master_ruang.find_one({"_id": res.inserted_id}))

@api_router.put("/master/ruang/{mid}")
async def update_master_ruang(mid: str, body: MasterRuangBase, current=Depends(get_current_user)):
    res = await db.master_ruang.update_one({"_id": ObjectId(mid)}, {"$set": body.model_dump()})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Data tidak ditemukan")
    return serialize(await db.master_ruang.find_one({"_id": ObjectId(mid)}))

@api_router.delete("/master/ruang/{mid}")
async def delete_master_ruang(mid: str, current=Depends(get_current_user)):
    res = await db.master_ruang.delete_one({"_id": ObjectId(mid)})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Data tidak ditemukan")
    return {"ok": True}

@api_router.post("/master/ruang/clear")
async def clear_master_ruang(current=Depends(get_current_user)):
    res = await db.master_ruang.delete_many({})
    return {"deleted": res.deleted_count}

@api_router.get("/master/ruang/template")
async def template_master_ruang(current=Depends(get_current_user)):
    return _template_response(
        ["Nama Ruangan", "Kapasitas Kelas"],
        [["HSSE 201", 30], ["LAB SCADA", 20]],
        "Template Ruang",
        "template_master_ruang_kelas.xlsx",
    )

@api_router.post("/master/ruang/import")
async def import_master_ruang(file: UploadFile = File(...), current=Depends(get_current_user)):
    try:
        wb = openpyxl.load_workbook(io.BytesIO(await file.read()), data_only=True)
    except Exception:
        raise HTTPException(status_code=400, detail="File tidak dapat dibaca. Pastikan format .xlsx")
    ws = wb.active
    cols = {}
    for c in range(1, ws.max_column + 1):
        h = _norm_header(ws.cell(1, c).value)
        if not h:
            continue
        if "kapasit" in h or "kap" in h or "daya tampung" in h:
            cols["kapasitas"] = c
        elif "ruang" in h or "nama" in h:
            cols["nama"] = c
    if "nama" not in cols:
        raise HTTPException(status_code=400, detail="Kolom 'Nama Ruangan' tidak ditemukan pada baris pertama")
    now = datetime.now(timezone.utc).isoformat()
    rows = []
    for r in range(2, ws.max_row + 1):
        nama = _val(ws.cell(r, cols["nama"]).value)
        if not nama:
            continue
        kap_raw = _val(ws.cell(r, cols["kapasitas"]).value) if "kapasitas" in cols else "0"
        try:
            kap = int(float(kap_raw)) if kap_raw else 0
        except ValueError:
            kap = 0
        rows.append({"nama_ruangan": nama, "kapasitas": kap, "created_at": now})
    if rows:
        await db.master_ruang.insert_many(rows)
    return {"imported": len(rows)}

app.include_router(api_router)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=False,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# ------------------------------------------------------------------ startup
async def seed_admin():
    email = os.environ["ADMIN_EMAIL"].lower()
    pw = os.environ["ADMIN_PASSWORD"]
    existing = await db.users.find_one({"email": email})
    if existing is None:
        await db.users.insert_one({
            "email": email,
            "password_hash": hash_password(pw),
            "name": "Admin UPDL Semarang",
            "role": "admin",
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        logger.info("Seeded admin %s", email)
    elif not verify_password(pw, existing["password_hash"]):
        await db.users.update_one({"email": email}, {"$set": {"password_hash": hash_password(pw)}})

async def seed_users():
    path = ROOT_DIR / "users_seed.json"
    if not path.exists():
        return
    for u in json.loads(path.read_text(encoding="utf-8")):
        if await db.users.find_one({"email": u["email"]}) is None:
            await db.users.insert_one({**u, "active": True, "created_at": datetime.now(timezone.utc).isoformat()})
            logger.info("Seeded user %s", u["email"])

async def seed_trainings():
    count = await db.trainings.count_documents({})
    if count > 0:
        return
    path = ROOT_DIR / "seed_data.json"
    if not path.exists():
        return
    data = json.loads(path.read_text(encoding="utf-8"))
    now = datetime.now(timezone.utc).isoformat()
    for d in data:
        d["created_at"] = now
        d["updated_at"] = now
    if data:
        await db.trainings.insert_many(data)
        logger.info("Seeded %d trainings", len(data))

async def seed_masters():
    trainings = await db.trainings.find({}).to_list(3000)
    if await db.master_judul.count_documents({}) == 0:
        seen = set()
        rows = []
        for t in trainings:
            key = (t.get("nm_judul") or "").upper()
            if not key or key in seen:
                continue
            seen.add(key)
            rows.append({
                "kode_judul": t.get("kode_judul", ""),
                "nm_judul": t.get("nm_judul", ""),
                "total_jp": int(t.get("jp") or 0),
                "created_at": datetime.now(timezone.utc).isoformat(),
            })
        if rows:
            await db.master_judul.insert_many(rows)
            logger.info("Seeded %d master judul", len(rows))
    if await db.master_instruktur.count_documents({}) == 0:
        seen = set()
        rows = []
        for t in trainings:
            for i in t.get("instruktur", []) or []:
                nama = (i.get("nama") or "").strip()
                if not nama:
                    continue
                key = (nama.upper(), i.get("nip") or "")
                if key in seen:
                    continue
                seen.add(key)
                rows.append({
                    "nama": nama,
                    "nip": i.get("nip", ""),
                    "grade": "",
                    "no_hp": i.get("no_hp", ""),
                    "no_ktp": "",
                    "nama_bank": "",
                    "no_rekening": "",
                    "npwp": "",
                    "created_at": datetime.now(timezone.utc).isoformat(),
                })
        if rows:
            await db.master_instruktur.insert_many(rows)
            logger.info("Seeded %d master instruktur", len(rows))

@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.activity_log.create_index([("at", -1)])
    await seed_admin()
    await seed_users()
    await seed_cost_centers()

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
