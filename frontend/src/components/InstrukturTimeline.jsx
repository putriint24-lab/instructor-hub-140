import { formatTanggal } from "@/lib/constants";

const BAR_COLORS = [
  "#007AFF", "#14B8A6", "#F59E0B", "#8B5CF6", "#EF4444",
  "#10B981", "#EC4899", "#0EA5E9", "#F97316", "#6366F1",
];

function toTs(s) {
  if (!s) return null;
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d.setHours(0, 0, 0, 0);
}

const DAY = 86400000;

export function detectOverlaps(instruktur = []) {
  const items = instruktur
    .map((it, idx) => ({ idx, nama: it.nama, s: toTs(it.tgl_mulai_mengajar), e: toTs(it.tgl_selesai_mengajar) }))
    .filter((x) => x.s != null && x.e != null);
  const pairs = [];
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      if (items[i].s <= items[j].e && items[j].s <= items[i].e) {
        pairs.push([items[i].nama, items[j].nama]);
      }
    }
  }
  return pairs;
}

export function InstrukturTimeline({ training }) {
  const instruktur = training?.instruktur || [];
  const tStart = toTs(training?.tgl_mulai);
  const tEnd = toTs(training?.tgl_selesai);
  const starts = instruktur.flatMap((i) => (i.periode && i.periode.length ? i.periode.map((p) => toTs(p.tgl_mulai)) : [toTs(i.tgl_mulai_mengajar)])).filter((x) => x != null);
  const ends = instruktur.flatMap((i) => (i.periode && i.periode.length ? i.periode.map((p) => toTs(p.tgl_selesai)) : [toTs(i.tgl_selesai_mengajar)])).filter((x) => x != null);
  const min = Math.min(...[tStart, ...starts].filter((x) => x != null));
  const max = Math.max(...[tEnd, ...ends].filter((x) => x != null));
  const span = Math.max(max - min + DAY, DAY);

  if (instruktur.length === 0) {
    return <p className="text-xs text-muted-foreground py-2">Belum ada instruktur.</p>;
  }

  return (
    <div className="space-y-2" data-testid="instruktur-timeline">
      <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        <span>{formatTanggal(training?.tgl_mulai)}</span>
        <span>{formatTanggal(training?.tgl_selesai)}</span>
      </div>
      <div className="space-y-1.5">
        {instruktur.map((it, i) => {
          const color = BAR_COLORS[i % BAR_COLORS.length];
          const periods = (it.periode && it.periode.length)
            ? it.periode
            : [{ tgl_mulai: it.tgl_mulai_mengajar, tgl_selesai: it.tgl_selesai_mengajar }];
          const valid = periods.filter((p) => toTs(p.tgl_mulai) != null && toTs(p.tgl_selesai) != null);
          return (
            <div key={i} className="flex items-center gap-2" data-testid={`timeline-row-${i}`}>
              <div className="w-28 shrink-0 truncate text-xs font-medium" title={it.nama}>{it.nama}</div>
              <div className="relative flex-1 h-5 rounded bg-muted/70 overflow-hidden">
                {valid.length === 0 ? (
                  <span className="absolute inset-0 flex items-center pl-2 text-[10px] text-muted-foreground italic">Tanggal belum diatur</span>
                ) : valid.map((p, k) => {
                  const s = toTs(p.tgl_mulai);
                  const e = toTs(p.tgl_selesai);
                  const left = ((s - min) / span) * 100;
                  const width = Math.max(((e - s + DAY) / span) * 100, 2);
                  return (
                    <div key={k} className="absolute top-0 h-full rounded flex items-center px-1.5"
                      style={{ left: `${left}%`, width: `${width}%`, backgroundColor: color }}
                      title={`${formatTanggal(p.tgl_mulai)} → ${formatTanggal(p.tgl_selesai)}${p.jp != null ? ` · ${p.jp} JP` : ""}`}>
                      <span className="text-[9px] font-semibold text-white truncate">{p.jp != null ? `${p.jp} JP` : formatTanggal(p.tgl_mulai)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
