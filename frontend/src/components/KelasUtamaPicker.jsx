import { Combobox } from "@/components/Combobox";
import { Users } from "lucide-react";
import { formatTanggal } from "@/lib/constants";

export function KelasUtamaPicker({ form, set, allTrainings, editingId }) {
  const options = (allTrainings || [])
    .filter((t) => t.id !== editingId && !t.kelas_gabungan && t.jenis_diklat !== "PINJAM-SEWA")
    .map((t) => ({ value: t.id, label: `${t.nm_judul} · ${formatTanggal(t.tgl_mulai)} – ${formatTanggal(t.tgl_selesai)}` }));
  const utama = (allTrainings || []).find((t) => t.id === form.kelas_utama_id);

  const pick = (id) => {
    const t = (allTrainings || []).find((x) => x.id === id);
    set("kelas_utama_id", id);
    if (t) {
      set("ruang", t.ruang || "");
      set("ruang_jadwal", (t.ruang_jadwal || []).map((r) => ({ ruang: r.ruang || "", tgl_mulai: r.tgl_mulai || "", tgl_selesai: r.tgl_selesai || "" })));
    }
  };

  return (
    <div data-testid="kelas-utama-section" className="border-2 border-orange-300 rounded-md bg-orange-50/50 p-4 space-y-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-orange-800">
        <Users className="h-4 w-4" /> Kelas Utama
      </div>
      <Combobox testid="kelas-utama-select" options={options} value={form.kelas_utama_id || ""} onChange={pick}
        placeholder="Pilih kelas utama yang digabung..." empty="Kelas tidak ditemukan." />
      <p className="text-[11px] text-orange-700">Ruang kelas otomatis disalin dari kelas utama. Instruktur mengikuti kelas utama.</p>
      {utama && (
        <div data-testid="kelas-utama-instruktur" className="rounded-md border border-border bg-card p-3 space-y-1">
          <div className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">Instruktur kelas utama</div>
          {(utama.instruktur || []).length === 0 && <div className="text-sm text-muted-foreground">Belum ada instruktur pada kelas utama.</div>}
          {(utama.instruktur || []).map((it, i) => (
            <div key={i} data-testid={`kelas-utama-instruktur-${i}`} className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
              <span className="font-medium">{it.nama}</span>
              <span className="font-mono text-xs text-muted-foreground">NIP: {it.nip || "-"} · {it.jam_mengajar || 0} JP</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
