import { useEffect, useState } from "react";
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
import { Trash2, UserPlus, Users, AlertTriangle, DoorOpen } from "lucide-react";
import { toast } from "sonner";
import api, { formatApiErrorDetail } from "@/lib/api";
import { detectOverlaps } from "@/components/InstrukturTimeline";
import {
  JENIS_OPTIONS, METODE_OPTIONS, STATUS_OPTIONS, RUANG_OPTIONS, METODE_LABEL, HONOR_STATUS_OPTIONS,
} from "@/lib/constants";

const EMPTY = {
  kode_judul: "", nm_judul: "", jenis_diklat: "IKP-KKJ", metode: "DL",
  tgl_mulai: "", tgl_selesai: "", angkatan: 1, rencana_peserta: 24, realisasi_peserta: 0,
  ruang: "HSSE 201", ruang_jadwal: [], jp: 24, status: "Terjadwal", honor_status: "Belum Diproses", instruktur: [],
};

export default function TrainingFormDialog({ open, onOpenChange, editing, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [masterJudul, setMasterJudul] = useState([]);
  const [masterInstruktur, setMasterInstruktur] = useState([]);

  useEffect(() => {
    if (open) {
      setForm(editing ? { ...EMPTY, ...editing, instruktur: editing.instruktur || [] } : EMPTY);
      Promise.all([api.get("/master/judul"), api.get("/master/instruktur")])
        .then(([j, i]) => { setMasterJudul(j.data); setMasterInstruktur(i.data); })
        .catch(() => {});
    }
  }, [open, editing]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const judulOptions = masterJudul.map((m) => ({ value: m.id, label: m.nm_judul }));
  const instrukturOptions = masterInstruktur.map((m) => ({
    value: m.id, label: m.nip ? `${m.nama} · ${m.nip}` : m.nama,
  }));

  const selectedJudulId = masterJudul.find((m) => m.nm_judul === form.nm_judul)?.id || "";

  const onSelectJudul = (id) => {
    const m = masterJudul.find((x) => x.id === id);
    if (!m) return;
    setForm((f) => ({ ...f, nm_judul: m.nm_judul, kode_judul: m.kode_judul, jp: m.total_jp || f.jp }));
  };

  const addInstruktur = () => {
    if (form.instruktur.length >= 10) {
      toast.warning("Maksimal 10 instruktur per judul pembelajaran");
      return;
    }
    set("instruktur", [...form.instruktur, { nama: "", nip: "", no_hp: "", jam_mengajar: 0, tgl_mulai_mengajar: "", tgl_selesai_mengajar: "", master_id: "" }]);
  };
  const updInstruktur = (i, patch) =>
    set("instruktur", form.instruktur.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  const delInstruktur = (i) =>
    set("instruktur", form.instruktur.filter((_, idx) => idx !== i));

  const addRuangJadwal = () =>
    set("ruang_jadwal", [...(form.ruang_jadwal || []), { ruang: form.ruang || RUANG_OPTIONS[0], tgl_mulai: form.tgl_mulai || "", tgl_selesai: form.tgl_selesai || "" }]);
  const updRuangJadwal = (i, patch) =>
    set("ruang_jadwal", form.ruang_jadwal.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  const delRuangJadwal = (i) =>
    set("ruang_jadwal", form.ruang_jadwal.filter((_, idx) => idx !== i));

  const onSelectInstruktur = (i, id) => {
    const m = masterInstruktur.find((x) => x.id === id);
    if (!m) return;
    updInstruktur(i, { nama: m.nama, nip: m.nip || "", no_hp: m.no_hp || "", master_id: m.id });
  };
  const rowMasterId = (it) =>
    it.master_id || masterInstruktur.find((m) => m.nama === it.nama && (m.nip || "") === (it.nip || ""))?.id || "";

  const totalJamMengajar = form.instruktur.reduce((s, i) => s + (Number(i.jam_mengajar) || 0), 0);
  const overlaps = detectOverlaps(form.instruktur);

  const submit = async () => {
    if (!form.nm_judul.trim()) return toast.error("Pilih judul pembelajaran dari master judul");
    if (!form.tgl_mulai || !form.tgl_selesai) return toast.error("Tanggal mulai & selesai wajib diisi");
    if (form.instruktur.some((i) => !i.nama.trim())) return toast.error("Pilih instruktur dari master untuk setiap baris");
    if (form.instruktur.some((i) => (Number(i.jam_mengajar) || 0) > 150))
      return toast.error("Jam mengajar per instruktur maksimal 150 dalam satu judul pembelajaran");
    for (const i of form.instruktur) {
      const tm = i.tgl_mulai_mengajar, ts = i.tgl_selesai_mengajar;
      if (tm && ts && tm > ts) return toast.error(`Tanggal mulai mengajar ${i.nama} tidak boleh melewati tanggal selesai`);
      if (tm && tm < form.tgl_mulai) return toast.error(`Tanggal mulai mengajar ${i.nama} di luar periode pembelajaran`);
      if (ts && ts > form.tgl_selesai) return toast.error(`Tanggal selesai mengajar ${i.nama} di luar periode pembelajaran`);
    }
    for (const rj of (form.ruang_jadwal || [])) {
      if (!rj.ruang) return toast.error("Pilih ruangan pada setiap baris jadwal penggunaan ruangan");
      if (!rj.tgl_mulai || !rj.tgl_selesai) return toast.error(`Tanggal penggunaan ruangan ${rj.ruang} wajib diisi`);
      if (rj.tgl_mulai > rj.tgl_selesai) return toast.error(`Jadwal ${rj.ruang}: tanggal mulai tidak boleh melewati tanggal selesai`);
      if (rj.tgl_mulai < form.tgl_mulai || rj.tgl_selesai > form.tgl_selesai)
        return toast.error(`Jadwal penggunaan ${rj.ruang} di luar periode pembelajaran`);
    }
    const payload = {
      ...form,
      angkatan: Number(form.angkatan) || 1,
      rencana_peserta: Number(form.rencana_peserta) || 0,
      realisasi_peserta: Number(form.realisasi_peserta) || 0,
      jp: Number(form.jp) || 0,
      instruktur: form.instruktur.map((i) => ({
        nama: i.nama, nip: i.nip || "", no_hp: i.no_hp || "", jam_mengajar: Number(i.jam_mengajar) || 0,
        tgl_mulai_mengajar: i.tgl_mulai_mengajar || "", tgl_selesai_mengajar: i.tgl_selesai_mengajar || "",
      })),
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
          <DialogTitle className="font-display text-xl">
            {editing ? "Ubah Judul Pembelajaran" : "Tambah Judul Pembelajaran"}
          </DialogTitle>
          <DialogDescription>
            Pilih judul & instruktur dari data master, lalu lengkapi detail jadwal.
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[65vh]">
          <div className="p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5 md:col-span-2">
                <Label className="text-xs uppercase tracking-wider font-semibold">Judul Pembelajaran (dari Master)</Label>
                <Combobox testid="form-judul-combobox" options={judulOptions} value={selectedJudulId}
                  onChange={onSelectJudul} placeholder="Pilih judul dari master judul..."
                  empty="Belum ada master judul. Tambahkan di menu Master Judul." />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-wider font-semibold">Kode Judul</Label>
                <Input data-testid="form-kode-input" value={form.kode_judul} readOnly
                  placeholder="Otomatis dari master" className="bg-muted/50 cursor-not-allowed" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-wider font-semibold">Jenis Diklat</Label>
                <Select value={form.jenis_diklat} onValueChange={(v) => set("jenis_diklat", v)}>
                  <SelectTrigger data-testid="form-jenis-select"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {JENIS_OPTIONS.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-wider font-semibold">Metode</Label>
                <Select value={form.metode} onValueChange={(v) => set("metode", v)}>
                  <SelectTrigger data-testid="form-metode-select"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {METODE_OPTIONS.map((o) => <SelectItem key={o} value={o}>{o} · {METODE_LABEL[o]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-wider font-semibold">Status</Label>
                <Select value={form.status} onValueChange={(v) => set("status", v)}>
                  <SelectTrigger data-testid="form-status-select"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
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
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-wider font-semibold">Angkatan</Label>
                <Input type="number" min="1" value={form.angkatan}
                  onChange={(e) => set("angkatan", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-wider font-semibold">Rencana Peserta</Label>
                <Input data-testid="form-rencana-peserta-input" type="number" min="0" value={form.rencana_peserta}
                  onChange={(e) => set("rencana_peserta", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-wider font-semibold">Realisasi Peserta</Label>
                <Input data-testid="form-realisasi-peserta-input" type="number" min="0" value={form.realisasi_peserta}
                  onChange={(e) => set("realisasi_peserta", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-wider font-semibold">JP (Jam Pelajaran)</Label>
                <Input data-testid="form-jp-input" type="number" min="0" value={form.jp}
                  onChange={(e) => set("jp", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-wider font-semibold">Ruang</Label>
                <Select value={form.ruang} onValueChange={(v) => set("ruang", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {RUANG_OPTIONS.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Instruktur */}
            <div className="border border-border rounded-md">
              <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/50">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary" />
                  <span className="font-display font-semibold text-sm">Instruktur</span>
                  <span className="text-xs text-muted-foreground">
                    ({form.instruktur.length}/10) · Total {totalJamMengajar} jam
                  </span>
                </div>
                <Button type="button" size="sm" variant="outline" data-testid="add-instructor-btn"
                  onClick={addInstruktur} disabled={form.instruktur.length >= 10}
                  className="gap-1.5 border-primary/40 text-primary hover:bg-primary/5">
                  <UserPlus className="h-3.5 w-3.5" /> Tambah
                </Button>
              </div>

              <div className="p-3 space-y-2">
                {overlaps.length > 0 && (
                  <div data-testid="form-overlap-warning" className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>Periode mengajar tumpang tindih: {overlaps.map((p) => p.join(" & ")).join(", ")}. Pastikan ini memang disengaja.</span>
                  </div>
                )}
                {form.instruktur.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    Belum ada instruktur. Klik "Tambah" lalu pilih dari master instruktur (maks. 10).
                  </p>
                )}
                {form.instruktur.map((it, i) => (
                  <div key={i} data-testid={`instructor-row-${i}`}
                    className="bg-background rounded-md border border-border p-2 space-y-2">
                    <div className="grid grid-cols-12 gap-2 items-center">
                      <div className="col-span-12 md:col-span-5">
                        <Combobox testid={`instructor-nama-${i}`} options={instrukturOptions} value={rowMasterId(it)}
                          onChange={(id) => onSelectInstruktur(i, id)} placeholder="Pilih instruktur..."
                          empty="Belum ada master instruktur." />
                      </div>
                      <div className="col-span-6 md:col-span-2">
                        <Input placeholder="NIP" value={it.nip} readOnly className="h-9 bg-muted/50 text-xs" title="NIP (otomatis)" />
                      </div>
                      <div className="col-span-6 md:col-span-2">
                        <Input placeholder="No. HP" value={it.no_hp} readOnly className="h-9 bg-muted/50 text-xs" title="No. HP (otomatis)" />
                      </div>
                      <div className="col-span-10 md:col-span-2">
                        <div className="relative">
                          <Input data-testid={`instructor-jam-${i}`} type="number" min="0" max="150" placeholder="0"
                            value={it.jam_mengajar} onChange={(e) => updInstruktur(i, { jam_mengajar: e.target.value })}
                            className="h-9 pr-10 text-center font-medium" title="Jam mengajar (maks. 150)" />
                          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground pointer-events-none">jam</span>
                        </div>
                      </div>
                      <div className="col-span-2 md:col-span-1 flex justify-end">
                        <Button type="button" size="icon" variant="ghost" data-testid={`remove-instructor-${i}`}
                          onClick={() => delInstruktur(i)} className="h-9 w-9 text-muted-foreground hover:text-destructive">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">Mulai Mengajar</Label>
                        <Input data-testid={`instructor-tgl-mulai-${i}`} type="date" value={it.tgl_mulai_mengajar || ""}
                          onChange={(e) => updInstruktur(i, { tgl_mulai_mengajar: e.target.value })} className="h-9" />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">Selesai Mengajar</Label>
                        <Input data-testid={`instructor-tgl-selesai-${i}`} type="date" value={it.tgl_selesai_mengajar || ""}
                          onChange={(e) => updInstruktur(i, { tgl_selesai_mengajar: e.target.value })} className="h-9" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Jadwal Penggunaan Ruangan */}
            <div className="border border-border rounded-md">
              <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/50">
                <div className="flex items-center gap-2">
                  <DoorOpen className="h-4 w-4 text-primary" />
                  <span className="font-display font-semibold text-sm">Jadwal Penggunaan Ruangan</span>
                  <span className="text-xs text-muted-foreground">(opsional · {(form.ruang_jadwal || []).length})</span>
                </div>
                <Button type="button" size="sm" variant="outline" data-testid="add-ruang-btn"
                  onClick={addRuangJadwal}
                  className="gap-1.5 border-primary/40 text-primary hover:bg-primary/5">
                  <UserPlus className="h-3.5 w-3.5" /> Tambah
                </Button>
              </div>
              <div className="p-3 space-y-2">
                {(form.ruang_jadwal || []).length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    Ruang utama di atas dipakai sepanjang periode. Tambahkan baris bila memakai ruangan berbeda pada tanggal tertentu.
                  </p>
                )}
                {(form.ruang_jadwal || []).map((rj, i) => (
                  <div key={i} data-testid={`ruang-row-${i}`}
                    className="grid grid-cols-12 gap-2 items-end bg-background rounded-md border border-border p-2">
                    <div className="col-span-12 md:col-span-5 space-y-1">
                      <Label className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">Ruangan</Label>
                      <Select value={rj.ruang} onValueChange={(v) => updRuangJadwal(i, { ruang: v })}>
                        <SelectTrigger data-testid={`ruang-select-${i}`} className="h-9"><SelectValue placeholder="Pilih ruangan" /></SelectTrigger>
                        <SelectContent>
                          {RUANG_OPTIONS.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                        </SelectContent>
                      </Select>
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
              </div>
            </div>
          </div>
        </ScrollArea>

        <DialogFooter className="p-4 border-t border-border">
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="form-cancel-btn">
            Batal
          </Button>
          <Button onClick={submit} disabled={saving} data-testid="form-save-btn"
            className="bg-primary hover:bg-primary/90">
            {saving ? "Menyimpan..." : editing ? "Simpan Perubahan" : "Simpan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
