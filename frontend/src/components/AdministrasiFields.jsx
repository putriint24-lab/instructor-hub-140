import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const normalizeUrl = (u) => {
  const v = (u || "").trim();
  if (!v) return "";
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
};

export const isPinjamSewa = (r) => (r?.jenis_diklat || "") === "PINJAM-SEWA";

const Field = ({ label, k, form, set, placeholder, testid, disabled }) => (
  <div className="space-y-1.5">
    <Label className={`text-xs uppercase tracking-wider font-semibold ${disabled ? "text-muted-foreground" : ""}`}>{label}</Label>
    <Input data-testid={testid} value={disabled ? "" : form[k] || ""} disabled={disabled}
      placeholder={disabled ? "Tanggung jawab pihak penyewa" : placeholder} onChange={(e) => set(k, e.target.value)} />
  </div>
);

const SuratField = ({ label, k, sk, form, set, testid, disabled }) => {
  const proses = !disabled && form[sk] === "Diproses" && !(form[k] || "").trim();
  const onMode = (v) => {
    set(sk, v === "proses" ? "Diproses" : "");
    if (v === "proses") set(k, "");
  };
  return (
    <div className="space-y-1.5">
      <Label className={`text-xs uppercase tracking-wider font-semibold ${disabled ? "text-muted-foreground" : ""}`}>{label}</Label>
      <div className="flex gap-2">
        <Select value={proses ? "proses" : "nomor"} onValueChange={onMode} disabled={disabled}>
          <SelectTrigger className="w-44 shrink-0" data-testid={`${testid}-mode`}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="nomor" data-testid={`${testid}-mode-nomor`}>Isi nomor surat</SelectItem>
            <SelectItem value="proses" data-testid={`${testid}-mode-proses`}>Sedang diproses</SelectItem>
          </SelectContent>
        </Select>
        {proses ? (
          <div data-testid={`${testid}-proses-info`} className="flex-1 flex items-center rounded-md border border-amber-300 bg-amber-50 px-3 text-sm text-amber-800">
            Sedang diproses (approval manajemen)
          </div>
        ) : (
          <Input data-testid={testid} value={disabled ? "" : form[k] || ""} disabled={disabled} className="flex-1"
            placeholder={disabled ? "Tanggung jawab pihak penyewa" : "[nomor surat]"} onChange={(e) => set(k, e.target.value)} />
        )}
      </div>
    </div>
  );
};

export function AdministrasiFields({ form, set }) {
  const zoom = ["DL", "BL", "HL"].includes(form.metode);
  const sewa = isPinjamSewa(form);
  return (
    <div data-testid="form-administrasi-section" className="rounded-md border border-border p-4 space-y-3">
      <div className="font-display font-semibold text-sm">Administrasi &amp; Tautan</div>
      {sewa && (
        <p data-testid="form-surat-sewa-info" className="text-xs text-fuchsia-700 bg-fuchsia-50 border border-fuchsia-200 rounded px-2 py-1.5">
          Jenis PINJAM-SEWA: surat pemanggilan peserta dan surat bantuan instruktur menjadi tanggung jawab pihak penyewa.
        </p>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field label="Link WAG Peserta" k="link_wag" form={form} set={set} placeholder="https://chat.whatsapp.com/..." testid="form-link-wag-input" />
        {zoom && <Field label="Link Zoom Pembelajaran" k="link_zoom" form={form} set={set} placeholder="https://zoom.us/j/..." testid="form-link-zoom-input" />}
        {!form.metode && (
          <div data-testid="form-link-zoom-hint" className="space-y-1.5">
            <Label className="text-xs uppercase tracking-wider font-semibold text-muted-foreground">Link Zoom Pembelajaran</Label>
            <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded px-2 py-2">
              Pilih Metode terlebih dahulu. Link Zoom tersedia untuk metode DL, BL, dan HL.
            </p>
          </div>
        )}
        <SuratField label="No. Surat Pemanggilan Peserta" k="no_surat_pemanggilan" sk="status_surat_peserta" form={form} set={set} testid="form-no-surat-pemanggilan-input" disabled={sewa} />
        <Field label="Korespondensi Bantuan Instruktur" k="korespondensi_bantuan_instruktur" form={form} set={set} placeholder="Unit/instansi tujuan & keterangan" testid="form-korespondensi-input" disabled={sewa} />
        <SuratField label="No. Surat Bantuan Instruktur" k="no_surat_bantuan_instruktur" sk="status_surat_instruktur" form={form} set={set} testid="form-no-surat-bantuan-input" disabled={sewa} />
      </div>
      {sewa && (
        <div data-testid="form-penyewa-section" className="rounded-md border border-fuchsia-200 bg-fuchsia-50/40 p-3 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-fuchsia-700">Data Penyewa</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Nama Penyewa" k="nama_penyewa" form={form} set={set} placeholder="Nama penanggung jawab" testid="form-nama-penyewa-input" />
            <Field label="Instansi / Organisasi" k="instansi_penyewa" form={form} set={set} placeholder="Nama instansi" testid="form-instansi-penyewa-input" />
            <Field label="Kontak Person" k="kontak_penyewa" form={form} set={set} placeholder="Nama & No. HP" testid="form-kontak-penyewa-input" />
          </div>
        </div>
      )}
    </div>
  );
}
