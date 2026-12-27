import { useEffect } from "react";
import {
  ArrowDown, ArrowRight, BellRing, BriefcaseBusiness, CalendarDays,
  Check, ChevronRight, FileText, LayoutDashboard, MessageCircle,
} from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { pressable, staggerContainer, staggerItem } from "@/lib/motion";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { api } from "@/lib/api";

/**
 * Landing publik di "/" (dari commit lokal Zhillan 154db4b), disesuaikan
 * ke design system Mint Money PR ini: soft card/panel, lime hanya untuk
 * CTA utama, status memakai emerald/teal/lime/coral yang sama dengan
 * aplikasi. Data pipeline di bawah contoh ilustratif dan diberi label
 * sebagai contoh, bukan data atau klaim pengguna.
 */

const stages = [
  { label: "Tersimpan", count: "04", tone: "bg-neutral-soft text-neutral-text", bar: "w-1/3 bg-neutral" },
  { label: "Dilamar", count: "08", tone: "bg-teal-soft text-teal-deep", bar: "w-full bg-teal" },
  { label: "Interview", count: "03", tone: "bg-warning-soft text-warning-text", bar: "w-3/4 bg-warning" },
  { label: "Selesai", count: "02", tone: "bg-emerald-soft text-emerald-deep", bar: "w-1/2 bg-emerald" },
];

const sampleJobs = [
  { company: "Ruang Digital", role: "Product Designer", date: "Hari ini", status: "Interview", tone: "bg-warning-soft text-warning-text", icon: CalendarDays },
  { company: "Karya Teknologi", role: "UX Researcher", date: "Besok", status: "Follow-up", tone: "bg-coral-soft text-coral-deep", icon: MessageCircle },
  { company: "Studio Tumbuh", role: "Visual Designer", date: "12 Okt", status: "Dilamar", tone: "bg-teal-soft text-teal-deep", icon: BriefcaseBusiness },
];

const features = [
  {
    icon: LayoutDashboard,
    title: "Lihat posisi setiap lamaran",
    body: "Perbarui tahap lamaran dan cek riwayat perubahan status tanpa membuka sheet terpisah.",
    marker: "01",
    chip: "bg-lime-soft",
  },
  {
    icon: BellRing,
    title: "Tahu siapa yang perlu di-follow-up",
    body: "Simpan tanggal follow-up dan kontak perekrut di dekat detail posisi yang kamu lamar.",
    marker: "02",
    chip: "bg-coral-soft",
  },
  {
    icon: FileText,
    title: "Siapkan bahan per posisi",
    body: "Hubungkan dokumen, catatan interview, riset gaji, dan detail offer dengan proses lamaranmu.",
    marker: "03",
    chip: "bg-teal-soft",
  },
];

const flowSteps = [
  ["01", "Simpan posisi", "Catat perusahaan dan peran"],
  ["02", "Kirim lamaran", "Simpan tanggal dan dokumen"],
  ["03", "Ikuti proses", "Perbarui status dan jadwal"],
  ["04", "Catat keputusan", "Simpan hasil dan detail offer"],
] as const;

const reveal = {
  initial: "hidden",
  whileInView: "show",
  viewport: { once: true, margin: "-80px" },
} as const;

