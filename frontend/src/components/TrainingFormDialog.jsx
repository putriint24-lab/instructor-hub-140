import { KelasUtamaPicker } from "@/components/KelasUtamaPicker";
import { AdministrasiFields, normalizeUrl, isPinjamSewa } from "@/components/AdministrasiFields";
import { BidangSelect, penugasanAktif, CostFields, costAktif } from "@/components/BidangSelect";
import { useEffect, useState, useMemo } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Combobox } from "@/components/Combobox";
import { Trash2, UserPlus, Users, DoorOpen, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import api, { formatApiErrorDetail } from "@/lib/api";
import { expandRoomSegments, isSharedRoom } from "@/lib/roomUtils";
import {
  JENIS_OPTIONS, METODE_OPTIONS, STATUS_OPTIONS, METODE_LABEL, HONOR_STATUS_OPTIONS, PERAN_OPTIONS,
} from "@/lib/constants";

const EMPTY = {
  kode_judul: "", nm_judul: "", jenis_diklat: "IKP-KKJ", metode: "DL",
  tgl_mulai: "", tgl_selesai: "", angkatan: 1, rencana_peserta: 24, realisasi_peserta: 0, realisasi_online: 0, realisasi_offline: 0, kelas_gabungan: false, kelas_utama_id: "", menginap_luar: false, lokasi_menginap: "", no_surat_penugasan: "", tgl_surat_penugasan: "", pemberi_penugasan: "", sumber_anggaran: "", asal_unit_peserta: "", kode_cost_center: "", kode_gl_account: "",
  link_wag: "", link_zoom: "", no_surat_pemanggilan: "", korespondensi_bantuan_instruktur: "", no_surat_bantuan_instruktur: "", status_surat_peserta: "", status_surat_instruktur: "",
  ruang: "", ruang_jadwal: [], jp: 24, status: "Draft", honor_status: "Belum Diproses", instruktur: [],
  peserta_online: 0, peserta_offline: 0, sesi_teori: { tgl_mulai: "", tgl_selesai: "" }, sesi_praktik: { tgl_mulai: "", tgl_selesai: "" },
};

const matchMaster = (list, f) =>
  list.find((m) => f.kode_judul && m.kode_judul === f.kode_judul) || list.find((m) => f.nm_judul && m.nm_judul === f.nm_judul);

export default function TrainingFormDialog({ open, onOpenChange, editing, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [costWarn, setCostWarn] = useState("");
  useEffect(() => { setCostWarn(""); }, [open, form.kode_cost_center, form.kode_gl_account, form.jenis_diklat]);
  const [masterJudul, setMasterJudul] = useState([]);
  const [masterInstruktur, setMasterInstruktur] = useState([]);
  const [allTrainings, setAllTrainings] = useState([]);
  const [ruangOptions, setRuangOptions] = useState([]);

  useEffect(() => {
    if (open) {
      const norm = (list) => (list || []).map((it) => ({
        ...it,
        periode: (it.periode && it.periode.length)
          ? it.periode.map((p) => ({ ...p, jp: p.jp != null ? p.jp : 0 }))
          : ((it.tgl_mulai_mengajar || it.tgl_selesai_mengajar)
              ? [{ tgl_mulai: it.tgl_mulai_mengajar || "", tgl_selesai: it.tgl_selesai_mengajar || "", jp: it.jam_mengajar || 0 }]
              : []),
      }));
      setForm(editing
        ? { ...EMPTY, ...editing, status: editing.status === "Draft" ? "Draft" : "Terjadwal", instruktur: norm(editing.instruktur) }
        : EMPTY);
      Promise.all([api.get("/master/judul"), api.get("/master/instruktur"), api.get("/trainings"), api.get("/master/ruang")])
        .then(([j, i, t, r]) => {
          setMasterJudul(j.data); setMasterInstruktur(i.data); setAllTrainings(t.data || []);
          const names = (r.data || []).map((x) => x.nama_ruangan).filter(Boolean);
          const opts = names.some(isSharedRoom) ? names : [...names, "ONLINE ZOOM"];
          setRuangOptions(opts);
          setForm((f) => {
            const mj = matchMaster(j.data || [], f);
            return {
              ...f,
              jp: mj && mj.total_jp > 0 ? mj.total_jp : f.jp,
              ruang: opts.includes(f.ruang) ? f.ruang : "",
              ruang_jadwal: (f.ruang_jadwal || []).map((x) => (opts.includes(x.ruang) ? x : { ...x, ruang: "" })),
            };
          });
        })
        .catch(() => {});
    }
  }, [open, editing]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const isIkp = form.jenis_diklat === "IKP-KKJ";

  const judulOptions = masterJudul.map((m) => ({ value: m.id, label: m.nm_judul, sub: m.kode_judul }));
  const instrukturOptions = masterInstruktur.map((m) => ({
    value: m.id, label: m.nip ? `${m.nama} · ${m.nip}` : m.nama,
  }));

  const masterMatch = matchMaster(masterJudul, form);
  const selectedJudulId = masterMatch?.id || "";
  const jpFromMaster = !!masterMatch && masterMatch.total_jp > 0;

  const onSelectJudul = (id) => {
    const m = masterJudul.find((x) => x.id === id);
    if (!m) return;
    setForm((f) => ({ ...f, nm_judul: m.nm_judul, kode_judul: m.kode_judul, jp: m.total_jp > 0 ? m.total_jp : f.jp }));
  };

  const addInstruktur = () => {
    set("instruktur", [...form.instruktur, { nama: "", nip: "", peran: "Instruktur", no_hp: "", jam_mengajar: 0, periode: [{ tgl_mulai: form.tgl_mulai || "", tgl_selesai: form.tgl_selesai || "", jp: 0 }], master_id: "" }]);
  };
  const updInstruktur = (i, patch) =>
    set("instruktur", form.instruktur.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  const delInstruktur = (i) =>
    set("instruktur", form.instruktur.filter((_, idx) => idx !== i));

  const addPeriode = (i) =>
    set("instruktur", form.instruktur.map((it, idx) => idx === i
      ? { ...it, periode: [...(it.periode || []), { tgl_mulai: form.tgl_mulai || "", tgl_selesai: form.tgl_selesai || "", jp: 0 }] } : it));
  const updPeriode = (i, k, patch) =>
    set("instruktur", form.instruktur.map((it, idx) => idx === i
      ? { ...it, periode: (it.periode || []).map((p, pk) => (pk === k ? { ...p, ...patch } : p)) } : it));
  const delPeriode = (i, k) =>
    set("instruktur", form.instruktur.map((it, idx) => idx === i
      ? { ...it, periode: (it.periode || []).filter((_, pk) => pk !== k) } : it));

  const addRuangJadwal = () =>
    set("ruang_jadwal", [...(form.ruang_jadwal || []), { ruang: "", tgl_mulai: form.tgl_mulai || "", tgl_selesai: form.tgl_selesai || "" }]);
  const updRuangJadwal = (i, patch) =>
    set("ruang_jadwal", form.ruang_jadwal.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  const delRuangJadwal = (i) =>
    set("ruang_jadwal", form.ruang_jadwal.filter((_, idx) => idx !== i));

  const roomConflicts = useMemo(() => {
    if (form.kelas_gabungan) return [];
    const mine = (form.ruang_jadwal || []).filter((r) => r.ruang && r.tgl_mulai && r.tgl_selesai);
    if (!mine.length) return [];
    const tsv = (s) => { const d = new Date(s); return isNaN(d.getTime()) ? null : d.setHours(0, 0, 0, 0); };
    const others = (allTrainings || []).filter((t) => t.id !== editing?.id && !t.kelas_gabungan);
    const seen = new Set();
    const out = [];
    mine.forEach((m) => {
      if (isSharedRoom(m.ruang)) return;
      const ms = tsv(m.tgl_mulai), me = tsv(m.tgl_selesai);
      if (ms == null || me == null || ms > me) return;
      others.forEach((t) => {
        expandRoomSegments(t).forEach((seg) => {
          if ((seg.ruang || "") !== m.ruang) return;
          const ss = tsv(seg.tgl_mulai), se = tsv(seg.tgl_selesai);
          if (ss == null || se == null) return;
          if (ms <= se && ss <= me) {
            const key = `${m.ruang}|${t.id}`;
            if (seen.has(key)) return;
            seen.add(key);
            out.push({ ruang: m.ruang, other: t.nm_judul });
          }
        });
      });
    });
    return out;
  }, [form.ruang_jadwal, form.kelas_gabungan, allTrainings, editing]);

  const onSelectInstruktur = (i, id) => {
    const m = masterInstruktur.find((x) => x.id === id);
    if (!m) return;
    updInstruktur(i, { nama: m.nama, nip: m.nip || "", no_hp: m.no_hp || "", master_id: m.id });
  };
  const rowMasterId = (it) =>
    it.master_id || masterInstruktur.find((m) => m.nama === it.nama && (m.nip || "") === (it.nip || ""))?.id || "";

  const instrukturJam = (it) => (it.periode || []).reduce((s, p) => s + (Number(p.jp) || 0), 0);
  const totalJamMengajar = form.instruktur.reduce((s, it) => s + instrukturJam(it), 0);

  const MAX_JP_PER_DAY = 8;
  const periodeDays = (p) => {
    if (!p.tgl_mulai || !p.tgl_selesai) return 0;
    const s = new Date(p.tgl_mulai), e = new Date(p.tgl_selesai);
    if (isNaN(s.getTime()) || isNaN(e.getTime()) || e < s) return 0;
    return Math.round((e - s) / 86400000) + 1;
  };
  const periodeJpExceeds = (p) => {
    const d = periodeDays(p);
    return d > 0 && (Number(p.jp) || 0) > d * MAX_JP_PER_DAY;
  };

  const periodeOverlap = (periode = []) => {
    const items = periode.map((p) => ({ s: p.tgl_mulai, e: p.tgl_selesai })).filter((x) => x.s && x.e);
    for (let a = 0; a < items.length; a++)
      for (let b = a + 1; b < items.length; b++)
        if (items[a].s <= items[b].e && items[b].s <= items[a].e) return true;
    return false;
  };

  const submit = async (force = false) => {
    if (!form.nm_judul.trim()) return toast.error("Pilih judul pembelajaran dari master judul");
    if (!form.metode) return toast.error("Pilih metode pembelajaran terlebih dahulu");
    if (form.metode === "BL") {
      const t = form.sesi_teori || {}, p = form.sesi_praktik || {};
      if (!t.tgl_mulai || !t.tgl_selesai) return toast.error("Sesi Teori (DL · online) wajib diisi tanggalnya untuk metode BL");
      if (!p.tgl_mulai || !p.tgl_selesai) return toast.error("Sesi Praktik (ICT · offline) wajib diisi tanggalnya untuk metode BL");
      if (t.tgl_mulai > t.tgl_selesai) return toast.error("Sesi Teori (DL): tanggal mulai tidak boleh melewati tanggal selesai");
      if (p.tgl_mulai > p.tgl_selesai) return toast.error("Sesi Praktik (ICT): tanggal mulai tidak boleh melewati tanggal selesai");
      if (p.tgl_mulai <= t.tgl_selesai) return toast.error("Sesi Praktik (ICT · offline) harus dimulai setelah Sesi Teori (DL · online) selesai");
    }
    const effMulai = form.metode === "BL" ? (form.sesi_teori?.tgl_mulai || "") : form.tgl_mulai;
    const effSelesai = form.metode === "BL" ? (form.sesi_praktik?.tgl_selesai || "") : form.tgl_selesai;
    if (!effMulai || !effSelesai) return toast.error("Tanggal mulai & selesai wajib diisi");
    const insList = isPinjamSewa(form) || form.kelas_gabungan ? [] : form.instruktur;
    if (form.menginap_luar && !(form.lokasi_menginap || "").trim()) return toast.error("Isi lokasi menginap peserta");
    if (insList.some((i) => !i.nama.trim())) return toast.error("Pilih instruktur dari master untuk setiap baris");
    if (insList.some((i) => instrukturJam(i) > 150))
      return toast.error("Jam mengajar per instruktur maksimal 150 dalam satu judul pembelajaran");
    for (const i of insList) {
      for (const p of (i.periode || [])) {
        const tm = p.tgl_mulai, ts = p.tgl_selesai;
        if (!tm || !ts) return toast.error(`Periode mengajar ${i.nama || "instruktur"} wajib diisi lengkap`);
        if (tm > ts) return toast.error(`Periode mengajar ${i.nama}: tanggal mulai tidak boleh melewati selesai`);
        if (tm < effMulai || ts > effSelesai) return toast.error(`Periode mengajar ${i.nama} di luar periode pembelajaran`);
      }
    }
    for (const rj of (form.ruang_jadwal || [])) {
      if (!rj.ruang) return toast.error("Pilih ruangan pada setiap baris jadwal penggunaan ruangan");
      if (!rj.tgl_mulai || !rj.tgl_selesai) return toast.error(`Tanggal penggunaan ruangan ${rj.ruang} wajib diisi`);
      if (rj.tgl_mulai > rj.tgl_selesai) return toast.error(`Jadwal ${rj.ruang}: tanggal mulai tidak boleh melewati tanggal selesai`);
      if (rj.tgl_mulai < effMulai || rj.tgl_selesai > effSelesai)
        return toast.error(`Jadwal penggunaan ${rj.ruang} di luar periode pembelajaran`);
    }
    if (form.metode === "HL" && (Number(form.peserta_online) || 0) + (Number(form.peserta_offline) || 0) === 0) {
      return toast.error("Isi jumlah peserta online/offline untuk metode HL");
    }
    const kosong = costAktif(form) ? [!(form.kode_cost_center || "").trim() && "Kode Cost Center", !(form.kode_gl_account || "").trim() && "Kode GL Account"].filter(Boolean) : [];
    if (kosong.length && force !== true) {
      return setCostWarn(`${kosong.join(" dan ")} belum diisi. Kode ini dibutuhkan untuk input VIP jenis ${form.jenis_diklat}.`);
    }
    const payload = {
      ...form,
      tgl_mulai: effMulai,
      tgl_selesai: effSelesai,
      ruang: (form.ruang_jadwal || [])[0]?.ruang || form.ruang || "",
      angkatan: Number(form.angkatan) || 1,
      rencana_peserta: form.metode === "HL"
        ? (Number(form.peserta_online) || 0) + (Number(form.peserta_offline) || 0)
        : Number(form.rencana_peserta) || 0,
      realisasi_peserta: (form.metode === "HL" || form.metode === "BL") && ((Number(form.realisasi_online) || 0) + (Number(form.realisasi_offline) || 0) > 0)
        ? (form.metode === "HL"
          ? (Number(form.realisasi_online) || 0) + (Number(form.realisasi_offline) || 0)
          : Math.max(Number(form.realisasi_online) || 0, Number(form.realisasi_offline) || 0))
        : Number(form.realisasi_peserta) || 0,
      realisasi_online: Number(form.realisasi_online) || 0,
      link_wag: normalizeUrl(form.link_wag),
      ...(penugasanAktif(form) ? {} : { pemberi_penugasan: "", sumber_anggaran: "" }),
      ...(costAktif(form) ? {} : { kode_cost_center: "", kode_gl_account: "" }),
      link_zoom: ["DL", "BL", "HL"].includes(form.metode) ? normalizeUrl(form.link_zoom) : "",
      ...(isPinjamSewa(form) ? { no_surat_pemanggilan: "", korespondensi_bantuan_instruktur: "", no_surat_bantuan_instruktur: "", status_surat_peserta: "", status_surat_instruktur: "" } : { nama_penyewa: "", instansi_penyewa: "", kontak_penyewa: "" }),
      ...((form.no_surat_pemanggilan || "").trim() ? { status_surat_peserta: "Sudah" } : {}),
      ...((form.no_surat_bantuan_instruktur || "").trim() ? { status_surat_instruktur: "Sudah" } : {}),
      realisasi_offline: Number(form.realisasi_offline) || 0,
      peserta_online: Number(form.peserta_online) || 0,
      peserta_offline: Number(form.peserta_offline) || 0,
      sesi_teori: { tgl_mulai: form.sesi_teori?.tgl_mulai || "", tgl_selesai: form.sesi_teori?.tgl_selesai || "" },
      sesi_praktik: { tgl_mulai: form.sesi_praktik?.tgl_mulai || "", tgl_selesai: form.sesi_praktik?.tgl_selesai || "" },
      jp: Number(form.jp) || 0,
      kelas_gabungan: !!form.kelas_gabungan,
      kelas_utama_id: form.kelas_gabungan ? (form.kelas_utama_id || "") : "",
      menginap_luar: !!form.menginap_luar,
      lokasi_menginap: form.menginap_luar ? (form.lokasi_menginap || "").trim() : "",
      instruktur: (isPinjamSewa(form) || form.kelas_gabungan ? [] : form.instruktur).map((i) => {
        const per = (i.periode || []).filter((p) => p.tgl_mulai && p.tgl_selesai);
        const starts = per.map((p) => p.tgl_mulai);
        const ends = per.map((p) => p.tgl_selesai);
        return {
          nama: i.nama, nip: i.nip || "", peran: i.peran || "", no_hp: i.no_hp || "", jam_mengajar: per.reduce((s, p) => s + (Number(p.jp) || 0), 0),
          periode: per.map((p) => ({ tgl_mulai: p.tgl_mulai, tgl_selesai: p.tgl_selesai, jp: Number(p.jp) || 0 })),
          tgl_mulai_mengajar: starts.length ? starts.reduce((a, b) => (a < b ? a : b)) : "",
          tgl_selesai_mengajar: ends.length ? ends.reduce((a, b) => (a > b ? a : b)) : "",
        };
      }),
      ruang_jadwal: (form.ruang_jadwal || []).map((r) => ({
        ruang: r.ruang || "", tgl_mulai: r.tgl_mulai || "", tgl_selesai: r.tgl_selesai || "",
      })),
    };
    setSaving(true);
    try {
      if (editing?.id) await api.put(`/trainings/${editing.id}`, payload);
      else await api.post("/trainings", payload);
      toast.success(editing ? "Perubahan disimpan" : "Judul pembelajaran ditambahkan");
      onSaved();
      onOpenChange(false);
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail) || e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl p-0 gap-0 bg-card">
        <DialogHeader className="p-6 pb-4 border-b border-border">
          <div className="flex flex-col-reverse sm:flex-row sm:items-start sm:justify-between gap-3 pr-6">
            <div className="space-y-1.5">
              <DialogTitle className="font-display text-xl">
                {editing ? "Ubah Judul Pembelajaran" : "Tambah Judul Pembelajaran"}
              </DialogTitle>
              <DialogDescription>
                Pilih judul & instruktur dari data master, lalu lengkapi detail jadwal.
              </DialogDescription>
            </div>
            <div className="shrink-0 flex flex-col items-stretch gap-2">
            <label data-testid="form-kelas-gabungan" title="Kelas yang digabung dengan kelas utama yang sedang berjalan"
              className={`inline-flex items-center gap-2 cursor-pointer rounded-md border-2 px-3 py-2 text-sm font-semibold transition-colors ${form.kelas_gabungan ? "bg-orange-500 border-orange-500 text-white" : "bg-orange-50 border-orange-300 text-orange-700 hover:bg-orange-100"}`}>
              <input type="checkbox" data-testid="form-kelas-gabungan-checkbox" className="h-4 w-4 accent-orange-600"
                checked={!!form.kelas_gabungan} onChange={(e) => set("kelas_gabungan", e.target.checked)} />
              Kelas Gabungan
            </label>
            <label data-testid="form-menginap-luar" title="Peserta tidak memakai mess UPDL"
              className={`inline-flex items-center gap-2 cursor-pointer rounded-md border-2 px-3 py-2 text-sm font-semibold transition-colors ${form.menginap_luar ? "bg-violet-600 border-violet-600 text-white" : "bg-violet-50 border-violet-300 text-violet-700 hover:bg-violet-100"}`}>
              <input type="checkbox" data-testid="form-menginap-luar-checkbox" className="h-4 w-4 accent-violet-700"
                checked={!!form.menginap_luar} onChange={(e) => set("menginap_luar", e.target.checked)} />
              Peserta Menginap Di Luar UPDL
            </label>
            {form.menginap_luar && (
              <Input data-testid="form-lokasi-menginap-input" value={form.lokasi_menginap || ""} autoFocus
                onChange={(e) => set("lokasi_menginap", e.target.value)} placeholder="Lokasi menginap, mis. Hotel Horison *"
                className="h-9 border-violet-300 focus-visible:ring-violet-500" />
            )}
            </div>
          </div>
        </DialogHeader>

        <ScrollArea className="max-h-[65vh]">
          <div className="p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5 md:col-span-2">
                <Label className="text-xs uppercase tracking-wider font-semibold">Judul Pembelajaran (dari Master)</Label>
                <Combobox testid="form-judul-combobox" options={judulOptions} value={selectedJudulId}
                  onChange={onSelectJudul} placeholder="Pilih judul dari master judul..." searchPlaceholder="Cari judul atau kode pembelajaran..."
                  empty="Belum ada master judul. Tambahkan di menu Master Judul." />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-wider font-semibold">Kode Judul</Label>
                <Input data-testid="form-kode-input" value={form.kode_judul} readOnly
                  placeholder="Otomatis dari master" className="bg-muted/50 cursor-not-allowed" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-wider font-semibold">Jenis Diklat</Label>
                <Select value={form.jenis_diklat} onValueChange={(v) => setForm((f) => ({ ...f, jenis_diklat: v, ...(v === "IKP-KKJ" ? { no_surat_penugasan: "", tgl_surat_penugasan: "" } : {}) }))}>
                  <SelectTrigger data-testid="form-jenis-select"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {JENIS_OPTIONS.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className={`text-xs uppercase tracking-wider font-semibold ${!form.metode ? "text-rose-600" : ""}`}>Metode{!form.metode && " *"}</Label>
                <Select value={form.metode || undefined} onValueChange={(v) => set("metode", v)}>
                  <SelectTrigger data-testid="form-metode-select" className={!form.metode ? "border-rose-400" : ""}><SelectValue placeholder="Pilih metode pembelajaran" /></SelectTrigger>
                  <SelectContent>
                    {METODE_OPTIONS.map((o) => <SelectItem key={o} value={o}>{o} · {METODE_LABEL[o]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <Label className="text-xs uppercase tracking-wider font-semibold">No. Surat Penugasan</Label>
                <Input data-testid="form-no-surat-penugasan-input" value={form.no_surat_penugasan || ""} disabled={isIkp}
                  onChange={(e) => set("no_surat_penugasan", e.target.value)} placeholder={isIkp ? "Tidak diperlukan untuk IKP-KKJ" : "[nomor surat penugasan]"} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-wider font-semibold">Tanggal Surat Penugasan</Label>
                <Input data-testid="form-tgl-surat-penugasan-input" type="date" value={form.tgl_surat_penugasan || ""} disabled={isIkp}
                  onChange={(e) => set("tgl_surat_penugasan", e.target.value)} />
              </div>
              <div className="hidden md:block" />
              <BidangSelect form={form} field="pemberi_penugasan" label="Pemberi Penugasan" set={set} />
              <BidangSelect form={form} field="sumber_anggaran" label="Sumber Anggaran" set={set} />
              <CostFields form={form} set={set} />
              {editing && (
                <div className="space-y-1.5">
                  <Label className="text-xs uppercase tracking-wider font-semibold">Status</Label>
                  <Select value={form.status} onValueChange={(v) => set("status", v)}>
                    <SelectTrigger data-testid="form-status-select"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Draft">Draft</SelectItem>
                      <SelectItem value="Terjadwal">Terjadwal</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-[11px] text-muted-foreground">Pilih "Terjadwal" & atur ruangan. Status "Berlangsung" / "Selesai" berubah otomatis mengikuti tanggal.</p>
                </div>
              )}
              {form.metode !== "BL" && (
                <>
                  <div className="space-y-1.5">
                    <Label className="text-xs uppercase tracking-wider font-semibold">Tanggal Mulai</Label>
                    <Input data-testid="form-tglmulai-input" type="date" value={form.tgl_mulai}
                      onChange={(e) => set("tgl_mulai", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs uppercase tracking-wider font-semibold">Tanggal Selesai</Label>
                    <Input data-testid="form-tglselesai-input" type="date" value={form.tgl_selesai}
                      onChange={(e) => set("tgl_selesai", e.target.value)} />
                  </div>
                </>
              )}
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-wider font-semibold">Angkatan</Label>
                <Input type="number" min="1" value={form.angkatan}
                  onChange={(e) => set("angkatan", e.target.value)} />
              </div>
              {form.metode === "HL" ? (
                <>
                  <div className="space-y-1.5">
                    <Label className="text-xs uppercase tracking-wider font-semibold">Peserta Online (DL)</Label>
                    <Input data-testid="form-peserta-online-input" type="number" min="0" value={form.peserta_online}
                      onChange={(e) => set("peserta_online", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs uppercase tracking-wider font-semibold">Peserta Offline (ICT)</Label>
                    <Input data-testid="form-peserta-offline-input" type="number" min="0" value={form.peserta_offline}
                      onChange={(e) => set("peserta_offline", e.target.value)} />
                    <p className="text-[11px] text-muted-foreground">Total Rencana Peserta: {(Number(form.peserta_online) || 0) + (Number(form.peserta_offline) || 0)} · Peserta offline menginap di mess.</p>
                  </div>
                </>
              ) : (
                <div className="space-y-1.5">
                  <Label className="text-xs uppercase tracking-wider font-semibold">Rencana Peserta</Label>
                  <Input data-testid="form-rencana-peserta-input" type="number" min="0" value={form.rencana_peserta}
                    onChange={(e) => set("rencana_peserta", e.target.value)} />
                </div>
              )}
              <div className="space-y-1.5 md:col-span-2">
                <Label className="text-xs uppercase tracking-wider font-semibold">Asal Unit Peserta <span className="normal-case font-normal text-muted-foreground">(opsional)</span></Label>
                <Input data-testid="form-asal-unit-input" value={form.asal_unit_peserta || ""}
                  onChange={(e) => set("asal_unit_peserta", e.target.value)} placeholder="Contoh: UIT JBT, UPT Semarang, UP3 Kudus" />
              </div>
              {form.metode === "BL" || form.metode === "HL" ? (
                <>
                  <div className="space-y-1.5">
                    <Label className="text-xs uppercase tracking-wider font-semibold">{form.metode === "BL" ? "Realisasi Sesi Teori (DL)" : "Realisasi Online (DL)"}</Label>
                    <Input data-testid="form-realisasi-online-input" type="number" min="0" value={form.realisasi_online ?? 0}
                      onChange={(e) => set("realisasi_online", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs uppercase tracking-wider font-semibold">{form.metode === "BL" ? "Realisasi Sesi Praktik (ICT)" : "Realisasi Offline (ICT)"}</Label>
                    <Input data-testid="form-realisasi-offline-input" type="number" min="0" value={form.realisasi_offline ?? 0}
                      onChange={(e) => set("realisasi_offline", e.target.value)} />
                    <p data-testid="form-realisasi-info" className="text-[11px] text-muted-foreground">
                      Realisasi total: {form.metode === "HL"
                        ? (Number(form.realisasi_online) || 0) + (Number(form.realisasi_offline) || 0)
                        : Math.max(Number(form.realisasi_online) || 0, Number(form.realisasi_offline) || 0)}
                      {" · "}Mess memakai realisasi {form.metode === "BL" ? "praktik" : "offline"} (H-1 s/d H+1); jika kosong memakai rencana.
                    </p>
                  </div>
                </>
              ) : (
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-wider font-semibold">Realisasi Peserta</Label>
                <Input data-testid="form-realisasi-peserta-input" type="number" min="0" value={form.realisasi_peserta}
                  onChange={(e) => set("realisasi_peserta", e.target.value)} />
              </div>
              )}
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-wider font-semibold">JP (Jam Pelajaran)</Label>
                <Input data-testid="form-jp-input" type="number" min="0" value={form.jp} readOnly={jpFromMaster}
                  className={jpFromMaster ? "bg-muted/50 cursor-not-allowed" : ""}
                  onChange={(e) => set("jp", e.target.value)} />
                <p data-testid="form-jp-info" className="text-[11px] text-muted-foreground">
                  {jpFromMaster ? "Otomatis dari Master Judul" : !form.nm_judul ? "Terisi otomatis setelah judul dipilih" : "JP belum ada di Master Judul, isi manual"}
                </p>
              </div>
            </div>
            <AdministrasiFields form={form} set={set} />

            {form.metode === "BL" && (
              <div className="border border-border rounded-md p-4 space-y-3 bg-muted/20" data-testid="bl-sesi-block">
                <div className="font-display font-semibold text-sm">Periode Pembelajaran (Blended Learning)</div>
                <p className="text-[11px] text-muted-foreground -mt-1">Untuk metode BL, periode terdiri dari sesi teori (DL · online) lalu sesi praktik (ICT · offline). Tanggal mulai/selesai jadwal otomatis mengikuti rentang ini. Sesi praktik menentukan penggunaan mess (menginap).</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">Sesi Teori (DL · Online) — Mulai</Label>
                    <Input data-testid="form-teori-mulai" type="date" value={form.sesi_teori?.tgl_mulai || ""}
                      onChange={(e) => set("sesi_teori", { ...(form.sesi_teori || {}), tgl_mulai: e.target.value })} className="h-9" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">Sesi Teori (DL · Online) — Selesai</Label>
                    <Input data-testid="form-teori-selesai" type="date" value={form.sesi_teori?.tgl_selesai || ""}
                      onChange={(e) => set("sesi_teori", { ...(form.sesi_teori || {}), tgl_selesai: e.target.value })} className="h-9" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">Sesi Praktik (ICT · Offline) — Mulai</Label>
                    <Input data-testid="form-praktik-mulai" type="date" value={form.sesi_praktik?.tgl_mulai || ""}
                      onChange={(e) => set("sesi_praktik", { ...(form.sesi_praktik || {}), tgl_mulai: e.target.value })} className="h-9" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">Sesi Praktik (ICT · Offline) — Selesai</Label>
                    <Input data-testid="form-praktik-selesai" type="date" value={form.sesi_praktik?.tgl_selesai || ""}
                      onChange={(e) => set("sesi_praktik", { ...(form.sesi_praktik || {}), tgl_selesai: e.target.value })} className="h-9" />
                  </div>
                </div>
              </div>
            )}

            {/* Instruktur */}
            {form.kelas_gabungan && !isPinjamSewa(form) && (
              <KelasUtamaPicker form={form} set={set} allTrainings={allTrainings} editingId={editing?.id} />
            )}
            {isPinjamSewa(form) || form.kelas_gabungan ? (
              <div data-testid="instruktur-sewa-disabled" className="border border-border rounded-md px-4 py-3 bg-muted/40 flex items-center gap-2 text-sm text-muted-foreground">
                <Users className="h-4 w-4" />
                {form.kelas_gabungan && !isPinjamSewa(form)
                  ? <span data-testid="instruktur-gabungan-info"><span className="font-semibold text-foreground">Instruktur</span> tidak diisi untuk Kelas Gabungan — pengajar mengikuti kelas utama.</span>
                  : <span><span className="font-semibold text-foreground">Instruktur</span> tidak diisi untuk PINJAM-SEWA — tanggung jawab pihak penyewa.</span>}
              </div>
            ) : (
            <div className="border border-border rounded-md">
              <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/50">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary" />
                  <span className="font-display font-semibold text-sm">Instruktur</span>
                  <span className="text-xs text-muted-foreground">
                    ({form.instruktur.length}) · Total {totalJamMengajar} JP
                  </span>
                </div>
                <Button type="button" size="sm" variant="outline" data-testid="add-instructor-btn"
                  onClick={addInstruktur}
                  className="gap-1.5 border-primary/40 text-primary hover:bg-primary/5">
                  <UserPlus className="h-3.5 w-3.5" /> Tambah
                </Button>
              </div>

              <div className="p-3 space-y-2">
                {form.instruktur.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    Belum ada instruktur. Klik "Tambah" lalu pilih dari master instruktur (tanpa batas jumlah).
                  </p>
                )}
                {form.instruktur.map((it, i) => (
                  <div key={i} data-testid={`instructor-row-${i}`}
                    className="bg-background rounded-md border border-border p-2 space-y-2">
                    <div className="grid grid-cols-12 gap-2 items-center">
                      <div className="col-span-12 md:col-span-4">
                        <Combobox testid={`instructor-nama-${i}`} options={instrukturOptions} value={rowMasterId(it)}
                          onChange={(id) => onSelectInstruktur(i, id)} placeholder="Pilih instruktur..." searchPlaceholder="Cari nama atau NIP..."
                          empty="Belum ada master instruktur." />
                      </div>
                      <div className="col-span-12 md:col-span-2">
                        <Select value={it.peran || undefined} onValueChange={(v) => updInstruktur(i, { peran: v })}>
                          <SelectTrigger className="h-9 text-xs" data-testid={`instructor-peran-${i}`}><SelectValue placeholder="Peran" /></SelectTrigger>
                          <SelectContent>
                            {PERAN_OPTIONS.map((p) => <SelectItem key={p} value={p} data-testid={`instructor-peran-${i}-${p}`}>{p}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="col-span-6 md:col-span-2">
                        <Input placeholder="NIP" value={it.nip} readOnly className="h-9 bg-muted/50 text-xs" title="NIP (otomatis)" />
                      </div>
                      <div className="col-span-6 md:col-span-1">
                        <Input placeholder="No. HP" value={it.no_hp} readOnly className="h-9 bg-muted/50 text-xs" title="No. HP (otomatis)" />
                      </div>
                      <div className="col-span-10 md:col-span-2">
                        <div className="relative">
                          <Input data-testid={`instructor-jam-${i}`} type="number" readOnly value={instrukturJam(it)}
                            className="h-9 pr-10 text-center font-semibold bg-muted/50 cursor-not-allowed" title="Total JP (otomatis dari jumlah JP semua periode)" />
                          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground pointer-events-none">JP</span>
                        </div>
                      </div>
                      <div className="col-span-2 md:col-span-1 flex justify-end">
                        <Button type="button" size="icon" variant="ghost" data-testid={`remove-instructor-${i}`}
                          onClick={() => delInstruktur(i)} className="h-9 w-9 text-muted-foreground hover:text-destructive">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">Periode Mengajar & Durasi (JP)</Label>
                      {(it.periode || []).map((p, k) => {
                        const days = periodeDays(p);
                        const exceeds = periodeJpExceeds(p);
                        return (
                        <div key={k} className="space-y-1">
                          <div className="grid grid-cols-12 gap-2 items-center">
                            <Input data-testid={`instructor-tgl-mulai-${i}-${k}`} type="date" value={p.tgl_mulai || ""}
                              onChange={(e) => updPeriode(i, k, { tgl_mulai: e.target.value })} className="h-9 col-span-4" />
                            <span className="col-span-1 text-center text-muted-foreground text-xs">s/d</span>
                            <Input data-testid={`instructor-tgl-selesai-${i}-${k}`} type="date" value={p.tgl_selesai || ""}
                              onChange={(e) => updPeriode(i, k, { tgl_selesai: e.target.value })} className="h-9 col-span-4" />
                            <div className="col-span-2 relative">
                              <Input data-testid={`instructor-jp-${i}-${k}`} type="number" min="0" placeholder="0" value={p.jp ?? ""}
                                onChange={(e) => updPeriode(i, k, { jp: e.target.value })}
                                className={`h-9 pr-8 text-center font-medium ${exceeds ? "border-amber-400 focus-visible:ring-amber-400" : ""}`} title="JP periode ini" />
                              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground pointer-events-none">JP</span>
                            </div>
                            <div className="col-span-1 flex justify-end">
                              {(it.periode || []).length > 1 && (
                                <Button type="button" size="icon" variant="ghost" data-testid={`remove-periode-${i}-${k}`}
                                  onClick={() => delPeriode(i, k)} className="h-9 w-9 text-muted-foreground hover:text-destructive">
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
                          </div>
                          {days > 0 && (
                            <div data-testid={`periode-info-${i}-${k}`}
                              className={`text-[11px] pl-0.5 flex items-center gap-1 ${exceeds ? "text-amber-700" : "text-muted-foreground"}`}>
                              {exceeds && <AlertTriangle className="h-3 w-3 shrink-0" />}
                              <span>{days} hari · maks {days * MAX_JP_PER_DAY} JP{exceeds ? ` — ${Number(p.jp) || 0} JP melebihi batas (${MAX_JP_PER_DAY} JP/hari)` : ""}</span>
                            </div>
                          )}
                        </div>
                        );
                      })}
                      {periodeOverlap(it.periode) && (
                        <div data-testid={`periode-overlap-warning-${i}`}
                          className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-2 text-xs text-amber-800">
                          <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                          <span>Peringatan: ada periode mengajar <strong>{it.nama || "instruktur ini"}</strong> yang saling tumpang tindih. Periksa kembali tanggalnya.</span>
                        </div>
                      )}
                      <Button type="button" size="sm" variant="outline" data-testid={`add-periode-${i}`}
                        onClick={() => addPeriode(i)} className="gap-1.5 h-8 border-primary/40 text-primary hover:bg-primary/5">
                        <UserPlus className="h-3.5 w-3.5" /> Tambah Periode
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            )}

            {/* Ruang & Tanggal Penggunaan */}
            <div className="border border-border rounded-md">
              <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/50">
                <div className="flex items-center gap-2">
                  <DoorOpen className="h-4 w-4 text-primary" />
                  <span className="font-display font-semibold text-sm">Ruang & Tanggal Penggunaan</span>
                  <span className="text-xs text-muted-foreground">({(form.ruang_jadwal || []).length})</span>
                </div>
                <Button type="button" size="sm" variant="outline" data-testid="add-ruang-btn"
                  onClick={addRuangJadwal}
                  className="gap-1.5 border-primary/40 text-primary hover:bg-primary/5">
                  <UserPlus className="h-3.5 w-3.5" /> Tambah Ruang
                </Button>
              </div>
              <div className="p-3 space-y-2">
                {ruangOptions.length <= 1 && (
                  <p data-testid="ruang-master-empty" className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1.5">
                    Master Ruang Kelas masih kosong. Tambahkan ruangan di Master Ruang Kelas terlebih dahulu (saat ini hanya ONLINE ZOOM yang tersedia).
                  </p>
                )}
                {(form.ruang_jadwal || []).length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    Tambahkan ruang beserta tanggal pemakaiannya. Mis. Blended Learning: ONLINE ZOOM untuk periode teori, lalu ruang kelas untuk periode praktik.
                  </p>
                )}
                {(form.ruang_jadwal || []).map((rj, i) => (
                  <div key={i} data-testid={`ruang-row-${i}`}
                    className="grid grid-cols-12 gap-2 items-end bg-background rounded-md border border-border p-2">
                    <div className="col-span-12 md:col-span-5 space-y-1">
                      <Label className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">Ruangan</Label>
                      <Combobox testid={`ruang-select-${i}`} options={ruangOptions.map((o) => ({ value: o, label: o }))}
                        value={rj.ruang} onChange={(v) => updRuangJadwal(i, { ruang: v })}
                        placeholder="Pilih ruangan" empty="Ruangan tidak ditemukan di Master Ruang Kelas." />
                    </div>
                    <div className="col-span-5 md:col-span-3 space-y-1">
                      <Label className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">Mulai Pakai</Label>
                      <Input data-testid={`ruang-tgl-mulai-${i}`} type="date" value={rj.tgl_mulai || ""}
                        onChange={(e) => updRuangJadwal(i, { tgl_mulai: e.target.value })} className="h-9" />
                    </div>
                    <div className="col-span-5 md:col-span-3 space-y-1">
                      <Label className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">Selesai Pakai</Label>
                      <Input data-testid={`ruang-tgl-selesai-${i}`} type="date" value={rj.tgl_selesai || ""}
                        onChange={(e) => updRuangJadwal(i, { tgl_selesai: e.target.value })} className="h-9" />
                    </div>
                    <div className="col-span-2 md:col-span-1 flex justify-end">
                      <Button type="button" size="icon" variant="ghost" data-testid={`remove-ruang-${i}`}
                        onClick={() => delRuangJadwal(i)} className="h-9 w-9 text-muted-foreground hover:text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
                {roomConflicts.length > 0 && (
                  <div data-testid="room-conflict-warning" className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-2 text-xs text-amber-800">
                    <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                    <div>
                      <span className="font-semibold">Peringatan bentrok ruangan:</span>
                      <ul className="mt-0.5 space-y-0.5 list-disc list-inside">
                        {roomConflicts.map((c, i) => (<li key={i}><strong>{c.ruang}</strong> sudah dipakai oleh "{c.other}" pada tanggal yang beririsan.</li>))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </ScrollArea>

        <DialogFooter className="p-4 border-t border-border">
          {costWarn && (
            <div data-testid="cost-warning" className="mr-auto order-last sm:order-none flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{costWarn}</span>
            </div>
          )}
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="form-cancel-btn">
            Batal
          </Button>
          <Button onClick={() => submit(!!costWarn)} disabled={saving} data-testid="form-save-btn"
            className={costWarn ? "bg-amber-600 hover:bg-amber-700" : "bg-primary hover:bg-primary/90"}>
            {saving ? "Menyimpan..." : costWarn ? "Tetap Simpan" : editing ? "Simpan Perubahan" : "Simpan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
