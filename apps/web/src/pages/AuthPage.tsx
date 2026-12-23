import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Briefcase, Eye, EyeOff } from "lucide-react";
import { motion } from "framer-motion";
import { Button, Input, Field, ThemeToggle } from "@/components/ui";
import { pageVariants, SPRING_SOFT } from "@/lib/motion";
import { api, ApiError } from "@/lib/api";

/**
 * Login + Register satu halaman. Di luar Layout (tanpa sidebar).
 * Setelah sukses menuju halaman tujuan awal (?from=) atau "/dashboard".
 * Validasi klien + error per-field dari server ditampilkan inline.
 */
type FieldErrors = { nama?: string; email?: string; password?: string };

export function AuthPage({ mode: initialMode }: { mode: "login" | "register" }) {
  const location = useLocation();
  const mode = location.pathname === "/register" ? "register" : location.pathname === "/login" ? "login" : initialMode;
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const qc = useQueryClient();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nama, setNama] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  useEffect(() => {
    document.title = `${mode === "login" ? "Masuk" : "Daftar"} · Job Application Manager`;
    setError(null);
    setFieldErrors({});
    setShowPassword(false);
  }, [mode]);

  const destination = () => {
    const from = params.get("from");
    // Hanya path internal, bukan URL luar atau halaman auth itu sendiri.
    if (from && from.startsWith("/") && !from.startsWith("//") && !from.startsWith("/login") && !from.startsWith("/register")) {
      return from;
    }
    return "/dashboard";
  };

  const submit = useMutation({
    mutationFn: async () => {
      if (mode === "register") {
        return api.post<{ id: string }>("/api/auth/register", { email: email.trim(), password, nama: nama.trim() });
      }
      return api.post<{ id: string }>("/api/auth/login", { email: email.trim(), password });
    },
    onSuccess: () => {
      qc.clear();
      navigate(destination(), { replace: true });
    },
    onError: (e) => {
      if (e instanceof ApiError && e.fields) {
        const next: FieldErrors = {};
        for (const key of ["nama", "email", "password"] as const) {
          const messages = e.fields[key];
          if (messages?.length) next[key] = messages.join(" ");
        }
        setFieldErrors(next);
        if (Object.keys(next).length === 0) setError(e.message);
      } else {
        setError(e instanceof ApiError ? e.message : "Terjadi kesalahan. Coba lagi.");
      }
    },
  });

  const validate = (): boolean => {
    const next: FieldErrors = {};
    if (mode === "register" && nama.trim().length < 2) next.nama = "Isi nama kamu (minimal 2 karakter).";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = "Format email belum benar, contoh: nama@email.com.";
    if (!password) next.password = "Isi password kamu.";
    else if (mode === "register" && password.length < 8) next.password = "Password minimal 8 karakter.";
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (submit.isPending) return;
    setError(null);
    if (validate()) submit.mutate();
  };

  const switchMode = (m: "login" | "register") => {
    if (m === mode) return;
    const from = params.get("from");
    navigate(`/${m}${from ? `?from=${encodeURIComponent(from)}` : ""}`);
  };

  const clearField = (key: keyof FieldErrors) =>
    setFieldErrors((prev) => ({ ...prev, [key]: undefined }));

  return (
    <div className="relative flex min-h-dvh items-center justify-center p-4">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <motion.div variants={pageVariants} initial="initial" animate="animate" className="w-full max-w-md">
        {/* Logo */}
        <Link to="/" className="mb-6 flex items-center justify-center gap-3 rounded-[20px]" aria-label="Job Application Manager, ke beranda">
          <span className="soft-card flex h-14 w-14 items-center justify-center rounded-[20px] bg-lime text-onbright">
            <Briefcase size={26} aria-hidden />
          </span>
          <span>
            <span className="block text-[24px] font-extrabold leading-tight">Job Application Manager</span>
            <span className="block text-[13px] font-semibold text-text-muted">Lacak lamaranmu</span>
          </span>
        </Link>

        <div className="soft-panel p-card">
          {/* Segmented Masuk/Daftar dengan pill yang meluncur, seperti FinFlow */}
          <div className="flex items-center gap-1 self-center rounded-pill border border-line bg-surface-sunken p-1" role="group" aria-label="Masuk atau daftar">
            {(["login", "register"] as const).map((m) => (
              <button key={m} type="button" aria-pressed={mode === m} onClick={() => switchMode(m)}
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
              <Field label="Nama" required error={fieldErrors.nama}>
                <Input value={nama} onChange={(e) => { setNama(e.target.value); clearField("nama"); }} placeholder="Nama kamu" autoComplete="name" required disabled={submit.isPending} aria-invalid={Boolean(fieldErrors.nama)} />
              </Field>
            )}
            <Field label="Email" required error={fieldErrors.email}>
              <Input type="email" value={email} onChange={(e) => { setEmail(e.target.value); clearField("email"); }} placeholder="nama@email.com" autoComplete="email" required disabled={submit.isPending} aria-invalid={Boolean(fieldErrors.email)} />
            </Field>
            <Field label="Password" required error={fieldErrors.password} hint={mode === "register" ? "Minimal 8 karakter." : undefined}>
              <div className="relative">
                <Input type={showPassword ? "text" : "password"} value={password} onChange={(e) => { setPassword(e.target.value); clearField("password"); }}
                  placeholder={mode === "register" ? "Minimal 8 karakter" : "Password kamu"}
                  autoComplete={mode === "register" ? "new-password" : "current-password"} required
                  minLength={mode === "register" ? 8 : undefined}
                  disabled={submit.isPending} aria-invalid={Boolean(fieldErrors.password)}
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

            <Button type="submit" size="lg" loading={submit.isPending}>
              {mode === "login" ? "Masuk" : "Daftar"}
            </Button>
            <p className="text-center text-[13px] text-text-muted">
              <Link to="/" className="inline-flex min-h-11 items-center font-semibold text-accent-text hover:underline">
                Kembali ke beranda
              </Link>
            </p>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
