import { useEffect, useRef, useState, type FormEvent } from "react";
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

/** Pesan untuk kode ?error= dari redirect callback Google di backend. */
const GOOGLE_ERROR_MESSAGES: Record<string, string> = {
  google_cancelled: "Login dengan Google dibatalkan. Kamu bisa coba lagi atau masuk pakai email.",
  google_not_configured: "Login dengan Google belum aktif. Masuk pakai email dulu, ya.",
  google_failed: "Login dengan Google gagal. Coba lagi sebentar, atau masuk pakai email.",
};

function googleErrorMessage(code: string | null): string | null {
  return code ? (GOOGLE_ERROR_MESSAGES[code] ?? null) : null;
}

/** Logo G resmi Google (multicolor), dekoratif di samping label tombol. */
function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z" />
      <path fill="#FF3D00" d="m6.306 14.691 6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z" />
      <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z" />
      <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571.001-.001.002-.001.003-.002l6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z" />
    </svg>
  );
}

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
  const [error, setError] = useState<string | null>(() => googleErrorMessage(params.get("error")));
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const prevMode = useRef(mode);

  useEffect(() => {
    document.title = `${mode === "login" ? "Masuk" : "Daftar"} · Job Application Manager`;
    // Error Google dari URL tetap tampil saat halaman pertama dibuka;
    // baru dibersihkan saat pengguna pindah tab Masuk/Daftar.
    if (prevMode.current !== mode) {
      prevMode.current = mode;
      setError(null);
    }
    setFieldErrors({});
    setShowPassword(false);
  }, [mode]);

  const validFrom = () => {
    const from = params.get("from");
    // Hanya path internal, bukan URL luar atau halaman auth itu sendiri.
    if (from && from.startsWith("/") && !from.startsWith("//") && !from.startsWith("/login") && !from.startsWith("/register")) {
      return from;
    }
    return null;
  };

  const destination = () => validFrom() ?? "/dashboard";

  const from = validFrom();
  const googleHref = `/api/auth/google${from ? `?from=${encodeURIComponent(from)}` : ""}`;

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

            <div className="flex items-center gap-3" aria-hidden="true">
              <span className="h-px flex-1 bg-line" />
              <span className="text-[13px] font-semibold text-text-muted">atau</span>
              <span className="h-px flex-1 bg-line" />
            </div>

            <a
              href={googleHref}
              className="soft-button inline-flex h-13 min-h-11 items-center justify-center gap-2.5 bg-surface px-8 text-[15px] font-bold text-text-primary transition-colors hover:bg-surface-sunken focus-visible:outline-3 focus-visible:outline-focus focus-visible:outline-offset-2"
            >
              <GoogleMark />
              Lanjut dengan Google
            </a>
            <p className="text-center text-[13px] leading-relaxed text-text-muted">
              Dengan melanjutkan, kamu menyetujui{" "}
              <Link to="/terms" className="inline-flex min-h-11 items-center font-semibold text-accent-text hover:underline">
                Ketentuan Layanan
              </Link>{" "}
              dan{" "}
              <Link to="/privacy" className="inline-flex min-h-11 items-center font-semibold text-accent-text hover:underline">
                Kebijakan Privasi
              </Link>
              .
            </p>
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
