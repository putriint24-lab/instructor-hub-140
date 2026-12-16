import { useEffect, useState } from "react";
import api from "@/lib/api";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Banknote, Receipt, Send, PieChart as PieIcon, UserCog } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

function PeriodeFilter({ years, tahun, bulan, setTahun, setBulan }) {
  const yrs = Array.from(new Set([String(new Date().getFullYear()), ...years])).sort().reverse();
  return (
    <div className="flex flex-wrap gap-2">
      <Select value={tahun} onValueChange={setTahun}>
        <SelectTrigger className="w-36 h-9" data-testid="honor-filter-tahun"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">Semua Tahun</SelectItem>
          {yrs.map((y) => <SelectItem key={y} value={y} data-testid={`honor-filter-tahun-${y}`}>{y}</SelectItem>)}
        </SelectContent>
      </Select>
      <Select value={bulan} onValueChange={setBulan}>
        <SelectTrigger className="w-40 h-9" data-testid="honor-filter-bulan"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">Semua Bulan</SelectItem>
          {BULAN.map((b, i) => <SelectItem key={b} value={String(i + 1)} data-testid={`honor-filter-bulan-${i + 1}`}>{b}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

const rp = (n) => `Rp ${Math.round(n || 0).toLocaleString("id-ID")}`;
const rpShort = (n) => (n >= 1e9 ? `${(n / 1e9).toFixed(1)} M` : n >= 1e6 ? `${(n / 1e6).toFixed(1)} jt` : n >= 1e3 ? `${Math.round(n / 1e3)} rb` : `${n}`);

function Tile({ icon: Icon, label, value, sub, accent, testid }) {
  return (
    <div data-testid={testid} className="rounded-md border border-border p-4" style={{ backgroundColor: `${accent}0d` }}>
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4" style={{ color: accent }} />
        <span className="text-xs uppercase tracking-wider font-semibold text-muted-foreground">{label}</span>
      </div>
      <div className="mt-2 font-display text-2xl font-bold tabular-nums" style={{ color: accent }}>{value}</div>
      {sub && <div className="text-xs text-muted-foreground mt-0.5">{sub}</div>}
    </div>
  );
}

function RekapTable({ title, icon: Icon, rows, testid, empty }) {
  const tot = rows.reduce((a, r) => ({ t: a.t + r.transaksi, n: a.n + r.nominal }), { t: 0, n: 0 });
  return (
    <div className="bg-card border border-border rounded-md p-6" data-testid={testid}>
      <div className="flex items-center gap-2 mb-4">
        <Icon className="h-4 w-4 text-primary" />
        <h2 className="font-display text-lg font-semibold">{title}</h2>
      </div>
      {rows.length === 0 ? <p className="text-sm text-muted-foreground py-6 text-center">{empty}</p> : (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs uppercase tracking-wider text-muted-foreground border-b border-border">
              <th className="text-left py-2 font-semibold">Kategori</th>
              <th className="text-right py-2 font-semibold">Transaksi</th>
              <th className="text-right py-2 font-semibold">Nominal</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name} className="border-b border-border/60" data-testid={`${testid}-row-${r.name}`}>
                <td className="py-2 font-medium">{r.name}</td>
                <td className="py-2 text-right tabular-nums">{r.transaksi.toLocaleString("id-ID")}</td>
                <td className="py-2 text-right tabular-nums">{rp(r.nominal)}</td>
              </tr>
            ))}
            <tr className="font-semibold" data-testid={`${testid}-total`}>
              <td className="pt-2">Total</td>
              <td className="pt-2 text-right tabular-nums">{tot.t.toLocaleString("id-ID")}</td>
              <td className="pt-2 text-right tabular-nums">{rp(tot.n)}</td>
            </tr>
          </tbody>
        </table>
      )}
    </div>
  );
}

export function HonorDashboard() {
  const [d, setD] = useState(null);
  const [tahun, setTahun] = useState("ALL");
  const [bulan, setBulan] = useState("ALL");
  useEffect(() => {
    const params = { ...(tahun !== "ALL" && { tahun }), ...(bulan !== "ALL" && { bulan }) };
    api.get("/dashboard/honor", { params }).then((r) => setD(r.data)).catch(() => {});
  }, [tahun, bulan]);
  if (!d) return null;
  const label = `${bulan !== "ALL" ? `${BULAN[bulan - 1]} ` : ""}${tahun !== "ALL" ? tahun : bulan !== "ALL" ? "(semua tahun)" : "Semua periode"}`;
  const belumVip = d.total.nominal - d.vip_total.nominal;
  return (
    <div className="space-y-6" data-testid="honor-dashboard">
      <div className="bg-card border border-border rounded-md p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Banknote className="h-4 w-4 text-primary" />
              <h2 className="font-display text-lg font-semibold">Realisasi Pembayaran Honorarium</h2>
              <span className="text-xs font-semibold rounded-full bg-primary/10 text-primary px-2 py-0.5" data-testid="honor-filter-label">{label}</span>
            </div>
            <p className="text-xs text-muted-foreground">Periode honor yang sudah diproses dengan status Dibayar Penuh atau Dibayar Sebagian, menurut tanggal mulai periode mengajar.</p>
          </div>
          <PeriodeFilter years={d.years || []} tahun={tahun} bulan={bulan} setTahun={setTahun} setBulan={setBulan} />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Tile testid="honor-realisasi-total" icon={Banknote} label="Total Realisasi" value={rp(d.total.nominal)} accent="#059669" />
          <Tile testid="honor-realisasi-transaksi" icon={Receipt} label="Jumlah Transaksi" value={d.total.transaksi.toLocaleString("id-ID")} sub="periode honor dibayar" accent="#007AFF" />
          <Tile testid="honor-realisasi-vip" icon={Send} label="Sudah di VIP" value={rp(d.vip_total.nominal)}
            sub={`${d.vip_total.transaksi.toLocaleString("id-ID")} transaksi · belum VIP ${rp(belumVip)}`} accent="#7C3AED" />
        </div>
        {d.by_jenis.length > 0 && (
          <div className="mt-6" data-testid="honor-jenis-chart">
            <div className="text-xs uppercase tracking-wider font-semibold text-muted-foreground mb-2">Honorarium per Jenis Diklat</div>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={d.by_jenis} margin={{ left: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-12} textAnchor="end" height={50} />
                <YAxis tickFormatter={rpShort} tick={{ fontSize: 11 }} width={56} />
                <Tooltip formatter={(v, _n, p) => [`${rp(v)} (${p.payload.transaksi} transaksi)`, "Honorarium"]}
                  contentStyle={{ borderRadius: 8, border: "1px solid #cbd5e1" }} />
                <Bar dataKey="nominal" radius={[6, 6, 0, 0]} fill="#059669" maxBarSize={72} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <RekapTable testid="honor-jenis-table" title="Honorarium per Jenis Diklat" icon={PieIcon} rows={d.by_jenis} empty="Belum ada honor yang dibayar." />
        <RekapTable testid="honor-vip-table" title="Di VIP per Jenis Diklat" icon={Send} rows={d.vip_jenis} empty="Belum ada honor yang ditandai masuk VIP." />
        <RekapTable testid="honor-peran-table" title="Honorarium per Peran" icon={UserCog} rows={d.by_peran} empty="Belum ada honor yang dibayar." />
      </div>
    </div>
  );
}
