export const JENIS_OPTIONS = ["IKP-KKJ", "ACADEMY", "LEADERSHIP", "PIL", "PENUGASAN", "PENUGASAN LCM", "PENUGASAN ILSAM", "PENUGASAN HCBP", "PURNABAKTI", "PRAJABATAN", "OJT PRAJABATAN", "PINJAM-SEWA"];
export const METODE_OPTIONS = ["SL", "DL", "HL", "ICT", "IHT", "BL"];
export const STATUS_OPTIONS = ["Draft", "Terjadwal", "Berlangsung", "Selesai"];
export const HONOR_STATUS_OPTIONS = ["Belum Diproses", "Diproses", "Lunas"];
export const PERAN_OPTIONS = ["Asesor", "Asisten Instruktur", "Coach", "Instruktur", "Koordinator Eksternal", "Koordinator Internal", "Mentor", "Observer", "Penguji", "SME", "Vendor Eksternal"];
const durasiHari = (r) => (r.tgl_mulai && r.tgl_selesai
  ? Math.round((Date.parse(r.tgl_selesai.slice(0, 10)) - Date.parse(r.tgl_mulai.slice(0, 10))) / 86400000) + 1 : 0);
export const isHonorEligible = (r) => r.jenis_diklat !== "PINJAM-SEWA"
  && (r.status === "Selesai" || (r.status === "Berlangsung" && (Number(r.jp) > 80 || durasiHari(r) > 14)));
export const HONOR_COLOR = {
  "Belum Diproses": "bg-rose-100 text-rose-700 border-rose-200",
  Diproses: "bg-amber-100 text-amber-700 border-amber-200",
  Selesai: "bg-emerald-100 text-emerald-700 border-emerald-200",
  Lunas: "bg-emerald-100 text-emerald-700 border-emerald-200",
};
export const RUANG_OPTIONS = [
  "HSSE 201", "HSSE 301", "EB 101", "EB 201", "LAB SCADA", "KELAS A", "KELAS B", "ONLINE ZOOM",
];

export const METODE_LABEL = { SL: "Self Learning", DL: "Distance Learning", HL: "Hybrid Learning", ICT: "ICT Based Learning", IHT: "In House Training", BL: "Blended Learning" };

export const JENIS_COLOR = {
  "IKP-KKJ": "bg-blue-100 text-blue-700 border-blue-200",
  ACADEMY: "bg-cyan-100 text-cyan-700 border-cyan-200",
  LEADERSHIP: "bg-indigo-100 text-indigo-700 border-indigo-200",
  PIL: "bg-violet-100 text-violet-700 border-violet-200",
  PENUGASAN: "bg-teal-100 text-teal-700 border-teal-200",
  "PENUGASAN LCM": "bg-emerald-100 text-emerald-700 border-emerald-200",
  "PENUGASAN ILSAM": "bg-lime-100 text-lime-700 border-lime-200",
  "PENUGASAN HCBP": "bg-amber-100 text-amber-700 border-amber-200",
  PURNABAKTI: "bg-orange-100 text-orange-700 border-orange-200",
  PRAJABATAN: "bg-cyan-100 text-cyan-700 border-cyan-200",
  "OJT PRAJABATAN": "bg-teal-100 text-teal-700 border-teal-200",
  "PINJAM-SEWA": "bg-fuchsia-100 text-fuchsia-700 border-fuchsia-200",
};

export const STATUS_COLOR = {
  Draft: "bg-slate-100 text-slate-600 border-slate-200",
  Terjadwal: "bg-blue-100 text-blue-700 border-blue-200",
  Berlangsung: "bg-amber-100 text-amber-700 border-amber-200",
  Selesai: "bg-emerald-100 text-emerald-700 border-emerald-200",
};

export function formatTanggal(iso) {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
  } catch {
    return iso;
  }
}

export function formatRupiah(n) {
  const num = Number(n || 0);
  return "Rp " + num.toLocaleString("id-ID", { maximumFractionDigits: 0 });
}

export const STATUS_BAYAR_OPTIONS = ["Dibayar Penuh", "Dibayar Sebagian", "Tidak Dibayar", "Ditunda", "Tidak Diproses"];
export const STATUS_BAYAR_COLOR = {
  "Dibayar Penuh": "bg-emerald-100 text-emerald-700 border-emerald-200",
  "Dibayar Sebagian": "bg-amber-100 text-amber-700 border-amber-200",
  "Tidak Dibayar": "bg-rose-100 text-rose-700 border-rose-200",
  "Ditunda": "bg-slate-100 text-slate-600 border-slate-200",
  "Tidak Diproses": "bg-zinc-100 text-zinc-500 border-zinc-200",
};
