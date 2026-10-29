import { useEffect, useState, useCallback } from "react";
import api, { formatApiErrorDetail } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Search, Pencil, KeyRound, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { UserFormDialog, PasswordDialog, ConfirmDeleteUser, ROLE_LABEL, ROLE_COLOR } from "@/components/UserDialogs";

const err = (e) => toast.error(formatApiErrorDetail(e.response?.data?.detail) || e.message);

function UserRow({ u, self, onEdit, onToggle, onReset, onDelete }) {
  return (
    <TableRow data-testid={`user-row-${u.id}`} className={u.active ? "" : "opacity-60"}>
      <TableCell className="font-medium">{u.name}<div className="sm:hidden font-mono text-[11px] text-muted-foreground">{u.email}</div></TableCell>
      <TableCell className="hidden sm:table-cell font-mono text-xs">{u.email}</TableCell>
      <TableCell><Badge variant="outline" className={ROLE_COLOR[u.role]}>{ROLE_LABEL[u.role] || u.role}</Badge></TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <Switch data-testid={`user-active-${u.id}`} checked={u.active} disabled={self} onCheckedChange={(v) => onToggle(u, v)} />
          <span className="text-xs text-muted-foreground">{u.active ? "Aktif" : "Nonaktif"}</span>
        </div>
      </TableCell>
      <TableCell className="text-right">
        <div className="flex justify-end gap-1">
          <Button size="icon" variant="ghost" title="Ubah" data-testid={`edit-user-${u.id}`} onClick={() => onEdit(u)} className="h-8 w-8"><Pencil className="h-4 w-4" /></Button>
          <Button size="icon" variant="ghost" title="Reset password" data-testid={`reset-user-${u.id}`} onClick={() => onReset(u)} className="h-8 w-8 hover:text-amber-600"><KeyRound className="h-4 w-4" /></Button>
          {!self && <Button size="icon" variant="ghost" title="Hapus" data-testid={`delete-user-${u.id}`} onClick={() => onDelete(u)} className="h-8 w-8 hover:text-destructive"><Trash2 className="h-4 w-4" /></Button>}
        </div>
      </TableCell>
    </TableRow>
  );
}

export default function KelolaAkun() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState("");
  const [form, setForm] = useState(null);
  const [pw, setPw] = useState(null);
  const [toDelete, setToDelete] = useState(null);

  const load = useCallback(() => api.get("/users").then((r) => setRows(r.data)).catch(err), []);
  useEffect(() => { load(); }, [load]);

  const save = async (data) => {
    try {
      if (data.id) {
        await api.put(`/users/${data.id}`, { name: data.name, role: data.role, active: data.active });
        toast.success("Akun diperbarui");
      } else {
        const { data: r } = await api.post("/users", { email: data.email, name: data.name, role: data.role });
        setPw({ email: r.email, password: r.password, title: "Akun dibuat" });
      }
      setForm(null);
      load();
    } catch (e) { err(e); }
  };
  const toggle = (u, active) => save({ ...u, active });
  const reset = async (u) => {
    try {
      const { data } = await api.post(`/users/${u.id}/reset-password`);
      setPw({ ...data, title: "Password direset" });
    } catch (e) { err(e); }
  };
  const remove = async () => {
    try {
      await api.delete(`/users/${toDelete.id}`);
      toast.success("Akun dihapus");
      setToDelete(null);
      load();
    } catch (e) { err(e); }
  };

  const s = q.toLowerCase();
  const shown = rows.filter((u) => !s || u.name.toLowerCase().includes(s) || u.email.includes(s) || (ROLE_LABEL[u.role] || "").toLowerCase().includes(s));

  return (
    <div className="space-y-6" data-testid="kelola-akun-page">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight flex items-center gap-2"><Users className="h-7 w-7 text-primary" /> Kelola Akun</h1>
          <p className="text-muted-foreground mt-1">Atur akun pengguna aplikasi, aktif/nonaktif, dan reset password.</p>
        </div>
        <Button onClick={() => setForm({ email: "", name: "", role: "pengajaran", active: true })} data-testid="add-user-btn" className="gap-2"><Plus className="h-4 w-4" /> Tambah Akun</Button>
      </div>
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input data-testid="user-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, email, bagian..." className="pl-9 bg-card" />
      </div>
      <div className="border border-border rounded-md bg-card overflow-x-auto">
        <Table>
          <TableHeader className="bg-muted/60">
            <TableRow><TableHead>Nama</TableHead><TableHead className="hidden sm:table-cell">Email</TableHead><TableHead>Bagian</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Aksi</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((u) => (
              <UserRow key={u.id} u={u} self={u.id === user?.id} onEdit={setForm} onToggle={toggle} onReset={reset} onDelete={setToDelete} />
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="text-sm text-muted-foreground" data-testid="user-count">{shown.length} akun</div>
      <UserFormDialog form={form} onClose={() => setForm(null)} onSave={save} self={form?.id === user?.id} />
      <PasswordDialog data={pw} onClose={() => setPw(null)} />
      <ConfirmDeleteUser user={toDelete} onClose={() => setToDelete(null)} onConfirm={remove} />
    </div>
  );
}
