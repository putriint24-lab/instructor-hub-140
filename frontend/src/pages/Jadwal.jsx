import { TrainingLinks, copyText } from "@/components/TrainingLinks";
import { BIDANG_OPTIONS } from "@/components/BidangSelect";
import { isHonorEligible, PERAN_OPTIONS } from "@/lib/constants";
import { SuratStatus, suratState } from "@/components/SuratStatus";
import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import api, { formatApiErrorDetail } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { CostCodeMigrate } from "@/components/CostCodeMigrate";
import { Plus, Search, Pencil, Trash2, Users, Phone, IdCard, History, AlertTriangle, Upload, FileDown, Wallet, CheckCircle2, Clock, CalendarRange, DoorOpen, ArrowUp, ArrowDown, ArrowUpDown, Copy, FilterX } from "lucide-react";
import { toast } from "sonner";
import TrainingFormDialog from "@/components/TrainingFormDialog";
import { InstrukturTimeline } from "@/components/InstrukturTimeline";
import { RuangTimeline } from "@/components/RuangTimeline";
import {
  JENIS_OPTIONS, STATUS_OPTIONS, JENIS_COLOR, STATUS_COLOR, formatTanggal, formatRupiah,
} from "@/lib/constants";

const isOverdue = (r) => r.status === "Selesai" && (r.honor_status || "Belum Diproses") !== "Selesai";
const ROW_STATUS_BG = { Berlangsung: "bg-green-100 hover:bg-green-200/70", Selesai: "bg-orange-200/60 hover:bg-orange-200" };
const rowBg = (r, honorMode, sel) => (sel ? "bg-primary/5 hover:bg-muted/40"
  : honorMode && isOverdue(r) ? "bg-red-50/60 hover:bg-muted/40"
  : ROW_STATUS_BG[r.status] || "hover:bg-muted/40");

const STATUS_BAYAR_OPTIONS = ["Dibayar Penuh", "Dibayar Sebagian", "Tidak Dibayar", "Ditunda", "Tidak Diproses"];
const STATUS_BAYAR_COLOR = {
  "Dibayar Penuh": "bg-emerald-100 text-emerald-700 border-emerald-200",
  "Dibayar Sebagian": "bg-amber-100 text-amber-700 border-amber-200",
  "Tidak Dibayar": "bg-rose-100 text-rose-700 border-rose-200",
  "Ditunda": "bg-slate-100 text-slate-600 border-slate-200",
};

function fmtDateTime(iso) {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  } catch {
    return iso;
  }
}

const HONOR_BADGE = {
  "Belum Diproses": { cls: "bg-rose-100 text-rose-700 border-rose-200 hover:bg-rose-200", icon: Wallet },
  "Diproses Sebagian": { cls: "bg-amber-100 text-amber-700 border-amber-200 hover:bg-amber-200", icon: Clock },
  "Selesai": { cls: "bg-emerald-100 text-emerald-700 border-emerald-200 hover:bg-emerald-200", icon: CheckCircle2 },
};

