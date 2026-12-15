import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const BIDANG_OPTIONS = ["Bidang PMP", "Bidang PKP", "Bidang P&K", "Bidang OEA1", "Bidang OEA2", "Bidang OEA3", "Bidang EA1", "Bidang EA2", "Bidang SA"];
export const penugasanAktif = (form) => !["IKP-KKJ", "PINJAM-SEWA"].includes(form.jenis_diklat);
export const costAktif = penugasanAktif;

export function CostFields({ form, set }) {
  if (!costAktif(form)) return null;
  const field = (key, label, ph, testid) => (
    <div className="space-y-1.5">
      <Label className="text-xs uppercase tracking-wider font-semibold">{label}</Label>
      <Input data-testid={testid} inputMode="numeric" value={form[key] || ""} placeholder={ph}
        onChange={(e) => set(key, e.target.value.replace(/\D/g, ""))} />
      {!(form[key] || "").trim() && (
        <p className="text-xs text-amber-600" data-testid={`${testid}-warning`}>Belum diisi, dibutuhkan untuk input VIP</p>
      )}
    </div>
  );
  return (
    <>
      {field("kode_cost_center", "Kode Cost Center", "Contoh: 82120111", "form-cost-center-input")}
      {field("kode_gl_account", "Kode GL Account", "Contoh: 6105300200", "form-gl-account-input")}
    </>
  );
}

export function BidangSelect({ form, field, label, set }) {
  const aktif = penugasanAktif(form);
  const testid = `form-${field.replace("_", "-")}-select`;
  return (
    <div className="space-y-1.5">
      <Label className={`text-xs uppercase tracking-wider font-semibold ${aktif ? "" : "text-muted-foreground"}`}>{label}</Label>
      <Select value={aktif ? form[field] || undefined : undefined} onValueChange={(v) => set(field, v)} disabled={!aktif}>
        <SelectTrigger data-testid={testid}>
          <SelectValue placeholder={aktif ? `Pilih ${label.toLowerCase()}` : `Tidak berlaku untuk ${form.jenis_diklat}`} />
        </SelectTrigger>
        <SelectContent>
          {BIDANG_OPTIONS.map((o) => <SelectItem key={o} value={o} data-testid={`${testid}-${o}`}>{o}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}
