import { useEffect, useMemo, useState } from "react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import { JENIS_COLOR, formatTanggal } from "@/lib/constants";

const DAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const MONTHS = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];

function toDate(s) { const d = new Date(s); d.setHours(0,0,0,0); return d; }

export default function Kalender() {
  const [rows, setRows] = useState([]);
  const [cursor, setCursor] = useState(() => { const d = new Date(); d.setDate(1); return d; });

  useEffect(() => { api.get("/trainings").then((r) => setRows(r.data)).catch(() => {}); }, []);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  const cells = useMemo(() => {
    const first = new Date(year, month, 1);
    const startOffset = (first.getDay() + 6) % 7; // Monday-first
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const arr = [];
    for (let i = 0; i < startOffset; i++) arr.push(null);
    for (let d = 1; d <= daysInMonth; d++) arr.push(new Date(year, month, d));
    while (arr.length % 7 !== 0) arr.push(null);
    return arr;
  }, [year, month]);

  const eventsFor = (date) => {
    if (!date) return [];
    const t = toDate(date).getTime();
    return rows.filter((r) => {
      if (!r.tgl_mulai || !r.tgl_selesai) return false;
      return t >= toDate(r.tgl_mulai).getTime() && t <= toDate(r.tgl_selesai).getTime();
    });
  };

  const shift = (delta) => setCursor(new Date(year, month + delta, 1));
  const today = toDate(new Date()).getTime();

  return (
    <div className="space-y-6" data-testid="kalender-page">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Kalender Pembelajaran</h1>
          <p className="text-muted-foreground mt-1">Visualisasi jadwal diklat per bulan.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => shift(-1)} data-testid="cal-prev"><ChevronLeft className="h-4 w-4" /></Button>
          <div className="font-display font-semibold text-lg w-44 text-center flex items-center justify-center gap-2">
            <CalendarDays className="h-4 w-4 text-primary" /> {MONTHS[month]} {year}
          </div>
          <Button variant="outline" size="icon" onClick={() => shift(1)} data-testid="cal-next"><ChevronRight className="h-4 w-4" /></Button>
        </div>
      </div>

      <div className="bg-card border border-border rounded-md overflow-hidden">
        <div className="grid grid-cols-7 border-b border-border bg-muted/60">
          {DAYS.map((d) => (
            <div key={d} className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {cells.map((date, i) => {
            const events = eventsFor(date);
            const isToday = date && toDate(date).getTime() === today;
            return (
              <div key={i} className={`min-h-[104px] border-b border-r border-border p-1.5 ${!date ? "bg-muted/20" : "bg-card"}`}>
                {date && (
                  <>
                    <div className={`text-xs font-semibold mb-1 h-6 w-6 flex items-center justify-center rounded-full ${isToday ? "bg-primary text-white" : "text-foreground"}`}>
                      {date.getDate()}
                    </div>
                    <div className="space-y-1">
                      {events.slice(0, 3).map((e) => (
                        <div key={e.id} title={e.nm_judul}
                          className={`text-[10px] leading-tight px-1.5 py-1 rounded border truncate ${JENIS_COLOR[e.jenis_diklat] || "bg-secondary"}`}>
                          {e.nm_judul}
                        </div>
                      ))}
                      {events.length > 3 && (
                        <div className="text-[10px] text-muted-foreground px-1">+{events.length - 3} lainnya</div>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        {Object.keys(JENIS_COLOR).map((j) => (
          <Badge key={j} variant="outline" className={JENIS_COLOR[j]}>{j}</Badge>
        ))}
      </div>
    </div>
  );
}
