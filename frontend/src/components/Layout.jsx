import { NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import api from "@/lib/api";
import { HONOR_COLOR, formatTanggal, isHonorEligible } from "@/lib/constants";
import { LayoutDashboard, CalendarDays, ListChecks, GraduationCap, LogOut, Bell, Wallet, CalendarRange, BookMarked, Contact, Database, ChevronDown, DoorOpen, Banknote, FileWarning, CalendarClock, Users, History, Landmark, Hash } from "lucide-react";

const ROLE_NAME = { admin: "Admin", pengajaran: "Bagian Pengajaran", umum: "Bagian Umum" };
const AKUN_NAV = { to: "/akun", label: "Kelola Akun", icon: Users, testid: "nav-akun" };

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true, testid: "nav-dashboard" },
  { to: "/jadwal", label: "Jadwal Pembelajaran", icon: ListChecks, testid: "nav-jadwal" },
  { to: "/kalender", label: "Kalender", icon: CalendarDays, testid: "nav-kalender" },
  { to: "/pembayaran-honor", label: "Pembayaran Honorarium", icon: Wallet, testid: "nav-pembayaran-honor" },
  { to: "/rekap", label: "Rekap Periode", icon: CalendarRange, testid: "nav-rekap" },
  { to: "/rekap-bidang", label: "Rekap Penugasan Per Bidang", icon: Landmark, testid: "nav-rekap-bidang" },
  { to: "/rekap-honor", label: "Rekap Pembayaran Honor", icon: Banknote, testid: "nav-rekap-honor" },
  { to: "/reschedule", label: "Rekap Peserta Reschedule", icon: CalendarClock, testid: "nav-reschedule" },
  { to: "/riwayat", label: "Riwayat Perubahan", icon: History, testid: "nav-riwayat" },
];

const MASTER_GROUP = {
  label: "Master",
  icon: Database,
  testid: "nav-master",
  children: [
    { to: "/master/judul", label: "Master Judul", icon: BookMarked, testid: "nav-master-judul" },
    { to: "/master/instruktur", label: "Master Instruktur", icon: Contact, testid: "nav-master-instruktur" },
    { to: "/master/ruang", label: "Master Ruang Kelas", icon: DoorOpen, testid: "nav-master-ruang" },
    { to: "/master/cost-center", label: "Master Kode CC & GL", icon: Hash, testid: "nav-master-cost-center" },
  ],
};

const NAV_FLAT = [...NAV, ...MASTER_GROUP.children];

