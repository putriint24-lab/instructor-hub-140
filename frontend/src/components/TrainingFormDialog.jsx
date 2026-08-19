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
import { Plus, Trash2, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import api, { formatApiErrorDetail } from "@/lib/api";
import {
  JENIS_OPTIONS, METODE_OPTIONS, STATUS_OPTIONS, RUANG_OPTIONS, METODE_LABEL, HONOR_STATUS_OPTIONS,
} from "@/lib/constants";

const EMPTY = {
  kode_judul: "", nm_judul: "", jenis_diklat: "IKP-KKJ", metode: "DL",
  tgl_mulai: "", tgl_selesai: "", angkatan: 1, jumlah_peserta: 24,
  ruang: "HSSE 201", jp: 24, status: "Terjadwal", honor_status: "Belum Diproses", instruktur: [],
};

export default function TrainingFormDialog({ open, onOpenChange, editing, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(editing ? { ...EMPTY, ...editing, instruktur: editing.instruktur || [] } : EMPTY);
    }
  }, [open, editing]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const addInstruktur = () => {
    if (form.instruktur.length >= 10) {
      toast.warning("Maksimal 10 instruktur per judul pembelajaran");
      return;
    }
    set("instruktur", [...form.instruktur, { nama: "", nip: "", no_hp: "", jam_mengajar: 0 }]);
  };
  const updInstruktur = (i, k, v) =>
    set("instruktur", form.instruktur.map((it, idx) => (idx === i ? { ...it, [k]: v } : it)));
  const delInstruktur = (i) =>
    set("instruktur", form.instruktur.filter((_, idx) => idx !== i));

  const totalJamMengajar = form.instruktur.reduce((s, i) => s + (Number(i.jam_mengajar) || 0), 0);

  const submit = async () => {
    if (!form.nm_judul.trim()) return toast.error("Nama judul pembelajaran wajib diisi");
    if (!form.tgl_mulai || !form.tgl_selesai) return toast.error("Tanggal mulai & selesai wajib diisi");
    const jamInvalid = form.instruktur.find((i) => (Number(i.jam_mengajar) || 0) > 150);
    if (jamInvalid) return toast.error("Jam mengajar per instruktur maksimal 150 dalam satu judul pembelajaran");
    const payload = {
      ...form,
      angkatan: Number(form.angkatan) || 1,
      jumlah_peserta: Number(form.jumlah_peserta) || 0,
      jp: Number(form.jp) || 0,
      instruktur: form.instruktur.map((i) => ({
        nama: i.nama, nip: i.nip || "", no_hp: i.no_hp || "", jam_mengajar: Number(i.jam_mengajar) || 0,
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
            Lengkapi detail rencana diklat dan daftar instruktur pengampu.
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[65vh]">
          <div className="p-6 space-y-6">
            {/* Detail */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5 md:col-span-2">
                <Label className="text-xs uppercase tracking-wider font-semibold">Nama Judul Pembelajaran</Label>
                <Input data-testid="form-nama-input" value={form.nm_judul}
                  onChange={(e) => set("nm_judul", e.target.value)} placeholder="mis. TEKNIK ASESMEN RISIKO" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-wider font-semibold">Kode Judul</Label>
                <Input data-testid="form-kode-input" value={form.kode_judul}
                  onChange={(e) => set("kode_judul", e.target.value)} placeholder="B.1.xxx.xxx.x" />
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
                <Label className="text-xs uppercase tracking-wider font-semibold">Jumlah Peserta</Label>
                <Input type="number" min="0" value={form.jumlah_peserta}
                  onChange={(e) => set("jumlah_peserta", e.target.value)} />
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
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-wider font-semibold">Status Honor</Label>
                <Select value={form.honor_status} onValueChange={(v) => set("honor_status", v)}>
                  <SelectTrigger data-testid="form-honor-select"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {HONOR_STATUS_OPTIONS.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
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
                {form.instruktur.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    Belum ada instruktur. Klik "Tambah" untuk menambahkan (maks. 10).
                  </p>
                )}
                {form.instruktur.map((it, i) => (
                  <div key={i} data-testid={`instructor-row-${i}`}
                    className="grid grid-cols-12 gap-2 items-center bg-background rounded-md border border-border p-2">
                    <div className="col-span-12 md:col-span-3">
                      <Input data-testid={`instructor-nama-${i}`} placeholder="Nama instruktur"
                        value={it.nama} onChange={(e) => updInstruktur(i, "nama", e.target.value)} className="h-9" />
                    </div>
                    <div className="col-span-6 md:col-span-3">
                      <Input placeholder="NIP" value={it.nip}
                        onChange={(e) => updInstruktur(i, "nip", e.target.value)} className="h-9" />
                    </div>
                    <div className="col-span-6 md:col-span-3">
                      <Input placeholder="No. HP" value={it.no_hp}
                        onChange={(e) => updInstruktur(i, "no_hp", e.target.value)} className="h-9" />
                    </div>
                    <div className="col-span-10 md:col-span-2">
                      <div className="relative">
                        <Input data-testid={`instructor-jam-${i}`} type="number" min="0" max="150" placeholder="0"
                          value={it.jam_mengajar} onChange={(e) => updInstruktur(i, "jam_mengajar", e.target.value)}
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
