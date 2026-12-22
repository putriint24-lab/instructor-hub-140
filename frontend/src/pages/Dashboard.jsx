import { useEffect, useState } from "react";
import api from "@/lib/api";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, CartesianGrid, Legend,
} from "recharts";
import { formatTanggal } from "@/lib/constants";
import { GraduationCap, Clock, Users, BookOpen, UserCheck, TrendingUp, Wallet, AlertTriangle, CheckCircle2, Hourglass, BedDouble, FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { JENIS_COLOR, STATUS_COLOR } from "@/lib/constants";
import { HonorDashboard } from "@/components/HonorDashboard";

const PIE_COLORS = ["#007AFF", "#00B8D4", "#5B6EE1", "#8B5CF6", "#14B8A6"];

function StatCard({ icon: Icon, label, value, suffix, accent, testid }) {
  return (
    <div data-testid={testid}
      className="relative bg-card border border-border rounded-md p-6 overflow-hidden transition-transform hover:-translate-y-[2px]">
      <div className="absolute left-0 top-0 h-full w-1" style={{ backgroundColor: accent }} />
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs uppercase tracking-[0.15em] font-semibold text-muted-foreground">{label}</div>
          <div className="mt-2 font-display text-3xl font-bold tabular-nums">
            {value?.toLocaleString("id-ID")}
            {suffix && <span className="text-base font-medium text-muted-foreground ml-1">{suffix}</span>}
          </div>
        </div>
        <div className="h-11 w-11 rounded-md flex items-center justify-center" style={{ backgroundColor: `${accent}1a` }}>
          <Icon className="h-5 w-5" style={{ color: accent }} />
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [exportingMess, setExportingMess] = useState(false);

  const exportMess = async () => {
    setExportingMess(true);
    try {
      const res = await api.get("/rekap/mess/export", { responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement("a");
      a.href = url; a.download = "rekap_mess_per_bulan.xlsx";
      document.body.appendChild(a); a.click(); a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      toast.error("Gagal mengekspor rekap mess");
    } finally {
      setExportingMess(false);
    }
  };

  useEffect(() => {
    api.get("/dashboard/stats").then((r) => setStats(r.data)).catch(() => {});
  }, []);

  if (!stats) {
    return <div className="text-muted-foreground">Memuat dashboard...</div>;
  }

  return (
    <div className="space-y-8" data-testid="dashboard-page">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Dashboard Rekap</h1>
        <p className="text-muted-foreground mt-1">Ringkasan rencana pembelajaran Pusdiklat UPDL Semarang tahun {new Date().getFullYear()}.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-5">
        <StatCard testid="stat-kelas" icon={BookOpen} label="Jumlah Kelas" value={stats.total_kelas} accent="#007AFF" />
        <StatCard testid="stat-jp" icon={Clock} label="Total JP" value={stats.total_jp} suffix="jp" accent="#00B8D4" />
        <StatCard testid="stat-instruktur" icon={GraduationCap} label="Instruktur" value={stats.total_instruktur} accent="#5B6EE1" />
        <StatCard testid="stat-jam-mengajar" icon={UserCheck} label="Total Jam Mengajar" value={stats.total_jam_mengajar} suffix="jam" accent="#8B5CF6" />
        <StatCard testid="stat-peserta" icon={Users} label="Total Peserta" value={stats.total_peserta} accent="#14B8A6" />
        <StatCard testid="stat-mess" icon={BedDouble} label="Peserta Menginap" value={stats.total_mess || 0} suffix="org" accent="#F59E0B" />
      </div>

      {/* Rekap Honor */}
      <div className="bg-card border border-border rounded-md p-6" data-testid="honor-rekap">
        <div className="flex items-center gap-2 mb-5">
          <Wallet className="h-4 w-4 text-primary" />
          <h2 className="font-display text-lg font-semibold">Rekap Status Honor</h2>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          <div data-testid="honor-card-overdue"
            className={`rounded-md border p-4 ${stats.honor_overdue > 0 ? "bg-red-50 border-red-300" : "bg-muted/40 border-border"}`}>
            <div className="flex items-center gap-2">
              <AlertTriangle className={`h-4 w-4 ${stats.honor_overdue > 0 ? "text-red-600" : "text-muted-foreground"}`} />
              <span className="text-xs uppercase tracking-wider font-semibold text-muted-foreground">Terlambat</span>
            </div>
            <div className={`mt-2 font-display text-2xl font-bold ${stats.honor_overdue > 0 ? "text-red-600" : ""}`}>
              {stats.honor_overdue}
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">Selesai, honor belum diproses</div>
          </div>
          <div className="rounded-md border border-rose-200 bg-rose-50 p-4" data-testid="honor-card-belum">
            <div className="flex items-center gap-2">
              <Hourglass className="h-4 w-4 text-rose-600" />
              <span className="text-xs uppercase tracking-wider font-semibold text-muted-foreground">Belum Diproses</span>
            </div>
            <div className="mt-2 font-display text-2xl font-bold text-rose-700">{stats.honor_belum}</div>
          </div>
          <div className="rounded-md border border-emerald-200 bg-emerald-50 p-4" data-testid="honor-card-selesai">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span className="text-xs uppercase tracking-wider font-semibold text-muted-foreground">Selesai</span>
            </div>
            <div className="mt-2 font-display text-2xl font-bold text-emerald-700">{stats.honor_selesai}</div>
          </div>
        </div>
      </div>

      <HonorDashboard />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-card border border-border rounded-md p-6">
          <div className="flex items-center gap-2 mb-5">
            <TrendingUp className="h-4 w-4 text-primary" />
            <h2 className="font-display text-lg font-semibold">Kelas per Jenis Diklat</h2>
          </div>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={stats.by_jenis} margin={{ left: -18 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-12} textAnchor="end" height={50} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid #cbd5e1" }} />
              <Bar dataKey="value" name="Kelas" radius={[6, 6, 0, 0]} fill="#007AFF" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-card border border-border rounded-md p-6">
          <div className="flex items-center gap-2 mb-5">
            <BookOpen className="h-4 w-4 text-primary" />
            <h2 className="font-display text-lg font-semibold">Distribusi Status</h2>
          </div>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={stats.by_status} dataKey="value" nameKey="name" cx="50%" cy="50%"
                outerRadius={95} innerRadius={52} paddingAngle={2} label={(e) => e.value}
                labelLine={false} fontSize={12}>
                {stats.by_status.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
              </Pie>
              <Legend verticalAlign="bottom" height={28} iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid #cbd5e1" }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {(stats.mess_by_month?.length || 0) > 0 && (
        <div className="bg-card border border-border rounded-md p-6" data-testid="mess-chart">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div className="flex items-center gap-2">
              <BedDouble className="h-4 w-4 text-primary" />
              <h2 className="font-display text-lg font-semibold">Peserta Menginap (Mess) per Bulan</h2>
            </div>
            <Button variant="outline" size="sm" onClick={exportMess} disabled={exportingMess} data-testid="mess-export" className="gap-1.5 h-8">
              <FileDown className="h-3.5 w-3.5" /> {exportingMess ? "Mengekspor..." : "Export Excel"}
            </Button>
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={stats.mess_by_month} margin={{ left: -18 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} height={40} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid #cbd5e1" }} />
              <Bar dataKey="value" name="Peserta Menginap" radius={[6, 6, 0, 0]} fill="#F59E0B" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      {(stats.menginap_luar?.length || 0) > 0 && (
        <div className="bg-card border border-border rounded-md p-6" data-testid="menginap-luar-card">
          <h2 className="font-display text-lg font-semibold">Peserta Menginap di Luar UPDL</h2>
          <p className="text-sm text-muted-foreground mb-4">Kelas ini tidak dihitung dalam penggunaan mess UPDL.</p>
          <div className="divide-y divide-border">
            {stats.menginap_luar.map((m) => (
              <div key={m.id} data-testid={`menginap-luar-row-${m.id}`} className="py-2.5 flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <span className="font-medium">{m.nm_judul}</span>
                <span className="text-muted-foreground text-xs">
                  {formatTanggal(m.tgl_mulai)} – {formatTanggal(m.tgl_selesai)} · {m.peserta} peserta ·{" "}
                  <span className="font-semibold text-violet-700">{m.lokasi}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
