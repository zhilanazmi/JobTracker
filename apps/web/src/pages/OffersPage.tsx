import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Scale, Pencil, Trash2, X } from "lucide-react";
import { Button, Card, CardTitle, Chip, Field, Input, Select, Textarea, useToast } from "@/components/ui";
import { useDialog } from "@/hooks/useDialog";
import { popVariants, staggerContainer, staggerItem } from "@/lib/motion";
import { api } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import { offerScore, topScoreIds } from "@jam/shared";

interface Offer {
  id: string;
  jobApplicationId: string | null;
  perusahaan: string;
  posisi: string;
  gajiPokok: string | null;
  tunjangan: string | null;
  thpEstimasi: string | null;
  wlb: number;
  jenjang: number;
  budaya: number;
  catatan: string | null;
}

type Weights = { gaji: number; wlb: number; jenjang: number; budaya: number };

interface Profile {
  offerWeights: Weights;
}

const WEIGHT_LABELS: Record<keyof Weights, string> = {
  gaji: "Gaji",
  wlb: "Keseimbangan kerja (WLB)",
  jenjang: "Jenjang karier",
  budaya: "Budaya kerja",
};

const RADAR_COLORS = ["var(--color-emerald-deep)", "var(--color-teal-deep)", "var(--color-coral-deep)"];

/**
 * Perbandingan Offer: pilih maks 3 offer, kartu side-by-side, radar, dan
 * panel bobot prioritas yang tersimpan ke profil (total selalu 100).
 */
