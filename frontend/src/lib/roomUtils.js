// Expand a training into concrete room-usage segments.
// If ruang_jadwal entries exist (with dates), use them; otherwise the main
// room covers the whole training period.
export function expandRoomSegments(training) {
  const rj = (training?.ruang_jadwal || []).filter((r) => r.ruang && r.tgl_mulai && r.tgl_selesai);
  if (rj.length > 0) {
    return rj.map((r) => ({
      ruang: r.ruang,
      tgl_mulai: r.tgl_mulai,
      tgl_selesai: r.tgl_selesai,
    }));
  }
  return [{
    ruang: training?.ruang || "Tanpa Ruang",
    tgl_mulai: training?.tgl_mulai,
    tgl_selesai: training?.tgl_selesai,
  }];
}

// Rooms that can be used by multiple trainings at once (online/zoom, and the
// "Lapangan Praktek" field shared by several classes) — excluded from conflict detection.
export function isSharedRoom(name) {
  return /zoom|lapangan\s*prakt[ei]k/i.test(name || "");
}

function ts(s) {
  if (!s) return null;
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d.setHours(0, 0, 0, 0);
}

// Detect room conflicts across trainings: same room, overlapping dates,
// different training. Returns [{ruang, a, b, start, end}].
export function detectRoomConflicts(trainings = []) {
  const byRoom = {};
  trainings.forEach((t) => {
    if (t.kelas_gabungan) return;
    expandRoomSegments(t).forEach((seg) => {
      if (isSharedRoom(seg.ruang)) return;
      const s = ts(seg.tgl_mulai);
      const e = ts(seg.tgl_selesai);
      if (s == null || e == null) return;
      (byRoom[seg.ruang] = byRoom[seg.ruang] || []).push({ s, e, nm: t.nm_judul, id: t.id, seg });
    });
  });
  const conflicts = [];
  Object.entries(byRoom).forEach(([ruang, segs]) => {
    for (let i = 0; i < segs.length; i++) {
      for (let j = i + 1; j < segs.length; j++) {
        if (segs[i].id === segs[j].id) continue;
        if (segs[i].s <= segs[j].e && segs[j].s <= segs[i].e) {
          conflicts.push({
            ruang,
            a: segs[i].nm,
            b: segs[j].nm,
            start: Math.max(segs[i].s, segs[j].s),
            end: Math.min(segs[i].e, segs[j].e),
          });
        }
      }
    }
  });
  return conflicts;
}
