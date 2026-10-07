import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const normalizeUrl = (u) => {
  const v = (u || "").trim();
  if (!v) return "";
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
};

const Field = ({ label, k, form, set, placeholder, testid }) => (
  <div className="space-y-1.5">
    <Label className="text-xs uppercase tracking-wider font-semibold">{label}</Label>
    <Input data-testid={testid} value={form[k] || ""} placeholder={placeholder} onChange={(e) => set(k, e.target.value)} />
  </div>
);

export function AdministrasiFields({ form, set }) {
  const zoom = ["DL", "BL", "HL"].includes(form.metode);
  return (
    <div data-testid="form-administrasi-section" className="rounded-md border border-border p-4 space-y-3">
      <div className="font-display font-semibold text-sm">Administrasi &amp; Tautan</div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field label="Link WAG Peserta" k="link_wag" form={form} set={set} placeholder="https://chat.whatsapp.com/..." testid="form-link-wag-input" />
        {zoom && <Field label="Link Zoom Pembelajaran" k="link_zoom" form={form} set={set} placeholder="https://zoom.us/j/..." testid="form-link-zoom-input" />}
        <Field label="No. Surat Pemanggilan Peserta" k="no_surat_pemanggilan" form={form} set={set} placeholder="[nomor surat]" testid="form-no-surat-pemanggilan-input" />
        <Field label="Korespondensi Bantuan Instruktur" k="korespondensi_bantuan_instruktur" form={form} set={set} placeholder="Unit/instansi tujuan & keterangan" testid="form-korespondensi-input" />
        <Field label="No. Surat Bantuan Instruktur" k="no_surat_bantuan_instruktur" form={form} set={set} placeholder="[nomor surat]" testid="form-no-surat-bantuan-input" />
      </div>
    </div>
  );
}
