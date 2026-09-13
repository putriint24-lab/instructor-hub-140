import { useEffect, useState, useCallback, useRef } from "react";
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
import { Plus, Search, Pencil, Trash2, Users, Phone, IdCard, History, AlertTriangle, Upload, FileDown } from "lucide-react";
import { toast } from "sonner";
import TrainingFormDialog from "@/components/TrainingFormDialog";
import {
  JENIS_OPTIONS, STATUS_OPTIONS, HONOR_STATUS_OPTIONS, JENIS_COLOR, STATUS_COLOR, HONOR_COLOR, formatTanggal,
} from "@/lib/constants";

const isOverdue = (r) => r.status === "Selesai" && (r.honor_status || "Belum Diproses") !== "Lunas";

function fmtDateTime(iso) {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  } catch {
    return iso;
  }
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

export default function Jadwal() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [jenis, setJenis] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [honor, setHonor] = useState("ALL");
  const [q, setQ] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [honorChange, setHonorChange] = useState(null); // { row, value }
  const [catatan, setCatatan] = useState("");
  const [savingHonor, setSavingHonor] = useState(false);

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
      toast.success(`${data.imported} jadwal pembelajaran berhasil diimpor`);
      load();
    } catch (err) {
      toast.error(formatApiErrorDetail(err.response?.data?.detail) || "Gagal mengimpor file");
    } finally {
      setImporting(false);
    }
  };

  const updateHonor = async () => {
    if (!honorChange) return;
    const { row, value } = honorChange;
    setSavingHonor(true);
    try {
      await api.patch(`/trainings/${row.id}/honor`, { honor_status: value, catatan });
      setRows((rs) => rs.map((r) => (r.id === row.id ? { ...r, honor_status: value } : r)));
      toast.success(`Status honor: ${value}`);
      setHonorChange(null);
      setCatatan("");
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail) || e.message);
    } finally {
      setSavingHonor(false);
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

  return (
    <div className="space-y-6" data-testid="jadwal-page">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Jadwal Pembelajaran</h1>
          <p className="text-muted-foreground mt-1">Kelola judul pembelajaran, jadwal, dan instruktur pengampu.</p>
        </div>
        <div className="flex flex-wrap gap-2">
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
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3">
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
            {STATUS_OPTIONS.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={honor} onValueChange={setHonor}>
          <SelectTrigger className="md:w-48 bg-card" data-testid="filter-honor"><SelectValue placeholder="Honor" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Semua Honor</SelectItem>
            <SelectItem value="PENDING">Belum Selesai</SelectItem>
            {HONOR_STATUS_OPTIONS.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="border border-border rounded-md bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/60 sticky top-0">
              <TableRow>
                <TableHead className="whitespace-nowrap">Kode</TableHead>
                <TableHead className="min-w-[240px]">Nama Judul</TableHead>
                <TableHead>Jenis</TableHead>
                <TableHead>Metode</TableHead>
                <TableHead className="whitespace-nowrap">Jadwal</TableHead>
                <TableHead className="text-center">Angk.</TableHead>
                <TableHead className="text-center">Peserta</TableHead>
                <TableHead>Ruang</TableHead>
                <TableHead className="text-center">JP</TableHead>
                <TableHead className="text-center">Instruktur</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Honor</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={13} className="text-center py-10 text-muted-foreground">Memuat data...</TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={13} className="text-center py-10 text-muted-foreground">Tidak ada data. Tambahkan judul pembelajaran.</TableCell></TableRow>
              ) : (
                rows.map((r) => (
                  <TableRow key={r.id} data-testid={`training-row-${r.id}`}
                    className={`hover:bg-muted/40 ${isOverdue(r) ? "bg-red-50/60" : ""}`}>
                    <TableCell className="font-mono text-xs whitespace-nowrap">{r.kode_judul}</TableCell>
                    <TableCell className="font-medium">{r.nm_judul}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={JENIS_COLOR[r.jenis_diklat] || ""}>{r.jenis_diklat}</Badge>
                    </TableCell>
                    <TableCell><span className="font-mono text-xs">{r.metode}</span></TableCell>
                    <TableCell className="whitespace-nowrap text-sm">
                      {formatTanggal(r.tgl_mulai)}<span className="text-muted-foreground"> → </span>{formatTanggal(r.tgl_selesai)}
                    </TableCell>
                    <TableCell className="text-center">{r.angkatan}</TableCell>
                    <TableCell className="text-center">{r.jumlah_peserta}</TableCell>
                    <TableCell className="text-sm whitespace-nowrap">{r.ruang}</TableCell>
                    <TableCell className="text-center font-semibold">{r.jp}</TableCell>
                    <TableCell className="text-center">
                      {(r.instruktur?.length || 0) > 0 ? (
                        <Popover>
                          <PopoverTrigger asChild>
                            <button data-testid={`view-instructors-${r.id}`}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-secondary text-secondary-foreground text-xs font-semibold hover:bg-secondary/70 transition-colors">
                              <Users className="h-3.5 w-3.5" /> {r.instruktur.length}
                            </button>
                          </PopoverTrigger>
                          <PopoverContent className="w-80 p-0" align="end">
                            <div className="px-3 py-2 border-b border-border bg-muted/50 font-display font-semibold text-sm">
                              Instruktur ({r.instruktur.length})
                            </div>
                            <div className="max-h-64 overflow-y-auto divide-y divide-border">
                              {r.instruktur.map((it, i) => (
                                <div key={i} className="px-3 py-2 text-sm">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-medium">{it.nama}</span>
                                    <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">
                                      {it.jam_mengajar} jam
                                    </Badge>
                                  </div>
                                  <div className="flex flex-wrap gap-3 text-xs text-muted-foreground mt-0.5">
                                    {it.nip && <span className="inline-flex items-center gap-1"><IdCard className="h-3 w-3" />{it.nip}</span>}
                                    {it.no_hp && <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" />{it.no_hp}</span>}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </PopoverContent>
                        </Popover>
                      ) : <span className="text-muted-foreground text-xs">—</span>}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={STATUS_COLOR[r.status] || ""}>{r.status}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Select value={r.honor_status || "Belum Diproses"} onValueChange={(v) => { if (v !== (r.honor_status || "Belum Diproses")) { setCatatan(""); setHonorChange({ row: r, value: v }); } }}>
                          <SelectTrigger data-testid={`honor-select-${r.id}`} className={`h-8 w-[150px] text-xs font-medium border ${HONOR_COLOR[r.honor_status || "Belum Diproses"] || ""}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {HONOR_STATUS_OPTIONS.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                          </SelectContent>
                        </Select>
                        {isOverdue(r) && (
                          <span data-testid={`overdue-flag-${r.id}`} title="Kelas selesai, honor belum diproses"
                            className="inline-flex items-center gap-0.5 px-1.5 h-6 rounded bg-red-100 text-red-700 border border-red-300 text-[10px] font-bold whitespace-nowrap">
                            <AlertTriangle className="h-3 w-3" /> Tenggat
                          </span>
                        )}
                        <HonorHistory row={r} />
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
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
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="text-sm text-muted-foreground">{rows.length} judul pembelajaran</div>

      <TrainingFormDialog open={dialogOpen} onOpenChange={setDialogOpen} editing={editing} onSaved={load} />

      <Dialog open={!!honorChange} onOpenChange={(o) => { if (!o) { setHonorChange(null); setCatatan(""); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Ubah Status Honor</DialogTitle>
            <DialogDescription>
              {honorChange && (
                <>Ubah menjadi <span className="font-semibold text-foreground">{honorChange.value}</span> untuk "{honorChange.row.nm_judul}".</>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="catatan-honor" className="text-xs uppercase tracking-wider font-semibold">
              Catatan (alasan / no. bukti bayar)
            </Label>
            <Textarea id="catatan-honor" data-testid="honor-catatan-input" value={catatan}
              onChange={(e) => setCatatan(e.target.value)} rows={3}
              placeholder="mis. Bukti bayar BG-2026-0142 / menunggu verifikasi keuangan" />
            <p className="text-xs text-muted-foreground">Opsional, akan tersimpan di riwayat honor.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setHonorChange(null); setCatatan(""); }} data-testid="honor-cancel-btn">Batal</Button>
            <Button onClick={updateHonor} disabled={savingHonor} data-testid="honor-confirm-btn" className="bg-primary hover:bg-primary/90">
              {savingHonor ? "Menyimpan..." : "Simpan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
