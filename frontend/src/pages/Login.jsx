import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GraduationCap, Loader2, Lock, Mail } from "lucide-react";

const BG = "https://images.unsplash.com/photo-1644088379091-d574269d422f?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1NTN8MHwxfHNlYXJjaHwxfHxtb2Rlcm4lMjBhYnN0cmFjdCUyMHRlY2hub2xvZ3klMjBibHVlfGVufDB8fHx8MTc4NzExMTM3OXww&ixlib=rb-4.1.0&q=85";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("admin@plnupdlsemarang.com");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    const res = await login(email, password);
    setLoading(false);
    if (res.ok) navigate("/");
    else setError(res.error);
  };

  return (
    <div className="min-h-screen w-full flex items-stretch bg-[#0A2463] text-foreground">
      <div
        className="hidden lg:flex flex-1 relative bg-cover bg-center"
        style={{ backgroundImage: `url(${BG})` }}
      >
        <div className="absolute inset-0 bg-[#0A2463]/70" />
        <div className="relative z-10 flex flex-col justify-end p-14 text-white">
          <div className="flex items-center gap-3 mb-5">
            <div className="h-11 w-11 rounded-md bg-primary flex items-center justify-center">
              <GraduationCap className="h-6 w-6 text-white" />
            </div>
            <span className="font-display text-xl font-bold tracking-tight">RENDIKLAT</span>
          </div>
          <h1 className="font-display text-4xl xl:text-5xl font-bold leading-tight max-w-xl">
            Pengelolaan Jadwal Pembelajaran
          </h1>
          <p className="mt-4 text-white/70 max-w-md text-base">
            Sistem perencanaan diklat terpadu — kelola judul pembelajaran, jadwal, dan instruktur
            Pusdiklat UPDL Semarang.
          </p>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 grid-bg bg-background">
        <div className="w-full max-w-md glass border border-border rounded-lg p-8 shadow-sm">
          <div className="lg:hidden flex items-center gap-3 mb-6">
            <div className="h-10 w-10 rounded-md bg-primary flex items-center justify-center">
              <GraduationCap className="h-5 w-5 text-white" />
            </div>
            <span className="font-display text-lg font-bold">RENDIKLAT</span>
          </div>
          <h2 className="font-display text-2xl font-bold tracking-tight">Masuk ke akun</h2>
          <p className="text-sm text-muted-foreground mt-1 mb-6">
            Gunakan kredensial admin untuk melanjutkan.
          </p>

          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs uppercase tracking-[0.15em] font-semibold">
                Email
              </Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="email"
                  data-testid="login-email-input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-9 bg-white"
                  placeholder="nama@plnupdlsemarang.com"
                  required
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-xs uppercase tracking-[0.15em] font-semibold">
                Kata Sandi
              </Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="password"
                  data-testid="login-password-input"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-9 bg-white"
                  placeholder="••••••••"
                  required
                />
              </div>
            </div>

            {error && (
              <p data-testid="login-error" className="text-sm text-destructive">
                {error}
              </p>
            )}

            <Button
              type="submit"
              data-testid="login-submit-button"
              disabled={loading}
              className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground transition-colors"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Masuk"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
