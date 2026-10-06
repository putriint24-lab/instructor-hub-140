import { useEffect, useState, useCallback, useRef } from "react";
import api, { formatApiErrorDetail } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Plus, Search, Pencil, Trash2, DoorOpen, Upload, FileDown, Eraser } from "lucide-react";
import { toast } from "sonner";

const EMPTY = { nama_ruangan: "", kapasitas: 0 };

export default function MasterRuang() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [toDelete, setToDelete] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/master/ruang", { params: q ? { q } : {} });
      setRows(data);
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail) || e.message);
    } finally {
      setLoading(false);
    }
  }, [q]);

  useEffect(() => {
    const t = setTimeout(load, q ? 350 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  const openAdd = () => { setEditing(null); setForm(EMPTY); setOpen(true); };
  const openEdit = (r) => { setEditing(r); setForm({ nama_ruangan: r.nama_ruangan, kapasitas: r.kapasitas }); setOpen(true); };
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const fileRef = useRef(null);
  const [importing, setImporting] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const clearAll = async () => {
    try {
      const { data } = await api.post("/master/ruang/clear");
      toast.success(`${data.deleted} ruang kelas dikosongkan`);
      setClearOpen(false);
      load();
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail) || "Gagal mengosongkan");
    }
  };
  const [clearJadwalOpen, setClearJadwalOpen] = useState(false);
  const clearRuangJadwal = async () => {
    try {
      const { data } = await api.post("/trainings/clear-ruang");
      toast.success(`Ruangan pada ${data.updated} jadwal dikosongkan`);
      setClearJadwalOpen(false);
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail) || "Gagal mengosongkan ruangan jadwal");
    }
  };
  const downloadTemplate = async () => {
    try {
      const res = await api.get("/master/ruang/template", { responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement("a");
      a.href = url; a.download = "template_master_ruang_kelas.xlsx";
      document.body.appendChild(a); a.click(); a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      toast.error("Gagal mengunduh template");
    }
  };
  const importExcel = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setImporting(true);
    try {
      const fd = new FormData();
      fd.append("file", f);
      const { data } = await api.post("/master/ruang/import", fd);
      toast.success(`${data.imported} ruang kelas berhasil diimpor`);
      load();
    } catch (err) {
      toast.error(formatApiErrorDetail(err.response?.data?.detail) || "Gagal mengimpor file");
    } finally {
      setImporting(false);
    }
  };

  const submit = async () => {
    if (!form.nama_ruangan.trim()) return toast.error("Nama ruangan wajib diisi");
    const payload = { nama_ruangan: form.nama_ruangan, kapasitas: Number(form.kapasitas) || 0 };
    setSaving(true);
    try {
      if (editing) await api.put(`/master/ruang/${editing.id}`, payload);
      else await api.post("/master/ruang", payload);
      toast.success(editing ? "Perubahan disimpan" : "Ruang kelas ditambahkan");
      setOpen(false);
      load();
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail) || e.message);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    try {
      await api.delete(`/master/ruang/${toDelete.id}`);
      toast.success("Data dihapus");
      setToDelete(null);
      load();
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail) || e.message);
    }
  };

  return (
    <div className="space-y-6" data-testid="master-ruang-page">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight flex items-center gap-2">
            <DoorOpen className="h-7 w-7 text-primary" /> Master Ruang Kelas
          </h1>
          <p className="text-muted-foreground mt-1">Daftar induk ruang kelas yang dapat digunakan untuk pembelajaran.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input ref={fileRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={importExcel} data-testid="import-master-ruang-input" />
          <Button variant="outline" onClick={downloadTemplate} data-testid="template-master-ruang-btn"
            className="gap-2 border-sky-300 text-sky-700 hover:bg-sky-50">
            <FileDown className="h-4 w-4" /> Template
          </Button>
          <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={importing} data-testid="import-master-ruang-btn"
            className="gap-2 border-emerald-300 text-emerald-700 hover:bg-emerald-50">
            <Upload className="h-4 w-4" /> {importing ? "Mengimpor..." : "Import Ruang Kelas"}
          </Button>
          <Button variant="outline" onClick={() => setClearOpen(true)} data-testid="clear-master-ruang-btn"
            className="gap-2 border-red-300 text-red-700 hover:bg-red-50">
            <Trash2 className="h-4 w-4" /> Kosongkan
          </Button>
          <Button variant="outline" onClick={() => setClearJadwalOpen(true)} data-testid="clear-ruang-jadwal-btn"
            className="gap-2 border-amber-300 text-amber-700 hover:bg-amber-50">
            <Eraser className="h-4 w-4" /> Kosongkan Ruang Jadwal
          </Button>
          <Button onClick={openAdd} data-testid="add-master-ruang-btn" className="gap-2 bg-primary hover:bg-primary/90">
            <Plus className="h-4 w-4" /> Tambah Ruang Kelas
          </Button>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input data-testid="master-ruang-search" value={q} onChange={(e) => setQ(e.target.value)}
          placeholder="Cari nama ruangan..." className="pl-9 bg-card" />
      </div>

      <div className="border border-border rounded-md bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/60">
              <TableRow>
                <TableHead className="min-w-[300px]">Nama Ruangan</TableHead>
                <TableHead className="text-center">Kapasitas Kelas</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={3} className="text-center py-10 text-muted-foreground">Memuat data...</TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={3} className="text-center py-10 text-muted-foreground">Belum ada data.</TableCell></TableRow>
              ) : (
                rows.map((r) => (
                  <TableRow key={r.id} data-testid={`master-ruang-row-${r.id}`} className="hover:bg-muted/40">
                    <TableCell className="font-medium">{r.nama_ruangan}</TableCell>
                    <TableCell className="text-center font-semibold">{r.kapasitas} orang</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button size="icon" variant="ghost" data-testid={`edit-master-ruang-${r.id}`}
                          onClick={() => openEdit(r)} className="h-8 w-8 text-muted-foreground hover:text-primary">
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button size="icon" variant="ghost" data-testid={`delete-master-ruang-${r.id}`}
                          onClick={() => setToDelete(r)} className="h-8 w-8 text-muted-foreground hover:text-destructive">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
      <div className="text-sm text-muted-foreground">{rows.length} ruang kelas</div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">{editing ? "Ubah Ruang Kelas" : "Tambah Ruang Kelas"}</DialogTitle>
            <DialogDescription>Lengkapi nama ruangan dan kapasitas kelas.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-wider font-semibold">Nama Ruangan</Label>
              <Input data-testid="master-ruang-nama" value={form.nama_ruangan} onChange={(e) => set("nama_ruangan", e.target.value)} placeholder="mis. HSSE 201" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-wider font-semibold">Kapasitas Kelas</Label>
              <Input data-testid="master-ruang-kapasitas" type="number" min="0" value={form.kapasitas} onChange={(e) => set("kapasitas", e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
            <Button onClick={submit} disabled={saving} data-testid="master-ruang-save" className="bg-primary hover:bg-primary/90">
              {saving ? "Menyimpan..." : "Simpan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={clearOpen} onOpenChange={setClearOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Kosongkan semua ruang kelas?</AlertDialogTitle>
            <AlertDialogDescription>Seluruh data master ruang kelas akan dihapus permanen.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={clearAll} data-testid="confirm-clear-master-ruang" className="bg-destructive hover:bg-destructive/90">Kosongkan Semua</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={clearJadwalOpen} onOpenChange={setClearJadwalOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Kosongkan ruangan semua jadwal?</AlertDialogTitle>
            <AlertDialogDescription>Ruangan (termasuk ONLINE ZOOM) dan tanggal penggunaan ruangan pada seluruh jadwal pembelajaran akan dikosongkan. Setelah itu pilih ulang ruangan dari Master Ruang Kelas melalui Edit Jadwal.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={clearRuangJadwal} data-testid="confirm-clear-ruang-jadwal" className="bg-destructive hover:bg-destructive/90">Kosongkan</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus ruang kelas?</AlertDialogTitle>
            <AlertDialogDescription>"{toDelete?.nama_ruangan}" akan dihapus dari daftar induk.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} data-testid="confirm-delete-master-ruang" className="bg-destructive hover:bg-destructive/90">Hapus</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
