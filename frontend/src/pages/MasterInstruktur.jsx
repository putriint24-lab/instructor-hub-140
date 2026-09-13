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
import { Plus, Search, Pencil, Trash2, Contact, Upload, FileDown } from "lucide-react";
import { toast } from "sonner";

const EMPTY = { nama: "", nip: "", grade: "", no_hp: "", no_ktp: "", nama_bank: "", no_rekening: "", npwp: "" };

const FIELDS = [
  { k: "nama", label: "Nama", required: true },
  { k: "nip", label: "NIP" },
  { k: "grade", label: "Grade" },
  { k: "no_hp", label: "No. HP" },
  { k: "no_ktp", label: "No. KTP" },
  { k: "nama_bank", label: "Nama Bank" },
  { k: "no_rekening", label: "No. Rekening Bank" },
  { k: "npwp", label: "NPWP" },
];

export default function MasterInstruktur() {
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
      const { data } = await api.get("/master/instruktur", { params: q ? { q } : {} });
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
  const openEdit = (r) => { setEditing(r); setForm({ ...EMPTY, ...r }); setOpen(true); };

  const submit = async () => {
    if (!form.nama.trim()) return toast.error("Nama instruktur wajib diisi");
    const payload = FIELDS.reduce((a, f) => ({ ...a, [f.k]: form[f.k] || "" }), {});
    setSaving(true);
    try {
      if (editing) await api.put(`/master/instruktur/${editing.id}`, payload);
      else await api.post("/master/instruktur", payload);
      toast.success(editing ? "Perubahan disimpan" : "Biodata instruktur ditambahkan");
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
      await api.delete(`/master/instruktur/${toDelete.id}`);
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
      const { data } = await api.post("/master/instruktur/clear");
      toast.success(`${data.deleted} instruktur dikosongkan`);
      setClearOpen(false);
      load();
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail) || "Gagal mengosongkan");
    }
  };
  const downloadTemplate = async () => {
    try {
      const res = await api.get("/master/instruktur/template", { responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement("a");
      a.href = url; a.download = "template_master_instruktur.xlsx";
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
      const { data } = await api.post("/master/instruktur/import", fd);
      toast.success(`${data.imported} instruktur berhasil diimpor`);
      load();
    } catch (err) {
      toast.error(formatApiErrorDetail(err.response?.data?.detail) || "Gagal mengimpor file");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="master-instruktur-page">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight flex items-center gap-2">
            <Contact className="h-7 w-7 text-primary" /> Master Biodata Instruktur
          </h1>
          <p className="text-muted-foreground mt-1">Daftar induk biodata instruktur beserta data bank & pajak.</p>
        </div>
        <div className="flex gap-2">
          <input ref={fileRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={importExcel} data-testid="import-master-instruktur-input" />
          <Button variant="outline" onClick={downloadTemplate} data-testid="template-master-instruktur-btn"
            className="gap-2 border-sky-300 text-sky-700 hover:bg-sky-50">
            <FileDown className="h-4 w-4" /> Template
          </Button>
          <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={importing} data-testid="import-master-instruktur-btn"
            className="gap-2 border-emerald-300 text-emerald-700 hover:bg-emerald-50">
            <Upload className="h-4 w-4" /> {importing ? "Mengimpor..." : "Import Excel"}
          </Button>
          <Button variant="outline" onClick={() => setClearOpen(true)} data-testid="clear-master-instruktur-btn"
            className="gap-2 border-red-300 text-red-700 hover:bg-red-50">
            <Trash2 className="h-4 w-4" /> Kosongkan
          </Button>
          <Button onClick={openAdd} data-testid="add-master-instruktur-btn" className="gap-2 bg-primary hover:bg-primary/90">
            <Plus className="h-4 w-4" /> Tambah Instruktur
          </Button>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input data-testid="master-instruktur-search" value={q} onChange={(e) => setQ(e.target.value)}
          placeholder="Cari nama atau NIP..." className="pl-9 bg-card" />
      </div>

      <div className="border border-border rounded-md bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/60">
              <TableRow>
                <TableHead className="min-w-[180px]">Nama</TableHead>
                <TableHead>NIP</TableHead>
                <TableHead>Grade</TableHead>
                <TableHead>No. HP</TableHead>
                <TableHead>No. KTP</TableHead>
                <TableHead>Nama Bank</TableHead>
                <TableHead>No. Rekening</TableHead>
                <TableHead>NPWP</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={9} className="text-center py-10 text-muted-foreground">Memuat data...</TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={9} className="text-center py-10 text-muted-foreground">Belum ada data.</TableCell></TableRow>
              ) : (
                rows.map((r) => (
                  <TableRow key={r.id} data-testid={`master-instruktur-row-${r.id}`} className="hover:bg-muted/40">
                    <TableCell className="font-medium">{r.nama}</TableCell>
                    <TableCell className="font-mono text-xs">{r.nip || "-"}</TableCell>
                    <TableCell>{r.grade || "-"}</TableCell>
                    <TableCell className="whitespace-nowrap">{r.no_hp || "-"}</TableCell>
                    <TableCell className="font-mono text-xs">{r.no_ktp || "-"}</TableCell>
                    <TableCell>{r.nama_bank || "-"}</TableCell>
                    <TableCell className="font-mono text-xs">{r.no_rekening || "-"}</TableCell>
                    <TableCell className="font-mono text-xs">{r.npwp || "-"}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button size="icon" variant="ghost" data-testid={`edit-master-instruktur-${r.id}`}
                          onClick={() => openEdit(r)} className="h-8 w-8 text-muted-foreground hover:text-primary">
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button size="icon" variant="ghost" data-testid={`delete-master-instruktur-${r.id}`}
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
      <div className="text-sm text-muted-foreground">{rows.length} instruktur</div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display">{editing ? "Ubah Biodata Instruktur" : "Tambah Biodata Instruktur"}</DialogTitle>
            <DialogDescription>Lengkapi data instruktur, bank, dan NPWP.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {FIELDS.map((f) => (
              <div key={f.k} className={`space-y-1.5 ${f.k === "nama" ? "sm:col-span-2" : ""}`}>
                <Label className="text-xs uppercase tracking-wider font-semibold">
                  {f.label}{f.required && " *"}
                </Label>
                <Input data-testid={`master-instruktur-${f.k}`} value={form[f.k]}
                  onChange={(e) => set(f.k, e.target.value)} placeholder={f.label} />
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
            <Button onClick={submit} disabled={saving} data-testid="master-instruktur-save" className="bg-primary hover:bg-primary/90">
              {saving ? "Menyimpan..." : "Simpan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={clearOpen} onOpenChange={setClearOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Kosongkan semua master instruktur?</AlertDialogTitle>
            <AlertDialogDescription>Seluruh data biodata instruktur akan dihapus permanen. Data tidak akan terisi ulang otomatis.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={clearAll} data-testid="confirm-clear-master-instruktur" className="bg-destructive hover:bg-destructive/90">Kosongkan Semua</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus biodata instruktur?</AlertDialogTitle>
            <AlertDialogDescription>"{toDelete?.nama}" akan dihapus dari daftar induk.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} data-testid="confirm-delete-master-instruktur" className="bg-destructive hover:bg-destructive/90">Hapus</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
