import { useEffect } from "react";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const BIDANG_OPTIONS = ["Bidang PMP", "Bidang PKP", "Bidang P&K", "Bidang OEA1", "Bidang OEA2", "Bidang OEA3", "Bidang EA1", "Bidang EA2", "Bidang SA"];
const FORM_BIDANG = BIDANG_OPTIONS.filter((b) => b !== "Bidang PKP");
export const penugasanAktif = (form) => !["IKP-KKJ", "PINJAM-SEWA"].includes(form.jenis_diklat);
export const costAktif = (form) => form.jenis_diklat !== "PINJAM-SEWA";

const GL_OPTIONS = [["6105300200", "Beban Jasdik"]];
const CC_IKP = [["82201330", "ManajerUdiklat8213"], ["82201332", "MB PLKSN PMBJ8213"]];
const CC_BIDANG = {
  "Bidang PMP": [["8212110", "SRM PMP"], ["8212111", "Man Ren, Eva Pemb, & Kin"], ["8212112", "Man Ren dan Eva Pemb Anak Prshn"], ["8212113", "Man Lola Pemb, Ass, & Sert"], ["82120112", "Man Manj Mutu & Sist Manj Trntgrs"], ["82200115", "Man Manj Pengetahuan", true]],
  "Bidang EA2": [["8220130", "SRM Enabler Academy 2"], ["8220131", "Man Acd Leadership"], ["8220132", "Man Acd Bus Dev"], ["8220133", "Man Acd Ris & Kepth"], ["8220134", "Man Acd Legal & Reg"], ["8220135", "Man Acd Keu"]],
  "Bidang P&K": [["8220140", "SRM Pngmbgn & Kmtrn"], ["8220141", "Man Lola Kmitrn & Rnt Psk"], ["8220142", "Man Pngmbgn Instr, Assr, & Kons"], ["8220143", "Man Pngmbgn Mat Dig"], ["8220144", "Man Pngmbgn Prajab & Purna"], ["8220145", "Man Pngmbngn Lab"]],
  "Bidang OEA1": [["8220120", "SRM OEA 1"], ["8220121", "Man Acd Konstr & Manj Proyk"], ["8220122", "Man Acd Supply Chain"], ["8220123", "Man Acd Manj Kit"], ["8220124", "Man Acd Enrg Primer"]],
  "Bidang OEA2": [["82200150", "SRM OEA 2"], ["82200151", "Man Acd Transm"], ["82200152", "Man Acd OpSis & Fasop"], ["82200153", "Man Acd Ren Sist & Aset Manj"]],
  "Bidang OEA3": [["8212160", "SRM OEA 3"], ["8220161", "Man Acd Distr"], ["82200160", "Man Acd Niaga, Sar, & Penj"], ["82200161", "Man Acd Cust Exp dan YanGan"]],
  "Bidang EA1": [["82200180", "SRM EA 1"], ["82200181", "Man Acd HC & GA"], ["82200182", "Man Acd Pnlt & Pngmbngn, HarList & Sert"], ["82200183", "Man Acd Corp Secrtry"], ["82200184", "Man Acd Dig & TI"], ["82200185", "Man Acd HSSE"]],
  "Bidang SA": [["82200170", "SRM SA"], ["82200171", "Man Acd Smrt Grd & Dkrbn Sist Erg"], ["82200172", "Man Acd Erg Baru & Erg Strg Syst"], ["82200173", "Man Acd Erg Trbrkn"], ["82200174", "Man Acd Non Tech Sust"]],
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
