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
import { Plus, Search, Pencil, Trash2, BookMarked, Upload, FileDown } from "lucide-react";
import { toast } from "sonner";

const EMPTY = { kode_judul: "", nm_judul: "", total_jp: 0 };

export default function MasterJudul() {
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
      const { data } = await api.get("/master/judul", { params: q ? { q } : {} });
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
  const openEdit = (r) => { setEditing(r); setForm({ kode_judul: r.kode_judul, nm_judul: r.nm_judul, total_jp: r.total_jp }); setOpen(true); };

  const submit = async () => {
    if (!form.nm_judul.trim()) return toast.error("Judul pembelajaran wajib diisi");
    const payload = { ...form, total_jp: Number(form.total_jp) || 0 };
    setSaving(true);
    try {
      if (editing) await api.put(`/master/judul/${editing.id}`, payload);
      else await api.post("/master/judul", payload);
      toast.success(editing ? "Perubahan disimpan" : "Master judul ditambahkan");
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
      await api.delete(`/master/judul/${toDelete.id}`);
      toast.success("Data dihapus");
      setToDelete(null);
      load();
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail) || e.message);
    }
  };

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const fileRef = useRef(null);
  const [importing, setImporting] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const clearAll = async () => {
    try {
      const { data } = await api.post("/master/judul/clear");
      toast.success(`${data.deleted} judul dikosongkan`);
      setClearOpen(false);
      load();
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail) || "Gagal mengosongkan");
    }
  };
  const downloadTemplate = async () => {
    try {
      const res = await api.get("/master/judul/template", { responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement("a");
      a.href = url; a.download = "template_master_judul.xlsx";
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
      const { data } = await api.post("/master/judul/import", fd);
      toast.success(`${data.imported} judul pembelajaran berhasil diimpor`);
      load();
    } catch (err) {
      toast.error(formatApiErrorDetail(err.response?.data?.detail) || "Gagal mengimpor file");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="master-judul-page">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight flex items-center gap-2">
            <BookMarked className="h-7 w-7 text-primary" /> Master Judul Pembelajaran
          </h1>
          <p className="text-muted-foreground mt-1">Daftar induk judul pembelajaran beserta total durasi (JP).</p>
        </div>
        <div className="flex gap-2">
          <input ref={fileRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={importExcel} data-testid="import-master-judul-input" />
          <Button variant="outline" onClick={downloadTemplate} data-testid="template-master-judul-btn"
            className="gap-2 border-sky-300 text-sky-700 hover:bg-sky-50">
            <FileDown className="h-4 w-4" /> Template
          </Button>
          <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={importing} data-testid="import-master-judul-btn"
            className="gap-2 border-emerald-300 text-emerald-700 hover:bg-emerald-50">
            <Upload className="h-4 w-4" /> {importing ? "Mengimpor..." : "Import Excel"}
          </Button>
          <Button variant="outline" onClick={() => setClearOpen(true)} data-testid="clear-master-judul-btn"
            className="gap-2 border-red-300 text-red-700 hover:bg-red-50">
            <Trash2 className="h-4 w-4" /> Kosongkan
          </Button>
          <Button onClick={openAdd} data-testid="add-master-judul-btn" className="gap-2 bg-primary hover:bg-primary/90">
            <Plus className="h-4 w-4" /> Tambah Judul
          </Button>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input data-testid="master-judul-search" value={q} onChange={(e) => setQ(e.target.value)}
          placeholder="Cari kode atau judul..." className="pl-9 bg-card" />
      </div>

      <div className="border border-border rounded-md bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/60">
              <TableRow>
                <TableHead className="whitespace-nowrap">Kode Pembelajaran</TableHead>
                <TableHead className="min-w-[300px]">Judul Pembelajaran</TableHead>
                <TableHead className="text-center">Total Durasi (JP)</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={4} className="text-center py-10 text-muted-foreground">Memuat data...</TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={4} className="text-center py-10 text-muted-foreground">Belum ada data.</TableCell></TableRow>
              ) : (
                rows.map((r) => (
                  <TableRow key={r.id} data-testid={`master-judul-row-${r.id}`} className="hover:bg-muted/40">
                    <TableCell className="font-mono text-xs whitespace-nowrap">{r.kode_judul || "-"}</TableCell>
                    <TableCell className="font-medium">{r.nm_judul}</TableCell>
                    <TableCell className="text-center font-semibold">{r.total_jp} JP</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button size="icon" variant="ghost" data-testid={`edit-master-judul-${r.id}`}
                          onClick={() => openEdit(r)} className="h-8 w-8 text-muted-foreground hover:text-primary">
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button size="icon" variant="ghost" data-testid={`delete-master-judul-${r.id}`}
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
      <div className="text-sm text-muted-foreground">{rows.length} judul pembelajaran</div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display">{editing ? "Ubah Master Judul" : "Tambah Master Judul"}</DialogTitle>
            <DialogDescription>Lengkapi kode, judul, dan total durasi pembelajaran.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-wider font-semibold">Kode Pembelajaran</Label>
              <Input data-testid="master-judul-kode" value={form.kode_judul} onChange={(e) => set("kode_judul", e.target.value)} placeholder="B.1.xxx.xxx.x" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-wider font-semibold">Judul Pembelajaran</Label>
              <Input data-testid="master-judul-nama" value={form.nm_judul} onChange={(e) => set("nm_judul", e.target.value)} placeholder="mis. TEKNIK ASESMEN RISIKO" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-wider font-semibold">Total Durasi (JP)</Label>
              <Input data-testid="master-judul-jp" type="number" min="0" value={form.total_jp} onChange={(e) => set("total_jp", e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
            <Button onClick={submit} disabled={saving} data-testid="master-judul-save" className="bg-primary hover:bg-primary/90">
              {saving ? "Menyimpan..." : "Simpan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={clearOpen} onOpenChange={setClearOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Kosongkan semua master judul?</AlertDialogTitle>
            <AlertDialogDescription>Seluruh data master judul pembelajaran akan dihapus permanen. Data tidak akan terisi ulang otomatis.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={clearAll} data-testid="confirm-clear-master-judul" className="bg-destructive hover:bg-destructive/90">Kosongkan Semua</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus master judul?</AlertDialogTitle>
            <AlertDialogDescription>"{toDelete?.nm_judul}" akan dihapus dari daftar induk.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} data-testid="confirm-delete-master-judul" className="bg-destructive hover:bg-destructive/90">Hapus</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
