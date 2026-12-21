/* Hallmark page checks: keyboard focus and pressed link states live in theme.css. */
import {
  ArrowDown, ArrowRight, BellRing, BriefcaseBusiness, CalendarDays,
  Check, ChevronRight, FileText, LayoutDashboard, MessageCircle,
  Search, Target,
} from "lucide-react";
import { Link } from "react-router-dom";

const stages = [
  { label: "Tersimpan", count: "04", tone: "bg-info-soft text-info-text" },
  { label: "Dilamar", count: "08", tone: "bg-accent-soft text-accent-text" },
  { label: "Interview", count: "03", tone: "bg-warning-soft text-warning-text" },
  { label: "Selesai", count: "02", tone: "bg-success-soft text-success-text" },
];

const sampleJobs = [
  { company: "Ruang Digital", role: "Product Designer", date: "Hari ini", status: "Interview", tone: "bg-warning-soft text-warning-text" },
  { company: "Karya Teknologi", role: "UX Researcher", date: "Besok", status: "Follow-up", tone: "bg-info-soft text-info-text" },
  { company: "Studio Tumbuh", role: "Visual Designer", date: "12 Okt", status: "Dilamar", tone: "bg-accent-soft text-accent-text" },
];

const features = [
  {
    icon: LayoutDashboard,
    title: "Lihat posisi setiap lamaran",
    body: "Perbarui tahap lamaran dan cek riwayat perubahan status tanpa membuka sheet terpisah.",
    marker: "01",
  },
  {
    icon: BellRing,
    title: "Tahu siapa yang perlu di-follow-up",
    body: "Simpan tanggal follow-up dan kontak perekrut di dekat detail posisi yang kamu lamar.",
    marker: "02",
  },
  {
    icon: FileText,
    title: "Siapkan bahan per posisi",
    body: "Hubungkan dokumen, catatan interview, riset gaji, dan detail offer dengan proses lamaranmu.",
    marker: "03",
  },
];

