import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CheckCircle2, XCircle } from "lucide-react";

export function SuratStatus({ title, nomor, extra, testid, na }) {
  if (na) {
    return (
      <span data-testid={`${testid}-na`} title="PINJAM-SEWA: tanggung jawab pihak penyewa"
        className="inline-flex items-center h-7 px-2 rounded-md text-xs font-semibold border bg-muted/40 text-muted-foreground border-border">
        N/A
      </span>
    );
  }
  const ok = !!(nomor || "").trim();
  const cls = ok
    ? "bg-emerald-100 text-emerald-700 border-emerald-200 hover:bg-emerald-200"
    : "bg-rose-100 text-rose-700 border-rose-200 hover:bg-rose-200";
  const Icon = ok ? CheckCircle2 : XCircle;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" data-testid={testid} title={`Klik untuk melihat ${title}`}
          className={`inline-flex items-center gap-1 h-7 px-2 rounded-md text-xs font-semibold border transition-colors ${cls}`}>
          <Icon className="h-3.5 w-3.5" />{ok ? "Sudah" : "Belum"}
        </button>
      </PopoverTrigger>
      <PopoverContent data-testid={`${testid}-detail`} className="w-72 text-sm space-y-2">
        <div className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">{title}</div>
        <div className={`font-mono break-all ${ok ? "" : "text-rose-600"}`}>{ok ? nomor : "Belum diinputkan"}</div>
        {extra && (
          <div>
            <div className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">{extra.label}</div>
            <div className="break-words">{extra.value || "-"}</div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