function InstrukturHistory({ trainingId, nama }) {
  const [items, setItems] = useState(null);
  const load = () => {
    setItems(null);
    api.get(`/trainings/${trainingId}/instruktur-history`, { params: { nama } }).then((r) => setItems(r.data)).catch(() => setItems([]));
  };
  return (
    <Popover onOpenChange={(o) => o && load()}>
      <PopoverTrigger asChild>
        <button type="button" data-testid={`instruktur-history-${nama}`} title={`Riwayat pembayaran ${nama}`}
          className="h-7 w-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-secondary transition-colors shrink-0">
          <History className="h-4 w-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end">
        <div className="px-3 py-2 border-b border-border bg-muted/50 font-display font-semibold text-sm">Riwayat Honor · {nama}</div>
        <div className="max-h-72 overflow-y-auto divide-y divide-border">
          {items === null ? (
            <div className="px-3 py-6 text-center text-sm text-muted-foreground">Memuat...</div>
          ) : items.length === 0 ? (
            <div className="px-3 py-6 text-center text-sm text-muted-foreground">Belum ada riwayat untuk instruktur ini.</div>
          ) : (
            items.map((h, i) => (
              <div key={i} className="px-3 py-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{h.action}</span>
                  <span className={`text-xs px-1.5 py-0.5 rounded border ${STATUS_BAYAR_COLOR[h.status_bayar] || ""}`}>{h.status_bayar}</span>
                </div>
                <div className="text-xs text-muted-foreground font-mono mt-0.5">Kode: {h.kode_transaksi || "-"}</div>
                <div className="text-xs mt-0.5">Bruto: <span className="font-semibold text-foreground">{formatRupiah(h.nilai_bruto)}</span></div>
                <div className="text-xs text-muted-foreground mt-0.5">Mengajar: {formatTanggal(h.tgl_mulai_mengajar)} → {formatTanggal(h.tgl_selesai_mengajar)}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{h.pic ? `PIC: ${h.pic} · ` : ""}{h.changed_by_name || h.changed_by} · {fmtDateTime(h.changed_at)}</div>
              </div>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function HonorHistory({ row }) {
  const [items, setItems] = useState(null);
  const load = () => {
    setItems(null);
    api.get(`/trainings/${row.id}/honor-history`).then((r) => setItems(r.data)).catch(() => setItems([]));
  };
  return (
    <Popover onOpenChange={(o) => o && load()}>
      <PopoverTrigger asChild>
        <button data-testid={`honor-history-${row.id}`} title="Riwayat perubahan honor"
          className="h-8 w-8 rounded-md flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-secondary transition-colors">
          <History className="h-4 w-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end">
        <div className="px-3 py-2 border-b border-border bg-muted/50 font-display font-semibold text-sm">Riwayat Honor</div>
        <div className="max-h-64 overflow-y-auto divide-y divide-border">
          {items === null ? (
            <div className="px-3 py-6 text-center text-sm text-muted-foreground">Memuat...</div>
          ) : items.length === 0 ? (
            <div className="px-3 py-6 text-center text-sm text-muted-foreground">Belum ada perubahan tercatat.</div>
          ) : (
            items.map((h, i) => (
              <div key={i} className="px-3 py-2 text-sm">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-muted-foreground">{h.from_status || "—"}</span>
                  <span className="text-muted-foreground">→</span>
                  <span className="font-semibold">{h.to_status}</span>
                </div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  {h.changed_by_name || h.changed_by} · {fmtDateTime(h.changed_at)}
                </div>
                {h.catatan && (
                  <div className="text-xs mt-1 bg-muted/60 rounded px-2 py-1">
                    <span className="font-semibold">Catatan:</span> {h.catatan}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

const ddmmyyyy = (s) => (s ? s.slice(0, 10).split("-").reverse().join("-") : "");
export const kontrakText = (t, nama, mulai, selesai) =>
  ["HONOR", t?.jenis_diklat, "-", t?.nm_judul, "Angkatan", t?.angkatan, nama, `(${ddmmyyyy(mulai)} s.d ${ddmmyyyy(selesai)})`]
    .filter((x) => x !== undefined && x !== null && String(x).trim() !== "").join(" ");

const peranOf = (it) => it?.peran || "Belum diisi";
const peranCocok = (r, nama, peran) => peran === "ALL" || peranOf((r.instruktur || []).find((i) => i.nama === nama)) === peran;
const vipPendingItems = (rows, peran = "ALL") => rows.flatMap((r) => (r.honor_status === "Tidak Diproses" ? [] : (r.honor_pembayaran || []).filter((p) => peranCocok(r, p.nama, peran)).flatMap((p) =>
  (p.periode || []).filter((pp) => pp.diproses && !pp.vip && pp.status_bayar !== "Tidak Diproses")
    .map((pp) => ({ training_id: r.id, nama: p.nama, tgl_mulai: pp.tgl_mulai, tgl_selesai: pp.tgl_selesai })))));


const SAP_LABEL = {
  "IKP-KKJ": "PROF", LEADERSHIP: "KPM", PIL: "PIL", ACADEMY: "TNA", "PENUGASAN LCM": "LCM",
  "PENUGASAN ILSAM": "ILSAM", "PENUGASAN HCBP": "ILSAM", PURNABAKTI: "PURNA", PRAJABATAN: "PRAJAB", "OJT PRAJABATAN": "OJT",
};
export const sapText = (t, nama) => {
  const jenis = t?.jenis_diklat || "";
  const label = SAP_LABEL[jenis] || (jenis.startsWith("PENUGASAN") ? "ILSAM" : "");
  const cut = (s, n) => (s || "").toUpperCase().trim().slice(0, Math.max(0, n)).trim();
  const [y, m, d] = (t?.tgl_mulai || "").slice(0, 10).split("-");
  const tgl = d ? `${d}-${m}-${y.slice(2)}` : "";
  const head = [label, cut(nama, 8), "INST"].filter(Boolean);
  const room = 50 - [...head, tgl].filter(Boolean).join("-").length - 1;
  return [...head, cut(t?.nm_judul, Math.min(21, room)), tgl].filter(Boolean).join("-").slice(0, 50);
};

function KontrakText({ text, onCopy, testid, label = "Text Nama Kontrak", hint }) {
  return (
    <div className="flex items-start gap-1">
      <div className="flex-1 min-w-0 rounded border border-dashed border-primary/30 bg-primary/5 px-2 py-1.5">
        <div className="text-[10px] uppercase tracking-wider font-semibold text-primary flex justify-between"><span>{label}</span>{hint && <span className="text-muted-foreground">{hint}</span>}</div>
        <div data-testid={testid} className="text-xs font-mono break-words">{text}</div>
      </div>
      <Button type="button" variant="outline" size="icon" className="h-9 w-9 shrink-0" title="Salin nama kontrak"
        data-testid={`${testid}-copy`} onClick={() => onCopy(text, label)}>
        <Copy className="h-4 w-4" />
      </Button>
    </div>
  );
}

export { isHonorEligible };

export default function Jadwal({ honorMode = false }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [jenis, setJenis] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [honor, setHonor] = useState("ALL");
  const [q, setQ] = useState("");
  const [surat, setSurat] = useState("ALL");
  const [pemberi, setPemberi] = useState("ALL");
  const [anggaran, setAnggaran] = useState("ALL");
  const [peran, setPeran] = useState("ALL");
  const filterAktif = q.trim() !== "" || [jenis, status, honor, surat, pemberi, anggaran, peran].some((v) => v !== "ALL");
  const resetFilter = () => {
    setQ(""); setJenis("ALL"); setStatus("ALL"); setHonor("ALL"); setSurat("ALL"); setPemberi("ALL"); setAnggaran("ALL"); setPeran("ALL");
  };
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [selected, setSelected] = useState([]);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [honorPay, setHonorPay] = useState(null);
  const [payPic, setPayPic] = useState("");
  const [payRows, setPayRows] = useState([]);
  const [savingPay, setSavingPay] = useState(false);

  const [sortKey, setSortKey] = useState(null);
  const [sortDir, setSortDir] = useState("asc");
  const toggleSort = (key) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(key); setSortDir("asc"); }
  };
  const STATUS_RANK = { "Draft": 0, "Terjadwal": 1, "Berlangsung": 2, "Selesai": 3 };
  const HONOR_RANK = { "Belum Diproses": 0, "Diproses Sebagian": 1, "Selesai": 2 };
  const sortVal = (r, key) => {
    switch (key) {
      case "kode_judul": return (r.kode_judul || "").toLowerCase();
      case "nm_judul": return (r.nm_judul || "").toLowerCase();
      case "jenis_diklat": return (r.jenis_diklat || "").toLowerCase();
      case "metode": return (r.metode || "").toLowerCase();
      case "tgl_mulai": return r.tgl_mulai || "";
      case "tgl_selesai": return r.tgl_selesai || "";
      case "ruang": return (r.ruang || "").toLowerCase();
      case "instruktur": return r.instruktur?.length || 0;
      case "status": return STATUS_RANK[r.status] ?? -1;
      case "honor_status": return HONOR_RANK[r.honor_status || "Belum Diproses"] ?? -1;
      default: return "";
    }
  };
  const suratRows = useMemo(() => {
    const bid = rows.filter((r) => (!honorMode || isHonorEligible(r)) && (pemberi === "ALL" || r.pemberi_penugasan === pemberi) && (anggaran === "ALL" || r.sumber_anggaran === anggaran)
      && (!honorMode || peran === "ALL" || (r.instruktur || []).some((i) => peranOf(i) === peran)));
    if (surat === "ALL") return bid;
    const st = (r) => [suratState(r.no_surat_pemanggilan, r.status_surat_peserta), suratState(r.no_surat_bantuan_instruktur, r.status_surat_instruktur)];
    return bid.filter((r) => {
      if (r.jenis_diklat === "PINJAM-SEWA") return false;
      const [p, b] = st(r);
      if (surat === "PANGGIL") return p === "Belum";
      if (surat === "BANTUAN") return b === "Belum";
      if (surat === "DIPROSES") return p === "Diproses" || b === "Diproses";
      return p === "Belum" || b === "Belum";
    });
  }, [rows, surat, pemberi, anggaran, peran, honorMode]);
  const sortedRows = useMemo(() => {
    if (!sortKey) return suratRows;
    const arr = [...suratRows];
    arr.sort((a, b) => {
      const va = sortVal(a, sortKey), vb = sortVal(b, sortKey);
      const cmp = (typeof va === "number" && typeof vb === "number")
        ? va - vb : String(va).localeCompare(String(vb), "id");
      return sortDir === "asc" ? cmp : -cmp;
    });
    return arr;
  }, [suratRows, sortKey, sortDir]);
  const [exportingHonor, setExportingHonor] = useState(false);
  const [vipConfirm, setVipConfirm] = useState(null);
  const markVip = async (items, vip) => {
    const { data } = await api.post("/honorarium/vip", { items, vip });
    load();
    return data.updated;
  };
  const toggleVip = async (i, k, nama, pp, vip) => {
    try {
      await markVip([{ training_id: honorPay.id, nama, tgl_mulai: pp.tgl_mulai, tgl_selesai: pp.tgl_selesai }], vip);
      updPeriodePay(i, k, { vip });
      toast.success(vip ? "Ditandai sudah diinput ke VIP" : "Tanda VIP dihapus");
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail) || "Gagal menyimpan tanda VIP");
    }
  };
  const confirmVip = async () => {
    try {
      const n = await markVip(vipConfirm, true);
      toast.success(`${n} baris ditandai sudah diinput ke VIP`);
    } catch {
      toast.error("Gagal menandai VIP");
    }
    setVipConfirm(null);
  };
  const exportHonorarium = async () => {
    setExportingHonor(true);
    try {
      const res = await api.post("/honorarium/export", { ids: sortedRows.map((r) => r.id), only_new: false, peran: peran === "ALL" ? "" : peran }, { responseType: "blob" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(res.data);
      a.download = `pembayaran_honorarium_${new Date().toISOString().slice(0, 10)}.xlsx`;
      a.click();
      const pending = vipPendingItems(sortedRows, peran);
      if (pending.length) setVipConfirm(pending);
    } catch {
      toast.error("Gagal mengekspor pembayaran honorarium");
    } finally {
      setExportingHonor(false);
    }
  };
  const SortHead = ({ k, children, className = "" }) => {
    const active = sortKey === k;
    const Icon = active ? (sortDir === "asc" ? ArrowUp : ArrowDown) : ArrowUpDown;
    return (
      <TableHead className={className}>
        <button type="button" data-testid={`sort-${k}`} onClick={() => toggleSort(k)}
          className={`inline-flex items-center gap-1 select-none hover:text-foreground transition-colors ${active ? "text-foreground font-semibold" : ""}`}>
          {children}
          <Icon className={`h-3.5 w-3.5 ${active ? "opacity-100" : "opacity-40"}`} />
        </button>
      </TableHead>
    );
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (jenis !== "ALL") params.jenis = jenis;
      if (status !== "ALL") params.status = status;
      if (honor !== "ALL") params.honor = honor;
      if (q) params.q = q;
      const { data } = await api.get("/trainings", { params });
      setRows(data);
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail) || e.message);
    } finally {
      setLoading(false);
    }
  }, [jenis, status, honor, q]);

  useEffect(() => {
    const t = setTimeout(load, q ? 350 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  const openAdd = () => { setEditing(null); setDialogOpen(true); };
  const openEdit = (row) => { setEditing(row); setDialogOpen(true); };

  const fileRef = useRef(null);
  const [importing, setImporting] = useState(false);
  const downloadTemplate = async () => {
    try {
      const res = await api.get("/jadwal/template", { responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement("a");
      a.href = url; a.download = "template_jadwal_pembelajaran.xlsx";
      document.body.appendChild(a); a.click(); a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      toast.error("Gagal mengunduh template");
    }
  };
  const importJadwal = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setImporting(true);
    try {
      const fd = new FormData();
      fd.append("file", f);
      const { data } = await api.post("/jadwal/import", fd);
      if (data.imported > 0) toast.success(`${data.imported} jadwal pembelajaran berhasil diimpor. Lengkapi data lainnya melalui Edit Jadwal.`);
      if (data.skipped > 0) {
        toast.warning(`${data.skipped} baris dilewati`, { description: data.errors.slice(0, 5).join("\n"), duration: 12000 });
      } else if (data.imported === 0) {
        toast.info("Tidak ada baris data yang diimpor");
      }
      load();
    } catch (err) {
      toast.error(formatApiErrorDetail(err.response?.data?.detail) || "Gagal mengimpor file");
    } finally {
      setImporting(false);
    }
  };

  const openHonorPay = (r) => {
    if (r.kelas_gabungan) {
      const u = rows.find((x) => x.id === r.kelas_utama_id);
      toast.info(u ? `Status honor mengikuti kelas utama: ${u.nm_judul}` : "Kelas gabungan: pilih kelas utama agar status honor mengikuti kelas utama");
      return;
    }
    const pays = r.honor_pembayaran || [];
    setPayPic(r.pic_pembuat_honor || "");
    setPayRows((r.instruktur || []).map((it) => {
      const exPay = pays.find((p) => p.nama === it.nama && (p.nip || "") === (it.nip || ""))
        || pays.find((p) => p.nama === it.nama && !p.nip) || {};
      const oldPeriods = exPay.periode || [];
      const basePeriods = (it.periode && it.periode.length)
        ? it.periode
        : [{ tgl_mulai: it.tgl_mulai_mengajar, tgl_selesai: it.tgl_selesai_mengajar, jp: it.jam_mengajar }];
      const periode = basePeriods.map((p, idx) => {
        const op = oldPeriods.find((o) => o.tgl_mulai === p.tgl_mulai && o.tgl_selesai === p.tgl_selesai)
          || (!exPay.periode?.length && idx === 0 && exPay.kode_transaksi
                ? { diproses: exPay.diproses, kode_transaksi: exPay.kode_transaksi, status_bayar: exPay.status_bayar, nilai_bruto: exPay.nilai_bruto }
                : null);
        return {
          tgl_mulai: p.tgl_mulai || "",
          tgl_selesai: p.tgl_selesai || "",
          jp: Number(p.jp) || 0,
          diproses: op ? (op.diproses != null ? !!op.diproses : !!op.kode_transaksi) : false,
          kode_transaksi: op?.kode_transaksi || "",
          status_bayar: op?.status_bayar || "Dibayar Penuh",
          nilai_bruto: op?.nilai_bruto ? String(Math.round(op.nilai_bruto)) : "",
          saved: !!op?.diproses,
          vip: !!op?.vip,
        };
      });
      return { nama: it.nama, nip: it.nip || "", jam_mengajar: it.jam_mengajar || 0, periode };
    }));
    setHonorPay(r);
  };

  const updPeriodePay = (ri, pi, patch) =>
    setPayRows((rs) => rs.map((row, idx) => idx === ri
      ? { ...row, periode: row.periode.map((pp, pk) => (pk === pi ? { ...pp, ...patch } : pp)) } : row));

  const processHonor = async () => {
    if (!honorPay) return;
    if (!payPic.trim()) return toast.error("PIC Pembuat Honor wajib diisi");
    for (const row of payRows) {
      for (const pp of row.periode) {
        if (!pp.diproses || pp.status_bayar === "Tidak Diproses") continue;
        if (!pp.kode_transaksi.trim()) return toast.error(`Kode Transaksi wajib untuk ${row.nama} (periode ${formatTanggal(pp.tgl_mulai)})`);
      }
    }
    setSavingPay(true);
    try {
      const { data } = await api.post(`/trainings/${honorPay.id}/honor/process`, {
        pic_pembuat_honor: payPic,
        pembayaran: payRows.map((row) => ({
          nama: row.nama,
          nip: row.nip,
          periode: row.periode.map((pp) => ({
            tgl_mulai: pp.tgl_mulai,
            tgl_selesai: pp.tgl_selesai,
            jp: Number(pp.jp) || 0,
            diproses: !!pp.diproses,
            kode_transaksi: pp.kode_transaksi,
            status_bayar: pp.status_bayar,
            nilai_bruto: Number(String(pp.nilai_bruto).replace(/\D/g, "")) || 0,
          })),
        })),
      });
      setRows((rs) => rs.map((r) => (r.id === honorPay.id ? { ...r, ...data } : r)));
      toast.success(`Honor tersimpan — status: ${data.honor_status}`);
      setHonorPay(null);
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail) || e.message);
    } finally {
      setSavingPay(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await api.delete(`/trainings/${toDelete.id}`);
      toast.success("Judul pembelajaran dihapus");
      setToDelete(null);
      load();
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail) || e.message);
    }
  };

  const toggleOne = (id) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const allVisibleSelected = suratRows.length > 0 && suratRows.every((r) => selected.includes(r.id));
  const toggleAll = () =>
    setSelected((s) => (allVisibleSelected ? s.filter((id) => !suratRows.some((r) => r.id === id)) : [...new Set([...s, ...suratRows.map((r) => r.id)])]));

  const confirmBulkDelete = async () => {
    try {
      const { data } = await api.post("/trainings/bulk-delete", { ids: selected });
      toast.success(`${data.deleted} jadwal pembelajaran dihapus`);
      setSelected([]);
      setBulkOpen(false);
      load();
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail) || e.message);
    }
  };

  return (
    <div className="space-y-6" data-testid="jadwal-page">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight" data-testid="page-title">{honorMode ? "Pembayaran Honorarium" : "Jadwal Pembelajaran"}</h1>
          <p className="text-muted-foreground mt-1">{honorMode
            ? "Pembelajaran yang sudah Selesai, serta pembelajaran yang sedang Berlangsung dengan durasi > 80 JP atau > 14 hari kalender. Klik judul untuk memproses honor instruktur."
            : "Kelola judul pembelajaran, jadwal, dan instruktur pengampu."}</p>
        </div>
        {honorMode && (
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Button variant="outline" onClick={exportHonorarium} disabled={exportingHonor || sortedRows.length === 0} data-testid="honorarium-export-btn" className="gap-2">
              <FileDown className="h-4 w-4" /> {exportingHonor ? "Mengekspor..." : "Export Excel"}
            </Button>
          </div>
        )}
        {!honorMode && (
        <div className="flex flex-wrap gap-2">
          <CostCodeMigrate onDone={load} refreshKey={rows.length} />
          <input ref={fileRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={importJadwal} data-testid="import-jadwal-input" />
          <Button variant="outline" onClick={downloadTemplate} data-testid="template-jadwal-btn"
            className="gap-2 border-sky-300 text-sky-700 hover:bg-sky-50">
            <FileDown className="h-4 w-4" /> Template
          </Button>
          <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={importing} data-testid="import-jadwal-btn"
            className="gap-2 border-emerald-300 text-emerald-700 hover:bg-emerald-50">
            <Upload className="h-4 w-4" /> {importing ? "Mengimpor..." : "Import Jadwal Pembelajaran"}
          </Button>
          <Button onClick={openAdd} data-testid="add-training-btn" className="gap-2 bg-primary hover:bg-primary/90">
            <Plus className="h-4 w-4" /> Tambah Jadwal Pembelajaran
          </Button>
        </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:flex-wrap gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input data-testid="search-input" value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Cari judul atau kode..." className="pl-9 bg-card" />
        </div>
        <Select value={jenis} onValueChange={setJenis}>
          <SelectTrigger className="md:w-56 bg-card" data-testid="filter-jenis"><SelectValue placeholder="Jenis Diklat" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Semua Jenis Diklat</SelectItem>
            {JENIS_OPTIONS.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="md:w-48 bg-card" data-testid="filter-status"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Semua Status</SelectItem>
            {(honorMode ? ["Berlangsung", "Selesai"] : STATUS_OPTIONS).map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
          </SelectContent>
        </Select>
        {honorMode && <Select value={honor} onValueChange={setHonor}>
          <SelectTrigger className="md:w-48 bg-card" data-testid="filter-honor"><SelectValue placeholder="Honor" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Semua Honor</SelectItem>
            <SelectItem value="PENDING">Belum Selesai</SelectItem>
            <SelectItem value="Belum Diproses">Belum Diproses</SelectItem>
            <SelectItem value="Diproses Sebagian">Diproses Sebagian</SelectItem>
            <SelectItem value="Selesai">Selesai</SelectItem>
          </SelectContent>
        </Select>}
        {!honorMode && <Select value={surat} onValueChange={setSurat}>
          <SelectTrigger className="md:w-56 bg-card" data-testid="filter-surat"><SelectValue placeholder="Surat" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Semua Surat</SelectItem>
            <SelectItem value="ANY">Ada Surat Belum</SelectItem>
            <SelectItem value="PANGGIL">Srt Peserta Belum</SelectItem>
            <SelectItem value="BANTUAN">Srt Instruktur Belum</SelectItem>
            <SelectItem value="DIPROSES">Ada Surat Diproses</SelectItem>
          </SelectContent>
        </Select>}
        <Select value={pemberi} onValueChange={setPemberi}>
          <SelectTrigger className="md:w-60 bg-card" data-testid="filter-pemberi"><SelectValue placeholder="Pemberi Penugasan" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Semua Pemberi Penugasan</SelectItem>
            {BIDANG_OPTIONS.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={anggaran} onValueChange={setAnggaran}>
          <SelectTrigger className="md:w-60 bg-card" data-testid="filter-anggaran"><SelectValue placeholder="Sumber Anggaran" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Semua Sumber Anggaran</SelectItem>
            {BIDANG_OPTIONS.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
          </SelectContent>
        </Select>
        {honorMode && <Select value={peran} onValueChange={setPeran}>
          <SelectTrigger className="md:w-52 bg-card" data-testid="filter-peran"><SelectValue placeholder="Peran" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Semua Peran</SelectItem>
            {[...PERAN_OPTIONS, "Belum diisi"].map((o) => <SelectItem key={o} value={o} data-testid={`filter-peran-${o}`}>{o}</SelectItem>)}
          </SelectContent>
        </Select>}
      </div>

      {/* Bulk action bar */}
      {selected.length > 0 && (
        <div data-testid="bulk-action-bar" className="flex items-center justify-between gap-3 rounded-md border border-primary/30 bg-primary/5 px-4 py-2.5">
          <span className="text-sm font-medium">{selected.length} jadwal dipilih</span>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setSelected([])} data-testid="clear-selection-btn">Batalkan pilihan</Button>
            <Button variant="destructive" size="sm" onClick={() => setBulkOpen(true)} data-testid="bulk-delete-btn" className="gap-2">
              <Trash2 className="h-4 w-4" /> Hapus Terpilih
            </Button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="border border-border rounded-md bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/60 sticky top-0">
              <TableRow>
                <TableHead className="w-12 text-center">No.</TableHead>
                {!honorMode && <TableHead className="w-10">
                  <Checkbox checked={allVisibleSelected} onCheckedChange={toggleAll} data-testid="select-all-checkbox" aria-label="Pilih semua" />
                </TableHead>}
                <SortHead k="kode_judul" className="whitespace-nowrap">Kode</SortHead>
                <SortHead k="nm_judul" className="min-w-[240px]">Nama Judul</SortHead>
                <SortHead k="jenis_diklat">Jenis</SortHead>
                <SortHead k="metode">Metode</SortHead>
                {!honorMode && <TableHead className="text-center">Tautan</TableHead>}
                {!honorMode && <TableHead className="text-center whitespace-nowrap">Srt Peserta</TableHead>}
                {!honorMode && <TableHead className="text-center whitespace-nowrap">Srt Instruktur</TableHead>}
                <SortHead k="tgl_mulai" className="whitespace-nowrap">Mulai</SortHead>
                <SortHead k="tgl_selesai" className="whitespace-nowrap">Selesai</SortHead>
                <TableHead className="text-center">Angk.</TableHead>
                {!honorMode && <TableHead className="text-center whitespace-nowrap">Rencana</TableHead>}
                {!honorMode && <TableHead className="text-center whitespace-nowrap">Realisasi</TableHead>}
                {!honorMode && <SortHead k="ruang">Ruang</SortHead>}
                <SortHead k="instruktur" className="text-center">Instruktur</SortHead>
                <SortHead k="status">Status</SortHead>
                {honorMode && <SortHead k="honor_status">Honor</SortHead>}
                {!honorMode && <TableHead className="text-right">Aksi</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={20} className="text-center py-10 text-muted-foreground">Memuat data...</TableCell></TableRow>
              ) : suratRows.length === 0 ? (
                <TableRow><TableCell colSpan={20} className="text-center py-12 text-muted-foreground">
                  {filterAktif ? (
                    <div className="sticky left-4 flex flex-col items-center gap-3 w-[calc(100vw-5rem)] md:w-auto" data-testid="empty-filter-state">
                      <FilterX className="h-8 w-8 text-muted-foreground/60" />
                      <div>
                        <div className="font-semibold text-foreground">Tidak ada jadwal yang cocok dengan filter ini</div>
                        <div className="text-xs mt-1">Ubah kata kunci atau filter, atau tampilkan kembali semua jadwal.</div>
                      </div>
                      <Button variant="outline" size="sm" onClick={resetFilter} data-testid="reset-filter-btn" className="gap-2">
                        <FilterX className="h-4 w-4" /> Reset Filter
                      </Button>
                    </div>
                  ) : <span data-testid="empty-data-state">{honorMode ? "Belum ada pembelajaran yang siap diproses honornya." : "Tidak ada data. Tambahkan judul pembelajaran."}</span>}
                </TableCell></TableRow>
              ) : (
                sortedRows.map((r, idx) => (
                  <TableRow key={r.id} data-testid={`training-row-${r.id}`}
                    className={rowBg(r, honorMode, selected.includes(r.id))}>
                    <TableCell className="w-12 text-center text-xs tabular-nums text-muted-foreground" data-testid={`row-no-${r.id}`}>{idx + 1}</TableCell>
                    {!honorMode && <TableCell className="w-10">
                      <Checkbox checked={selected.includes(r.id)} onCheckedChange={() => toggleOne(r.id)}
                        data-testid={`select-row-${r.id}`} aria-label="Pilih jadwal" />
                    </TableCell>}
                    <TableCell className="font-mono text-xs whitespace-nowrap">{r.kode_judul}</TableCell>
                    <TableCell className="font-medium">
                      <button type="button" data-testid={`judul-edit-${r.id}`} onClick={() => (honorMode ? openHonorPay(r) : openEdit(r))}
                        title={honorMode ? "Klik untuk proses pembayaran honor instruktur" : "Klik untuk edit jadwal"}
                        className="text-left hover:text-primary hover:underline underline-offset-2 transition-colors">
                        {r.nm_judul}
                      </button>
                      {r.kelas_gabungan && (
                        <Badge data-testid={`gabungan-badge-${r.id}`} variant="outline"
                          title={(() => { const u = rows.find((x) => x.id === r.kelas_utama_id); return u ? `Gabung dengan: ${u.nm_judul}` : "Kelas utama belum dipilih"; })()}
                          className="ml-1.5 align-middle bg-orange-100 text-orange-700 border-orange-300 text-[10px] py-0">Kelas Gabungan</Badge>
                      )}
                      {!honorMode && r.jenis_diklat !== "IKP-KKJ" && !(r.no_surat_penugasan || "").trim() && (
                        <Badge data-testid={`surat-penugasan-warning-${r.id}`} variant="outline" title="No. Surat Penugasan belum diisi"
                          className="ml-1.5 align-middle gap-1 bg-amber-50 text-amber-700 border-amber-300 text-[10px] py-0">
                          <AlertTriangle className="h-3 w-3" /> Surat Penugasan belum diisi
                        </Badge>
                      )}
                      {r.asal_unit_peserta && (
                        <div data-testid={`asal-unit-${r.id}`} className="mt-0.5 text-xs font-normal text-muted-foreground">
                          Asal unit: <span className="text-foreground">{r.asal_unit_peserta}</span>
                        </div>
                      )}
                      {r.menginap_luar && (
                        <div data-testid={`menginap-luar-${r.id}`} className="mt-0.5 text-xs font-normal text-violet-700">
                          Menginap di luar UPDL: {r.lokasi_menginap || "-"}
                        </div>
                      )}
                      {r.jenis_diklat === "PINJAM-SEWA" && (r.nama_penyewa || r.instansi_penyewa || r.kontak_penyewa) && (
                        <div data-testid={`penyewa-info-${r.id}`} className="mt-0.5 text-xs font-normal text-fuchsia-700">
                          Penyewa: {[r.nama_penyewa, r.instansi_penyewa].filter(Boolean).join(" · ") || "-"}
                          {r.kontak_penyewa && <span className="text-muted-foreground"> · CP: {r.kontak_penyewa}</span>}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      {r.jenis_diklat
                        ? <Badge variant="outline" className={JENIS_COLOR[r.jenis_diklat] || ""}>{r.jenis_diklat}</Badge>
                        : <span className="text-muted-foreground text-xs">-</span>}
                    </TableCell>
                    <TableCell>
                      <span className="font-mono text-xs">{r.metode}</span>
                      {r.metode === "BL" && !(r.sesi_teori?.tgl_mulai && r.sesi_praktik?.tgl_mulai) && (
                        <Badge data-testid={`bl-sesi-warning-${r.id}`} variant="outline"
                          className="ml-1.5 bg-amber-100 text-amber-700 border-amber-200 gap-1 cursor-pointer hover:bg-amber-200 transition-colors"
                          title="Sesi BL (teori/praktik) belum diisi — klik untuk melengkapi" onClick={() => openEdit(r)}>
                          <AlertTriangle className="h-3 w-3" /> Sesi?
                        </Badge>
                      )}
                    </TableCell>
                    {!honorMode && <TableCell><TrainingLinks r={r} /></TableCell>}
                    {!honorMode && <TableCell className="text-center">
                      <SuratStatus na={r.jenis_diklat === "PINJAM-SEWA"} testid={`surat-panggil-${r.id}`} title="No. Surat Pemanggilan Peserta" nomor={r.no_surat_pemanggilan}
                        status={r.status_surat_peserta} tid={r.id} jenis="peserta" onUpdated={load} />
                    </TableCell>}
                    {!honorMode && <TableCell className="text-center">
                      <SuratStatus na={r.jenis_diklat === "PINJAM-SEWA"} testid={`surat-bantuan-${r.id}`} title="No. Surat Bantuan Instruktur" nomor={r.no_surat_bantuan_instruktur}
                        status={r.status_surat_instruktur} tid={r.id} jenis="instruktur" onUpdated={load}
                        extra={{ label: "Korespondensi Bantuan Instruktur", value: r.korespondensi_bantuan_instruktur }} />
                    </TableCell>}
                    <TableCell className="whitespace-nowrap text-sm">{formatTanggal(r.tgl_mulai)}</TableCell>
                    <TableCell className="whitespace-nowrap text-sm">{formatTanggal(r.tgl_selesai)}</TableCell>
                    <TableCell className="text-center">{r.angkatan}</TableCell>
                    {!honorMode && <TableCell className="text-center">{r.rencana_peserta}</TableCell>}
                    {!honorMode && <TableCell className="text-center">{r.realisasi_peserta}</TableCell>}
                    {!honorMode && <TableCell className="text-sm whitespace-nowrap">
                      {(r.ruang_jadwal?.length || 0) > 0 ? (
                        <Popover>
                          <PopoverTrigger asChild>
                            <button data-testid={`view-ruang-${r.id}`}
                              className="inline-flex items-center gap-1 text-primary hover:underline">
                              <DoorOpen className="h-3.5 w-3.5" /> {r.ruang} +{r.ruang_jadwal.length}
                            </button>
                          </PopoverTrigger>
                          <PopoverContent className="w-80 p-0" align="start">
                            <div className="px-3 py-2 border-b border-border bg-muted/50 font-display font-semibold text-sm">Jadwal Penggunaan Ruangan</div>
                            <div className="px-3 py-2 space-y-1">
                              {r.ruang_jadwal.map((rj, k) => (
                                <div key={k} className="flex items-center justify-between gap-2 text-xs">
                                  <span className="inline-flex items-center gap-1 font-medium"><DoorOpen className="h-3 w-3 text-primary" />{rj.ruang}</span>
                                  <span className="text-muted-foreground">{formatTanggal(rj.tgl_mulai)} → {formatTanggal(rj.tgl_selesai)}</span>
                                </div>
                              ))}
                            </div>
                            <div className="px-3 pb-3"><RuangTimeline training={r} /></div>
                          </PopoverContent>
                        </Popover>
                      ) : r.ruang}
                    </TableCell>}
                    <TableCell className="text-center">
                      {(r.instruktur?.length || 0) > 0 ? (
                        <Popover>
                          <PopoverTrigger asChild>
                            <button data-testid={`view-instructors-${r.id}`}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-secondary text-secondary-foreground text-xs font-semibold hover:bg-secondary/70 transition-colors">
                              <Users className="h-3.5 w-3.5" /> {r.instruktur.length}
                            </button>
                          </PopoverTrigger>
                          <PopoverContent className="w-96 p-0" align="end">
                            <div className="px-3 py-2 border-b border-border bg-muted/50 font-display font-semibold text-sm">
                              Instruktur ({r.instruktur.length})
                            </div>
                            <div className="max-h-56 overflow-y-auto divide-y divide-border">
                              {r.instruktur.map((it, i) => (
                                <div key={i} className="px-3 py-2 text-sm">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-medium">{it.nama}</span>
                                    <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">
                                      {it.jam_mengajar} JP
                                    </Badge>
                                  </div>
                                  <div className="flex flex-wrap gap-3 text-xs text-muted-foreground mt-0.5">
                                    {it.nip && <span className="inline-flex items-center gap-1"><IdCard className="h-3 w-3" />{it.nip}</span>}
                                    {it.no_hp && <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" />{it.no_hp}</span>}
                                  </div>
                                  {(it.periode && it.periode.length) ? (
                                    <div className="mt-1 space-y-0.5">
                                      {it.periode.map((p, k) => (
                                        <div key={k} className="text-xs text-muted-foreground flex items-center justify-between gap-2">
                                          <span className="inline-flex items-center gap-1"><CalendarRange className="h-3 w-3" />{formatTanggal(p.tgl_mulai)} → {formatTanggal(p.tgl_selesai)}</span>
                                          <span className="font-semibold text-foreground">{p.jp || 0} JP</span>
                                        </div>
                                      ))}
                                    </div>
                                  ) : (it.tgl_mulai_mengajar || it.tgl_selesai_mengajar) && (
                                    <div className="text-xs text-muted-foreground mt-0.5 inline-flex items-center gap-1">
                                      <CalendarRange className="h-3 w-3" /> {formatTanggal(it.tgl_mulai_mengajar)} → {formatTanggal(it.tgl_selesai_mengajar)}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                            <div className="px-3 py-2.5 border-t border-border">
                              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">Timeline Mengajar</div>
                              <InstrukturTimeline training={r} />
                            </div>
                            {(r.ruang_jadwal?.length || 0) > 0 && (
                              <div className="px-3 py-2.5 border-t border-border">
                                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">Jadwal Penggunaan Ruangan</div>
                                <div className="space-y-1 mb-2">
                                  {r.ruang_jadwal.map((rj, k) => (
                                    <div key={k} className="flex items-center justify-between gap-2 text-xs">
                                      <span className="inline-flex items-center gap-1 font-medium"><DoorOpen className="h-3 w-3 text-primary" />{rj.ruang}</span>
                                      <span className="text-muted-foreground">{formatTanggal(rj.tgl_mulai)} → {formatTanggal(rj.tgl_selesai)}</span>
                                    </div>
                                  ))}
                                </div>
                                <RuangTimeline training={r} />
                              </div>
                            )}
                          </PopoverContent>
                        </Popover>
                      ) : <span className="text-muted-foreground text-xs">—</span>}
                    </TableCell>
                    <TableCell>
                      <button data-testid={`status-badge-${r.id}`} onClick={() => openEdit(r)}
                        title="Klik untuk ubah status / atur ruangan">
                        <Badge variant="outline" className={`cursor-pointer hover:opacity-80 transition-opacity ${STATUS_COLOR[r.status] || ""}`}>{r.status}</Badge>
                      </button>
                    </TableCell>
                    {honorMode && <TableCell>
                      <div className="flex items-center gap-1">
                        {(() => {
                          const hs = r.honor_status || "Belum Diproses";
                          const cfg = HONOR_BADGE[hs] || HONOR_BADGE["Belum Diproses"];
                          const Icon = cfg.icon;
                          return (
                            <button data-testid={`honor-badge-${r.id}`} onClick={() => openHonorPay(r)}
                              title="Kelola pembayaran honor instruktur"
                              className={`inline-flex items-center gap-1 px-2 h-7 rounded-md text-xs font-semibold border transition-colors ${cfg.cls}`}>
                              <Icon className="h-3.5 w-3.5" /> {hs}
                            </button>
                          );
                        })()}
                        {isOverdue(r) && (
                          <span data-testid={`overdue-flag-${r.id}`} title="Kelas selesai, honor belum diproses"
                            className="inline-flex items-center gap-0.5 px-1.5 h-6 rounded bg-red-100 text-red-700 border border-red-300 text-[10px] font-bold whitespace-nowrap">
                            <AlertTriangle className="h-3 w-3" /> Tenggat
                          </span>
                        )}
                        <HonorHistory row={r} />
                      </div>
                    </TableCell>}
                    {!honorMode && <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button size="icon" variant="ghost" data-testid={`edit-training-${r.id}`}
                          onClick={() => openEdit(r)} className="h-8 w-8 text-muted-foreground hover:text-primary">
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button size="icon" variant="ghost" data-testid={`delete-training-${r.id}`}
                          onClick={() => setToDelete(r)} className="h-8 w-8 text-muted-foreground hover:text-destructive">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="text-sm text-muted-foreground" data-testid="jadwal-count">{suratRows.length} judul pembelajaran</div>

      <TrainingFormDialog open={dialogOpen} onOpenChange={setDialogOpen} editing={editing} onSaved={load} />

      <Dialog open={!!honorPay} onOpenChange={(o) => { if (!o) setHonorPay(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display flex items-center gap-2">
              <Wallet className="h-5 w-5 text-primary" /> Pembayaran Honor Instruktur
            </DialogTitle>
            <DialogDescription>
              {honorPay && <>Centang tiap <strong>periode mengajar</strong> yang honornya diproses lalu lengkapi Kode Transaksi, status, & nilai untuk "{honorPay.nm_judul}". Bisa diproses per periode lalu dilanjutkan.</>}
            </DialogDescription>
          </DialogHeader>

          {honorPay && (
            <div className="space-y-4">
              <div className="border border-border rounded-md overflow-hidden">
                <div className="px-3 py-2 bg-muted/50 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Pembayaran per Instruktur ({payRows.length})
                </div>
                <div className="divide-y divide-border max-h-[26rem] overflow-y-auto">
                  {payRows.length === 0 ? (
                    <div className="px-3 py-3 text-sm text-muted-foreground">Belum ada instruktur pada pembelajaran ini.</div>
                  ) : (
                    payRows.map((row, i) => (
                      <div key={i} data-testid={`pay-row-${i}`} className="px-3 py-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-medium text-sm truncate">{row.nama}</div>
                            <div data-testid={`pay-nip-${i}`} className="text-xs text-muted-foreground font-mono">NIP: {row.nip || "-"}</div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">{row.jam_mengajar} JP</Badge>
                            <InstrukturHistory trainingId={honorPay.id} nama={row.nama} />
                          </div>
                        </div>
                        <div className="space-y-2">
                          {row.periode.map((pp, k) => (
                            <div key={k} data-testid={`pay-periode-${i}-${k}`} className="rounded-md border border-border bg-muted/20 p-2 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <Checkbox data-testid={`pay-diproses-${i}-${k}`} checked={!!pp.diproses}
                                    onCheckedChange={(v) => updPeriodePay(i, k, { diproses: !!v })} />
                                  <span className="text-xs font-medium inline-flex items-center gap-1 truncate">
                                    <CalendarRange className="h-3 w-3 text-muted-foreground shrink-0" />
                                    {formatTanggal(pp.tgl_mulai)} → {formatTanggal(pp.tgl_selesai)}
                                  </span>
                                  <Badge variant="outline" className="bg-secondary text-secondary-foreground border-border shrink-0 text-[10px]">{pp.jp} JP</Badge>
                                </div>
                                <Badge variant="outline" className={pp.diproses ? "bg-emerald-100 text-emerald-700 border-emerald-200 shrink-0" : "bg-slate-100 text-slate-600 border-slate-200 shrink-0"}>
                                  {pp.diproses ? "Diproses" : "Belum"}
                                </Badge>
                              </div>
                              <KontrakText testid={`pay-kontrak-${i}-${k}`} text={kontrakText(honorPay, row.nama, pp.tgl_mulai, pp.tgl_selesai)} onCopy={copyText} />
                              <KontrakText testid={`pay-sap-${i}-${k}`} label="Catatan Text SAP" hint={`${sapText(honorPay, row.nama).length}/50`} text={sapText(honorPay, row.nama)} onCopy={copyText} />
                              {pp.saved && pp.diproses && pp.status_bayar !== "Tidak Diproses" && honorPay?.honor_status !== "Tidak Diproses" && (
                                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer select-none">
                                  <Checkbox data-testid={`pay-vip-${i}-${k}`} checked={!!pp.vip}
                                    onCheckedChange={(v) => toggleVip(i, k, row.nama, pp, !!v)} />
                                  Sudah diinput ke VIP
                                  {pp.vip && <span className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-1">VIP</span>}
                                </label>
                              )}
                              {pp.diproses && (
                                <div className="space-y-2 pl-6">
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <div className="flex gap-1">
                                    <Input data-testid={`pay-kode-${i}-${k}`} value={pp.kode_transaksi}
                                      disabled={pp.status_bayar === "Tidak Diproses"}
                                      onChange={(e) => updPeriodePay(i, k, { kode_transaksi: e.target.value })}
                                      placeholder={pp.status_bayar === "Tidak Diproses" ? "Tidak diperlukan" : "Kode Transaksi *"} className="h-9" />
                                    <Button type="button" variant="outline" size="icon" className="h-9 w-9 shrink-0"
                                      data-testid={`pay-kode-copy-${i}-${k}`} title="Salin kode transaksi"
                                      disabled={!pp.kode_transaksi?.trim() || pp.status_bayar === "Tidak Diproses"}
                                      onClick={() => copyText(pp.kode_transaksi.trim(), "Kode transaksi")}>
                                      <Copy className="h-4 w-4" />
                                    </Button>
                                    </div>
                                    <Select value={pp.status_bayar}
                                      onValueChange={(v) => updPeriodePay(i, k, v === "Tidak Diproses" ? { status_bayar: v, kode_transaksi: "", nilai_bruto: "" } : { status_bayar: v })}>
                                      <SelectTrigger data-testid={`pay-status-${i}-${k}`} className="h-9"><SelectValue /></SelectTrigger>
                                      <SelectContent>
                                        {STATUS_BAYAR_OPTIONS.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                                      </SelectContent>
                                    </Select>
                                  </div>
                                  <div className="relative">
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground font-medium">Rp</span>
                                    <Input data-testid={`pay-bruto-${i}-${k}`}
                                      disabled={pp.status_bayar === "Tidak Diproses"}
                                      value={pp.nilai_bruto ? Number(String(pp.nilai_bruto).replace(/\D/g, "")).toLocaleString("id-ID") : ""}
                                      onChange={(e) => updPeriodePay(i, k, { nilai_bruto: e.target.value.replace(/\D/g, "") })}
                                      placeholder={pp.status_bayar === "Tidak Diproses" ? "Tidak diperlukan (pinjam/sewa tempat)" : "Nilai Bruto Honor"} className="h-9 pl-9" inputMode="numeric" />
                                  </div>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-wider font-semibold">PIC Pembuat Honor *</Label>
                <Input data-testid="honor-pic" value={payPic}
                  onChange={(e) => setPayPic(e.target.value)} placeholder="Nama PIC" />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setHonorPay(null)} data-testid="honor-pay-cancel">Batal</Button>
            <Button onClick={processHonor} disabled={savingPay} data-testid="honor-pay-confirm" className="bg-primary hover:bg-primary/90">
              {savingPay ? "Memproses..." : "Simpan Pembayaran Honor"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!vipConfirm} onOpenChange={(o) => !o && setVipConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Tandai sudah diinput ke VIP?</AlertDialogTitle>
            <AlertDialogDescription>
              {vipConfirm?.length} baris honor yang sudah diproses ikut di file ini. Tandai sebagai sudah diinput ke VIP agar tidak muncul lagi di export berikutnya? Pilih "Nanti" bila belum diinput.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="vip-confirm-later">Nanti</AlertDialogCancel>
            <AlertDialogAction onClick={confirmVip} data-testid="vip-confirm-btn">Ya, tandai VIP</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={bulkOpen} onOpenChange={setBulkOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus {selected.length} jadwal pembelajaran?</AlertDialogTitle>
            <AlertDialogDescription>
              Seluruh jadwal yang dipilih akan dihapus permanen beserta data instruktur dan riwayat honornya. Tindakan ini tidak bisa dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={confirmBulkDelete} data-testid="confirm-bulk-delete-btn"
              className="bg-destructive hover:bg-destructive/90">Hapus Terpilih</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus judul pembelajaran?</AlertDialogTitle>
            <AlertDialogDescription>
              "{toDelete?.nm_judul}" akan dihapus permanen beserta data instrukturnya.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} data-testid="confirm-delete-btn"
              className="bg-destructive hover:bg-destructive/90">Hapus</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
