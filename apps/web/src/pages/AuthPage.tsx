import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Briefcase, Eye, EyeOff } from "lucide-react";
import { motion } from "framer-motion";
import { Button, Input, Field } from "@/components/ui";
import { pageVariants, SPRING_SOFT } from "@/lib/motion";
import { api, ApiError } from "@/lib/api";

/**
 * Login + Register satu halaman (tab). Di luar Layout (tanpa sidebar).
 * Setelah sukses → "/dashboard" dan invalidate semua cache query.
 */
export function AuthPage({ mode: initialMode }: { mode: "login" | "register" }) {
  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nama, setNama] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = useMutation({
    mutationFn: async () => {
      if (mode === "register") {
        return api.post<{ id: string }>("/api/auth/register", { email, password, nama });
      }
      return api.post<{ id: string }>("/api/auth/login", { email, password });
    },
    onSuccess: () => {
      qc.clear();
      navigate("/dashboard", { replace: true });
    },
    onError: (e) => {
      setError(e instanceof ApiError ? e.message : "Terjadi kesalahan. Coba lagi.");
    },
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    submit.mutate();
  };

  const switchMode = (m: "login" | "register") => {
    setMode(m);
    setError(null);
    window.history.replaceState(null, "", m === "register" ? "/register" : "/login");
  };

  return (
    <div className="flex min-h-dvh items-center justify-center p-4">
      <motion.div variants={pageVariants} initial="initial" animate="animate" className="w-full max-w-md">
        {/* Logo */}
        <div className="mb-6 flex items-center justify-center gap-3">
          <span className="soft-card flex h-14 w-14 items-center justify-center rounded-[20px] bg-lime text-onbright">
            <Briefcase size={26} aria-hidden />
          </span>
          <span>
            <span className="block text-[24px] font-extrabold leading-tight">Job Application Manager</span>
            <span className="block text-[13px] font-semibold text-text-muted">Lacak lamaranmu</span>
          </span>
        </div>

        <div className="soft-panel p-card">
          {/* Tab segmented dengan pill yang meluncur, seperti FinFlow */}
          <div className="flex items-center gap-1 self-center rounded-pill border border-line bg-surface-sunken p-1" role="tablist" aria-label="Masuk atau daftar">
            {(["login", "register"] as const).map((m) => (
              <button key={m} role="tab" aria-selected={mode === m} onClick={() => switchMode(m)}
                className={`relative h-11 flex-1 cursor-pointer rounded-pill text-sm font-bold transition-colors focus-visible:outline-3 focus-visible:outline-focus ${mode === m ? "text-accent-text" : "text-text-muted hover:text-text-primary"}`}>
                {mode === m && (
                  <motion.span aria-hidden="true" layoutId="auth-tab-pill" transition={SPRING_SOFT}
                    className="absolute inset-0 rounded-pill border border-line bg-surface shadow-soft-sm" />
                )}
                <span className="relative">{m === "login" ? "Masuk" : "Daftar"}</span>
              </button>
            ))}
          </div>

          <h1 className="mt-5 text-[22px] font-extrabold">
            {mode === "login" ? "Selamat datang kembali" : "Mulai lacak lamaranmu"}
          </h1>
          <p className="mt-1 text-[13px] text-text-secondary">
            {mode === "login"
              ? "Masuk untuk lanjut ke dashboard."
              : "Buat akun untuk mulai mencatat lamaran kerjamu."}
          </p>

          <form onSubmit={onSubmit} className="mt-5 flex flex-col gap-4" noValidate>
            {mode === "register" && (
              <Field label="Nama">
                <Input value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Nama kamu" autoComplete="name" required />
              </Field>
            )}
            <Field label="Email">
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" autoComplete="email" required />
            </Field>
            <Field label="Password">
              <div className="relative">
                <Input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === "register" ? "Minimal 8 karakter" : "Password kamu"}
                  autoComplete={mode === "register" ? "new-password" : "current-password"} required minLength={8}
                  className="pr-12" />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                  aria-pressed={showPassword}
                  className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-pill text-text-muted transition-colors hover:bg-accent-soft hover:text-accent-text focus-visible:outline-3 focus-visible:outline-focus"
                >
                  {showPassword ? <EyeOff size={17} aria-hidden /> : <Eye size={17} aria-hidden />}
                </button>
              </div>
            </Field>

            {error && (
              <p role="alert" className="rounded-md bg-danger-soft px-4 py-2.5 text-[13px] font-semibold text-danger-text">
                {error}
              </p>
            )}

            <Button type="submit" size="lg" loading={submit.isPending} disabled={!email || !password || (mode === "register" && !nama)}>
              {mode === "login" ? "Masuk" : "Daftar"}
            </Button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
