import { useEffect, useState, useCallback } from "react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Plus, Search, Pencil, Trash2, FileDown, ArrowRight } from "lucide-react";
import { RescheduleFormDialog } from "@/components/RescheduleFormDialog";
import { formatTanggal } from "@/lib/constants";
import { toast } from "sonner";

const YEARS = Array.from({ length: 6 }, (_, i) => String(new Date().getFullYear() - 3 + i));

export default function Reschedule() {
  const [rows, setRows] = useState([]);
  const [trainings, setTrainings] = useState([]);
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);

  const load = useCallback(() => {
    api.get("/reschedule", { params: { year: year === "ALL" ? undefined : year, q: q || undefined } }).then((r) => setRows(r.data));
  }, [year, q]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { api.get("/trainings").then((r) => setTrainings(r.data || [])); }, []);

  const exportExcel = async () => {
    try {
      const res = await api.get("/reschedule/export", { params: { year: year === "ALL" ? undefined : year }, responseType: "blob" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(res.data);
      a.download = `rekap_peserta_reschedule${year === "ALL" ? "" : "_" + year}.xlsx`;
      a.click();
    } catch {
      toast.error("Gagal mengekspor rekap reschedule");
    }
  };
  const remove = async () => {
    try {
      await api.delete(`/reschedule/${toDelete.id}`);
      toast.success("Data reschedule dihapus");
    } catch {
      toast.error("Gagal menghapus data reschedule");
    }
    setToDelete(null);
    load();
  };

  return (
    <div className="space-y-6" data-testid="reschedule-page">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Rekap Peserta Reschedule</h1>
          <p className="text-sm text-muted-foreground mt-1">Daftar peserta yang meminta perpindahan jadwal pembelajaran.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={exportExcel} data-testid="rs-export-btn" className="gap-2"><FileDown className="h-4 w-4" /> Export Excel</Button>
          <Button onClick={() => { setEditing(null); setOpen(true); }} data-testid="rs-add-btn" className="gap-2"><Plus className="h-4 w-4" /> Tambah Peserta</Button>
        </div>
      </div>
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input data-testid="rs-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari NIP, nama, judul, atau unit..." className="pl-9 bg-card" />
        </div>
        <Select value={year} onValueChange={setYear}>
          <SelectTrigger className="md:w-40 bg-card" data-testid="rs-year"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Semua Tahun</SelectItem>
            {YEARS.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="bg-card border border-border rounded-md overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">No</TableHead>
              <TableHead>Peserta</TableHead>
              <TableHead>Judul Pembelajaran</TableHead>
              <TableHead className="whitespace-nowrap">Jadwal Semula</TableHead>
              <TableHead></TableHead>
              <TableHead className="whitespace-nowrap">Jadwal Terbaru</TableHead>
              <TableHead>Alasan</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow><TableCell colSpan={8} className="text-center py-10 text-muted-foreground" data-testid="rs-empty">Belum ada data reschedule.</TableCell></TableRow>
            )}
            {rows.map((r, i) => (
              <TableRow key={r.id} data-testid={`rs-row-${r.id}`}>
                <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                <TableCell>
                  <div className="font-medium">{r.nama_peserta}</div>
                  <div className="text-xs font-mono text-muted-foreground">NIP: {r.nip}</div>
                  {r.unit_asal && <div className="text-xs text-muted-foreground">{r.unit_asal}</div>}
                </TableCell>
                <TableCell className="text-sm">{r.nm_judul}</TableCell>
                <TableCell className="whitespace-nowrap text-sm text-rose-700">{formatTanggal(r.semula_mulai)} – {formatTanggal(r.semula_selesai)}</TableCell>
                <TableCell><ArrowRight className="h-4 w-4 text-muted-foreground" /></TableCell>
                <TableCell className="whitespace-nowrap text-sm text-emerald-700 font-medium">{formatTanggal(r.baru_mulai)} – {formatTanggal(r.baru_selesai)}</TableCell>
                <TableCell className="text-sm text-muted-foreground max-w-[260px]">{r.alasan || "-"}</TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  <Button size="icon" variant="ghost" data-testid={`rs-edit-${r.id}`} onClick={() => { setEditing(r); setOpen(true); }}><Pencil className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" data-testid={`rs-delete-${r.id}`} onClick={() => setToDelete(r)} className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="text-sm text-muted-foreground" data-testid="rs-count">{rows.length} peserta reschedule</div>
      <RescheduleFormDialog open={open} onOpenChange={setOpen} editing={editing} trainings={trainings} onSaved={load} />
      <AlertDialog open={!!toDelete} onOpenChange={(o) => { if (!o) setToDelete(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus data reschedule?</AlertDialogTitle>
            <AlertDialogDescription>{toDelete?.nama_peserta} — {toDelete?.nm_judul}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction data-testid="rs-confirm-delete" onClick={remove} className="bg-destructive hover:bg-destructive/90">Hapus</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
