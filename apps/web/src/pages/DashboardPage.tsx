import { Link } from "react-router-dom";
import {
  Briefcase, Send, CalendarClock, Trophy, Activity, Percent,
  ChevronRight, Flame, BarChart3, Settings, CheckCircle2, Plus,
} from "lucide-react";
import { motion } from "framer-motion";
import { MetricCard, Button } from "@/components/ui";
import { staggerContainer } from "@/lib/motion";
import { useDashboard } from "@/hooks/useDashboard";
import type { LucideIcon } from "lucide-react";

const TODO_ICONS: Record<string, LucideIcon> = {
  followup: Send,
  "minggu-ini": Briefcase,
  deadline: CalendarClock,
  interview: CalendarClock,
  kontak: Flame,
  dokumen: Settings,
};

export function DashboardPage() {
  const { data, isLoading, isError, refetch, isFetching } = useDashboard();

  if (isLoading) return <Skeleton />;
  if (isError || !data) {
    return (
      <div role="alert" className="soft-card flex flex-col items-start gap-3 p-card">
        <p className="text-[15px] font-bold">Dashboard gagal dimuat</p>
        <p className="text-sm text-text-secondary">Periksa koneksi lalu coba lagi. Data lamaranmu tidak hilang.</p>
        <Button size="sm" variant="secondary" loading={isFetching} onClick={() => refetch()}>
          Coba Lagi
        </Button>
      </div>
    );
  }

  const m = data.metrics;
  const isNewUser = m.totalEntri === 0;
  const activeTodo = data.todo.filter((t) => t.jumlah > 0);
  const totalTodo = activeTodo.reduce((sum, t) => sum + t.jumlah, 0);

  return (
    <div className="flex flex-col gap-gap">
      {data.profileIncomplete && (
        <div className="flex min-h-16 flex-wrap items-center gap-4 rounded-lg border border-line bg-emerald-soft px-6 py-3 shadow-soft-sm">
          <Settings size={24} className="text-accent-text shrink-0" aria-hidden />
          <p className="min-w-0 flex-1 text-[15px] font-semibold">Isi profil di Setup dulu agar target dan metrik akurat</p>
          <Link to="/setup" className="shrink-0">
            <Button size="sm">Isi Sekarang</Button>
          </Link>
        </div>
      )}

      {isNewUser && (
        <section className="soft-card flex flex-col items-start gap-3 p-card" aria-labelledby="mulai-title">
          <h2 id="mulai-title" className="text-[22px] font-bold">Mulai dari lamaran pertamamu</h2>
          <p className="max-w-xl text-sm text-text-secondary">
            Catat perusahaan, posisi, dan tanggal melamar. Setelah itu dashboard ini menunjukkan
            follow-up, deadline, dan perkembangan pipeline secara otomatis.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to="/tracker?add=1">
              <Button size="sm">
                <Plus size={16} aria-hidden /> Tambah Lamaran Pertama
              </Button>
            </Link>
            <Link to="/panduan">
              <Button size="sm" variant="ghost">Lihat Panduan</Button>
            </Link>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-gap xl:grid-cols-[736fr_360fr]">
        {/* Yang harus dikerjakan: di mobile tampil sebelum metrik karena
            ini next-action utama, bukan sekadar angka ringkasan. */}
        <section className="rounded-lg bg-surface p-card shadow-soft-md max-xl:order-1" aria-labelledby="todo-title">
          <h2 id="todo-title" className="flex flex-wrap items-center gap-2 text-[22px] font-bold">
            <Flame size={22} className="text-danger-text" aria-hidden /> Yang Harus Dikerjakan
            {totalTodo > 0 && (
              <span className="rounded-pill bg-danger-soft px-3 py-1 text-[13px] font-bold text-danger-text">
                {totalTodo} item
              </span>
            )}
          </h2>
          {data.todo.length === 0 ? (
            <p className="mt-4 text-sm text-text-secondary">Belum ada tindak lanjut yang tercatat.</p>
          ) : activeTodo.length === 0 && !isNewUser ? (
            <div className="mt-4 flex items-start gap-3 rounded-md bg-success-soft px-4 py-3">
              <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-success-text" aria-hidden />
              <p className="text-sm font-semibold text-success-text">
                Semua beres. Tidak ada follow-up, deadline, atau persiapan yang menunggu saat ini.
              </p>
            </div>
          ) : null}
          <ul className="mt-2 divide-y divide-surface-sunken">
            {data.todo.map((item) => {
              const Icon = TODO_ICONS[item.key] ?? Briefcase;
              const disabled = item.jumlah === 0;
              return (
                <li key={item.key}>
                  {disabled ? (
                    <div className="flex min-h-14 items-center gap-4 py-2">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-surface-sunken text-text-muted">
                        <Icon size={18} aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-semibold text-text-secondary">{item.judul}</span>
                        <span className="block text-xs text-text-muted">{item.deskripsi}</span>
                      </span>
                      <span className="text-tabular shrink-0 rounded-pill bg-surface-sunken px-3 py-1 text-[13px] font-bold text-text-secondary">
                        0
                      </span>
                    </div>
                  ) : (
                    <Link
                      to={item.href}
                      className="-mx-3 flex min-h-14 items-center gap-4 rounded-md px-3 py-2 transition-colors hover:bg-surface-sunken focus-visible:outline-3 focus-visible:outline-focus"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-accent-soft text-accent-text">
                        <Icon size={18} aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-semibold">{item.judul}</span>
                        <span className="block text-xs text-text-muted">{item.deskripsi}</span>
                      </span>
                      <span className="text-tabular shrink-0 rounded-pill bg-lime px-3 py-1 text-[13px] font-extrabold text-onbright">
                        {item.jumlah}
                      </span>
                      <ChevronRight size={16} className="shrink-0 text-text-muted" aria-hidden />
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        {/* Funnel */}
        <section className="rounded-lg bg-surface p-card shadow-soft-md max-xl:order-3" aria-labelledby="funnel-title">
          <h2 id="funnel-title" className="flex items-center gap-2 text-[22px] font-bold">
            <BarChart3 size={22} className="text-accent-text" aria-hidden /> Funnel Lamaran
          </h2>
          {data.funnel.length === 0 ? (
            <p className="mt-4 text-sm text-text-secondary">
              Funnel muncul setelah ada lamaran yang tercatat di Job Tracker.
            </p>
          ) : (
            <ol className="mt-4 flex flex-col gap-4">
              {data.funnel.map((f, i) => {
                const max = Math.max(...data.funnel.map((x) => x.count), 1);
                const width = f.count === 0 ? 0 : Math.max(12, (f.count / max) * 100);
                return (
                  <li key={f.stage}>
                    <div className="flex items-center gap-2">
                      <span className="w-26 shrink-0 text-[13px] font-semibold">{f.stage}</span>
                      <div className="h-7 flex-1 rounded-pill bg-surface-sunken">
                        {f.count > 0 ? (
                          <div
                            className="flex h-7 items-center justify-end rounded-pill bg-emerald pr-2 text-[13px] font-extrabold text-onbright"
                            style={{ width: `${width}%` }}
                          >
                            {f.count}
                          </div>
                        ) : (
                          <div className="flex h-7 items-center pl-3 text-[13px] font-bold text-text-muted">0</div>
                        )}
                      </div>
                    </div>
                    {i > 0 && f.conversion != null && (
                      <p className="mt-1 text-right text-xs text-text-muted">{f.conversion}% dari tahap sebelumnya</p>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {/* Metrik ringkasan */}
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          animate="show"
          className="grid grid-cols-2 gap-gap max-xl:order-2 xl:col-span-2 xl:grid-cols-3"
        >
          <MetricCard label="Total Lamaran" value={String(m.totalEntri)} icon={Briefcase} iconColor="accent" />
          <MetricCard label="Sudah Melamar" value={String(m.sudahApply)} icon={Send} iconColor="info" />
          <MetricCard label="Interview/Tes" value={String(m.interviewTes)} icon={CalendarClock} iconColor="warning" />
          <MetricCard label="Offer/Diterima" value={String(m.offerDiterima)} icon={Trophy} iconColor="success" />
          <MetricCard label="Pipeline Aktif" value={String(m.aktifPipeline)} icon={Activity} iconColor="accent" />
          <MetricCard
            label="Tingkat Respons"
            value={m.responseRate == null ? "Belum ada" : `${m.responseRate}%`}
            icon={Percent}
            iconColor="info"
            delta={m.responseRate == null ? { text: "dari lamaran terkirim", up: true } : null}
          />
        </motion.div>
      </div>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-gap" role="status" aria-busy="true" aria-label="Memuat dashboard">
      <div className="grid grid-cols-1 gap-gap xl:grid-cols-[736fr_360fr]">
        <div className="h-80 rounded-lg bg-surface shadow-soft-md" />
        <div className="h-80 rounded-lg bg-surface shadow-soft-md" />
      </div>
      <div className="grid grid-cols-2 gap-gap xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-32 rounded-lg bg-surface shadow-soft-md" />
        ))}
      </div>
    </div>
  );
}
