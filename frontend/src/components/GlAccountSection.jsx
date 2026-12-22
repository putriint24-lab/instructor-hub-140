import { useEffect, useState, useCallback } from "react";
import api, { formatApiErrorDetail } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Plus, Pencil } from "lucide-react";
import { toast } from "sonner";

const EMPTY = { kode: "", nama: "", aktif: true };
const errMsg = (e) => formatApiErrorDetail(e.response?.data?.detail) || e.message;

function GlDialog({ open, setOpen, editing, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (open) setForm(editing ? { kode: editing.kode, nama: editing.nama, aktif: editing.aktif } : EMPTY);
  }, [open, editing]);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const submit = async () => {
    if (!form.kode.trim() || !form.nama.trim()) return toast.error("Kode dan nama wajib diisi");
    setSaving(true);
    try {
      if (editing) await api.put(`/master/gl-account/${editing.id}`, form);
      else await api.post("/master/gl-account", form);
      toast.success(editing ? "Perubahan disimpan" : "Kode GL Account ditambahkan");
      setOpen(false);
      onSaved();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">{editing ? "Ubah Kode GL Account" : "Tambah Kode GL Account"}</DialogTitle>
          <DialogDescription>Kode aktif muncul di dropdown Kode GL Account untuk semua jenis diklat (kecuali PINJAM-SEWA).</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-wider font-semibold">Kode GL Account</Label>
            <Input data-testid="gl-form-kode" value={form.kode} onChange={(e) => set("kode", e.target.value)} disabled={!!editing}
              placeholder="mis. 6105300200" className="font-mono" />
            {editing && <p className="text-xs text-muted-foreground">Kode tidak bisa diubah agar jadwal yang sudah memakainya tetap cocok.</p>}
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-wider font-semibold">Nama GL Account</Label>
            <Input data-testid="gl-form-nama" value={form.nama} onChange={(e) => set("nama", e.target.value)} placeholder="mis. Beban Jasdik" />
          </div>
          <label className="flex items-center gap-3 text-sm cursor-pointer">
            <Switch checked={form.aktif} onCheckedChange={(v) => set("aktif", v)} data-testid="gl-form-aktif" />
            {form.aktif ? "Aktif, bisa dipilih di form jadwal" : "Nonaktif, tampil tapi tidak bisa dipilih"}
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
          <Button onClick={submit} disabled={saving} data-testid="gl-form-save">{saving ? "Menyimpan..." : "Simpan"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function GlAccountSection() {
  const [rows, setRows] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/master/gl-account");
      setRows(data);
    } catch (e) {
      toast.error(errMsg(e));
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const toggle = async (r) => {
    try {
      await api.put(`/master/gl-account/${r.id}`, { kode: r.kode, nama: r.nama, aktif: !r.aktif });
      toast.success(`${r.kode} ${r.aktif ? "dinonaktifkan" : "diaktifkan"}`);
      load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  return (
    <div className="space-y-4" data-testid="gl-account-section">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Jika hanya ada 1 kode aktif, kode itu terisi otomatis di form jadwal.</p>
        <Button onClick={() => { setEditing(null); setOpen(true); }} data-testid="add-gl-account-btn" className="gap-2">
          <Plus className="h-4 w-4" /> Tambah Kode GL
        </Button>
      </div>
      <div className="border border-border rounded-md bg-card overflow-x-auto">
        <Table>
          <TableHeader className="bg-muted/60">
            <TableRow>
              <TableHead>Kode</TableHead>
              <TableHead className="min-w-[240px]">Nama GL Account</TableHead>
              <TableHead className="text-center">Aktif</TableHead>
              <TableHead className="text-right">Ubah</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id} data-testid={`gl-account-row-${r.kode}`}>
                <TableCell className={`font-mono text-sm ${r.aktif ? "" : "opacity-60"}`}>{r.kode}</TableCell>
                <TableCell className={r.aktif ? "" : "opacity-60"}>{r.nama}{!r.aktif && <span className="ml-2 text-xs text-muted-foreground">· nonaktif</span>}</TableCell>
                <TableCell className="text-center"><Switch checked={r.aktif} onCheckedChange={() => toggle(r)} data-testid={`gl-account-aktif-${r.kode}`} /></TableCell>
                <TableCell className="text-right">
                  <Button size="icon" variant="ghost" onClick={() => { setEditing(r); setOpen(true); }} data-testid={`edit-gl-account-${r.kode}`}
                    className="h-8 w-8 text-muted-foreground hover:text-primary">
                    <Pencil className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <GlDialog open={open} setOpen={setOpen} editing={editing} onSaved={load} />
    </div>
  );
}
