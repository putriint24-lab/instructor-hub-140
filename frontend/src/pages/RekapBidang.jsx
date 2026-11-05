import { useEffect, useState } from "react";
import api, { formatApiErrorDetail } from "@/lib/api";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from "@/components/ui/table";
import { Landmark, FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const THIS_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 6 }, (_, i) => THIS_YEAR + 1 - i);
const n = (v) => (v ? v.toLocaleString("id-ID") : <span className="text-muted-foreground">0</span>);

function Bar({ value, max, color }) {
  return (
    <div className="h-1.5 w-full rounded-full bg-muted mt-1">
      <div className={`h-1.5 rounded-full ${color} transition-[width] duration-500`} style={{ width: `${max ? (value / max) * 100 : 0}%` }} />
    </div>
  );
}

function Cells({ a, max, color, prefix, idx }) {
  return (
    <>
      <TableCell className="text-center font-semibold" data-testid={`${prefix}-kelas-${idx}`}>{n(a.kelas)}<Bar value={a.kelas} max={max} color={color} /></TableCell>
      <TableCell className="text-center" data-testid={`${prefix}-rencana-${idx}`}>{n(a.rencana)}</TableCell>
      <TableCell className="text-center border-r border-border" data-testid={`${prefix}-realisasi-${idx}`}>{n(a.realisasi)}</TableCell>
    </>
  );
}

const sum = (items, k, f) => items.reduce((s, it) => s + it[k][f], 0);

export default function RekapBidang() {
  const [year, setYear] = useState(String(THIS_YEAR));
  const [data, setData] = useState({ items: [], total_kelas: 0 });
  useEffect(() => {
    api.get("/rekap/bidang", { params: { year } }).then((r) => setData(r.data))
      .catch((e) => toast.error(formatApiErrorDetail(e.response?.data?.detail) || e.message));
  }, [year]);

  const [exporting, setExporting] = useState(false);
  const exportExcel = async () => {
    setExporting(true);
    try {
      const res = await api.get("/rekap/bidang/export", { params: { year }, responseType: "blob" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(res.data);
      a.download = `rekap_penugasan_bidang_${year}.xlsx`;
      a.click();
    } catch {
      toast.error("Gagal mengekspor rekap");
    } finally {
      setExporting(false);
    }
  };

  const items = data.items;
  const max = Math.max(1, ...items.map((i) => Math.max(i.penugasan.kelas, i.anggaran.kelas)));
  return (
    <div className="space-y-6" data-testid="rekap-bidang-page">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight flex items-center gap-2"><Landmark className="h-7 w-7 text-primary" /> Rekap Penugasan Per Bidang</h1>
          <p className="text-muted-foreground mt-1">Jumlah kelas dan peserta per Bidang sebagai Pemberi Penugasan dan Sumber Anggaran (di luar IKP-KKJ & PINJAM-SEWA).</p>
        </div>
        <div className="flex gap-2">
          <Select value={year} onValueChange={setYear}>
            <SelectTrigger className="w-32 bg-card" data-testid="bidang-year-select"><SelectValue /></SelectTrigger>
            <SelectContent>{YEARS.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
          </Select>
          <Button variant="outline" onClick={exportExcel} disabled={exporting} data-testid="bidang-export-btn" className="gap-2">
            <FileDown className="h-4 w-4" /> {exporting ? "Mengekspor..." : "Export Excel"}
          </Button>
        </div>
      </div>
      <div className="text-sm text-muted-foreground" data-testid="bidang-total-kelas">{data.total_kelas} kelas pada tahun {year}</div>
      <div className="border border-border rounded-md bg-card overflow-x-auto">
        <Table className="min-w-[720px]">
          <TableHeader className="bg-muted/60">
            <TableRow>
              <TableHead rowSpan={2} className="border-r border-border">Bidang</TableHead>
              <TableHead colSpan={3} className="text-center border-r border-border text-sky-700">Pemberi Penugasan</TableHead>
              <TableHead colSpan={3} className="text-center text-emerald-700">Sumber Anggaran</TableHead>
            </TableRow>
            <TableRow>
              {["penugasan", "anggaran"].map((k) => ["Kelas", "Rencana Peserta", "Realisasi Peserta"].map((h, i) => (
                <TableHead key={k + h} className={`text-center text-xs ${k === "penugasan" && i === 2 ? "border-r border-border" : ""}`}>{h}</TableHead>
              )))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((it, i) => (
              <TableRow key={it.bidang} data-testid={`bidang-row-${i}`} className={it.bidang === "Belum diisi" ? "bg-amber-50/60 italic" : ""}>
                <TableCell className="font-medium border-r border-border whitespace-nowrap">{it.bidang}</TableCell>
                <Cells a={it.penugasan} max={max} color="bg-sky-500" prefix="penugasan" idx={i} />
                <Cells a={it.anggaran} max={max} color="bg-emerald-500" prefix="anggaran" idx={i} />
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow className="font-bold">
              <TableCell className="border-r border-border">Total</TableCell>
              {["penugasan", "anggaran"].map((k) => ["kelas", "rencana", "realisasi"].map((f) => (
                <TableCell key={k + f} data-testid={`total-${k}-${f}`} className={`text-center ${k === "penugasan" && f === "realisasi" ? "border-r border-border" : ""}`}>{sum(items, k, f).toLocaleString("id-ID")}</TableCell>
              )))}
            </TableRow>
          </TableFooter>
        </Table>
      </div>
    </div>
  );
}
