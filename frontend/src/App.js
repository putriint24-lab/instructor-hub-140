import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import Login from "@/pages/Login";
import Layout from "@/components/Layout";
import Dashboard from "@/pages/Dashboard";
import Jadwal from "@/pages/Jadwal";
import Kalender from "@/pages/Kalender";
import Rekap from "@/pages/Rekap";
import RekapBidang from "@/pages/RekapBidang";
import MasterJudul from "@/pages/MasterJudul";
import MasterInstruktur from "@/pages/MasterInstruktur";
import MasterRuang from "@/pages/MasterRuang";
import MasterCostCenter from "@/pages/MasterCostCenter";
import RekapHonor from "@/pages/RekapHonor";
import Reschedule from "@/pages/Reschedule";
import KelolaAkun from "@/pages/KelolaAkun";
import Riwayat from "@/pages/Riwayat";

function AdminRoute({ children }) {
  const { user } = useAuth();
  if (user?.role !== "admin") return <Navigate to="/" replace />;
  return children;
}

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading || user === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-muted-foreground">
        Memuat...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function App() {
  return (
    <div className="App">
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Dashboard />} />
              <Route path="jadwal" element={<Jadwal key="jadwal" />} />
              <Route path="pembayaran-honor" element={<Jadwal key="honor" honorMode />} />
              <Route path="kalender" element={<Kalender />} />
              <Route path="rekap" element={<Rekap />} />
              <Route path="rekap-bidang" element={<RekapBidang />} />
              <Route path="rekap-honor" element={<RekapHonor />} />
              <Route path="reschedule" element={<Reschedule />} />
              <Route path="master/judul" element={<MasterJudul />} />
              <Route path="master/instruktur" element={<MasterInstruktur />} />
              <Route path="master/ruang" element={<MasterRuang />} />
              <Route path="master/cost-center" element={<MasterCostCenter />} />
              <Route path="riwayat" element={<Riwayat />} />
              <Route path="akun" element={<AdminRoute><KelolaAkun /></AdminRoute>} />
            </Route>
          </Routes>
        </BrowserRouter>
        <Toaster position="top-right" richColors />
      </AuthProvider>
    </div>
  );
}

export default App;
