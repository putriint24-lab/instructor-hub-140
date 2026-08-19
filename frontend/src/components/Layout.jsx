import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { LayoutDashboard, CalendarDays, ListChecks, GraduationCap, LogOut } from "lucide-react";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true, testid: "nav-dashboard" },
  { to: "/jadwal", label: "Jadwal Pembelajaran", icon: ListChecks, testid: "nav-jadwal" },
  { to: "/kalender", label: "Kalender", icon: CalendarDays, testid: "nav-kalender" },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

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
          {NAV.map((n) => (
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
            </NavLink>
          ))}
        </nav>
        <div className="px-4 py-4 border-t border-white/10 text-xs text-white/50">
          Pusdiklat UPDL Semarang · 2026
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
            Rencana Pembelajaran Tahun 2026
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <div className="text-sm font-semibold leading-tight">{user?.name || "Admin"}</div>
              <div className="text-xs text-muted-foreground">{user?.email}</div>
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
          {NAV.map((n) => (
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
