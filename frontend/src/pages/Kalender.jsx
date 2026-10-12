import { useEffect, useMemo, useState } from "react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ChevronRight, CalendarDays, LayoutGrid, Rows3, Users, Clock, MapPin, TriangleAlert, FileDown, BarChart3, BedDouble } from "lucide-react";
import { JENIS_COLOR, RUANG_OPTIONS, METODE_LABEL, formatTanggal } from "@/lib/constants";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { InstrukturTimeline } from "@/components/InstrukturTimeline";
import { RuangTimeline } from "@/components/RuangTimeline";
import { expandRoomSegments, detectRoomConflicts, isSharedRoom } from "@/lib/roomUtils";
import { toast } from "sonner";

const DAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const DAYS_FULL = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
const MONTHS = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];

function toDate(s) { const d = new Date(s); d.setHours(0, 0, 0, 0); return d; }
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function startOfWeek(d) { const x = toDate(d); const off = (x.getDay() + 6) % 7; return addDays(x, -off); }
function inRange(date, r) {
  if (!r.tgl_mulai || !r.tgl_selesai) return false;
  const t = toDate(date).getTime();
  return t >= toDate(r.tgl_mulai).getTime() && t <= toDate(r.tgl_selesai).getTime();
}

function messOnDate(r, date) {
  const m = r.peserta_mess || 0;
  if (m <= 0) return 0;
  if (r.metode === "BL") {
    const p = r.sesi_praktik || {};
    return (p.tgl_mulai && p.tgl_selesai && inRange(date, p)) ? m : 0;
  }
  return m;
}

function messRange(r) {
  if (!((r.peserta_mess || 0) > 0)) return null;
  const base = r.metode === "BL" ? (r.sesi_praktik || {}) : r;
  if (!base.tgl_mulai || !base.tgl_selesai) return null;
  return { tgl_mulai: addDays(toDate(base.tgl_mulai), -1), tgl_selesai: addDays(toDate(base.tgl_selesai), 1) };
}

function dailyMess(rows, date, roomFilter) {
  return rows
    .filter((r) => roomFilter === "ALL" || expandRoomSegments(r).some((s) => (s.ruang || "Tanpa Ruang") === roomFilter))
    .reduce((sum, r) => { const m = messRange(r); return sum + (m && inRange(date, m) ? r.peserta_mess : 0); }, 0);
}

function DayMessTotal({ total, testId }) {
  if (total <= 0) return null;
  return (
    <div data-testid={testId} title="Total penggunaan mess hari ini" className="inline-flex items-center gap-0.5 sm:gap-1 rounded bg-amber-100 text-amber-800 border border-amber-200 px-1 sm:px-1.5 py-0.5 text-[10px] font-semibold tabular-nums">
      <BedDouble className="h-3 w-3" />{total}
    </div>
  );
}

const insKey = (it) => `${it.nama}||${it.nip || ""}`;
const insLabel = (k) => { const [n, p] = k.split("||"); return p ? `${n} (NIP ${p})` : n; };

function eventOnDate(r, date, roomFilter, instrukturFilter) {
  if (instrukturFilter !== "ALL") {
    const ins = (r.instruktur || []).find((it) => insKey(it) === instrukturFilter);
    if (!ins) return false;
    const periods = (ins.periode && ins.periode.length)
      ? ins.periode
      : [{ tgl_mulai: ins.tgl_mulai_mengajar, tgl_selesai: ins.tgl_selesai_mengajar }];
    if (!periods.some((p) => inRange(date, p))) return false;
    if (roomFilter !== "ALL" && !expandRoomSegments(r).some((s) => (s.ruang || "Tanpa Ruang") === roomFilter)) return false;
    return true;
  }
  if (roomFilter === "ALL") return inRange(date, r);
  return expandRoomSegments(r).some((seg) => (seg.ruang || "Tanpa Ruang") === roomFilter && inRange(date, seg));
}

