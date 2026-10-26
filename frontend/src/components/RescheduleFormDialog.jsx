import { useEffect, useState } from "react";
import api, { formatApiErrorDetail } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Combobox } from "@/components/Combobox";
import { formatTanggal } from "@/lib/constants";
import { toast } from "sonner";

const EMPTY = {
  nip: "", nama_peserta: "", unit_asal: "", nm_judul: "", kode_judul: "",
  training_semula_id: "", semula_mulai: "", semula_selesai: "",
  training_baru_id: "", baru_mulai: "", baru_selesai: "", alasan: "",
};

const F = ({ label, children }) => (
  <div className="space-y-1.5">
    <Label className="text-xs uppercase tracking-wider font-semibold">{label}</Label>
    {children}
  </div>
);

export function RescheduleFormDialog({ open, onOpenChange, editing, trainings, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (open) setForm(editing ? { ...EMPTY, ...editing } : EMPTY); }, [open, editing]);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const opt = (list) => list.map((t) => ({ value: t.id, label: `${t.nm_judul} · ${formatTanggal(t.tgl_mulai)} – ${formatTanggal(t.tgl_selesai)}` }));
  const pickSemula = (id) => {
    const t = trainings.find((x) => x.id === id);
    if (!t) return;
    setForm((f) => ({ ...f, training_semula_id: id, nm_judul: t.nm_judul, kode_judul: t.kode_judul || "",
      semula_mulai: t.tgl_mulai, semula_selesai: t.tgl_selesai,
      ...(f.training_baru_id && base(trainings.find((x) => x.id === f.training_baru_id)?.nm_judul) !== base(t.nm_judul) ? { training_baru_id: "" } : {}) }));
  };
  const pickBaru = (id) => {
    const t = trainings.find((x) => x.id === id);
    if (t) setForm((f) => ({ ...f, training_baru_id: id, baru_mulai: t.tgl_mulai, baru_selesai: t.tgl_selesai }));
  };
  const base = (s) => (s || "").replace(/\s*periode\s*\d*\s*$/i, "").trim().toLowerCase();
  const baruList = trainings.filter((t) => t.id !== form.training_semula_id && (!form.nm_judul || base(t.nm_judul) === base(form.nm_judul)));

  const submit = async () => {
    setSaving(true);
    try {
      if (editing) await api.put(`/reschedule/${editing.id}`, form);
      else await api.post("/reschedule", form);
      toast.success(editing ? "Data reschedule diperbarui" : "Data reschedule ditambahkan");
      onOpenChange(false);
      onSaved();
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail) || "Gagal menyimpan data");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="reschedule-dialog">
        <DialogHeader>
          <DialogTitle className="font-display">{editing ? "Ubah" : "Tambah"} Peserta Reschedule</DialogTitle>
          <DialogDescription>Catat peserta yang meminta perpindahan jadwal pembelajaran.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <F label="NIP *"><Input data-testid="rs-nip" value={form.nip} onChange={(e) => set("nip", e.target.value)} /></F>
          <F label="Nama Peserta *"><Input data-testid="rs-nama" value={form.nama_peserta} onChange={(e) => set("nama_peserta", e.target.value)} /></F>
          <div className="md:col-span-2"><F label="Unit Asal Peserta"><Input data-testid="rs-unit" value={form.unit_asal} onChange={(e) => set("unit_asal", e.target.value)} /></F></div>
          <div className="md:col-span-2">
            <F label="Jadwal Semula (Judul Pembelajaran) *">
              <Combobox testid="rs-semula-select" options={opt(trainings)} value={form.training_semula_id} onChange={pickSemula}
                placeholder={form.nm_judul || "Pilih jadwal semula..."} empty="Jadwal tidak ditemukan." />
            </F>
          </div>
          <F label="Semula · Mulai *"><Input type="date" data-testid="rs-semula-mulai" value={form.semula_mulai} onChange={(e) => set("semula_mulai", e.target.value)} /></F>
          <F label="Semula · Selesai *"><Input type="date" data-testid="rs-semula-selesai" value={form.semula_selesai} onChange={(e) => set("semula_selesai", e.target.value)} /></F>
          <div className="md:col-span-2">
            <F label="Jadwal Terbaru">
              <Combobox testid="rs-baru-select" options={opt(baruList)} value={form.training_baru_id} onChange={pickBaru}
                placeholder="Pilih jadwal terbaru (angkatan lain)..." empty="Tidak ada jadwal lain untuk judul ini — isi tanggal manual." />
            </F>
          </div>
          <F label="Terbaru · Mulai *"><Input type="date" data-testid="rs-baru-mulai" value={form.baru_mulai} onChange={(e) => set("baru_mulai", e.target.value)} /></F>
          <F label="Terbaru · Selesai *"><Input type="date" data-testid="rs-baru-selesai" value={form.baru_selesai} onChange={(e) => set("baru_selesai", e.target.value)} /></F>
          <div className="md:col-span-2"><F label="Alasan Reschedule"><Textarea data-testid="rs-alasan" rows={2} value={form.alasan} onChange={(e) => set("alasan", e.target.value)} /></F></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Batal</Button>
          <Button data-testid="rs-save" onClick={submit} disabled={saving}>{saving ? "Menyimpan..." : "Simpan"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
