import { useEffect, useState, useCallback, useMemo } from "react";
import api, { formatApiErrorDetail } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Plus, Search, Pencil, Hash } from "lucide-react";
import { toast } from "sonner";
import { CC_GROUPS } from "@/components/BidangSelect";
import { GlAccountSection } from "@/components/GlAccountSection";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const EMPTY = { kode: "", nama: "", grup: "Bidang PMP", aktif: true };
const errMsg = (e) => formatApiErrorDetail(e.response?.data?.detail) || e.message;

function CostCenterDialog({ open, setOpen, editing, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (open) setForm(editing ? { kode: editing.kode, nama: editing.nama, grup: editing.grup, aktif: editing.aktif } : EMPTY);
  }, [open, editing]);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const submit = async () => {
    if (!form.kode.trim() || !form.nama.trim()) return toast.error("Kode dan nama wajib diisi");
    setSaving(true);
    try {
      if (editing) await api.put(`/master/cost-center/${editing.id}`, form);
      else await api.post("/master/cost-center", form);
      toast.success(editing ? "Perubahan disimpan" : "Kode Cost Center ditambahkan");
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
          <DialogTitle className="font-display">{editing ? "Ubah Kode Cost Center" : "Tambah Kode Cost Center"}</DialogTitle>
          <DialogDescription>Kode ini akan muncul di dropdown Kode Cost Center pada form jadwal.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-wider font-semibold">Kelompok</Label>
            <Select value={form.grup} onValueChange={(v) => set("grup", v)} disabled={!!editing}>
              <SelectTrigger data-testid="cc-form-grup"><SelectValue /></SelectTrigger>
              <SelectContent>
                {CC_GROUPS.map((g) => <SelectItem key={g} value={g} data-testid={`cc-form-grup-${g}`}>{g === "IKP-KKJ" ? "IKP-KKJ (semua bidang)" : g}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-wider font-semibold">Kode Cost Center</Label>
            <Input data-testid="cc-form-kode" value={form.kode} onChange={(e) => set("kode", e.target.value)} disabled={!!editing}
              placeholder="mis. 82200151" className="font-mono" />
            {editing && <p className="text-xs text-muted-foreground">Kode dan kelompok tidak bisa diubah agar jadwal yang sudah memakainya tetap cocok. Nonaktifkan lalu tambah kode baru bila perlu.</p>}
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-wider font-semibold">Nama Cost Center</Label>
            <Input data-testid="cc-form-nama" value={form.nama} onChange={(e) => set("nama", e.target.value)} placeholder="mis. Man Acd Transm" />
          </div>
          <label className="flex items-center gap-3 text-sm cursor-pointer">
            <Switch checked={form.aktif} onCheckedChange={(v) => set("aktif", v)} data-testid="cc-form-aktif" />
            {form.aktif ? "Aktif, bisa dipilih di form jadwal" : "Nonaktif, tampil tapi tidak bisa dipilih"}
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
          <Button onClick={submit} disabled={saving} data-testid="cc-form-save">{saving ? "Menyimpan..." : "Simpan"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function MasterCostCenter() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [grup, setGrup] = useState("all");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/master/cost-center");
      setRows(data);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const toggle = async (r) => {
    try {
      await api.put(`/master/cost-center/${r.id}`, { kode: r.kode, nama: r.nama, grup: r.grup, aktif: !r.aktif });
      toast.success(`${r.kode} ${r.aktif ? "dinonaktifkan" : "diaktifkan"}`);
      load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return rows.filter((r) => (grup === "all" || r.grup === grup) && (!s || r.kode.toLowerCase().includes(s) || r.nama.toLowerCase().includes(s)));
  }, [rows, q, grup]);

  return (
    <div className="space-y-6" data-testid="master-cost-center-page">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight flex items-center gap-2">
            <Hash className="h-7 w-7 text-primary" /> Master Kode Cost Center & GL Account
          </h1>
          <p className="text-muted-foreground mt-1">Kelola kode Cost Center per Sumber Anggaran / IKP-KKJ dan kode GL Account.</p>
        </div>
      </div>

      <Tabs defaultValue="cc">
        <TabsList>
          <TabsTrigger value="cc" data-testid="tab-cost-center">Kode Cost Center</TabsTrigger>
          <TabsTrigger value="gl" data-testid="tab-gl-account">Kode GL Account</TabsTrigger>
        </TabsList>
        <TabsContent value="gl" className="mt-4"><GlAccountSection /></TabsContent>
        <TabsContent value="cc" className="mt-4 space-y-6">
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative w-full sm:max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input data-testid="cost-center-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari kode atau nama..." className="pl-9 bg-card" />
        </div>
        <Select value={grup} onValueChange={setGrup}>
          <SelectTrigger className="w-full sm:w-60 bg-card" data-testid="cost-center-filter-grup"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Kelompok</SelectItem>
            {CC_GROUPS.map((g) => <SelectItem key={g} value={g} data-testid={`cost-center-filter-grup-${g}`}>{g}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button onClick={() => { setEditing(null); setOpen(true); }} data-testid="add-cost-center-btn" className="gap-2 sm:ml-auto">
          <Plus className="h-4 w-4" /> Tambah Kode
        </Button>
      </div>

      <div className="border border-border rounded-md bg-card overflow-x-auto">
        <Table>
          <TableHeader className="bg-muted/60">
            <TableRow>
              <TableHead>Kelompok</TableHead>
              <TableHead>Kode</TableHead>
              <TableHead className="min-w-[260px]">Nama Cost Center</TableHead>
              <TableHead className="text-center">Aktif</TableHead>
              <TableHead className="text-right">Ubah</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={5} className="text-center py-10 text-muted-foreground">Memuat data...</TableCell></TableRow>
            ) : shown.length === 0 ? (
              <TableRow><TableCell colSpan={5} className="text-center py-10 text-muted-foreground">Tidak ada kode yang cocok.</TableCell></TableRow>
            ) : shown.map((r) => (
              <TableRow key={r.id} data-testid={`cost-center-row-${r.kode}`} className={r.aktif ? "" : "opacity-60"}>
                <TableCell><Badge variant="outline" className="font-normal">{r.grup}</Badge></TableCell>
                <TableCell className="font-mono text-sm">{r.kode}</TableCell>
                <TableCell>{r.nama}{!r.aktif && <span className="ml-2 text-xs text-muted-foreground">· nonaktif</span>}</TableCell>
                <TableCell className="text-center">
                  <Switch checked={r.aktif} onCheckedChange={() => toggle(r)} data-testid={`cost-center-aktif-${r.kode}`} />
                </TableCell>
                <TableCell className="text-right">
                  <Button size="icon" variant="ghost" onClick={() => { setEditing(r); setOpen(true); }} data-testid={`edit-cost-center-${r.kode}`}
                    className="h-8 w-8 text-muted-foreground hover:text-primary">
                    <Pencil className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="text-sm text-muted-foreground" data-testid="cost-center-count">{shown.length} dari {rows.length} kode</div>
        </TabsContent>
      </Tabs>

      <CostCenterDialog open={open} setOpen={setOpen} editing={editing} onSaved={load} />
    </div>
  );
}
