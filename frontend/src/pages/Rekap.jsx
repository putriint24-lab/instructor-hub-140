import { useState } from "react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { CalendarRange, DoorOpen, BookOpen, Users, Clock, Search, FileDown } from "lucide-react";
import { toast } from "sonner";
import { JENIS_COLOR, STATUS_COLOR, formatTanggal } from "@/lib/constants";

const YEAR = new Date().getFullYear();


function firstDayOfMonth() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
}
function lastDayOfMonth() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().slice(0, 10);
}

function SummaryCard({ icon: Icon, label, value, accent, testid }) {
  return (
    <div data-testid={testid} className="bg-card border border-border rounded-md p-5 flex items-center gap-4">
      <div className="h-11 w-11 rounded-md flex items-center justify-center" style={{ backgroundColor: `${accent}1a` }}>
        <Icon className="h-5 w-5" style={{ color: accent }} />
      </div>
      <div>
        <div className="text-xs uppercase tracking-[0.15em] font-semibold text-muted-foreground">{label}</div>
        <div className="font-display text-2xl font-bold tabular-nums">{value?.toLocaleString("id-ID")}</div>
      </div>
    </div>
  );
}

export default function Rekap() {
  const [start, setStart] = useState(firstDayOfMonth());
  const [end, setEnd] = useState(lastDayOfMonth());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  const exportExcel = async () => {
    if (!start || !end) return toast.error("Pilih tanggal mulai dan selesai");
    if (start > end) return toast.error("Tanggal mulai tidak boleh melebihi tanggal selesai");
    setExporting(true);
    try {
      const res = await api.get("/rekap/periode/export", { params: { start, end }, responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = `rekap_diklat_${start}_sd_${end}.xlsx`;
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

  const run = async () => {
    if (!start || !end) return toast.error("Pilih tanggal mulai dan selesai");
    if (start > end) return toast.error("Tanggal mulai tidak boleh melebihi tanggal selesai");
    setLoading(true);
    try {
      const { data } = await api.get("/rekap/periode", { params: { start, end } });
      setData(data);
    } catch (e) {
      toast.error("Gagal memuat rekap");
    } finally {
      setLoading(false);
    }
  };

  const preset = (s, e) => { setStart(s); setEnd(e); };

  return (
    <div className="space-y-6" data-testid="rekap-page">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Rekap Periode</h1>
        <p className="text-muted-foreground mt-1">Pilih rentang tanggal untuk melihat jumlah kelas dan ruang yang terpakai.</p>
      </div>

      {/* Filter periode */}
      <div className="bg-card border border-border rounded-md p-5">
        <div className="flex flex-col md:flex-row md:items-end gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-wider font-semibold">Tanggal Mulai</Label>
            <Input data-testid="rekap-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} className="md:w-48" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-wider font-semibold">Tanggal Selesai</Label>
            <Input data-testid="rekap-end" type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="md:w-48" />
          </div>
          <Button onClick={run} disabled={loading} data-testid="rekap-run" className="gap-2 bg-primary hover:bg-primary/90">
            <Search className="h-4 w-4" /> {loading ? "Memuat..." : "Tampilkan Rekap"}
          </Button>
          <Button onClick={exportExcel} disabled={exporting} data-testid="rekap-export" variant="outline"
            className="gap-2 border-emerald-300 text-emerald-700 hover:bg-emerald-50">
            <FileDown className="h-4 w-4" /> {exporting ? "Mengekspor..." : "Export Excel"}
          </Button>
        </div>
        <div className="flex flex-wrap gap-2 mt-4">
          <span className="text-xs text-muted-foreground self-center mr-1">Preset:</span>
          <Button size="sm" variant="outline" data-testid="preset-month" onClick={() => preset(firstDayOfMonth(), lastDayOfMonth())}>Bulan Ini</Button>
          <Button size="sm" variant="outline" data-testid="preset-q1" onClick={() => preset(`${YEAR}-01-01`, `${YEAR}-03-31`)}>Triwulan 1</Button>
          <Button size="sm" variant="outline" data-testid="preset-q2" onClick={() => preset(`${YEAR}-04-01`, `${YEAR}-06-30`)}>Triwulan 2</Button>
          <Button size="sm" variant="outline" data-testid="preset-q3" onClick={() => preset(`${YEAR}-07-01`, `${YEAR}-09-30`)}>Triwulan 3</Button>
          <Button size="sm" variant="outline" data-testid="preset-q4" onClick={() => preset(`${YEAR}-10-01`, `${YEAR}-12-31`)}>Triwulan 4</Button>
          <Button size="sm" variant="outline" data-testid="preset-year" onClick={() => preset(`${YEAR}-01-01`, `${YEAR}-12-31`)}>Setahun</Button>
        </div>
      </div>

      {data && (
        <>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <CalendarRange className="h-4 w-4 text-primary" />
            Periode <span className="font-semibold text-foreground">{formatTanggal(data.start)}</span> s/d
            <span className="font-semibold text-foreground">{formatTanggal(data.end)}</span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <SummaryCard testid="rekap-total-kelas" icon={BookOpen} label="Jumlah Kelas" value={data.total_kelas} accent="#007AFF" />
            <SummaryCard testid="rekap-total-ruang" icon={DoorOpen} label="Ruang Terpakai" value={data.total_ruang} accent="#00B8D4" />
            <SummaryCard testid="rekap-total-peserta" icon={Users} label="Total Peserta" value={data.total_peserta} accent="#14B8A6" />
            <SummaryCard testid="rekap-total-jp" icon={Clock} label="Total JP" value={data.total_jp} accent="#8B5CF6" />
          </div>

          {/* Ruang terpakai */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-card border border-border rounded-md p-5 lg:col-span-1">
              <div className="flex items-center gap-2 mb-4">
                <DoorOpen className="h-4 w-4 text-primary" />
                <h2 className="font-display text-lg font-semibold">Pemakaian Ruang</h2>
              </div>
              {data.rooms.length === 0 ? (
                <p className="text-sm text-muted-foreground">Tidak ada ruang terpakai.</p>
              ) : (
                <div className="space-y-2" data-testid="rekap-rooms">
                  {data.rooms.map((r) => {
                    const pct = data.total_kelas ? Math.round((r.count / data.total_kelas) * 100) : 0;
                    return (
                      <div key={r.name}>
                        <div className="flex items-center justify-between text-sm mb-1">
                          <span className="font-medium">{r.name}</span>
                          <span className="text-muted-foreground">{r.count} kelas</span>
                        </div>
                        <div className="h-2 rounded-full bg-muted overflow-hidden">
                          <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Daftar kelas */}
            <div className="bg-card border border-border rounded-md lg:col-span-2 overflow-hidden">
              <div className="flex items-center gap-2 px-5 py-4 border-b border-border">
                <BookOpen className="h-4 w-4 text-primary" />
                <h2 className="font-display text-lg font-semibold">Daftar Kelas ({data.items.length})</h2>
              </div>
              <div className="overflow-x-auto max-h-[420px]">
                <Table>
                  <TableHeader className="bg-muted/60 sticky top-0">
                    <TableRow>
                      <TableHead className="min-w-[220px]">Nama Judul</TableHead>
                      <TableHead>Jenis</TableHead>
                      <TableHead className="whitespace-nowrap">Jadwal</TableHead>
                      <TableHead>Ruang</TableHead>
                      <TableHead className="text-center whitespace-nowrap">Rencana</TableHead>
                      <TableHead className="text-center whitespace-nowrap">Realisasi</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.items.length === 0 ? (
                      <TableRow><TableCell colSpan={7} className="text-center py-10 text-muted-foreground">Tidak ada kelas pada periode ini.</TableCell></TableRow>
                    ) : (
                      data.items.map((r) => (
                        <TableRow key={r.id} data-testid={`rekap-item-${r.id}`} className="hover:bg-muted/40">
                          <TableCell className="font-medium">{r.nm_judul}</TableCell>
                          <TableCell><Badge variant="outline" className={JENIS_COLOR[r.jenis_diklat] || ""}>{r.jenis_diklat}</Badge></TableCell>
                          <TableCell className="whitespace-nowrap text-sm">{formatTanggal(r.tgl_mulai)} → {formatTanggal(r.tgl_selesai)}</TableCell>
                          <TableCell className="text-sm whitespace-nowrap">
                            {r.ruang}
                            {(r.ruang_jadwal?.length || 0) > 0 && (
                              <div className="text-[11px] text-muted-foreground mt-0.5">
                                {r.ruang_jadwal.map((rj, k) => (
                                  <div key={k}>{rj.ruang}: {formatTanggal(rj.tgl_mulai)}–{formatTanggal(rj.tgl_selesai)}</div>
                                ))}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-center">{r.rencana_peserta}</TableCell>
                          <TableCell className="text-center">{r.realisasi_peserta}</TableCell>
                          <TableCell><Badge variant="outline" className={STATUS_COLOR[r.status] || ""}>{r.status}</Badge></TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
