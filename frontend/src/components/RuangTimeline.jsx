import { formatTanggal } from "@/lib/constants";
import { expandRoomSegments } from "@/lib/roomUtils";

const BAR_COLORS = ["#0EA5E9", "#8B5CF6", "#14B8A6", "#F59E0B", "#EF4444", "#10B981", "#EC4899", "#6366F1"];
const DAY = 86400000;

function toTs(s) {
  if (!s) return null;
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d.setHours(0, 0, 0, 0);
}

export function RuangTimeline({ training }) {
  const segments = expandRoomSegments(training);
  const tStart = toTs(training?.tgl_mulai);
  const tEnd = toTs(training?.tgl_selesai);
  const starts = segments.map((s) => toTs(s.tgl_mulai)).filter((x) => x != null);
  const ends = segments.map((s) => toTs(s.tgl_selesai)).filter((x) => x != null);
  const min = Math.min(...[tStart, ...starts].filter((x) => x != null));
  const max = Math.max(...[tEnd, ...ends].filter((x) => x != null));
  const span = Math.max(max - min + DAY, DAY);

  if (segments.length === 0) {
    return <p className="text-xs text-muted-foreground py-2">Belum ada ruangan.</p>;
  }

  return (
    <div className="space-y-1.5" data-testid="ruang-timeline">
      {segments.map((seg, i) => {
        const s = toTs(seg.tgl_mulai);
        const e = toTs(seg.tgl_selesai);
        const color = BAR_COLORS[i % BAR_COLORS.length];
        const hasDates = s != null && e != null;
        const left = hasDates ? ((s - min) / span) * 100 : 0;
        const width = hasDates ? Math.max(((e - s + DAY) / span) * 100, 2) : 0;
        return (
          <div key={i} className="flex items-center gap-2" data-testid={`ruang-timeline-row-${i}`}>
            <div className="w-28 shrink-0 truncate text-xs font-medium" title={seg.ruang}>{seg.ruang}</div>
            <div className="relative flex-1 h-5 rounded bg-muted/70 overflow-hidden">
              {hasDates && (
                <div className="absolute top-0 h-full rounded flex items-center px-1.5"
                  style={{ left: `${left}%`, width: `${width}%`, backgroundColor: color }}
                  title={`${formatTanggal(seg.tgl_mulai)} → ${formatTanggal(seg.tgl_selesai)}`}>
                  <span className="text-[9px] font-semibold text-white truncate">{formatTanggal(seg.tgl_mulai)}</span>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
