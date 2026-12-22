import { useEffect, useState } from "react";
import api from "@/lib/api";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const BIDANG_OPTIONS = ["Bidang PMP", "Bidang PKP", "Bidang P&K", "Bidang OEA1", "Bidang OEA2", "Bidang OEA3", "Bidang EA1", "Bidang EA2", "Bidang SA"];
const FORM_BIDANG = BIDANG_OPTIONS.filter((b) => b !== "Bidang PKP");
export const penugasanAktif = (form) => !["IKP-KKJ", "PINJAM-SEWA"].includes(form.jenis_diklat);
export const costAktif = (form) => form.jenis_diklat !== "PINJAM-SEWA";

export const CC_GROUPS = ["IKP-KKJ", ...FORM_BIDANG];
const ccOptions = (form, list) => {
  const grup = form.jenis_diklat === "IKP-KKJ" ? "IKP-KKJ" : form.sumber_anggaran;
  return list.filter((c) => c.grup === grup).map((c) => [c.kode, c.nama, !c.aktif]);
};

function useMaster(path) {
  const [list, setList] = useState(null);
  useEffect(() => {
    api.get(path).then(({ data }) => setList(data)).catch(() => setList([]));
  }, [path]);
  return list;
}

function CodeSelect({ form, set, field, label, options, testid, emptyHint, off }) {
  const value = off ? "" : form[field] || "";
  const opts = value && !options.some(([k]) => k === value) ? [...options, [value, "kode lama"]] : options;
  return (
    <div className="space-y-1.5">
      <Label className={`text-xs uppercase tracking-wider font-semibold ${off ? "text-muted-foreground" : ""}`}>{label}</Label>
      <Select key={`${value}-${opts.length}-${off}`} value={value || undefined} onValueChange={(v) => set(field, v)} disabled={off || !opts.length}>
        <SelectTrigger data-testid={testid}>
          <SelectValue placeholder={off ? `Tidak berlaku untuk ${form.jenis_diklat}` : opts.length ? `Pilih ${label.toLowerCase()}` : emptyHint} />
        </SelectTrigger>
        <SelectContent>
          {opts.map(([k, n, dis]) => <SelectItem key={k} value={k} disabled={dis} data-testid={`${testid}-${k}`}>{k} ({n}){dis ? " · nonaktif" : ""}</SelectItem>)}
        </SelectContent>
      </Select>
      {!off && !value && opts.length > 0 && (
        <p className="text-xs text-amber-600" data-testid={`${testid}-warning`}>Belum diisi, dibutuhkan untuk input VIP</p>
      )}
    </div>
  );
}

export function CostFields({ form, set }) {
  const aktif = costAktif(form);
  const list = useMaster("/master/cost-center");
  const cc = ccOptions(form, list || []);
  const gl = (useMaster("/master/gl-account") || []).map((g) => [g.kode, g.nama, !g.aktif]);
  const glAktif = gl.filter(([, , dis]) => !dis);
  useEffect(() => {
    if (aktif && !form.kode_gl_account && glAktif.length === 1) set("kode_gl_account", glAktif[0][0]);
  }, [aktif, form.kode_gl_account, glAktif.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (list && aktif && form.kode_cost_center && cc.length && !cc.some(([k]) => k === form.kode_cost_center)) set("kode_cost_center", "");
  }, [form.jenis_diklat, form.sumber_anggaran]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <CodeSelect form={form} set={set} field="kode_cost_center" label="Kode Cost Center" options={cc} off={!aktif}
        testid="form-cost-center-input" emptyHint="Pilih Sumber Anggaran terlebih dahulu" />
      <CodeSelect form={form} set={set} field="kode_gl_account" label="Kode GL Account" options={gl} off={!aktif}
        testid="form-gl-account-input" emptyHint="-" />
    </>
  );
}

export function BidangSelect({ form, field, label, set }) {
  const aktif = penugasanAktif(form);
  const testid = `form-${field.replace("_", "-")}-select`;
  const value = form[field] || "";
  const opts = value && !FORM_BIDANG.includes(value) ? [...FORM_BIDANG, value] : FORM_BIDANG;
  return (
    <div className="space-y-1.5">
      <Label className={`text-xs uppercase tracking-wider font-semibold ${aktif ? "" : "text-muted-foreground"}`}>{label}</Label>
      <Select key={`${aktif}`} value={aktif ? value || undefined : undefined} onValueChange={(v) => set(field, v)} disabled={!aktif}>
        <SelectTrigger data-testid={testid}>
          <SelectValue placeholder={aktif ? `Pilih ${label.toLowerCase()}` : `Tidak berlaku untuk ${form.jenis_diklat}`} />
        </SelectTrigger>
        <SelectContent>
          {opts.map((o) => <SelectItem key={o} value={o} data-testid={`${testid}-${o}`}>{o}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}