export function OffersPage() {
  const offersQuery = useQuery({
    queryKey: ["offers"],
    queryFn: () => api.get<{ items: Offer[] }>("/api/offers?take=100"),
  });
  const profileQuery = useQuery({
    queryKey: ["profile"],
    queryFn: () => api.get<Profile>("/api/profile"),
  });
  const qc = useQueryClient();
  const toast = useToast();

  const [picked, setPicked] = useState<string[]>([]);
  const [editing, setEditing] = useState<Offer | null>(null);
  const [deleting, setDeleting] = useState<Offer | null>(null);
  const offers = offersQuery.data?.items ?? [];

  // Bobot lokal agar slider responsif; disimpan ke server setelah berhenti
  // digeser. Selama profil belum termuat, slider nonaktif dan tidak ada
  // bobot palsu yang bisa menimpa bobot asli.
  const [weights, setWeights] = useState<Weights | null>(null);
  const weightsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (profileQuery.data && weights === null) setWeights(profileQuery.data.offerWeights);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileQuery.data]);

  const saveWeights = useMutation({
    mutationFn: (w: Weights) => api.patch("/api/profile", { offerWeights: w }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["profile"] }),
    onError: () => toast("Gagal menyimpan bobot prioritas. Coba lagi.", "error"),
  });
  const saveWeightsRef = useRef(saveWeights);
  saveWeightsRef.current = saveWeights;
  useEffect(() => () => { if (weightsTimer.current) clearTimeout(weightsTimer.current); }, []);

  const setWeight = (key: keyof Weights, value: number) => {
    if (!weights) return;
    const others = (Object.keys(weights) as (keyof Weights)[]).filter((k) => k !== key);
    const rest = 100 - value;
    const restSum = others.reduce((s, k) => s + weights[k], 0) || 1;
    const next = { ...weights, [key]: value } as Weights;
    for (const k of others) {
      next[k] = Math.round((weights[k] / restSum) * rest);
    }
    const diff = 100 - (next.gaji + next.wlb + next.jenjang + next.budaya);
    const first = others[0];
    if (diff !== 0 && first != null) next[first] += diff;
    setWeights(next);
    if (weightsTimer.current) clearTimeout(weightsTimer.current);
    weightsTimer.current = setTimeout(() => saveWeightsRef.current.mutate(next), 700);
  };

  const selected = useMemo(() => {
    const base = picked.length > 0 ? offers.filter((o) => picked.includes(o.id)) : offers.slice(0, 3);
    return base.slice(0, 3);
  }, [offers, picked]);

  const togglePicked = (id: string) => {
    setPicked((prev) => {
      const current = prev.length > 0 ? prev : offers.slice(0, 3).map((o) => o.id);
      if (current.includes(id)) {
        const next = current.filter((x) => x !== id);
        return next.length > 0 ? next : current;
      }
      if (current.length >= 3) {
        toast("Maksimal 3 offer yang dibandingkan. Lepas satu dulu.", "error");
        return current;
      }
      return [...current, id];
    });
  };

  const maxThp = useMemo(() => {
    const nums = offers.map((o) => Number(o.thpEstimasi ?? 0));
    return nums.length ? Math.max(...nums) : 0;
  }, [offers]);

  const scoreOf = (o: Offer) => (weights ? offerScore(o, weights, String(maxThp || 1)) : 0);
  const topIds = weights
    ? topScoreIds(selected.map((o) => ({ id: Number(o.id) })), (o) => scoreOf(offers.find((x) => Number(x.id) === o.id)!))
    : new Set<number>();
  const totalWeights = weights ? weights.gaji + weights.wlb + weights.jenjang + weights.budaya : 100;
  const isLoading = offersQuery.isLoading || profileQuery.isLoading;
  const isError = offersQuery.isError || profileQuery.isError;

  return (
    <div className="flex flex-col gap-gap">
      <div className="flex items-center gap-2 text-[13px] text-text-muted">
        <Scale size={15} aria-hidden /> Keputusan berdasarkan angka, bukan perasaan.
      </div>

      {weights && totalWeights !== 100 && (
        <div className="rounded-md bg-danger-soft px-5 py-3 text-[15px] font-semibold text-danger-text shadow-soft-sm" role="alert">
          Total bobot {totalWeights}%, harus 100% agar skor valid.
        </div>
      )}

      {/* Panel bobot */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Bobot Prioritas</CardTitle>
          <span aria-live="polite" className="text-xs font-semibold text-text-muted">
            {saveWeights.isPending ? "Menyimpan bobot…" : "Geser sesuai prioritasmu; total selalu 100%."}
          </span>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-4">
          {(Object.keys(WEIGHT_LABELS) as (keyof Weights)[]).map((k) => (
            <label key={k} className="flex flex-col gap-1">
              <span className="flex items-center justify-between text-[13px] font-semibold">
                {WEIGHT_LABELS[k]} <span className="text-accent-text">{weights ? `${weights[k]}%` : "…"}</span>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={weights?.[k] ?? 0}
                disabled={!weights}
                onChange={(e) => setWeight(k, Number(e.target.value))}
                className="soft-range w-full disabled:opacity-45"
                aria-label={`Bobot ${WEIGHT_LABELS[k]}`}
              />
            </label>
          ))}
        </div>
      </Card>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-gap md:grid-cols-3" role="status" aria-busy="true" aria-label="Memuat offer">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-80 animate-pulse rounded-lg bg-surface shadow-soft-md" />
          ))}
        </div>
      ) : isError ? (
        <Card className="flex flex-col items-center gap-3 py-12 text-center">
          <p className="text-[15px] font-semibold" role="alert">Offer gagal dimuat</p>
          <p className="max-w-md text-[13px] text-text-muted">Ini bukan berarti offermu kosong. Periksa koneksi lalu coba lagi.</p>
          <Button
            size="sm"
            variant="secondary"
            loading={offersQuery.isFetching || profileQuery.isFetching}
            onClick={() => { offersQuery.refetch(); profileQuery.refetch(); }}
          >
            Coba Lagi
          </Button>
        </Card>
      ) : offers.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 py-12 text-center">
          <p className="text-[15px] font-semibold">Belum ada offer</p>
          <p className="max-w-md text-[13px] text-text-secondary">
            Saat lamaranmu sampai tahap Offering, buka detailnya di Job Tracker lalu pilih
            “Buat Offer”. Offer itu muncul di sini untuk dibandingkan.
          </p>
          <Link to="/tracker">
            <Button size="sm">Ke Job Tracker</Button>
          </Link>
        </Card>
      ) : (
        <>
          {offers.length > 1 && (
            <section aria-labelledby="pilih-offer-title">
              <h2 id="pilih-offer-title" className="text-[15px] font-bold">
                Offer yang dibandingkan <span className="font-semibold text-text-muted">(maksimal 3)</span>
              </h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {offers.map((o) => {
                  const active = selected.some((s) => s.id === o.id);
                  return (
                    <button
                      key={o.id}
                      onClick={() => togglePicked(o.id)}
                      aria-pressed={active}
                      className="group flex min-h-11 cursor-pointer items-center rounded-pill"
                    >
                      <Chip active={active} interactive>{o.perusahaan}</Chip>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <motion.div variants={staggerContainer} initial="hidden" animate="show" className="grid grid-cols-1 gap-gap md:grid-cols-3">
            {selected.map((o) => (
              <motion.div key={o.id} variants={staggerItem} className="h-full">
                <OfferCard
                  offer={o}
                  score={scoreOf(o)}
                  isTop={topIds.has(Number(o.id))}
                  onEdit={() => setEditing(o)}
                  onDelete={() => setDeleting(o)}
                />
              </motion.div>
            ))}
          </motion.div>

          {/* Radar sederhana: 3 sumbu WLB/Jenjang/Budaya */}
          {selected.length > 0 && (
            <Card>
              <CardTitle>Radar Keseimbangan Kerja / Jenjang / Budaya</CardTitle>
              <svg viewBox="0 0 300 260" className="mx-auto mt-4 w-full max-w-sm text-text-secondary" role="img" aria-label={`Radar offer: ${selected.map((o) => `${o.perusahaan}, keseimbangan kerja ${o.wlb} dari 5, jenjang ${o.jenjang} dari 5, budaya ${o.budaya} dari 5`).join("; ")}`}>
                {[1, 2, 3, 4, 5].map((r) => (
                  <polygon
                    key={r}
                    points={trianglePoints(150, 130, 100 * (r / 5))}
                    fill="none"
                    stroke="var(--color-neutral)"
                    strokeOpacity={0.3}
                  />
                ))}
                {selected.map((o, i) => (
                  <polygon
                    key={o.id}
                    points={dataPoints(150, 130, 100, [o.wlb, o.jenjang, o.budaya])}
                    fill={RADAR_COLORS[i]}
                    fillOpacity={0.3}
                    stroke={RADAR_COLORS[i]}
                    strokeWidth={2}
                  />
                ))}
                <text x={150} y={16} textAnchor="middle" fill="currentColor" style={{ fontSize: 11, fontWeight: 700 }}>WLB</text>
                <text x={272} y={242} textAnchor="middle" fill="currentColor" style={{ fontSize: 11, fontWeight: 700 }}>Jenjang</text>
                <text x={28} y={242} textAnchor="middle" fill="currentColor" style={{ fontSize: 11, fontWeight: 700 }}>Budaya</text>
              </svg>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-4">
                {selected.map((o, i) => (
                  <span key={o.id} className="flex items-center gap-1.5 text-[13px] font-semibold text-text-secondary">
                    <span
                      className="h-3 w-3 rounded-pill"
                      style={{ backgroundColor: RADAR_COLORS[i] }}
                      aria-hidden
                    />
                    {o.perusahaan}
                  </span>
                ))}
              </div>
            </Card>
          )}
        </>
      )}

      <AnimatePresence>
        {editing && (
          <OfferFormModal key={editing.id} offer={editing} onClose={() => setEditing(null)} />
        )}
        {deleting && (
          <DeleteOfferConfirm key="delete-offer" offer={deleting} onClose={() => setDeleting(null)} />
        )}
      </AnimatePresence>
    </div>
  );
}

function trianglePoints(cx: number, cy: number, r: number): string {
  return [0, 120, 240].map((deg) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return `${cx + r * Math.cos(rad)},${cy + r * Math.sin(rad)}`;
  }).join(" ");
}

function dataPoints(cx: number, cy: number, r: number, values: number[]): string {
  return [0, 120, 240].map((deg, i) => {
    const v = values[i] ?? 0;
    const rad = ((deg - 90) * Math.PI) / 180;
    return `${cx + (r * v / 5) * Math.cos(rad)},${cy + (r * v / 5) * Math.sin(rad)}`;
  }).join(" ");
}

function OfferCard({ offer, score, isTop, onEdit, onDelete }: {
  offer: Offer;
  score: number;
  isTop: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const initials = offer.perusahaan.slice(0, 2).toUpperCase();
  return (
    <Card className={`relative flex h-full flex-col ${isTop ? "ring-2 ring-lime" : ""}`}>
      {isTop && <span className="absolute -top-3 right-4 rounded-pill bg-lime px-3 py-1 text-xs font-extrabold text-onbright shadow-soft-sm">Skor Tertinggi</span>}
      <div className="flex items-center gap-3">
        <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] border border-line bg-accent-soft text-[15px] font-extrabold text-accent-text shadow-soft-sm">{initials}</span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-lg font-extrabold" title={offer.perusahaan}>{offer.perusahaan}</h3>
          <p className="truncate text-[13px] text-text-secondary" title={offer.posisi}>{offer.posisi}</p>
        </div>
        <div className="flex shrink-0">
          <button onClick={onEdit} aria-label={`Edit offer ${offer.perusahaan}`} className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-pill text-text-muted hover:bg-accent-soft hover:text-accent-text focus-visible:outline-3 focus-visible:outline-focus">
            <Pencil size={15} aria-hidden />
          </button>
          <button onClick={onDelete} aria-label={`Hapus offer ${offer.perusahaan}`} className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-pill text-text-muted hover:bg-danger-soft hover:text-danger-text focus-visible:outline-3 focus-visible:outline-danger">
            <Trash2 size={15} aria-hidden />
          </button>
        </div>
      </div>
      <p className="mt-4 text-[24px] font-extrabold">{formatRupiah(offer.gajiPokok)}</p>
      <p className="text-xs text-text-muted">Gaji pokok</p>
      {offer.tunjangan && <p className="mt-2 text-[13px] text-text-secondary">{offer.tunjangan}</p>}
      <div className="mt-3 rounded-[20px] border border-line bg-surface-sunken p-4">
        <p className="text-[13px] font-semibold text-text-secondary">Estimasi gaji bersih (THP)</p>
        <p className="text-[15px] font-extrabold">{formatRupiah(offer.thpEstimasi)}</p>
      </div>
      <dl className="mt-4 flex flex-col gap-2 text-[13px]">
        {([["Keseimbangan kerja", offer.wlb], ["Jenjang karier", offer.jenjang], ["Budaya kerja", offer.budaya]] as const).map(([label, val]) => (
          <div key={label} className="flex items-center justify-between gap-3">
            <dt className="font-semibold text-text-secondary">{label}</dt>
            <dd className="flex items-center gap-2" aria-label={`${label}: ${val} dari 5`}>
              <span className="flex gap-1" aria-hidden>
                {Array.from({ length: 5 }).map((_, i) => (
                  <span key={i} className={`h-3 w-3 rounded-pill border border-line ${i < val ? "bg-emerald-deep" : "bg-surface-sunken"}`} />
                ))}
              </span>
              <span className="text-tabular font-bold">{val}/5</span>
            </dd>
          </div>
        ))}
      </dl>
      {offer.catatan && (
        <p className="mt-4 rounded-md bg-surface-sunken px-3 py-2 text-[13px] text-text-secondary">{offer.catatan}</p>
      )}
      <div className="mt-auto flex items-center gap-3 pt-5">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-pill bg-lime text-lg font-extrabold text-onbright shadow-soft-md">
          {score.toFixed(1)}
        </span>
        <span className="text-xs font-semibold text-text-muted">Skor total dari bobot prioritasmu</span>
      </div>
    </Card>
  );
}

function OfferFormModal({ offer, onClose }: { offer: Offer; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState({
    perusahaan: offer.perusahaan,
    posisi: offer.posisi,
    gajiPokok: offer.gajiPokok ?? "",
    tunjangan: offer.tunjangan ?? "",
    thpEstimasi: offer.thpEstimasi ?? "",
    wlb: String(offer.wlb),
    jenjang: String(offer.jenjang),
    budaya: String(offer.budaya),
    catatan: offer.catatan ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () =>
      api.patch(`/api/offers/${offer.id}`, {
        perusahaan: form.perusahaan.trim(),
        posisi: form.posisi.trim(),
        gajiPokok: form.gajiPokok || null,
        tunjangan: form.tunjangan.trim() || null,
        thpEstimasi: form.thpEstimasi || null,
        wlb: Number(form.wlb),
        jenjang: Number(form.jenjang),
        budaya: Number(form.budaya),
        catatan: form.catatan.trim() || null,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["offers"] });
      toast("Offer diperbarui.");
      onClose();
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Gagal menyimpan offer. Coba lagi."),
  });
  const dialogRef = useDialog<HTMLDivElement>(() => { if (!save.isPending) onClose(); });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (save.isPending) return;
    if (!form.perusahaan.trim() || !form.posisi.trim()) {
      setError("Perusahaan dan posisi wajib diisi.");
      return;
    }
    if ((form.gajiPokok && Number(form.gajiPokok) < 0) || (form.thpEstimasi && Number(form.thpEstimasi) < 0)) {
      setError("Gaji tidak boleh negatif.");
      return;
    }
    setError(null);
    save.mutate();
  };

  const ratingField = (name: "wlb" | "jenjang" | "budaya", label: string) => (
    <Field label={`${label} (1-5)`}>
      <Select value={form[name]} disabled={save.isPending} onChange={(e) => setForm({ ...form, [name]: e.target.value })}>
        {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
      </Select>
    </Field>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="offer-form-title">
      <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 cursor-pointer bg-text-primary/45" onClick={onClose} tabIndex={-1} aria-hidden="true" />
      <motion.div ref={dialogRef} tabIndex={-1} variants={popVariants} initial="hidden" animate="show" exit="exit" className="relative w-full max-w-lg">
        <Card className="max-h-modal overflow-y-auto">
          <div className="flex items-start justify-between">
            <h2 id="offer-form-title" className="text-xl font-extrabold">Edit Offer</h2>
            <button onClick={onClose} aria-label="Tutup" className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill text-text-muted hover:bg-surface-sunken focus-visible:outline-3 focus-visible:outline-focus">
              <X size={18} aria-hidden />
            </button>
          </div>
          <form onSubmit={onSubmit} noValidate>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Perusahaan" required>
                <Input data-autofocus required maxLength={150} value={form.perusahaan} disabled={save.isPending} onChange={(e) => setForm({ ...form, perusahaan: e.target.value })} />
              </Field>
              <Field label="Posisi" required>
                <Input required maxLength={150} value={form.posisi} disabled={save.isPending} onChange={(e) => setForm({ ...form, posisi: e.target.value })} />
              </Field>
              <Field label="Gaji Pokok (Rp)">
                <Input type="number" min={0} step="any" inputMode="decimal" value={form.gajiPokok} disabled={save.isPending} onChange={(e) => setForm({ ...form, gajiPokok: e.target.value })} />
              </Field>
              <Field label="Estimasi Gaji Bersih/THP (Rp)">
                <Input type="number" min={0} step="any" inputMode="decimal" value={form.thpEstimasi} disabled={save.isPending} onChange={(e) => setForm({ ...form, thpEstimasi: e.target.value })} />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Tunjangan">
                  <Input maxLength={500} value={form.tunjangan} disabled={save.isPending} onChange={(e) => setForm({ ...form, tunjangan: e.target.value })} placeholder="misal: BPJS, transport, makan" />
                </Field>
              </div>
              {ratingField("wlb", "Keseimbangan kerja")}
              {ratingField("jenjang", "Jenjang karier")}
              {ratingField("budaya", "Budaya kerja")}
              <div className="sm:col-span-2">
                <Field label="Catatan">
                  <Textarea maxLength={2000} value={form.catatan} disabled={save.isPending} onChange={(e) => setForm({ ...form, catatan: e.target.value })} />
                </Field>
              </div>
            </div>
            <p className="mt-3 text-xs text-text-muted">Tanda * wajib diisi.</p>
            {error && (
              <p className="mt-3 rounded-md bg-danger-soft px-4 py-2 text-[13px] font-semibold text-danger-text" role="alert">{error}</p>
            )}
            <div className="mt-5 flex justify-end gap-3">
              <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={save.isPending}>Batal</Button>
              <Button type="submit" size="sm" loading={save.isPending}>Simpan</Button>
            </div>
          </form>
        </Card>
      </motion.div>
    </div>
  );
}

function DeleteOfferConfirm({ offer, onClose }: { offer: Offer; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const del = useMutation({
    mutationFn: () => api.delete(`/api/offers/${offer.id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["offers"] });
      toast(`Offer ${offer.perusahaan} dihapus.`);
      onClose();
    },
    onError: () => toast("Gagal menghapus offer. Coba lagi.", "error"),
  });
  const dialogRef = useDialog<HTMLDivElement>(() => { if (!del.isPending) onClose(); });
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="alertdialog" aria-modal="true" aria-labelledby="delete-offer-title">
      <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 cursor-pointer bg-text-primary/45" onClick={onClose} tabIndex={-1} aria-hidden="true" />
      <motion.div ref={dialogRef} tabIndex={-1} variants={popVariants} initial="hidden" animate="show" exit="exit" className="relative w-full max-w-md">
        <Card>
          <h2 id="delete-offer-title" className="text-xl font-extrabold">Hapus offer?</h2>
          <p className="mt-3 text-[15px] text-text-secondary">
            Offer dari <strong>{offer.perusahaan}</strong> akan dihapus dari perbandingan. Lamaran asalnya tidak ikut terhapus.
          </p>
          <div className="mt-5 flex justify-end gap-3">
            <Button variant="ghost" size="sm" data-autofocus onClick={onClose} disabled={del.isPending}>Batal</Button>
            <Button variant="danger" size="sm" loading={del.isPending} onClick={() => del.mutate()}>Ya, Hapus</Button>
          </div>
        </Card>
      </motion.div>
    </div>
  );
}