function SuratReminder({ surat, onOpen }) {
  if (!surat.count) return null;
  return (
    <div data-testid="notif-surat-section" className="border-b-4 border-border">
      <div className="px-4 py-3 border-b border-border bg-rose-50 flex items-center gap-2">
        <FileWarning className="h-4 w-4 text-rose-600" />
        <span className="font-display font-semibold text-sm text-rose-700">Surat Belum · mulai ≤ 7 hari</span>
        <Badge variant="outline" className="ml-auto bg-rose-100 text-rose-700 border-rose-200">{surat.count}</Badge>
      </div>
      <div className="max-h-60 overflow-y-auto divide-y divide-border">
        {surat.items.map((it) => (
          <button key={it.id} data-testid={`notif-surat-${it.id}`} onClick={onOpen}
            className="w-full text-left px-4 py-3 hover:bg-muted/50 transition-colors">
            <div className="flex items-start justify-between gap-2">
              <span className="text-sm font-medium line-clamp-2">{it.nm_judul}</span>
              <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-rose-600">
                {it.hari_lagi === 0 ? "Hari ini" : `H-${it.hari_lagi}`}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
              Mulai: {formatTanggal(it.tgl_mulai)}
              {it.missing.map((m) => (
                <Badge key={m} variant="outline" className={`${m.endsWith("Diproses") ? "bg-amber-100 text-amber-800 border-amber-300" : "bg-rose-100 text-rose-700 border-rose-200"} text-[10px] py-0`}>{m}</Badge>
              ))}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function useHonorPending(pathname) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    api.get("/trainings").then(({ data }) => {
      setCount(data.filter((r) => isHonorEligible(r) && !r.kelas_gabungan && (r.honor_status || "Belum Diproses") === "Belum Diproses").length);
    }).catch(() => {});
  }, [pathname]);
  return count;
}

function NotificationBell() {
  const navigate = useNavigate();
  const [data, setData] = useState({ count: 0, items: [] });
  const [surat, setSurat] = useState({ count: 0, items: [] });

  const load = () => {
    api.get("/notifications/honor").then((r) => setData(r.data)).catch(() => {});
    api.get("/notifications/surat").then((r) => setSurat(r.data)).catch(() => {});
  };
  useEffect(() => {
    load();
    const id = setInterval(load, 30000);
    return () => clearInterval(id);
  }, []);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button data-testid="notif-bell" className="relative h-9 w-9 rounded-md flex items-center justify-center hover:bg-secondary transition-colors">
          <Bell className="h-5 w-5 text-muted-foreground" />
          {data.count + surat.count > 0 && (
            <span data-testid="notif-count" className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-destructive text-white text-[10px] font-bold flex items-center justify-center">
              {data.count + surat.count}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-96 p-0 max-h-[80vh] overflow-y-auto" align="end">
        <SuratReminder surat={surat} onOpen={() => navigate("/jadwal")} />
        <div className="px-4 py-3 border-b border-border bg-muted/50 flex items-center gap-2">
          <Wallet className="h-4 w-4 text-primary" />
          <span className="font-display font-semibold text-sm">Honor Belum Selesai</span>
          <Badge variant="outline" className="ml-auto bg-primary/10 text-primary border-primary/20">{data.count}</Badge>
        </div>
        {data.overdue > 0 && (
          <div className="px-4 py-2 bg-red-50 border-b border-red-200 text-xs font-medium text-red-700">
            {data.overdue} kelas sudah selesai namun honor belum diproses
          </div>
        )}
        <div className="max-h-80 overflow-y-auto divide-y divide-border">
          {data.items.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">Semua honor sudah lunas.</div>
          ) : (
            data.items.map((it) => (
              <button key={it.id} data-testid={`notif-item-${it.id}`} onClick={() => navigate("/jadwal")}
                className="w-full text-left px-4 py-3 hover:bg-muted/50 transition-colors">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-medium line-clamp-2">{it.nm_judul}</span>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <Badge variant="outline" className={HONOR_COLOR[it.honor_status] || ""}>{it.honor_status}</Badge>
                    {it.overdue && (
                      <span className="text-[10px] font-bold text-red-600 uppercase tracking-wide">Terlambat</span>
                    )}
                  </div>
                </div>
                <div className="text-xs text-muted-foreground mt-0.5">Selesai: {formatTanggal(it.tgl_selesai)}</div>
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const masterActive = location.pathname.startsWith("/master");
  const [masterOpen, setMasterOpen] = useState(masterActive);
  const isAdmin = user?.role === "admin";
  const nav = isAdmin ? [...NAV, AKUN_NAV] : NAV;
  const honorPending = useHonorPending(location.pathname);
  const navFlat = isAdmin ? [...NAV_FLAT, AKUN_NAV] : NAV_FLAT;

  useEffect(() => {
    if (masterActive) setMasterOpen(true);
  }, [masterActive]);

  const doLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      {/* Sidebar */}
      <aside className="hidden md:flex w-64 flex-col bg-[#0A2463] text-white sticky top-0 h-screen">
        <div className="flex items-center gap-3 px-6 h-16 border-b border-white/10">
          <div className="h-9 w-9 rounded-md bg-primary flex items-center justify-center">
            <GraduationCap className="h-5 w-5 text-white" />
          </div>
          <span className="font-display font-bold tracking-tight">RENDIKLAT</span>
        </div>
        <nav className="flex-1 px-3 py-5 space-y-1">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              data-testid={n.testid}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-primary text-white"
                    : "text-white/70 hover:text-white hover:bg-white/10"
                }`
              }
            >
              <n.icon className="h-4 w-4" />
              {n.label}
              {n.to === "/pembayaran-honor" && honorPending > 0 && (
                <span data-testid="honor-pending-count" title={`${honorPending} kelas honor belum diproses`}
                  className="ml-auto min-w-[20px] h-5 px-1.5 rounded-full bg-rose-500 text-white text-[11px] font-bold flex items-center justify-center">
                  {honorPending}
                </span>
              )}
            </NavLink>
          ))}

          {/* Master group */}
          <button
            type="button"
            data-testid={MASTER_GROUP.testid}
            onClick={() => setMasterOpen((o) => !o)}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
              masterActive ? "text-white bg-white/10" : "text-white/70 hover:text-white hover:bg-white/10"
            }`}
          >
            <MASTER_GROUP.icon className="h-4 w-4" />
            <span className="flex-1 text-left">{MASTER_GROUP.label}</span>
            <ChevronDown className={`h-4 w-4 transition-transform ${masterOpen ? "rotate-180" : ""}`} />
          </button>
          {masterOpen && (
            <div className="ml-4 pl-3 border-l border-white/10 space-y-1">
              {MASTER_GROUP.children.map((c) => (
                <NavLink
                  key={c.to}
                  to={c.to}
                  data-testid={c.testid}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                      isActive ? "bg-primary text-white" : "text-white/60 hover:text-white hover:bg-white/10"
                    }`
                  }
                >
                  <c.icon className="h-4 w-4" />
                  {c.label}
                </NavLink>
              ))}
            </div>
          )}
        </nav>
        <div className="px-4 py-4 border-t border-white/10 text-xs text-white/50">
          Pusdiklat UPDL Semarang · {new Date().getFullYear()}
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 glass border-b border-border flex items-center justify-between px-5">
          <div className="flex items-center gap-2 md:hidden">
            <GraduationCap className="h-5 w-5 text-primary" />
            <span className="font-display font-bold">RENDIKLAT</span>
          </div>
          <div className="hidden md:block text-sm text-muted-foreground font-display font-medium">
            Rencana Pembelajaran Tahun {new Date().getFullYear()}
          </div>
          <div className="flex items-center gap-3">
            <NotificationBell />
            <div className="text-right hidden sm:block">
              <div className="text-sm font-semibold leading-tight">{user?.name || "Admin"}</div>
              <div className="text-xs text-muted-foreground" data-testid="header-user-role">{ROLE_NAME[user?.role] || user?.role} · {user?.email}</div>
            </div>
            <div className="h-9 w-9 rounded-full bg-secondary text-secondary-foreground flex items-center justify-center font-display font-semibold">
              {(user?.name || "A").charAt(0)}
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={doLogout}
              data-testid="logout-button"
              title="Keluar"
              className="text-muted-foreground hover:text-destructive"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </header>

        {/* Mobile nav */}
        <nav className="md:hidden flex gap-1 px-3 py-2 border-b border-border bg-card overflow-x-auto">
          {navFlat.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                `flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                  isActive ? "bg-primary text-white" : "text-muted-foreground hover:bg-secondary"
                }`
              }
            >
              <n.icon className="h-3.5 w-3.5" />
              {n.label}
              {n.to === "/pembayaran-honor" && honorPending > 0 && (
                <span data-testid="honor-pending-count-mobile"
                  className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {honorPending}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <main className="flex-1 p-5 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
