import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Copy } from "lucide-react";
import { toast } from "sonner";

export const ROLE_LABEL = { admin: "Admin", pengajaran: "Bagian Pengajaran", umum: "Bagian Umum" };
export const ROLE_COLOR = {
  admin: "bg-indigo-100 text-indigo-800 border-indigo-200",
  pengajaran: "bg-sky-100 text-sky-800 border-sky-200",
  umum: "bg-emerald-100 text-emerald-800 border-emerald-200",
};

export function UserFormDialog({ form, onClose, onSave, self }) {
  const [f, setF] = useState(form || {});
  useEffect(() => { setF(form || {}); }, [form]);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const submit = () => {
    if (!f.name?.trim()) return toast.error("Nama wajib diisi");
    if (!f.id && !f.email?.trim()) return toast.error("Email wajib diisi");
    onSave(f);
  };
  return (
    <Dialog open={!!form} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">{f.id ? "Ubah Akun" : "Tambah Akun"}</DialogTitle>
          <DialogDescription>{f.id ? "Ubah nama atau bagian akun." : "Password awal dibuat otomatis dan ditampilkan setelah disimpan."}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-wider font-semibold">Email</Label>
            <Input data-testid="user-form-email" type="email" value={f.email || ""} disabled={!!f.id} onChange={(e) => set("email", e.target.value)} placeholder="nama@plnupdlsemarang.com" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-wider font-semibold">Nama</Label>
            <Input data-testid="user-form-name" value={f.name || ""} onChange={(e) => set("name", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-wider font-semibold">Bagian</Label>
            <Select value={f.role} onValueChange={(v) => set("role", v)} disabled={self}>
              <SelectTrigger data-testid="user-form-role"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(ROLE_LABEL).map(([k, v]) => <SelectItem key={k} value={k} data-testid={`user-role-${k}`}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Batal</Button>
          <Button onClick={submit} data-testid="user-form-save">Simpan</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function PasswordDialog({ data, onClose }) {
  const copy = async () => {
    const text = `Email: ${data.email}\nPassword: ${data.password}`;
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Disalin");
    } catch {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(ta);
        if (ok) toast.success("Disalin");
        else toast.error("Gagal menyalin, salin manual");
      } catch {
        toast.error("Gagal menyalin, salin manual");
      }
    }
  };
  return (
    <Dialog open={!!data} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-display">{data?.title}</DialogTitle>
          <DialogDescription>Catat password ini sekarang. Password tidak akan ditampilkan lagi.</DialogDescription>
        </DialogHeader>
        <div className="rounded-md border border-border bg-muted/50 p-3 space-y-1 font-mono text-sm">
          <div data-testid="new-user-email">{data?.email}</div>
          <div data-testid="new-user-password" className="font-bold text-primary">{data?.password}</div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={copy} data-testid="copy-password-btn" className="gap-2"><Copy className="h-4 w-4" /> Salin</Button>
          <Button onClick={onClose} data-testid="close-password-btn">Selesai</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ConfirmDeleteUser({ user, onClose, onConfirm }) {
  return (
    <AlertDialog open={!!user} onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Hapus akun?</AlertDialogTitle>
          <AlertDialogDescription>Akun "{user?.email}" akan dihapus permanen dan tidak bisa login lagi.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Batal</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} data-testid="confirm-delete-user" className="bg-destructive hover:bg-destructive/90">Hapus</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