export function LandingPage() {
  // Cek sesi diam-diam: pengguna yang sudah masuk diarahkan ke dashboard,
  // bukan disuruh daftar lagi. 401 di sini tidak memicu redirect.
  const { data: profile } = useQuery({
    queryKey: ["profile"],
    queryFn: () => api.get<{ nama: string }>("/api/profile", { silent401: true }),
    retry: false,
    staleTime: 60_000,
  });
  const loggedIn = Boolean(profile);

  useEffect(() => {
    document.title = "Job Application Manager · Lacak Lamaran Kerja";
  }, []);

  return (
    <main className="landing min-h-dvh overflow-x-clip text-text-primary">
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-5 py-5 sm:px-6 lg:px-10">
        <Link
          to="/"
          className="flex min-h-11 items-center gap-3 rounded-2xl"
          aria-label="Job Application Manager, beranda"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-lime text-onbright shadow-soft-sm">
            <BriefcaseBusiness size={19} aria-hidden />
          </span>
          <span className="text-[15px] font-extrabold leading-tight">
            Job Application
            <br />
            Manager
          </span>
        </Link>
        <nav
          className="hidden items-center gap-2 text-sm font-semibold text-text-secondary md:flex"
          aria-label="Navigasi halaman"
        >
          <a href="#cara-kerja" className="inline-flex min-h-11 items-center rounded-pill px-4 hover:bg-surface hover:text-text-primary">
            Cara kerja
          </a>
          <a href="#fitur" className="inline-flex min-h-11 items-center rounded-pill px-4 hover:bg-surface hover:text-text-primary">
            Fitur
          </a>
          <a href="#tentang" className="inline-flex min-h-11 items-center rounded-pill px-4 hover:bg-surface hover:text-text-primary">
            Tentang
          </a>
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle />
          {!loggedIn && (
            <Link
              to="/login"
              className="inline-flex min-h-11 items-center rounded-pill px-3 text-sm font-bold text-text-secondary hover:bg-surface hover:text-text-primary sm:px-4"
            >
              Masuk
            </Link>
          )}
          <motion.span {...pressable} className="inline-flex">
            <Link
              to={loggedIn ? "/dashboard" : "/register"}
              className="soft-button inline-flex items-center gap-2 bg-lime px-4 text-sm font-extrabold text-onbright sm:px-5"
            >
              {loggedIn ? "Buka dashboard" : "Coba sekarang"} <ArrowRight size={16} aria-hidden />
            </Link>
          </motion.span>
        </div>
      </header>

      <section className="mx-auto grid w-full max-w-7xl items-center gap-12 px-5 pb-20 pt-8 sm:px-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:px-10 lg:pb-28 lg:pt-14">
        <motion.div
          className="min-w-0"
          variants={staggerContainer}
          initial="hidden"
          animate="show"
        >
          <motion.h1
            variants={staggerItem}
            className="max-w-xl text-[clamp(2.7rem,6vw,5.2rem)] font-extrabold leading-[0.99] tracking-[-0.04em]"
          >
            Lamaran kerja, <span className="landing-highlight">nggak lagi</span> berantakan.
          </motion.h1>
          <motion.p
            variants={staggerItem}
            className="mt-6 max-w-lg text-lg leading-relaxed text-text-secondary"
          >
            Catat posisi, tanggal melamar, status, dan tindak lanjut di satu
            tempat, bukan di banyak tab spreadsheet.
          </motion.p>
          <motion.div variants={staggerItem} className="mt-8 flex flex-wrap items-center gap-3">
            <motion.span {...pressable} className="inline-flex">
              <Link
                to={loggedIn ? "/dashboard" : "/register"}
                className="soft-button inline-flex min-h-12 items-center gap-2 bg-lime px-6 font-extrabold text-onbright"
              >
                {loggedIn ? "Lanjut ke dashboard" : "Mulai kelola lamaran"} <ArrowRight size={18} aria-hidden />
              </Link>
            </motion.span>
            <a
              href="#cara-kerja"
              className="inline-flex min-h-12 items-center gap-2 rounded-pill px-4 font-bold text-text-secondary hover:bg-surface hover:text-text-primary"
            >
              Lihat cara kerja <ArrowDown size={16} aria-hidden />
            </a>
          </motion.div>
        </motion.div>

        <motion.div
          className="soft-panel min-w-0 p-4 sm:p-5"
          role="img"
          aria-label="Pratinjau pipeline lamaran dengan data contoh: tahap tersimpan, dilamar, interview, dan selesai, plus daftar lamaran yang perlu perhatian."
          variants={staggerContainer}
          initial="hidden"
          animate="show"
        >
          <div aria-hidden>
            <div className="flex flex-wrap items-center justify-between gap-3 px-1 pb-4">
              <div>
                <p className="text-sm font-extrabold">Pipeline lamaran</p>
                <p className="mt-1 text-xs text-text-muted">
                  Contoh tampilan, bukan data pengguna
                </p>
              </div>
              <span className="inline-flex min-h-9 items-center rounded-pill bg-warning-soft px-3 text-xs font-bold text-warning-text">
                Data contoh
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {stages.map((stage) => (
                <motion.div key={stage.label} variants={staggerItem} className="soft-card min-w-0 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-text-secondary">
                      {stage.label}
                    </span>
                    <span className={`rounded-pill px-2 py-0.5 text-[11px] font-extrabold ${stage.tone}`}>
                      {stage.count}
                    </span>
                  </div>
                  <div className="mt-3 h-1.5 rounded-pill bg-surface-sunken">
                    <span className={`block h-full rounded-pill ${stage.bar}`} />
                  </div>
                </motion.div>
              ))}
            </div>
            <div className="soft-card mt-3 overflow-hidden">
              <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
                <span className="text-xs font-extrabold">Perlu perhatian</span>
                <span className="rounded-pill bg-coral-soft px-2.5 py-1 text-xs font-bold text-coral-deep">
                  2 pengingat
                </span>
              </div>
              {sampleJobs.map((job, index) => (
                <div
                  key={job.company}
                  className={`flex items-center gap-3 px-4 py-3 ${
                    index < sampleJobs.length - 1 ? "border-b border-line" : ""
                  }`}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-sunken text-text-primary">
                    <job.icon size={16} aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-extrabold">{job.company}</span>
                    <span className="block truncate text-xs text-text-muted">{job.role}</span>
                  </span>
                  <span className="hidden text-xs text-text-secondary min-[420px]:block">
                    {job.date}
                  </span>
                  <span className={`shrink-0 rounded-pill px-2.5 py-1 text-xs font-bold ${job.tone}`}>
                    {job.status}
                  </span>
                  <ChevronRight size={15} className="shrink-0 text-text-muted" aria-hidden />
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </section>

      <section id="cara-kerja" className="scroll-mt-8 px-5 pb-20 sm:px-6 lg:px-10 lg:pb-24">
        <div className="soft-panel mx-auto grid w-full max-w-7xl gap-10 p-6 sm:p-10 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] lg:items-center">
          <div>
            <h2 className="max-w-lg text-4xl font-extrabold leading-[1.03] tracking-[-0.035em] sm:text-5xl">
              Dari posisi tersimpan sampai keputusan tercatat.
            </h2>
            <p className="mt-5 max-w-md text-base leading-relaxed text-text-secondary">
              Perbarui status saat ada kabar, simpan catatan tiap tahap, lalu
              lihat tanggal follow-up tanpa mencari di sheet lain.
            </p>
          </div>
          <motion.ol
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
            aria-label="Tahapan pipeline lamaran"
            variants={staggerContainer}
            {...reveal}
          >
            {flowSteps.map(([number, title, description]) => (
              <motion.li key={number} variants={staggerItem} className="soft-card min-w-0 p-4">
                <span className="text-sm font-extrabold text-emerald-deep">{number}</span>
                <h3 className="mt-3 text-base font-extrabold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-text-secondary">{description}</p>
              </motion.li>
            ))}
          </motion.ol>
        </div>
      </section>

      <section id="fitur" className="mx-auto w-full max-w-7xl scroll-mt-8 px-5 pb-20 sm:px-6 lg:px-10 lg:pb-28">
        <div className="max-w-2xl">
          <p className="text-sm font-bold text-emerald-deep">
            Tiga fungsi untuk mengelola proses lamaran
          </p>
          <h2 className="mt-3 text-4xl font-extrabold leading-[1.04] tracking-[-0.035em] sm:text-5xl">
            Periksa status. Catat tindak lanjut. Siapkan bahan.
          </h2>
        </div>
        <motion.div
          className="mt-10 grid gap-4 md:grid-cols-3"
          variants={staggerContainer}
          {...reveal}
        >
          {features.map(({ icon: Icon, title, body, marker, chip }) => (
            <motion.article key={marker} variants={staggerItem} className="soft-card card-hover min-w-0 p-6">
              <div className="flex items-center justify-between gap-3">
                <span className={`flex h-11 w-11 items-center justify-center rounded-2xl text-text-primary ${chip}`}>
                  <Icon size={19} aria-hidden />
                </span>
                <span className="text-sm font-bold text-text-muted">{marker}</span>
              </div>
              <h3 className="mt-5 text-lg font-extrabold leading-snug">{title}</h3>
              <p className="mt-2 text-base leading-relaxed text-text-secondary">{body}</p>
            </motion.article>
          ))}
        </motion.div>
      </section>

      <section id="tentang" className="mx-auto w-full max-w-7xl scroll-mt-8 px-5 pb-20 sm:px-6 lg:px-10 lg:pb-28">
        <div className="grid gap-8 md:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)]">
          <h2 className="max-w-xl text-4xl font-extrabold leading-[1.04] tracking-[-0.035em] sm:text-5xl">
            Dibuat untuk detail pencarian kerja sehari-hari.
          </h2>
          <div>
            <p className="max-w-2xl text-base leading-relaxed text-text-secondary">
              Satu lamaran bisa punya status, riwayat perubahan, kontak,
              dokumen, jadwal interview, riset gaji, dan detail offer. Job
              Application Manager menyimpan hal-hal itu dalam satu alur yang
              bisa kamu perbarui.
            </p>
            <div className="mt-6 flex flex-wrap gap-x-8 gap-y-3 text-sm font-semibold text-text-secondary">
              <span className="inline-flex items-center gap-2">
                <Check size={16} className="text-emerald-deep" aria-hidden /> Riwayat status lamaran
              </span>
              <span className="inline-flex items-center gap-2">
                <Check size={16} className="text-emerald-deep" aria-hidden /> Kontak dan tanggal follow-up
              </span>
              <span className="inline-flex items-center gap-2">
                <Check size={16} className="text-emerald-deep" aria-hidden /> Dokumen dan catatan per proses
              </span>
            </div>
            <p className="mt-6 text-sm text-text-muted">
              Belum ada ulasan pengguna yang bisa kami kutip. Daftar di atas
              merujuk pada fungsi produk, bukan hasil atau testimoni.
            </p>
          </div>
        </div>
      </section>

      <section className="px-5 pb-20 sm:px-6 lg:px-10 lg:pb-24">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-start justify-between gap-8 rounded-[2rem] bg-lime p-6 text-onbright shadow-soft-md sm:p-10 md:flex-row md:items-center">
          <div>
            <p className="text-sm font-bold">Mulai catat lamaranmu</p>
            <h2 className="mt-2 max-w-2xl text-4xl font-extrabold leading-[1.04] tracking-[-0.035em] sm:text-5xl">
              Satu tempat untuk status, jadwal, dan tindak lanjut.
            </h2>
          </div>
          <motion.span {...pressable} className="inline-flex shrink-0">
            <Link
              to={loggedIn ? "/dashboard" : "/register"}
              className="soft-button inline-flex min-h-12 items-center gap-2 bg-surface px-6 font-extrabold text-text-primary"
            >
              {loggedIn ? "Buka dashboard" : "Buat akun"} <ArrowRight size={18} aria-hidden />
            </Link>
          </motion.span>
        </div>
      </section>

      <footer className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-5 py-8 text-sm text-text-secondary sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10">
        <Link to="/" className="flex min-h-11 items-center gap-3 rounded-2xl font-extrabold text-text-primary">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-lime text-onbright">
            <BriefcaseBusiness size={16} aria-hidden />
          </span>
          Job Application Manager
        </Link>
        <p>Ruang kerja untuk mengelola proses pencarian kerja.</p>
        <nav className="flex flex-wrap items-center gap-1" aria-label="Navigasi footer">
          <a href="#cara-kerja" className="inline-flex min-h-11 items-center rounded-pill px-3 font-bold hover:bg-surface hover:text-text-primary">
            Cara kerja
          </a>
          <a href="#fitur" className="inline-flex min-h-11 items-center rounded-pill px-3 font-bold hover:bg-surface hover:text-text-primary">
            Fitur
          </a>
          <Link
            to={loggedIn ? "/dashboard" : "/login"}
            className="inline-flex min-h-11 items-center gap-2 rounded-pill px-3 font-bold hover:bg-surface hover:text-text-primary"
          >
            {loggedIn ? "Dashboard" : "Masuk"} <ArrowRight size={15} aria-hidden />
          </Link>
          <Link to="/privacy" className="inline-flex min-h-11 items-center rounded-pill px-3 font-bold hover:bg-surface hover:text-text-primary">
            Privasi
          </Link>
          <Link to="/terms" className="inline-flex min-h-11 items-center rounded-pill px-3 font-bold hover:bg-surface hover:text-text-primary">
            Ketentuan
          </Link>
        </nav>
      </footer>
    </main>
  );
}
