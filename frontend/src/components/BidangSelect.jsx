import { useEffect } from "react";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const BIDANG_OPTIONS = ["Bidang PMP", "Bidang PKP", "Bidang P&K", "Bidang OEA1", "Bidang OEA2", "Bidang OEA3", "Bidang EA1", "Bidang EA2", "Bidang SA"];
const FORM_BIDANG = BIDANG_OPTIONS.filter((b) => b !== "Bidang PKP");
export const penugasanAktif = (form) => !["IKP-KKJ", "PINJAM-SEWA"].includes(form.jenis_diklat);
export const costAktif = (form) => form.jenis_diklat !== "PINJAM-SEWA";

const GL_OPTIONS = [["6105300200", "Beban Jasdik"]];
const CC_IKP = [["821300024I", "ManajerUdiklat8213"], ["821300064I", "MB PLKSN PMBJ8213"]];
const CC_BIDANG = {
  "Bidang PMP": [["8820101024A", "SRM PMP"], ["820101054A", "Man Ren, Eva Pemb, & Kin"], ["820101044A", "Man Ren dan Eva Pemb Anak Prshn"], ["820101014A", "Man Lola Pemb, Ass, & Sert"], ["820101064A", "Man Manj Mutu & Sist Manj Trntgrs"], ["82200115", "Man Manj Pengetahuan", true]],
  "Bidang EA2": [["820103064I", "SRM Enabler Academy 2"], ["820103024I", "Man Acd Leadership"], ["820103014I", "Man Acd Bus Dev"], ["820103054I", "Man Acd Ris & Kepth"], ["820103034I", "Man Acd Legal & Reg"], ["820103044I", "Man Acd Keu"]],
  "Bidang P&K": [["820104064I", "SRM Pngmbgn & Kmtrn"], ["820104024I", "Man Lola Kmitrn & Rnt Psk"], ["820104054I", "Man Pngmbgn Instr, Assr, & Kons"], ["820104034I", "Man Pngmbgn Mat Dig"], ["820104014I", "Man Pngmbgn Prajab & Purna"], ["820104044I", "Man Pngmbngn Lab"]],
  "Bidang OEA1": [["820102064I", "SRM OEA 1"], ["820102024I", "Man Acd Konstr & Manj Proyk"], ["820102034I", "Man Acd Supply Chain"], ["820102054I", "Man Acd Manj Kit"], ["820102044I", "Man Acd Enrg Primer"]],
  "Bidang OEA2": [["820109044I", "SRM OEA 2"], ["820109034I", "Man Acd Transm"], ["820109014I", "Man Acd OpSis & Fasop"], ["820109024I", "Man Acd Ren Sist & Aset Manj"]],
  "Bidang OEA3": [["820106044A", "SRM OEA 3"], ["820106034A", "Man Acd Distr"], ["820106014I", "Man Acd Niaga, Sar, & Penj"], ["820106024I", "Man Acd Cust Exp dan YanGan"]],
  "Bidang EA1": [["820108064I", "SRM EA 1"], ["820100184I", "Man Acd HC & GA"], ["820108024I", "Man Acd Pnlt & Pngmbngn, HarList & Sert"], ["820108034I", "Man Acd Corp Secrtry"], ["820108044I", "Man Acd Dig & TI"], ["820108054I", "Man Acd HSSE"]],
  "Bidang SA": [["820107054I", "SRM SA"], ["820107014I", "Man Acd Smrt Grd & Dkrbn Sist Erg"], ["820107024I", "Man Acd Erg Baru & Erg Strg Syst"], ["820107034I", "Man Acd Erg Trbrkn"], ["820107044I", "Man Acd Non Tech Sust"]],
};
const ccOptions = (form) => (form.jenis_diklat === "IKP-KKJ" ? CC_IKP : CC_BIDANG[form.sumber_anggaran] || []);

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
  const cc = ccOptions(form);
  useEffect(() => {
    if (aktif && !form.kode_gl_account) set("kode_gl_account", GL_OPTIONS[0][0]);
  }, [aktif, form.kode_gl_account]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (aktif && form.kode_cost_center && cc.length && !cc.some(([k]) => k === form.kode_cost_center)) set("kode_cost_center", "");
  }, [form.jenis_diklat, form.sumber_anggaran]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <CodeSelect form={form} set={set} field="kode_cost_center" label="Kode Cost Center" options={cc} off={!aktif}
        testid="form-cost-center-input" emptyHint="Pilih Sumber Anggaran terlebih dahulu" />
      <CodeSelect form={form} set={set} field="kode_gl_account" label="Kode GL Account" options={GL_OPTIONS} off={!aktif}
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
