import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CheckCircle2, XCircle, Clock } from "lucide-react";
import { toast } from "sonner";
import api, { formatApiErrorDetail } from "@/lib/api";

export const suratState = (nomor, status) =>
  (nomor || "").trim() ? "Sudah" : status === "Diproses" ? "Diproses" : "Belum";

const STYLE = {
  Sudah: { cls: "bg-emerald-100 text-emerald-700 border-emerald-200 hover:bg-emerald-200", Icon: CheckCircle2 },
  Diproses: { cls: "bg-amber-100 text-amber-800 border-amber-300 hover:bg-amber-200", Icon: Clock },
  Belum: { cls: "bg-rose-100 text-rose-700 border-rose-200 hover:bg-rose-200", Icon: XCircle },
};

export function SuratStatus({ title, nomor, status, extra, testid, na, tid, jenis, onUpdated }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  if (na) {
    return (
      <span data-testid={`${testid}-na`} title="PINJAM-SEWA: tanggung jawab pihak penyewa"
        className="inline-flex items-center h-7 px-2 rounded-md text-xs font-semibold border bg-muted/40 text-muted-foreground border-border">
        N/A
      </span>
    );
  }
  const state = suratState(nomor, status);
  const { cls, Icon } = STYLE[state];

  const save = async (next) => {
    if (next === "Sudah" && !draft.trim()) return toast.error("Isi nomor surat terlebih dahulu");
    setSaving(true);
    try {
      await api.patch(`/trainings/${tid}/surat`, { jenis, status: next, nomor: next === "Sudah" ? draft.trim() : "" });
      toast.success(`${title}: ${next}`);
      setOpen(false);
      onUpdated?.();
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail) || "Gagal mengubah status surat");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (o) setDraft(nomor || ""); }}>
      <PopoverTrigger asChild>
        <button type="button" data-testid={testid} title={`Klik untuk melihat/mengubah ${title}`}
          className={`inline-flex items-center gap-1 h-7 px-2 rounded-md text-xs font-semibold border transition-colors ${cls}`}>
          <Icon className="h-3.5 w-3.5" />{state}
        </button>
      </PopoverTrigger>
      <PopoverContent data-testid={`${testid}-detail`} className="w-80 text-sm space-y-3">
        <div>
          <div className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">{title}</div>
          <div className={`font-mono break-all ${state === "Sudah" ? "" : state === "Diproses" ? "text-amber-700" : "text-rose-600"}`}>
            {state === "Sudah" ? nomor : state === "Diproses" ? "Sedang diproses (approval manajemen)" : "Belum diinputkan"}
          </div>
        </div>
        {extra && (
          <div>
            <div className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">{extra.label}</div>
            <div className="break-words">{extra.value || "-"}</div>
          </div>
        )}
        <div className="border-t border-border pt-3 space-y-2">
          <div className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">Ubah status</div>
          <div className="grid grid-cols-2 gap-2">
            <Button size="sm" variant="outline" disabled={saving || state === "Belum"} data-testid={`${testid}-set-belum`}
              className="border-rose-200 text-rose-700 hover:bg-rose-50" onClick={() => save("Belum")}>Belum</Button>
            <Button size="sm" variant="outline" disabled={saving || state === "Diproses"} data-testid={`${testid}-set-diproses`}
              className="border-amber-300 text-amber-800 hover:bg-amber-50" onClick={() => save("Diproses")}>Diproses</Button>
          </div>
          <div className="flex gap-2">
            <Input data-testid={`${testid}-nomor-input`} value={draft} onChange={(e) => setDraft(e.target.value)}
              placeholder="Nomor surat" className="h-8 font-mono text-xs" />
            <Button size="sm" disabled={saving} data-testid={`${testid}-set-sudah`}
              className="bg-emerald-600 hover:bg-emerald-700 text-white shrink-0" onClick={() => save("Sudah")}>Sudah</Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