function DayDialog({ day, onClose, onSelect }) {
  return (
    <Dialog open={!!day} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-lg" data-testid="day-dialog">
        <DialogHeader>
          <DialogTitle className="font-display">Kegiatan {day && formatTanggal(day.date)}</DialogTitle>
          <DialogDescription>{day?.events.length || 0} kegiatan berlangsung{day?.mess > 0 ? ` · ${day.mess} peserta menginap di mess` : ""}</DialogDescription>
        </DialogHeader>
        <div className="max-h-[60vh] overflow-y-auto space-y-2 pr-1">
          {day?.events.length === 0 && <p data-testid="day-dialog-empty" className="text-sm text-muted-foreground py-6 text-center">Tidak ada kegiatan pada tanggal ini.</p>}
          {day?.events.map((e, i) => {
            const mess = messOnDate(e, day.date);
            return (
              <button key={e.id} data-testid={`day-event-${i}`} onClick={() => { onClose(); onSelect(e); }}
                className="w-full text-left rounded-md border border-border p-3 hover:bg-muted/40 transition-colors">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-medium text-sm">{e.nm_judul}</div>
                  {e.jenis_diklat && <Badge variant="outline" className={`shrink-0 ${JENIS_COLOR[e.jenis_diklat] || ""}`}>{e.jenis_diklat}</Badge>}
                </div>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1"><CalendarDays className="h-3 w-3" />{formatTanggal(e.tgl_mulai)} → {formatTanggal(e.tgl_selesai)}</span>
                  <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{expandRoomSegments(e).filter((s) => inRange(day.date, s)).map((s) => s.ruang).filter(Boolean).join(", ") || e.ruang || "-"}</span>
                  <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />{METODE_LABEL[e.metode] || e.metode || "-"}</span>
                  {mess > 0 && <span className="inline-flex items-center gap-1 text-amber-700"><BedDouble className="h-3 w-3" />{mess} mess</span>}
                  {e.menginap_luar && <span className="inline-flex items-center gap-1 text-violet-700"><BedDouble className="h-3 w-3" />Menginap: {e.lokasi_menginap || "-"}</span>}
                </div>
                {(e.instruktur || []).length > 0 && (
                  <div className="mt-1 text-xs text-muted-foreground inline-flex items-start gap-1"><Users className="h-3 w-3 mt-0.5 shrink-0" />{e.instruktur.map((it) => it.nama).join(", ")}</div>
                )}
              </button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function MonthView({ rows, cursor, setCursor, onSelect, onDayClick, roomFilter, instrukturFilter }) {
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const cells = useMemo(() => {
    const first = new Date(year, month, 1);
    const startOffset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const arr = [];
    for (let i = 0; i < startOffset; i++) arr.push(null);
    for (let d = 1; d <= daysInMonth; d++) arr.push(new Date(year, month, d));
    while (arr.length % 7 !== 0) arr.push(null);
    return arr;
  }, [year, month]);
  const today = toDate(new Date()).getTime();
  const shift = (delta) => setCursor(new Date(year, month + delta, 1));

  return (
    <>
      <div className="flex items-center justify-end gap-2">
        <Button variant="outline" size="icon" onClick={() => shift(-1)} data-testid="cal-prev"><ChevronLeft className="h-4 w-4" /></Button>
        <div className="font-display font-semibold text-lg w-44 text-center flex items-center justify-center gap-2">
          <CalendarDays className="h-4 w-4 text-primary" /> {MONTHS[month]} {year}
        </div>
        <Button variant="outline" size="icon" onClick={() => shift(1)} data-testid="cal-next"><ChevronRight className="h-4 w-4" /></Button>
      </div>
      <div className="bg-card border border-border rounded-md overflow-hidden">
        <div className="grid grid-cols-7 border-b border-border bg-muted/60">
          {DAYS.map((d) => (
            <div key={d} className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {cells.map((date, i) => {
            const events = date ? rows.filter((r) => eventOnDate(r, date, roomFilter, instrukturFilter)) : [];
            const isToday = date && toDate(date).getTime() === today;
            const dayMess = date ? dailyMess(rows, date, roomFilter) : 0;
            return (
              <div key={i} data-testid={date ? `month-day-${date.getDate()}` : undefined}
                onClick={date ? () => onDayClick({ date, events, mess: dayMess }) : undefined}
                className={`min-h-[104px] border-b border-r border-border p-1.5 ${!date ? "bg-muted/20" : "bg-card cursor-pointer hover:bg-primary/5 transition-colors"}`}>
                {date && (
                  <>
                    <div className="flex flex-col items-start gap-0.5 sm:flex-row sm:items-center sm:justify-between mb-1">
                      <div className={`text-xs font-semibold h-6 w-6 flex items-center justify-center rounded-full ${isToday ? "bg-primary text-white" : "text-foreground"}`}>
                        {date.getDate()}
                      </div>
                      <DayMessTotal total={dayMess} testId={`month-mess-total-${date.getDate()}`} />
                    </div>
                    <div className="space-y-1">
                      {events.slice(0, 3).map((e) => {
                        const mess = messOnDate(e, date);
                        return (
                        <button key={e.id} title={e.nm_judul} onClick={(ev) => { ev.stopPropagation(); onSelect?.(e); }}
                          className={`block w-full text-left text-[10px] leading-tight px-1.5 py-1 rounded border cursor-pointer hover:opacity-80 transition-opacity ${JENIS_COLOR[e.jenis_diklat] || "bg-secondary"}`}>
                          <div className="truncate">{e.nm_judul}</div>
                          {mess > 0 && (
                            <div className="flex items-center gap-0.5 opacity-80"><BedDouble className="h-2.5 w-2.5 shrink-0" />{mess}</div>
                          )}
                        </button>
                        );
                      })}
                      {events.length > 3 && <div className="text-[10px] font-medium text-primary px-1">+{events.length - 3} lainnya</div>}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}

function WeekView({ rows, weekStart, setWeekStart, onSelect, onDayClick, roomFilter, instrukturFilter }) {
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);
  const weekEnd = days[6];
  const today = toDate(new Date()).getTime();

  // expand each training into room-usage segments (follows ruang_jadwal if set)
  const segments = useMemo(() => {
    const out = [];
    rows.forEach((r) => expandRoomSegments(r).forEach((seg) => out.push({ ...seg, training: r })));
    return roomFilter === "ALL" ? out : out.filter((s) => (s.ruang || "Tanpa Ruang") === roomFilter);
  }, [rows, roomFilter]);

  // rooms that have events this week, plus keep a stable order from RUANG_OPTIONS
  const activeRooms = useMemo(() => {
    const set = new Set();
    segments.forEach((s) => {
      if (days.some((d) => inRange(d, s))) set.add(s.ruang || "Tanpa Ruang");
    });
    const ordered = RUANG_OPTIONS.filter((x) => set.has(x));
    const extra = [...set].filter((x) => !RUANG_OPTIONS.includes(x));
    return [...ordered, ...extra];
  }, [segments, days]);

  const shift = (delta) => setWeekStart(addDays(weekStart, delta * 7));

  return (
    <>
      <div className="flex items-center justify-end gap-2">
        <Button variant="outline" size="icon" onClick={() => shift(-1)} data-testid="week-prev"><ChevronLeft className="h-4 w-4" /></Button>
        <div className="font-display font-semibold text-sm md:text-base text-center min-w-[220px] flex items-center justify-center gap-2">
          <CalendarDays className="h-4 w-4 text-primary" />
          {formatTanggal(weekStart)} – {formatTanggal(weekEnd)}
        </div>
        <Button variant="outline" size="icon" onClick={() => shift(1)} data-testid="week-next"><ChevronRight className="h-4 w-4" /></Button>
      </div>

      <div className="bg-card border border-border rounded-md overflow-x-auto" data-testid="week-grid">
        <div className="min-w-[900px]">
          {/* header */}
          <div className="grid border-b border-border bg-muted/60" style={{ gridTemplateColumns: "160px repeat(7, 1fr)" }}>
            <div className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Ruang</div>
            {days.map((d, i) => {
              const isToday = toDate(d).getTime() === today;
              return (
                <div key={i} data-testid={`week-day-${i}`} title="Klik untuk melihat kegiatan hari ini"
                  onClick={() => onDayClick({ date: d, events: rows.filter((r) => eventOnDate(r, d, roomFilter, instrukturFilter)), mess: dailyMess(rows, d, roomFilter) })}
                  className={`px-2 py-2 text-center border-l border-border cursor-pointer hover:bg-primary/10 transition-colors ${isToday ? "bg-primary/10" : ""}`}>
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{DAYS_FULL[i]}</div>
                  <div className={`text-sm font-display font-bold ${isToday ? "text-primary" : ""}`}>{d.getDate()} {MONTHS[d.getMonth()].slice(0, 3)}</div>
                  <div className="mt-1 flex justify-center min-h-[18px]">
                    <DayMessTotal total={dailyMess(rows, d, roomFilter)} testId={`week-mess-total-${i}`} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* rows */}
          {activeRooms.length === 0 ? (
            <div className="px-4 py-10 text-center text-muted-foreground text-sm">Tidak ada jadwal pada minggu ini.</div>
          ) : (
            activeRooms.map((room) => (
              <div key={room} className="grid border-b border-border last:border-b-0" style={{ gridTemplateColumns: "160px repeat(7, 1fr)" }}>
                <div className="px-3 py-2 text-sm font-medium flex items-center bg-muted/30 border-r border-border">{room}</div>
                {days.map((d, i) => {
                  const segs = segments.filter((s) => (s.ruang || "Tanpa Ruang") === room && inRange(d, s));
                  const conflict = !isSharedRoom(room) && new Set(segs.filter((s) => !s.training.kelas_gabungan).map((s) => s.training.id)).size > 1;
                  const isToday = toDate(d).getTime() === today;
                  return (
                    <div key={i} className={`min-h-[64px] p-1 border-l border-border space-y-1 ${conflict ? "bg-rose-50 ring-1 ring-inset ring-rose-300" : isToday ? "bg-primary/5" : ""}`}>
                      {segs.map((s, si) => {
                        const e = s.training;
                        const mess = messOnDate(e, d);
                        return (
                          <button key={`${e.id}-${si}`} title={`${e.nm_judul} · ${METODE_LABEL[e.metode] || e.metode} · ${e.jp} JP`} onClick={() => onSelect?.(e)}
                            className={`block w-full text-left text-[10px] leading-tight px-1.5 py-1 rounded border cursor-pointer hover:opacity-80 transition-opacity ${JENIS_COLOR[e.jenis_diklat] || "bg-secondary"}`}>
                            <div className="font-semibold truncate">{e.nm_judul}</div>
                            <div className="opacity-70">{e.metode} · {e.jp} JP · Angk.{e.angkatan}</div>
                            <div className="opacity-70 flex items-center gap-1 flex-wrap">On {e.peserta_online_calc ?? 0} · Off {e.peserta_offline_calc ?? 0}{mess > 0 && <span className="inline-flex items-center gap-0.5 font-medium"><BedDouble className="h-2.5 w-2.5" />{mess}</span>}</div>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
}

export default function Kalender() {
  const [rows, setRows] = useState([]);
  const [mode, setMode] = useState("bulan"); // bulan | minggu
  const [cursor, setCursor] = useState(() => { const d = new Date(); d.setDate(1); return d; });
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [selected, setSelected] = useState(null);
  const [dayView, setDayView] = useState(null);
  const [roomFilter, setRoomFilter] = useState("ALL");
  const [instrukturFilter, setInstrukturFilter] = useState("ALL");
  const [exporting, setExporting] = useState(false);
  const [showBeban, setShowBeban] = useState(false);
  const [exportingBeban, setExportingBeban] = useState(false);

  const exportBeban = async () => {
    setExportingBeban(true);
    try {
      const params = { year: cursor.getFullYear(), month: cursor.getMonth() + 1 };
      const res = await api.get("/kalender/beban-instruktur/export", { params, responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = `beban_instruktur_${cursor.getFullYear()}_${String(cursor.getMonth() + 1).padStart(2, "0")}.xlsx`;
      document.body.appendChild(a); a.click(); a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      toast.error("Gagal mengekspor beban instruktur");
    } finally {
      setExportingBeban(false);
    }
  };

  const exportExcel = async () => {
    setExporting(true);
    try {
      const [insNama, insNip] = instrukturFilter === "ALL" ? ["ALL", ""] : instrukturFilter.split("||");
      const params = { year: cursor.getFullYear(), month: cursor.getMonth() + 1, room: roomFilter, instruktur: insNama, nip: insNip };
      const res = await api.get("/kalender/export", { params, responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = `kalender_${cursor.getFullYear()}_${String(cursor.getMonth() + 1).padStart(2, "0")}.xlsx`;
      document.body.appendChild(a); a.click(); a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      toast.error("Gagal mengekspor kalender");
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => { api.get("/trainings").then((r) => setRows(r.data)).catch(() => {}); }, []);

  const conflicts = useMemo(() => detectRoomConflicts(rows), [rows]);
  const shownConflicts = roomFilter === "ALL" ? conflicts : conflicts.filter((c) => c.ruang === roomFilter);
  const allRooms = useMemo(() => {
    const set = new Set();
    rows.forEach((r) => expandRoomSegments(r).forEach((s) => set.add(s.ruang || "Tanpa Ruang")));
    const ordered = RUANG_OPTIONS.filter((x) => set.has(x));
    const extra = [...set].filter((x) => !RUANG_OPTIONS.includes(x)).sort();
    return [...ordered, ...extra];
  }, [rows]);
  const allInstruktur = useMemo(() => {
    const set = new Set();
    rows.forEach((r) => (r.instruktur || []).forEach((it) => { if (it.nama) set.add(insKey(it)); }));
    return [...set].sort((a, b) => a.localeCompare(b, "id"));
  }, [rows]);
  const insFilteredRows = useMemo(
    () => (instrukturFilter === "ALL" ? rows : rows.filter((r) => (r.instruktur || []).some((it) => insKey(it) === instrukturFilter))),
    [rows, instrukturFilter],
  );
  const insSummary = useMemo(() => {
    if (instrukturFilter === "ALL") return null;
    const y = cursor.getFullYear(), m = cursor.getMonth();
    const mStart = new Date(y, m, 1).setHours(0, 0, 0, 0);
    const mEnd = new Date(y, m + 1, 0).setHours(0, 0, 0, 0);
    let count = 0, jp = 0;
    const list = [];
    rows.forEach((r) => {
      const ins = (r.instruktur || []).find((it) => insKey(it) === instrukturFilter);
      if (!ins) return;
      const ts = toDate(r.tgl_mulai).getTime(), te = toDate(r.tgl_selesai).getTime();
      if (isNaN(ts) || isNaN(te) || te < mStart || ts > mEnd) return;
      const insJp = (ins.periode && ins.periode.length)
        ? ins.periode.reduce((s, p) => s + (Number(p.jp) || 0), 0)
        : (Number(ins.jam_mengajar) || 0);
      count += 1; jp += insJp;
      list.push({ nm: r.nm_judul, jp: insJp });
    });
    return { count, jp, list };
  }, [rows, instrukturFilter, cursor]);
  const bebanAll = useMemo(() => {
    const y = cursor.getFullYear(), m = cursor.getMonth();
    const mStart = new Date(y, m, 1).setHours(0, 0, 0, 0);
    const mEnd = new Date(y, m + 1, 0).setHours(0, 0, 0, 0);
    const map = {};
    rows.forEach((r) => {
      const ts = toDate(r.tgl_mulai).getTime(), te = toDate(r.tgl_selesai).getTime();
      if (isNaN(ts) || isNaN(te) || te < mStart || ts > mEnd) return;
      (r.instruktur || []).forEach((ins) => {
        if (!ins.nama) return;
        const jp = (ins.periode && ins.periode.length)
          ? ins.periode.reduce((s, p) => s + (Number(p.jp) || 0), 0)
          : (Number(ins.jam_mengajar) || 0);
        const key = `${ins.nama}|${ins.nip || ""}`;
        const a = (map[key] = map[key] || { key, nama: ins.nama, nip: ins.nip || "", jp: 0, diklat: 0 });
        a.jp += jp; a.diklat += 1;
      });
    });
    return Object.values(map).sort((a, b) => b.jp - a.jp || a.nama.localeCompare(b.nama, "id"));
  }, [rows, cursor]);

  return (
    <div className="space-y-6" data-testid="kalender-page">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Kalender Pembelajaran</h1>
          <p className="text-muted-foreground mt-1">Visualisasi jadwal diklat per bulan atau per minggu. Saring berdasarkan instruktur atau ruangan. Klik jadwal untuk melihat timeline.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Select value={instrukturFilter} onValueChange={setInstrukturFilter}>
            <SelectTrigger data-testid="instruktur-filter-select" className="w-full sm:w-[260px] h-9">
              <SelectValue placeholder="Semua Instruktur" />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value="ALL">Semua Instruktur</SelectItem>
              {allInstruktur.map((k) => {
                const [n, p] = k.split("||");
                return (
                  <SelectItem key={k} value={k}>
                    {n}<span className="ml-1.5 font-mono text-xs text-muted-foreground">{p ? `NIP ${p}` : "NIP -"}</span>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
          <Select value={roomFilter} onValueChange={setRoomFilter}>
            <SelectTrigger data-testid="room-filter-select" className="w-[200px] h-9">
              <SelectValue placeholder="Semua Ruang" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Ruang</SelectItem>
              {allRooms.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
            </SelectContent>
          </Select>
          <div className="inline-flex rounded-md border border-border bg-card p-1">
          <button data-testid="view-bulan" onClick={() => setMode("bulan")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-sm font-medium transition-colors ${mode === "bulan" ? "bg-primary text-white" : "text-muted-foreground hover:bg-secondary"}`}>
            <LayoutGrid className="h-4 w-4" /> Bulanan
          </button>
          <button data-testid="view-minggu" onClick={() => setMode("minggu")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-sm font-medium transition-colors ${mode === "minggu" ? "bg-primary text-white" : "text-muted-foreground hover:bg-secondary"}`}>
            <Rows3 className="h-4 w-4" /> Mingguan
          </button>
          </div>
          <Button variant="outline" onClick={exportExcel} disabled={exporting} data-testid="kalender-export" className="gap-2 h-9">
            <FileDown className="h-4 w-4" /> {exporting ? "Mengekspor..." : "Export Excel"}
          </Button>
          <Button variant={showBeban ? "default" : "outline"} onClick={() => setShowBeban((v) => !v)} data-testid="toggle-beban" className="gap-2 h-9">
            <BarChart3 className="h-4 w-4" /> Beban Instruktur
          </Button>
        </div>
      </div>

      {shownConflicts.length > 0 && (
        <div data-testid="room-conflict-banner" className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <TriangleAlert className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">Bentrok penggunaan ruangan terdeteksi ({shownConflicts.length})</div>
            <ul className="mt-1 space-y-0.5 text-xs">
              {shownConflicts.slice(0, 5).map((c, i) => (
                <li key={i}>{c.ruang}: "{c.a}" &amp; "{c.b}" ({formatTanggal(new Date(c.start))} → {formatTanggal(new Date(c.end))})</li>
              ))}
              {shownConflicts.length > 5 && <li>+{shownConflicts.length - 5} bentrok lainnya</li>}
            </ul>
          </div>
        </div>
      )}

      {instrukturFilter !== "ALL" && insSummary && (
        <div data-testid="instruktur-beban-summary" className="rounded-md border border-border bg-card p-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="min-w-0">
              <div className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">Beban Mengajar · {insLabel(instrukturFilter)}</div>
              <div className="text-xs text-muted-foreground">{MONTHS[cursor.getMonth()]} {cursor.getFullYear()}</div>
            </div>
            <div data-testid="beban-total-jp" className="flex items-center gap-2 rounded-md bg-primary/10 px-3 py-1.5 text-primary">
              <Clock className="h-4 w-4" /><span className="font-display font-bold tabular-nums">{insSummary.jp} JP</span>
            </div>
            <div data-testid="beban-jumlah-diklat" className="flex items-center gap-2 rounded-md bg-secondary px-3 py-1.5">
              <CalendarDays className="h-4 w-4 text-muted-foreground" /><span className="font-display font-bold tabular-nums">{insSummary.count} diklat</span>
            </div>
          </div>
          {insSummary.list.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {insSummary.list.map((d, i) => (
                <li key={i} className="text-xs rounded border border-border bg-muted/40 px-2 py-1 truncate max-w-[280px]" title={d.nm}>{d.nm} · {d.jp} JP</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {showBeban && (
        <div data-testid="beban-all-panel" className="rounded-md border border-border bg-card overflow-hidden">
          <div className="px-4 py-3 border-b border-border bg-muted/40 flex items-center justify-between gap-2">
            <div className="font-display font-semibold text-sm flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" /> Beban Mengajar Semua Instruktur · {MONTHS[cursor.getMonth()]} {cursor.getFullYear()}
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-xs text-muted-foreground">{bebanAll.length} instruktur</span>
              {bebanAll.length > 0 && (
                <Button variant="outline" size="sm" onClick={exportBeban} disabled={exportingBeban} data-testid="beban-export" className="gap-1.5 h-8">
                  <FileDown className="h-3.5 w-3.5" /> {exportingBeban ? "Mengekspor..." : "Export"}
                </Button>
              )}
            </div>
          </div>
          {bebanAll.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">Tidak ada jadwal pada bulan ini.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-muted/30 text-muted-foreground text-xs uppercase tracking-wider">
                    <th className="text-left font-semibold px-4 py-2 w-10">#</th>
                    <th className="text-left font-semibold px-4 py-2">Instruktur</th>
                    <th className="text-left font-semibold px-4 py-2">NIP</th>
                    <th className="text-center font-semibold px-4 py-2">Jumlah Diklat</th>
                    <th className="text-right font-semibold px-4 py-2">Total JP</th>
                  </tr>
                </thead>
                <tbody>
                  {bebanAll.map((b, i) => (
                    <tr key={b.key} data-testid={`beban-row-${i}`} className="border-t border-border hover:bg-muted/20">
                      <td className="px-4 py-2 text-muted-foreground tabular-nums">{i + 1}</td>
                      <td className="px-4 py-2 font-medium">{b.nama}</td>
                      <td data-testid={`beban-nip-${i}`} className="px-4 py-2 font-mono text-xs text-muted-foreground">{b.nip || "-"}</td>
                      <td className="px-4 py-2 text-center tabular-nums">{b.diklat}</td>
                      <td className="px-4 py-2 text-right font-semibold tabular-nums">{b.jp} JP</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-border bg-muted/40 font-semibold">
                    <td className="px-4 py-2" colSpan={3}>Total</td>
                    <td className="px-4 py-2 text-center tabular-nums">{bebanAll.reduce((s, b) => s + b.diklat, 0)}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{bebanAll.reduce((s, b) => s + b.jp, 0)} JP</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}

      {mode === "bulan" ? (
        <MonthView rows={insFilteredRows} cursor={cursor} setCursor={setCursor} onSelect={setSelected} onDayClick={setDayView} roomFilter={roomFilter} instrukturFilter={instrukturFilter} />
      ) : (
        <WeekView rows={insFilteredRows} weekStart={weekStart} setWeekStart={setWeekStart} onSelect={setSelected} onDayClick={setDayView} roomFilter={roomFilter} instrukturFilter={instrukturFilter} />
      )}

      <div className="flex flex-wrap gap-3">
        {Object.keys(JENIS_COLOR).map((j) => (
          <Badge key={j} variant="outline" className={JENIS_COLOR[j]}>{j}</Badge>
        ))}
      </div>

      <DayDialog day={dayView} onClose={() => setDayView(null)} onSelect={setSelected} />
      <Dialog open={!!selected} onOpenChange={(o) => { if (!o) setSelected(null); }}>
        <DialogContent className="max-w-xl" data-testid="kalender-detail-dialog">
          <DialogHeader>
            <DialogTitle className="font-display">{selected?.nm_judul}</DialogTitle>
            <DialogDescription>{selected?.kode_judul} · Angkatan {selected?.angkatan}</DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-primary" /><span>{formatTanggal(selected.tgl_mulai)} → {formatTanggal(selected.tgl_selesai)}</span></div>
                <div className="flex items-center gap-2"><MapPin className="h-4 w-4 text-primary" /><span>{selected.ruang || "-"}</span></div>
                <div className="flex items-center gap-2"><Clock className="h-4 w-4 text-primary" /><span>{selected.jp} JP · {METODE_LABEL[selected.metode] || selected.metode}</span></div>
                <div className="flex items-center gap-2"><Users className="h-4 w-4 text-primary" /><span>{selected.instruktur?.length || 0} instruktur</span></div>
                <div className="flex items-center gap-2"><Users className="h-4 w-4 text-primary" /><span>Online: {selected.peserta_online_calc ?? 0} · Offline: {selected.peserta_offline_calc ?? 0}</span></div>
                <div className="flex items-center gap-2"><BedDouble className="h-4 w-4 text-primary" /><span data-testid="detail-mess">Mess (menginap): {selected.peserta_mess ?? 0} peserta{["ICT", "BL", "HL"].includes(selected.metode) && (selected.peserta_mess ?? 0) > 0 && <span className="ml-1 text-xs text-muted-foreground">({selected.mess_sumber || "Rencana"}{selected.metode === "BL" ? " praktik" : selected.metode === "HL" ? " offline" : ""})</span>}{messRange(selected) && <span data-testid="detail-mess-periode" className="block text-xs text-muted-foreground">Periode mess (H-1 s/d H+1): {formatTanggal(messRange(selected).tgl_mulai)} → {formatTanggal(messRange(selected).tgl_selesai)}</span>}{selected.menginap_luar && <span data-testid="detail-menginap-luar" className="block text-xs font-medium text-violet-700">Peserta menginap di luar UPDL: {selected.lokasi_menginap || "-"}</span>}</span></div>
              </div>
              {(selected.instruktur || []).length > 0 && (
                <div data-testid="detail-instruktur" className="rounded-md border border-border p-3 space-y-1">
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Instruktur</div>
                  {selected.instruktur.map((it, i) => (
                    <div key={i} data-testid={`detail-instruktur-${i}`} className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-medium">{it.nama}</span>
                      <span className="font-mono text-xs text-muted-foreground">NIP: {it.nip || "-"}</span>
                    </div>
                  ))}
                </div>
              )}
              {selected.metode === "BL" && (
                <div data-testid="detail-sesi-bl" className="rounded-md border border-border bg-muted/20 p-3 space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Sesi Blended Learning</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="flex items-center gap-2">
                      <CalendarDays className="h-4 w-4 text-sky-600" />
                      <span><span className="font-medium">Teori (DL · online):</span> {selected.sesi_teori?.tgl_mulai ? `${formatTanggal(selected.sesi_teori.tgl_mulai)} → ${formatTanggal(selected.sesi_teori.tgl_selesai)}` : "belum diisi"}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <BedDouble className="h-4 w-4 text-amber-600" />
                      <span><span className="font-medium">Praktik (ICT · offline):</span> {selected.sesi_praktik?.tgl_mulai ? `${formatTanggal(selected.sesi_praktik.tgl_mulai)} → ${formatTanggal(selected.sesi_praktik.tgl_selesai)}` : "belum diisi"}</span>
                    </div>
                  </div>
                </div>
              )}
              <div>
                <InstrukturTimeline training={selected} />
              </div>
              {(selected.ruang_jadwal?.length || 0) > 0 && (
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">Timeline Penggunaan Ruangan</div>
                  <RuangTimeline training={selected} />
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
