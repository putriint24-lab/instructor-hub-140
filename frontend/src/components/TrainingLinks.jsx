import { MessageCircle, Video, Copy } from "lucide-react";
import { toast } from "sonner";

export const copyText = async (text, label) => {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text; document.body.appendChild(ta); ta.select();
    document.execCommand("copy"); document.body.removeChild(ta);
  }
  toast.success(`${label} disalin`);
};

const LinkBtn = ({ href, label, Icon, on, testid }) => {
  const base = "inline-flex items-center gap-1 h-7 px-2 rounded-md text-xs font-semibold border transition-colors";
  if (!href) {
    return (
      <span data-testid={`${testid}-empty`} title={`${label} belum diisi`} className={`${base} bg-muted/40 text-muted-foreground/60 border-border cursor-not-allowed`}>
        <Icon className="h-3.5 w-3.5" />{label}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center">
      <a data-testid={testid} href={href} target="_blank" rel="noopener noreferrer" title={href} className={`${base} rounded-r-none ${on}`}>
        <Icon className="h-3.5 w-3.5" />{label}
      </a>
      <button type="button" data-testid={`${testid}-copy`} title={`Salin link ${label}`} onClick={() => copyText(href, `Link ${label}`)}
        className={`${base} rounded-l-none border-l-0 px-1.5 ${on}`}>
        <Copy className="h-3 w-3" />
      </button>
    </span>
  );
};

export function TrainingLinks({ r }) {
  const zoom = ["DL", "BL", "HL"].includes(r.metode);
  return (
    <div className="flex items-center justify-center gap-1">
      <LinkBtn href={r.link_wag} label="WAG" Icon={MessageCircle} testid={`link-wag-${r.id}`}
        on="bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100" />
      {zoom && (
        <LinkBtn href={r.link_zoom} label="Zoom" Icon={Video} testid={`link-zoom-${r.id}`}
          on="bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100" />
      )}
    </div>
  );
}
