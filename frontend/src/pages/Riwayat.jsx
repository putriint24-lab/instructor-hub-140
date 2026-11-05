import { useEffect, useState, useCallback } from "react";
import api, { formatApiErrorDetail } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { History, Search, ArrowRight, FileDown } from "lucide-react";
import { formatTanggal } from "@/lib/constants";
import { toast } from "sonner";

const PAGE = 50;
const ACTION_COLOR = {
  Tambah: "bg-emerald-100 text-emerald-800 border-emerald-200",
  "Input VIP": "bg-violet-100 text-violet-800 border-violet-200",
  Import: "bg-teal-100 text-teal-800 border-teal-200",
  Edit: "bg-sky-100 text-sky-800 border-sky-200",
  Hapus: "bg-rose-100 text-rose-700 border-rose-200",
  "Status Honor": "bg-amber-100 text-amber-800 border-amber-200",
  "Pembayaran Honor": "bg-amber-100 text-amber-800 border-amber-200",
  "Status Surat": "bg-indigo-100 text-indigo-800 border-indigo-200",
};
const ROLE_NAME = { admin: "Admin", pengajaran: "Bagian Pengajaran", umum: "Bagian Umum" };

const fmtTime = (iso) => new Date(iso).toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

function LogItem({ it, idx }) {
  return (
    <div data-testid={`log-item-${idx}`} className="p-4 border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
      <div className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4">
        <div className="sm:w-44 shrink-0 text-xs text-muted-foreground font-mono" data-testid={`log-time-${idx}`}>{fmtTime(it.at)}</div>
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className={ACTION_COLOR[it.action] || ""} data-testid={`log-action-${idx}`}>{it.action}</Badge>
            <span className="font-medium text-sm break-words">{it.nm_judul || "-"}</span>
            {it.tgl_mulai && <span className="text-xs text-muted-foreground">mulai {formatTanggal(it.tgl_mulai)}</span>}
          </div>
          <div className="text-xs" data-testid={`log-user-${idx}`}>
            oleh <span className="font-semibold">{it.user_name || it.user_email}</span>
            <span className="text-muted-foreground"> · {ROLE_NAME[it.user_role] || it.user_role} · {it.user_email}</span>
          </div>
          {it.detail && <div className="text-xs text-muted-foreground">{it.detail}</div>}
          {it.changes?.length > 0 && (
            <ul className="mt-1 space-y-1 text-xs">
              {it.changes.map((c, i) => (
                <li key={i} className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold">{c.field}:</span>
                  <span className="text-rose-700 line-through decoration-rose-300 break-all">{c.from || "(kosong)"}</span>
                  <ArrowRight className="h-3 w-3 text-muted-foreground" />
                  <span className="text-emerald-700 font-medium break-all">{c.to || "(kosong)"}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Riwayat() {
  const [data, setData] = useState({ total: 0, items: [], users: [], actions: [] });
  const [f, setF] = useState({ q: "", action: "ALL", user: "ALL", date_from: "", date_to: "" });
  const [page, setPage] = useState(0);
  const set = (k, v) => { setF((x) => ({ ...x, [k]: v })); setPage(0); };

  const load = useCallback(() => {
    const params = { ...f, skip: page * PAGE, limit: PAGE };
    Object.keys(params).forEach((k) => { if (params[k] === "") delete params[k]; });
    api.get("/activity-log", { params }).then((r) => setData(r.data))
      .catch((e) => toast.error(formatApiErrorDetail(e.response?.data?.detail) || e.message));
  }, [f, page]);
  useEffect(() => {
    const t = setTimeout(load, f.q ? 350 : 0);
    return () => clearTimeout(t);
  }, [load, f.q]);

  const [exporting, setExporting] = useState(false);
  const exportExcel = async () => {
    setExporting(true);
    try {
      const params = { ...f };
      Object.keys(params).forEach((k) => { if (params[k] === "" || params[k] === "ALL") delete params[k]; });
      const res = await api.get("/activity-log/export", { params, responseType: "blob" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(res.data);
      a.download = `riwayat_perubahan_${f.date_from || "awal"}_${f.date_to || "sekarang"}.xlsx`;
      a.click();
    } catch {
      toast.error("Gagal mengekspor riwayat perubahan");
    } finally {
      setExporting(false);
    }
  };

  const pages = Math.max(1, Math.ceil(data.total / PAGE));
  return (
    <div className="space-y-6" data-testid="riwayat-page">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight flex items-center gap-2"><History className="h-7 w-7 text-primary" /> Riwayat Perubahan Data</h1>
          <p className="text-muted-foreground mt-1">Catatan siapa yang menambah, mengubah, atau menghapus jadwal pembelajaran.</p>
        </div>
        <Button variant="outline" onClick={exportExcel} disabled={exporting} data-testid="log-export-btn" className="gap-2 shrink-0">
          <FileDown className="h-4 w-4" /> {exporting ? "Mengekspor..." : "Export Excel"}
        </Button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
        <div className="relative md:col-span-2">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input data-testid="log-search" value={f.q} onChange={(e) => set("q", e.target.value)} placeholder="Cari judul pembelajaran..." className="pl-9 bg-card" />
        </div>
        <Select value={f.action} onValueChange={(v) => set("action", v)}>
          <SelectTrigger className="bg-card" data-testid="log-filter-action"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Semua Aksi</SelectItem>
            {data.actions.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={f.user} onValueChange={(v) => set("user", v)}>
          <SelectTrigger className="bg-card" data-testid="log-filter-user"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Semua Akun</SelectItem>
            {data.users.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="flex gap-2">
          <label className="flex-1 min-w-0 text-[10px] uppercase tracking-wider font-semibold text-muted-foreground">Dari
            <Input type="date" data-testid="log-date-from" value={f.date_from} onChange={(e) => set("date_from", e.target.value)} className="bg-card mt-0.5 w-full min-w-0 px-2" />
          </label>
          <label className="flex-1 min-w-0 text-[10px] uppercase tracking-wider font-semibold text-muted-foreground">Sampai
            <Input type="date" data-testid="log-date-to" value={f.date_to} onChange={(e) => set("date_to", e.target.value)} className="bg-card mt-0.5 w-full min-w-0 px-2" />
          </label>
        </div>
      </div>
      <div className="bg-card border border-border rounded-md">
        {data.items.length === 0
          ? <div className="py-12 text-center text-sm text-muted-foreground" data-testid="log-empty">Belum ada riwayat perubahan.</div>
          : data.items.map((it, i) => <LogItem key={`${it.at}-${i}`} it={it} idx={i} />)}
      </div>
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span data-testid="log-total">{data.total} catatan</span>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)} data-testid="log-prev">Sebelumnya</Button>
          <span>{page + 1} / {pages}</span>
          <Button variant="outline" size="sm" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)} data-testid="log-next">Berikutnya</Button>
        </div>
      </div>
    </div>
  );
}
