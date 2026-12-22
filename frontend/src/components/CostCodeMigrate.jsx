import { useEffect, useState } from "react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";

export function CostCodeMigrate({ onDone, refreshKey }) {
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get("/cost-center/old-count").then(({ data }) => setCount(data.count)).catch(() => setCount(0));
  }, [refreshKey]);

  const run = async () => {
    setBusy(true);
    try {
      const { data } = await api.post("/cost-center/migrate");
      toast.success(`${data.updated} jadwal diperbarui ke kode Cost Center baru`);
      setCount(0);
      onDone?.();
    } catch {
      toast.error("Gagal mengganti kode Cost Center");
    } finally {
      setBusy(false);
    }
  };

  if (!count) return null;
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)} disabled={busy} data-testid="migrate-cost-center-btn"
        className="gap-2 border-amber-300 text-amber-700 hover:bg-amber-50">
        <RefreshCw className="h-4 w-4" /> Ganti Kode Cost Center Lama ({count})
      </Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ganti kode Cost Center lama?</AlertDialogTitle>
            <AlertDialogDescription>
              {count} jadwal masih memakai kode Cost Center lama. Kode akan diganti otomatis ke kode baru dengan nama yang sama
              (mis. 820109034I → 82200151 Man Acd Transm). Kode 82200115 (Man Manj Pengetahuan) tidak diubah. Setiap perubahan tercatat di Riwayat Perubahan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="migrate-cost-center-cancel">Batal</AlertDialogCancel>
            <AlertDialogAction onClick={run} data-testid="migrate-cost-center-confirm">Ya, ganti semua</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
