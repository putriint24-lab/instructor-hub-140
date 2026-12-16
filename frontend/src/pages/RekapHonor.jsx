import { useEffect, useState, useCallback } from "react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Wallet, Search, FileDown, Users, Banknote, X, Layers, Clock } from "lucide-react";
import { toast } from "sonner";
import { STATUS_BAYAR_OPTIONS, STATUS_BAYAR_COLOR, JENIS_COLOR, PERAN_OPTIONS, formatRupiah, formatTanggal } from "@/lib/constants";

function fmtDateTime(iso) {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  } catch {
    return iso;
  }
}

function SummaryCard({ icon: Icon, label, value, accent, testid }) {
  return (
    <div data-testid={testid} className="bg-card border border-border rounded-md p-5 flex items-center gap-4">
      <div className="h-11 w-11 rounded-md flex items-center justify-center" style={{ backgroundColor: `${accent}1a` }}>
        <Icon className="h-5 w-5" style={{ color: accent }} />
      </div>
      <div className="min-w-0">
        <div className="text-xs uppercase tracking-[0.15em] font-semibold text-muted-foreground">{label}</div>
        <div className="font-display text-2xl font-bold tabular-nums truncate">{value}</div>
      </div>
    </div>
  );
}

export default function RekapHonor() {
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [nama, setNama] = useState("");
  const [status, setStatus] = useState("all");
  const [peran, setPeran] = useState("all");
  const [data, setData] = useState({ items: [], total_instruktur: 0, total_bruto: 0, total_jp: 0 });
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  const buildParams = useCallback(() => {
    const p = {};
    if (start) p.start = start;
    if (end) p.end = end;
    if (nama.trim()) p.nama = nama.trim();
    if (status && status !== "all") p.status = status;
    if (peran !== "all") p.peran = peran;
    return p;
  }, [start, end, nama, status, peran]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/rekap/pembayaran-honor", { params: buildParams() });
      setData(data);
    } catch (e) {
      toast.error("Gagal memuat rekap pembayaran honor");
    } finally {
      setLoading(false);
    }
  }, [buildParams]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, []);

  const resetFilter = async () => {
    setStart(""); setEnd(""); setNama(""); setStatus("all"); setPeran("all");
    setLoading(true);
    try {
      const { data } = await api.get("/rekap/pembayaran-honor");
      setData(data);
    } catch (e) {
      toast.error("Gagal memuat rekap pembayaran honor");
    } finally {
      setLoading(false);
    }
  };

  const exportExcel = async () => {
    setExporting(true);
    try {
      const res = await api.get("/rekap/pembayaran-honor/export", { params: buildParams(), responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = `rekap_pembayaran_honor_${start || "all"}_sd_${end || "all"}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success("File Excel berhasil diunduh");
    } catch (e) {
      toast.error("Gagal mengekspor Excel");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="rekap-honor-page">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Rekap Pembayaran Honor</h1>
        <p className="text-muted-foreground mt-1">Rekapitulasi seluruh honor instruktur dari pembelajaran yang telah diproses.</p>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <SummaryCard testid="honor-total-instruktur" icon={Users} label="Baris Pembayaran" value={(data.total_instruktur || 0).toLocaleString("id-ID")} accent="#007AFF" />
        <SummaryCard testid="honor-total-jp" icon={Clock} label="Total JP Terproses" value={`${(data.total_jp || 0).toLocaleString("id-ID")} JP`} accent="#8B5CF6" />
        <SummaryCard testid="honor-total-bruto" icon={Banknote} label="Total Honor Bruto" value={formatRupiah(data.total_bruto)} accent="#14B8A6" />
      </div>

      {/* Total Honor per Jenis Pembelajaran */}
      <div className="bg-card border border-border rounded-md p-5" data-testid="honor-by-jenis">
        <div className="flex items-center gap-2 mb-4">
          <Layers className="h-4 w-4 text-primary" />
          <h2 className="font-display text-lg font-semibold">Total Honor per Jenis Pembelajaran</h2>
        </div>
        {(data.by_jenis || []).length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada data.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.by_jenis.map((j, i) => {
              const pct = data.total_bruto > 0 ? Math.round((j.total_bruto / data.total_bruto) * 100) : 0;
              return (
                <div key={i} data-testid={`honor-jenis-${i}`} className="border border-border rounded-md p-4 hover:border-primary/40 transition-colors">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <Badge variant="outline" className={JENIS_COLOR[j.jenis] || ""}>{j.jenis}</Badge>
                    <span className="text-xs text-muted-foreground">{j.count} instruktur · {pct}%</span>
                  </div>
                  <div className="font-display text-xl font-bold tabular-nums">{formatRupiah(j.total_bruto)}</div>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-muted overflow-hidden">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Filter */}
      <div className="bg-card border border-border rounded-md p-5">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-wider font-semibold">Periode Mulai</Label>
            <Input data-testid="honor-filter-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-wider font-semibold">Periode Selesai</Label>
            <Input data-testid="honor-filter-end" type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-wider font-semibold">Nama Instruktur</Label>
            <Input data-testid="honor-filter-nama" value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Cari nama..." />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-wider font-semibold">Status Pembayaran</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger data-testid="honor-filter-status"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Status</SelectItem>
                {STATUS_BAYAR_OPTIONS.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-wider font-semibold">Peran</Label>
            <Select value={peran} onValueChange={setPeran}>
              <SelectTrigger data-testid="honor-filter-peran"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Peran</SelectItem>
                {[...PERAN_OPTIONS, "Belum diisi"].map((o) => <SelectItem key={o} value={o} data-testid={`honor-filter-peran-${o}`}>{o}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 mt-4">
          <Button onClick={load} disabled={loading} data-testid="honor-apply-filter" className="gap-2 bg-primary hover:bg-primary/90">
            <Search className="h-4 w-4" /> {loading ? "Memuat..." : "Terapkan Filter"}
          </Button>
          <Button onClick={resetFilter} variant="outline" data-testid="honor-reset-filter" className="gap-2">
            <X className="h-4 w-4" /> Reset
          </Button>
          <Button onClick={exportExcel} disabled={exporting} data-testid="honor-export" variant="outline"
            className="gap-2 border-emerald-300 text-emerald-700 hover:bg-emerald-50 ml-auto">
            <FileDown className="h-4 w-4" /> {exporting ? "Mengekspor..." : "Export Excel"}
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-card border border-border rounded-md overflow-hidden">
        <div className="flex items-center gap-2 px-5 py-4 border-b border-border">
          <Wallet className="h-4 w-4 text-primary" />
          <h2 className="font-display text-lg font-semibold">Daftar Pembayaran Honor ({data.items.length})</h2>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/60">
              <TableRow>
                <TableHead className="whitespace-nowrap">Kode</TableHead>
                <TableHead className="min-w-[220px]">Judul Pembelajaran</TableHead>
                <TableHead className="whitespace-nowrap">Jenis Pembelajaran</TableHead>
                <TableHead className="whitespace-nowrap">Periode Pembelajaran</TableHead>
                <TableHead className="min-w-[160px]">Nama Instruktur</TableHead>
                <TableHead className="text-center whitespace-nowrap">Durasi (JP)</TableHead>
                <TableHead className="whitespace-nowrap">Periode Mengajar</TableHead>
                <TableHead className="text-right whitespace-nowrap">Jumlah Honor</TableHead>
                <TableHead className="whitespace-nowrap">Kode Transaksi</TableHead>
                <TableHead className="whitespace-nowrap">Tgl Diproses</TableHead>
                <TableHead className="whitespace-nowrap">Status Bayar</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.length === 0 ? (
                <TableRow><TableCell colSpan={11} className="text-center py-10 text-muted-foreground">Belum ada data pembayaran honor.</TableCell></TableRow>
              ) : (
                data.items.map((r, i) => (
                  <TableRow key={i} data-testid={`honor-row-${i}`} className="hover:bg-muted/40">
                    <TableCell className="font-mono text-sm whitespace-nowrap">{r.kode_judul || "-"}</TableCell>
                    <TableCell className="font-medium">{r.nm_judul}</TableCell>
                    <TableCell className="whitespace-nowrap">{r.jenis_diklat ? <Badge variant="outline" className={JENIS_COLOR[r.jenis_diklat] || ""}>{r.jenis_diklat}</Badge> : <span className="text-muted-foreground text-xs">-</span>}</TableCell>
                    <TableCell className="whitespace-nowrap text-sm">{formatTanggal(r.tgl_mulai)} → {formatTanggal(r.tgl_selesai)}</TableCell>
                    <TableCell className="font-medium">{r.nama_instruktur}<div data-testid={`rekap-nip-${i}`} className="text-xs font-normal text-muted-foreground font-mono">NIP: {r.nip_instruktur || "-"}</div><div data-testid={`rekap-peran-${i}`} className="text-xs font-normal text-muted-foreground">Peran: {r.peran || "-"}</div></TableCell>
                    <TableCell className="text-center tabular-nums">{r.jam_mengajar}</TableCell>
                    <TableCell className="whitespace-nowrap text-sm">{(r.tgl_mulai_mengajar || r.tgl_selesai_mengajar) ? <>{formatTanggal(r.tgl_mulai_mengajar)} → {formatTanggal(r.tgl_selesai_mengajar)}</> : <span className="text-muted-foreground text-xs">-</span>}</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums whitespace-nowrap">{formatRupiah(r.nilai_bruto)}</TableCell>
                    <TableCell className="font-mono text-sm whitespace-nowrap">{r.kode_transaksi || "-"}</TableCell>
                    <TableCell className="text-sm whitespace-nowrap">{fmtDateTime(r.honor_processed_at)}</TableCell>
                    <TableCell><Badge variant="outline" className={STATUS_BAYAR_COLOR[r.status_bayar] || ""}>{r.status_bayar}</Badge></TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
