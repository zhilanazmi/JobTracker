import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Button, Card, CardTitle, useToast } from "@/components/ui";
import { EASE_OUT, staggerContainer, staggerItem } from "@/lib/motion";
import { api } from "@/lib/api";

const STEPS = [
  { id: "profil", judul: "Isi profil & target", desc: "Di Setup: nama, posisi tujuan, ekspektasi gaji, target tanggal.", href: "/setup" },
  { id: "dokumen", judul: "Siapkan dokumen", desc: "CV, cover letter, portfolio, transkrip. Tempel link Drive di halaman Dokumen.", href: "/dokumen" },
  { id: "portal", judul: "Pilih portal favorit", desc: "Portal lowongan dengan catatan fokusnya ada di halaman Portal Job.", href: "/portal" },
  { id: "tracker", judul: "Tambah lamaran pertama", desc: "Job Tracker: perusahaan, posisi, status, deadline.", href: "/tracker?add=1" },
  { id: "interview", judul: "Isi bank pertanyaan", desc: "Cerita STAR: Situation, Task, Action, Result. Lalu uji di Mode Latihan.", href: "/interview" },
  { id: "offer", judul: "Bandingkan offer", desc: "Skor berbobot gaji, keseimbangan kerja, jenjang, dan budaya di halaman Offer.", href: "/offer" },
];

interface Profile {
  onboardingSteps: string[];
}

export function PanduanPage() {
  const { data: profile, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ["profile"],
    queryFn: () => api.get<Profile>("/api/profile"),
  });
  const qc = useQueryClient();
  const toast = useToast();
  const save = useMutation({
    mutationFn: (steps: string[]) => api.patch("/api/profile/onboarding", { steps }),
    onMutate: async (next) => {
      await qc.cancelQueries({ queryKey: ["profile"] });
      const previous = qc.getQueryData<Profile>(["profile"]);
      qc.setQueryData<Profile>(["profile"], (old) => (old ? { ...old, onboardingSteps: next } : old));
      return { previous };
    },
    onError: (_e, _next, context) => {
      if (context?.previous) qc.setQueryData(["profile"], context.previous);
      toast("Gagal menyimpan tanda selesai. Coba lagi.", "error");
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["profile"] }),
  });

  const steps = profile?.onboardingSteps ?? [];
  const doneCount = STEPS.filter((s) => steps.includes(s.id)).length;
  const pct = Math.round((doneCount / STEPS.length) * 100);

  const toggle = (id: string) => {
    if (isLoading || isError) return;
    const next = steps.includes(id) ? steps.filter((s) => s !== id) : [...steps, id];
    save.mutate(next);
  };

  if (isLoading) {
    return (
      <div className="soft-card animate-pulse p-card" role="status" aria-busy="true" aria-label="Memuat panduan">
        <div className="h-8 w-56 rounded-md bg-surface-sunken" />
        <div className="mt-5 flex flex-col gap-3">
          {STEPS.map((s) => (
            <div key={s.id} className="h-20 rounded-[20px] bg-surface-sunken" />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <Card className="flex flex-col items-start gap-3">
        <p className="text-[15px] font-bold" role="alert">Panduan gagal dimuat</p>
        <p className="text-sm text-text-secondary">Progres langkahmu tidak hilang. Periksa koneksi lalu coba lagi.</p>
        <Button size="sm" variant="secondary" loading={isFetching} onClick={() => refetch()}>Coba Lagi</Button>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-gap">
      <Card>
        <div className="flex items-center justify-between gap-3">
          <CardTitle>Cara Pakai Aplikasi Ini</CardTitle>
          <span className="text-[13px] font-semibold text-accent-text" aria-live="polite">
            {doneCount}/{STEPS.length} selesai
          </span>
        </div>
        <p className="mt-2 text-[15px] text-text-secondary">
          Mencari kerja adalah proses panjang. Aplikasi ini membantumu mencatat lamaran dan
          tindak lanjutnya di satu tempat; angka ringkasan dihitung dari data yang kamu isi.
        </p>

        <div className="mt-4">
          <div className="h-4 w-full rounded-pill bg-surface-sunken shadow-soft-inset" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progress setup awal">
            <motion.div className="h-4 rounded-pill bg-emerald-deep" initial={false} animate={{ width: `${pct}%` }} transition={{ duration: 0.4, ease: EASE_OUT }} />
          </div>
        </div>

        <motion.ol variants={staggerContainer} initial="hidden" animate="show" className="mt-5 flex flex-col gap-3">
          {STEPS.map((s, i) => {
            const done = steps.includes(s.id);
            return (
              <motion.li
                key={s.id}
                variants={staggerItem}
                className={`flex items-stretch gap-2 rounded-[20px] border border-line p-3 transition-colors ${
                  done ? "bg-emerald-soft" : "bg-surface-sunken"
                }`}
              >
                <button
                  onClick={() => toggle(s.id)}
                  aria-pressed={done}
                  aria-label={done ? `Batalkan tanda selesai: ${s.judul}` : `Tandai selesai: ${s.judul}`}
                  className="flex min-h-11 shrink-0 cursor-pointer items-start rounded-[14px] focus-visible:outline-3 focus-visible:outline-focus"
                >
                  <span
                    className={`flex h-11 w-11 items-center justify-center rounded-[14px] border border-line text-[14px] font-extrabold shadow-soft-sm ${
                      done ? "bg-success text-onbright" : "bg-surface text-accent-text"
                    }`}
                  >
                    {done ? <Check size={16} aria-hidden /> : i + 1}
                  </span>
                </button>
                <Link
                  to={s.href}
                  className="group flex min-h-11 min-w-0 flex-1 items-start gap-3 rounded-[14px] px-1 py-1 text-left focus-visible:outline-3 focus-visible:outline-focus"
                >
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[15px] font-bold ${done ? "line-through opacity-70" : ""}`}>{s.judul}</span>
                    <span className="block text-[13px] text-text-muted">{s.desc}</span>
                  </span>
                  <ArrowRight
                    size={18}
                    aria-hidden
                    className="mt-1 shrink-0 text-text-muted transition-transform group-hover:translate-x-0.5"
                  />
                </Link>
              </motion.li>
            );
          })}
        </motion.ol>
      </Card>

      <p className="text-center text-[13px] text-text-muted">
        Klik nomor untuk menandai selesai. Klik judul langkah untuk membuka halamannya.{" "}
        <Link to="/setup" className="inline-flex min-h-11 items-center font-semibold text-accent-text hover:underline">
          Mulai dari Setup
        </Link>
      </p>
    </div>
  );
}