export function LandingPage() {
  return (
    <main className="landing min-h-dvh overflow-x-clip bg-canvas text-text-primary">
      <header className="landing-nav mx-auto flex w-full max-w-7xl items-center justify-between px-6 py-5 lg:px-10">
        <Link to="/" className="flex items-center gap-3 rounded-md" aria-label="Job Application Manager, beranda">
          <span className="flex h-10 w-10 items-center justify-center rounded-md border-2 border-text-primary bg-accent shadow-clay-sm">
            <BriefcaseBusiness size={19} aria-hidden />
          </span>
          <span className="text-[15px] font-extrabold leading-tight">Job Application<br />Manager</span>
        </Link>
        <nav className="hidden items-center gap-8 text-sm font-semibold text-text-secondary md:flex" aria-label="Navigasi halaman">
          <a href="#cara-kerja" className="rounded-sm hover:text-text-primary">Cara kerja</a>
          <a href="#fitur" className="rounded-sm hover:text-text-primary">Fitur</a>
          <a href="#tentang" className="rounded-sm hover:text-text-primary">Tentang</a>
        </nav>
        <Link to="/register" className="landing-button inline-flex min-h-11 items-center gap-2 rounded-md border-2 border-text-primary bg-accent px-4 text-sm font-extrabold shadow-clay-sm hover:-translate-y-0.5 hover:shadow-clay-md">
          Coba sekarang <ArrowRight size={16} aria-hidden />
        </Link>
      </header>

      <section className="landing-hero mx-auto grid w-full max-w-7xl items-center gap-12 px-6 pb-20 pt-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:px-10 lg:pb-28 lg:pt-14">
        <div className="min-w-0">
          <h1 className="landing-display max-w-xl text-[clamp(2.7rem,6vw,5.2rem)] font-extrabold leading-[0.99] tracking-[-0.055em]">
            Lamaran kerja, <span className="landing-highlight">nggak lagi</span> berantakan.
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-text-secondary">
            Catat posisi, tanggal melamar, status, dan tindak lanjut di satu tempat, bukan di banyak tab spreadsheet.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link to="/register" className="landing-button inline-flex min-h-12 items-center gap-2 rounded-md border-2 border-text-primary bg-accent px-6 font-extrabold shadow-clay-md hover:-translate-y-0.5 hover:shadow-clay-lg">
              Mulai kelola lamaran <ArrowRight size={18} aria-hidden />
            </Link>
            <a href="#cara-kerja" className="inline-flex min-h-12 items-center gap-2 rounded-md px-3 font-bold text-text-secondary hover:text-text-primary">
              Lihat cara kerja <ArrowDown size={16} aria-hidden />
            </a>
          </div>
        </div>

        <div className="landing-board min-w-0" aria-label="Pratinjau pipeline lamaran, data contoh">
          <div className="landing-board-top flex flex-wrap items-center justify-between gap-3 border-b-2 border-text-primary px-5 py-4">
            <div>
              <p className="text-sm font-extrabold">Pipeline lamaran</p>
              <p className="mt-1 text-xs text-text-muted">Contoh tampilan, bukan data pengguna</p>
            </div>
            <span className="inline-flex items-center gap-2 rounded-md border-2 border-text-primary bg-surface px-3 py-2 text-xs font-bold shadow-clay-sm">
              <Search size={14} aria-hidden /> Cari lamaran
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
            {stages.map((stage) => (
              <div key={stage.label} className="landing-stage rounded-md border-2 border-text-primary bg-surface p-3 shadow-clay-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-text-secondary">{stage.label}</span>
                  <span className={`rounded-sm px-1.5 py-0.5 text-[11px] font-extrabold ${stage.tone}`}>{stage.count}</span>
                </div>
                <div className="mt-3 h-1.5 rounded-pill bg-surface-sunken" aria-hidden>
                  <span className={`block h-full rounded-pill ${stage.label === "Interview" ? "w-3/4 bg-warning" : stage.label === "Selesai" ? "w-1/2 bg-success" : stage.label === "Dilamar" ? "w-full bg-accent" : "w-1/3 bg-info"}`} />
                </div>
              </div>
            ))}
          </div>
          <div className="mx-4 mb-4 overflow-x-auto rounded-md border-2 border-text-primary bg-surface">
            <div className="flex min-w-[420px] items-center justify-between border-b border-surface-sunken px-4 py-3">
              <span className="text-xs font-extrabold">Perlu perhatian</span>
              <span className="rounded-sm bg-warning-soft px-2 py-1 text-xs font-bold text-warning-text">2 pengingat</span>
            </div>
            {sampleJobs.map((job, index) => (
              <div key={job.company} className={`flex min-w-[420px] items-center gap-3 px-4 py-3 ${index < sampleJobs.length - 1 ? "border-b border-surface-sunken" : ""}`}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border-2 border-text-primary bg-rail text-text-primary">
                  {index === 1 ? <MessageCircle size={16} aria-hidden /> : index === 0 ? <CalendarDays size={16} aria-hidden /> : <BriefcaseBusiness size={16} aria-hidden />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-extrabold">{job.company}</span>
                  <span className="block truncate text-xs text-text-muted">{job.role}</span>
                </span>
                <span className="text-xs text-text-secondary">{job.date}</span>
                <span className={`rounded-sm px-2 py-1 text-xs font-bold ${job.tone}`}>{job.status}</span>
                <ChevronRight size={15} className="text-text-muted" aria-hidden />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="cara-kerja" className="landing-pipeline border-y-2 border-text-primary bg-rail px-6 py-20 lg:py-24">
        <div className="mx-auto grid w-full max-w-7xl gap-12 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] lg:items-center">
          <div>
            <h2 className="landing-display max-w-lg text-4xl font-extrabold leading-[1.03] tracking-[-0.045em] sm:text-5xl">Dari posisi tersimpan sampai keputusan tercatat.</h2>
            <p className="mt-5 max-w-md text-base leading-relaxed text-text-secondary">Perbarui status saat ada kabar, simpan catatan tiap tahap, lalu lihat tanggal follow-up tanpa mencari di sheet lain.</p>
          </div>
          <ol className="landing-flow grid gap-3 sm:grid-cols-4" aria-label="Tahapan pipeline lamaran">
            {[
              ["01", "Simpan posisi", "Catat perusahaan dan peran"],
              ["02", "Kirim lamaran", "Simpan tanggal dan dokumen"],
              ["03", "Ikuti proses", "Perbarui status dan jadwal"],
              ["04", "Catat keputusan", "Simpan hasil dan detail offer"],
            ].map(([number, title, description]) => (
              <li key={number} className="landing-flow-step relative border-l-2 border-text-primary py-2 pl-4">
                <span className="text-sm font-extrabold text-text-secondary">{number}</span>
                <h3 className="mt-3 text-base font-extrabold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-text-secondary">{description}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="fitur" className="mx-auto w-full max-w-7xl px-6 py-20 lg:px-10 lg:py-28">
        <div className="max-w-2xl">
          <p className="text-sm font-bold text-text-secondary">Tiga fungsi untuk mengelola proses lamaran</p>
          <h2 className="landing-display mt-3 text-4xl font-extrabold leading-[1.04] tracking-[-0.045em] sm:text-5xl">Periksa status. Catat tindak lanjut. Siapkan bahan.</h2>
        </div>
        <div className="mt-10 divide-y-2 divide-text-primary border-y-2 border-text-primary">
          {features.map(({ icon: Icon, title, body, marker }) => (
            <article key={marker} className="landing-feature grid min-w-0 gap-4 py-6 md:grid-cols-[5rem_minmax(0,0.8fr)_minmax(0,1fr)] md:items-center md:gap-8">
              <span className="text-sm font-bold text-text-muted">{marker}</span>
              <h3 className="flex items-center gap-3 text-lg font-extrabold leading-snug"><Icon size={19} aria-hidden />{title}</h3>
              <p className="text-base leading-relaxed text-text-secondary">{body}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="tentang" className="landing-proof mx-auto w-full max-w-7xl px-6 pb-20 lg:px-10 lg:pb-28">
        <div className="grid gap-8 border-t-2 border-text-primary pt-8 md:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)]">
          <h2 className="landing-display max-w-xl text-4xl font-extrabold leading-[1.04] tracking-[-0.045em] sm:text-5xl">Dibuat untuk detail pencarian kerja sehari-hari.</h2>
          <div>
            <p className="max-w-2xl text-base leading-relaxed text-text-secondary">Satu lamaran bisa punya status, riwayat perubahan, kontak, dokumen, jadwal interview, riset gaji, dan detail offer. Job Application Manager menyimpan hal-hal itu dalam satu alur yang bisa kamu perbarui.</p>
            <div className="mt-6 flex flex-wrap gap-x-8 gap-y-3 border-t border-text-primary pt-5 text-sm font-semibold text-text-secondary">
              <span className="inline-flex items-center gap-2"><Check size={16} aria-hidden /> Riwayat status lamaran</span>
              <span className="inline-flex items-center gap-2"><Check size={16} aria-hidden /> Kontak dan tanggal follow-up</span>
              <span className="inline-flex items-center gap-2"><Check size={16} aria-hidden /> Dokumen dan catatan per proses</span>
            </div>
            <p className="mt-6 text-sm text-text-muted">Belum ada ulasan pengguna yang bisa kami kutip. Daftar di atas merujuk pada fungsi produk, bukan hasil atau testimoni.</p>
          </div>
        </div>
      </section>

      <section className="landing-cta border-y-2 border-text-primary bg-accent px-6 py-16 lg:py-20">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-start justify-between gap-8 md:flex-row md:items-center">
          <div>
            <p className="text-sm font-bold">Mulai catat lamaranmu</p>
            <h2 className="landing-display mt-2 max-w-2xl text-4xl font-extrabold leading-[1.04] tracking-[-0.045em] sm:text-5xl">Satu tempat untuk status, jadwal, dan tindak lanjut.</h2>
          </div>
          <Link to="/register" className="landing-button inline-flex min-h-12 shrink-0 items-center gap-2 rounded-md border-2 border-text-primary bg-surface px-6 font-extrabold shadow-clay-md hover:-translate-y-0.5 hover:shadow-clay-lg">
            Buat akun <ArrowRight size={18} aria-hidden />
          </Link>
        </div>
      </section>

      <footer className="landing-footer mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 py-8 text-sm text-text-secondary sm:flex-row sm:items-center sm:justify-between lg:px-10">
        <Link to="/" className="flex items-center gap-3 font-extrabold text-text-primary">
          <span className="flex h-9 w-9 items-center justify-center rounded-md border-2 border-text-primary bg-accent shadow-clay-sm"><BriefcaseBusiness size={16} aria-hidden /></span>
          Job Application Manager
        </Link>
        <p>Ruang kerja untuk mengelola proses pencarian kerja.</p>
        <Link to="/login" className="inline-flex min-h-10 items-center gap-2 rounded-sm font-bold hover:text-text-primary">Masuk <ArrowRight size={15} aria-hidden /></Link>
      </footer>
    </main>
  );
}
