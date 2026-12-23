import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2, Plus, Check, ListChecks, GripVertical, ChevronUp, ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { Button, Input, Select, Field, Card, CardTitle, StatusBadge, useToast } from "@/components/ui";
import { useDialog } from "@/hooks/useDialog";
import { popVariants } from "@/lib/motion";
import { api } from "@/lib/api";
import { useOptions, type OptionItem } from "@/hooks/useDashboard";

export function SetupPage() {
  return (
    <div className="flex flex-col gap-gap">
      <p className="text-[13px] text-text-muted">
        Profil dan target dipakai dashboard, riset gaji, dan perbandingan offer. Perubahan tersimpan otomatis.
      </p>
      <ProfileForm />
      <StatusEditor />
      <SampleDataCard />
    </div>
  );
}

interface Profile {
  nama: string;
  targetPosisi: string | null;
  targetIndustri: string | null;
  lokasiPreferensi: string | null;
  ekspektasiGajiBawah: string | null;
  ekspektasiGajiAtas: string | null;
  linkedin: string | null;
  email: string | null;
  noHp: string | null;
  targetLamaranPerMinggu: number;
  targetDapatKerja: string | null;
  statusPencarian: string;
  offerWeights: { gaji: number; wlb: number; jenjang: number; budaya: number };
  onboardingSteps: string[];
}

const useProfile = () =>
  useQuery({
    queryKey: ["profile"],
    queryFn: () => api.get<Profile>("/api/profile"),
  });

type SaveState = "idle" | "saving" | "saved" | "error";

function ProfileForm() {
  const { data: profile, isLoading, isError, isFetching, refetch } = useProfile();
  const [form, setForm] = useState<Partial<Profile>>({});
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [validation, setValidation] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<Partial<Profile>>({});
  const qc = useQueryClient();

  // Sync server ke form hanya sekali (autosave, bukan controlled balik-balik).
  useEffect(() => {
    if (profile && Object.keys(form).length === 0) setForm(profile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  const save = useMutation({
    mutationFn: (data: Partial<Profile>) => api.patch("/api/profile", data),
    onSuccess: () => {
      setSaveState("saved");
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      setTimeout(() => setSaveState((s) => (s === "saved" ? "idle" : s)), 2500);
    },
    onError: () => setSaveState("error"),
  });
  const saveRef = useRef(save);
  saveRef.current = save;

  const flush = () => {
    if (timer.current) clearTimeout(timer.current);
    const patch = pending.current;
    if (Object.keys(patch).length === 0) return;
    pending.current = {};
    setSaveState("saving");
    saveRef.current.mutate(patch, {
      onError: () => {
        // Kembalikan patch agar tombol Coba Lagi mengirim data yang sama.
        pending.current = { ...patch, ...pending.current };
      },
    });
  };

  // Kirim sisa ketikan saat meninggalkan halaman.
  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
      const patch = pending.current;
      if (Object.keys(patch).length > 0) {
        pending.current = {};
        saveRef.current.mutate(patch);
      }
    };
  }, []);

  const update = (patch: Partial<Profile>) => {
    setForm((f) => {
      const next = { ...f, ...patch };
      const bawah = next.ekspektasiGajiBawah ? Number(next.ekspektasiGajiBawah) : null;
      const atas = next.ekspektasiGajiAtas ? Number(next.ekspektasiGajiAtas) : null;
      if ((bawah != null && bawah < 0) || (atas != null && atas < 0)) {
        setValidation("Ekspektasi gaji tidak boleh negatif.");
      } else if (bawah != null && atas != null && bawah > atas) {
        setValidation("Ekspektasi gaji bawah tidak boleh lebih besar dari gaji atas.");
      } else if (next.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.email)) {
        setValidation("Format email belum benar.");
      } else {
        setValidation(null);
      }
      return next;
    });
    // Akumulasi semua field yang berubah, jangan hanya patch terakhir.
    pending.current = { ...pending.current, ...patch };
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 800);
  };

  if (isLoading) {
    return (
      <Card aria-busy="true" aria-label="Memuat profil">
        <div className="animate-pulse">
          <div className="h-7 w-56 rounded-md bg-surface-sunken" />
          <div className="mt-5 grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-16 rounded-md bg-surface-sunken" />
            ))}
          </div>
        </div>
      </Card>
    );
  }

  if (isError || !profile) {
    return (
      <Card className="flex flex-col items-start gap-3">
        <CardTitle>Profil &amp; Target Karier</CardTitle>
        <p className="text-sm text-text-secondary" role="alert">
          Profil gagal dimuat. Data yang sudah tersimpan tidak hilang.
        </p>
        <Button size="sm" variant="secondary" loading={isFetching} onClick={() => refetch()}>Coba Lagi</Button>
      </Card>
    );
  }

  return (
    <Card className="relative">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <CardTitle>Profil &amp; Target Karier</CardTitle>
        <span aria-live="polite" className="flex min-h-11 items-center gap-2 text-[13px] font-semibold">
          {saveState === "saving" && <span className="text-text-muted">Menyimpan…</span>}
          {saveState === "saved" && (
            <span className="flex items-center gap-1 text-success-text">
              <Check size={14} aria-hidden /> Tersimpan
            </span>
          )}
          {saveState === "error" && (
            <>
              <span className="text-danger-text">Gagal menyimpan</span>
              <Button size="sm" variant="secondary" onClick={flush}>Coba Lagi</Button>
            </>
          )}
        </span>
      </div>
      {validation && (
        <p role="alert" className="mt-3 rounded-md bg-warning-soft px-4 py-2 text-[13px] font-semibold text-warning-text">
          {validation}
        </p>
      )}
      <div className="mt-5 grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Nama"><Input value={form.nama ?? ""} autoComplete="name" onChange={(e) => update({ nama: e.target.value })} /></Field>
        <Field label="Target Posisi"><Input value={form.targetPosisi ?? ""} placeholder="misal: Backend Engineer" onChange={(e) => update({ targetPosisi: e.target.value })} /></Field>
        <Field label="Target Industri"><Input value={form.targetIndustri ?? ""} onChange={(e) => update({ targetIndustri: e.target.value })} /></Field>
        <Field label="Lokasi Preferensi"><Input value={form.lokasiPreferensi ?? ""} onChange={(e) => update({ lokasiPreferensi: e.target.value })} /></Field>
        <Field label="Ekspektasi Gaji Bawah (Rp)">
          <Input type="number" min={0} step="any" inputMode="decimal" value={form.ekspektasiGajiBawah ?? ""} onChange={(e) => update({ ekspektasiGajiBawah: e.target.value })} />
        </Field>
        <Field label="Ekspektasi Gaji Atas (Rp)">
          <Input type="number" min={0} step="any" inputMode="decimal" value={form.ekspektasiGajiAtas ?? ""} onChange={(e) => update({ ekspektasiGajiAtas: e.target.value })} />
        </Field>
        <Field label="LinkedIn"><Input type="url" inputMode="url" value={form.linkedin ?? ""} placeholder="https://linkedin.com/in/…" onChange={(e) => update({ linkedin: e.target.value })} /></Field>
        <Field label="Email"><Input type="email" autoComplete="email" value={form.email ?? ""} onChange={(e) => update({ email: e.target.value })} /></Field>
        <Field label="No. HP"><Input type="tel" inputMode="tel" autoComplete="tel" value={form.noHp ?? ""} onChange={(e) => update({ noHp: e.target.value })} /></Field>
        <Field label="Target Dapat Kerja">
          <Input type="date" value={form.targetDapatKerja ?? ""} onChange={(e) => update({ targetDapatKerja: e.target.value })} />
        </Field>
        <Field label="Status Pencarian">
          <Select value={form.statusPencarian ?? "Aktif"} onChange={(e) => update({ statusPencarian: e.target.value })}>
            <option>Aktif</option>
            <option>Pasif</option>
            <option>Sudah Diterima</option>
          </Select>
        </Field>
        <Field label="Target Lamaran per Minggu" hint="Minimal 1 lamaran per minggu.">
          <Input
            type="number"
            min={1}
            step="1"
            inputMode="numeric"
            value={form.targetLamaranPerMinggu ?? 10}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (e.target.value === "" || Number.isNaN(n)) {
                setForm((f) => ({ ...f, targetLamaranPerMinggu: undefined }));
                return;
              }
              update({ targetLamaranPerMinggu: Math.max(1, Math.round(n)) });
            }}
          />
        </Field>
      </div>
    </Card>
  );
}

const COLOR_OPTIONS: { value: string; label: string }[] = [
  { value: "success", label: "Hijau" },
  { value: "warning", label: "Kuning" },
  { value: "danger", label: "Merah" },
  { value: "info", label: "Teal" },
  { value: "neutral", label: "Abu-abu" },
  { value: "accent", label: "Lime" },
];

function StatusEditor() {
  const { data, isLoading, isError, isFetching, refetch } = useOptions();
  const qc = useQueryClient();
  const toast = useToast();
  const items = [...(data?.items ?? [])].sort((a, b) => (a.tipe === b.tipe ? a.urutan - b.urutan : a.tipe < b.tipe ? -1 : 1));
  const [dragId, setDragId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<OptionItem | null>(null);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["options"] });
  const patch = useMutation({
    mutationFn: ({ id, ...body }: { id: string; label?: string; warnaToken?: string }) => api.patch(`/api/options/${id}`, body),
    onSuccess: invalidate,
    onError: () => toast("Gagal menyimpan perubahan status. Coba lagi.", "error"),
  });
  const add = useMutation({
    mutationFn: (body: { tipe: string; label: string; urutan: number; warnaToken: string; isTerminal: boolean }) => api.post("/api/options", body),
    onSuccess: () => {
      invalidate();
      toast("Status baru ditambahkan.");
    },
    onError: () => toast("Gagal menambah status. Coba lagi.", "error"),
  });
  const remove = useMutation({
    mutationFn: async (o: OptionItem) => {
      try {
        return await api.delete(`/api/options/${o.id}`);
      } catch (e: unknown) {
        if ((e as { code?: string })?.code === "STATUS_IN_USE") {
          // Status terpakai: pindahkan lamaran ke "Wishlist" lalu hapus,
          // sesuai yang sudah dijelaskan di dialog konfirmasi.
          await api.delete(`/api/options/${o.id}?force=true&moveTo=${encodeURIComponent("Wishlist")}`);
          return;
        }
        throw e;
      }
    },
    onSuccess: (_data, o) => {
      invalidate();
      setDeleting(null);
      toast(`“${o.label}” dihapus.`);
    },
    onError: () => toast("Gagal menghapus. Coba lagi.", "error"),
  });
  const reorder = useMutation({
    mutationFn: (body: { tipe: string; ids: string[] }) => api.patch("/api/options/reorder", { tipe: body.tipe, ids: body.ids.map(Number) }),
    onSuccess: invalidate,
    onError: () => toast("Gagal mengubah urutan. Coba lagi.", "error"),
  });

  const move = (tipe: string, id: string, direction: -1 | 1) => {
    const list = items.filter((i) => i.tipe === tipe);
    const from = list.findIndex((i) => i.id === id);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= list.length) return;
    const ids = list.map((i) => i.id);
    ids.splice(to, 0, ids.splice(from, 1)[0]!);
    reorder.mutate({ tipe, ids });
  };

  const onDrop = (tipe: string, targetId: string) => {
    if (!dragId || dragId === targetId) return;
    const list = items.filter((i) => i.tipe === tipe);
    const from = list.findIndex((i) => i.id === dragId);
    const to = list.findIndex((i) => i.id === targetId);
    if (from < 0 || to < 0) return;
    const ids = list.map((i) => i.id);
    ids.splice(to, 0, ids.splice(from, 1)[0]!);
    reorder.mutate({ tipe, ids });
    setDragId(null);
  };

  return (
    <Card>
      <CardTitle className="flex items-center gap-2">
        <ListChecks size={22} className="text-accent-text" aria-hidden /> Daftar Status &amp; Prioritas
      </CardTitle>
      <p className="mt-1 text-[13px] text-text-secondary">
        Status adalah tahap lamaran (dipakai dropdown di Job Tracker). Ubah nama, warna, dan urutan sesuai kebutuhan.
      </p>
      {isLoading ? (
        <div className="mt-5 grid grid-cols-1 gap-8 lg:grid-cols-[700fr_380fr]" role="status" aria-busy="true" aria-label="Memuat status">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="flex animate-pulse flex-col gap-2">
              {Array.from({ length: 4 }).map((__, j) => (
                <div key={j} className="h-14 rounded-[20px] bg-surface-sunken" />
              ))}
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="mt-5 flex flex-col items-start gap-3">
          <p className="text-sm text-text-secondary" role="alert">Daftar status gagal dimuat.</p>
          <Button size="sm" variant="secondary" loading={isFetching} onClick={() => refetch()}>Coba Lagi</Button>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-8 lg:grid-cols-[700fr_380fr]">
          <OptionColumn title="Status Lamaran" tipe="status_lamaran" items={items} onPatch={patch.mutate} onAdd={add.mutate} onRemove={setDeleting} onMove={move} onDragStart={setDragId} onDrop={onDrop} dragId={dragId} />
          <OptionColumn title="Prioritas" tipe="prioritas" items={items} onPatch={patch.mutate} onAdd={add.mutate} onRemove={setDeleting} onMove={move} onDragStart={setDragId} onDrop={onDrop} dragId={dragId} />
        </div>
      )}
      <AnimatePresence>
        {deleting && (
          <DeleteOptionConfirm
            key="delete-option"
            option={deleting}
            loading={remove.isPending}
            onClose={() => { if (!remove.isPending) setDeleting(null); }}
            onConfirm={() => remove.mutate(deleting)}
          />
        )}
      </AnimatePresence>
    </Card>
  );
}

function DeleteOptionConfirm({ option, loading, onClose, onConfirm }: {
  option: OptionItem;
  loading: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const dialogRef = useDialog<HTMLDivElement>(onClose);
  const isStatus = option.tipe === "status_lamaran";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="alertdialog" aria-modal="true" aria-labelledby="delete-option-title">
      <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 cursor-pointer bg-text-primary/45" onClick={onClose} tabIndex={-1} aria-hidden="true" />
      <motion.div ref={dialogRef} tabIndex={-1} variants={popVariants} initial="hidden" animate="show" exit="exit" className="soft-panel relative w-full max-w-md p-card">
        <h2 id="delete-option-title" className="text-xl font-extrabold">
          Hapus {isStatus ? "status" : "prioritas"} “{option.label}”?
        </h2>
        <p className="mt-2 text-[15px] text-text-secondary">
          {isStatus
            ? "Jika status ini sedang dipakai lamaran, lamaran tersebut dipindahkan ke status Wishlist. Tindakan ini tidak bisa dibatalkan."
            : "Prioritas ini hilang dari pilihan di Job Tracker. Tindakan ini tidak bisa dibatalkan."}
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <Button variant="ghost" size="sm" data-autofocus onClick={onClose} disabled={loading}>Batal</Button>
          <Button variant="danger" size="sm" loading={loading} onClick={onConfirm}>Ya, Hapus</Button>
        </div>
      </motion.div>
    </div>
  );
}

function OptionRow({ option, title, isFirst, isLast, dragId, onPatch, onRemove, onMove, onDragStart, onDrop }: {
  option: OptionItem;
  title: string;
  isFirst: boolean;
  isLast: boolean;
  dragId: string | null;
  onPatch: (p: { id: string; label?: string; warnaToken?: string }) => void;
  onRemove: (o: OptionItem) => void;
  onMove: (direction: -1 | 1) => void;
  onDragStart: (id: string) => void;
  onDrop: (targetId: string) => void;
}) {
  const [label, setLabel] = useState(option.label);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => setLabel(option.label), [option.label]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const onLabelChange = (value: string) => {
    setLabel(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const trimmed = value.trim();
      if (trimmed && trimmed !== option.label) onPatch({ id: option.id, label: trimmed });
      else if (!trimmed) setLabel(option.label);
    }, 700);
  };

  return (
    <li
      draggable
      onDragStart={() => onDragStart(option.id)}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); onDrop(option.id); }}
      className={`flex min-h-14 flex-wrap items-center gap-2 rounded-[20px] border border-line bg-surface px-3 py-2 shadow-soft-sm ${dragId === option.id ? "opacity-50" : ""}`}
    >
      <span aria-hidden className="cursor-grab text-text-muted">
        <GripVertical size={16} />
      </span>
      <input
        value={label}
        onChange={(e) => onLabelChange(e.target.value)}
        onBlur={() => {
          if (!label.trim()) setLabel(option.label);
        }}
        aria-label={`Nama ${title}: ${option.label}`}
        className="min-h-11 min-w-32 flex-1 rounded-md bg-transparent px-2 text-[15px] font-semibold focus:outline-2 focus:outline-focus"
      />
      <StatusBadge label={label || option.label} warnaToken={option.warnaToken} />
      <select
        value={option.warnaToken}
        onChange={(e) => onPatch({ id: option.id, warnaToken: e.target.value })}
        aria-label={`Warna ${option.label}`}
        className="soft-input h-11 cursor-pointer rounded-pill bg-surface px-3 text-xs font-semibold"
      >
        {COLOR_OPTIONS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
      </select>
      <div className="flex items-center">
        <button
          onClick={() => onMove(-1)}
          disabled={isFirst}
          aria-label={`Naikkan urutan ${option.label}`}
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-pill text-text-muted hover:bg-surface-sunken focus-visible:outline-3 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-35"
        >
          <ChevronUp size={16} aria-hidden />
        </button>
        <button
          onClick={() => onMove(1)}
          disabled={isLast}
          aria-label={`Turunkan urutan ${option.label}`}
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-pill text-text-muted hover:bg-surface-sunken focus-visible:outline-3 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-35"
        >
          <ChevronDown size={16} aria-hidden />
        </button>
        <button
          onClick={() => onRemove(option)}
          aria-label={`Hapus ${option.label}`}
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-pill text-text-muted transition-colors hover:bg-danger-soft hover:text-danger-text focus-visible:outline-3 focus-visible:outline-danger"
        >
          <Trash2 size={16} aria-hidden />
        </button>
      </div>
    </li>
  );
}

function OptionColumn({
  title, tipe, items, onPatch, onAdd, onRemove, onMove, onDragStart, onDrop, dragId,
}: {
  title: string;
  tipe: string;
  items: OptionItem[];
  onPatch: (p: { id: string; label?: string; warnaToken?: string }) => void;
  onAdd: (b: { tipe: string; label: string; urutan: number; warnaToken: string; isTerminal: boolean }) => void;
  onRemove: (o: OptionItem) => void;
  onMove: (tipe: string, id: string, direction: -1 | 1) => void;
  onDragStart: (id: string) => void;
  onDrop: (tipe: string, targetId: string) => void;
  dragId: string | null;
}) {
  const list = items.filter((i) => i.tipe === tipe);
  const [newLabel, setNewLabel] = useState("");

  const submitNew = () => {
    if (!newLabel.trim()) return;
    onAdd({ tipe, label: newLabel.trim(), urutan: list.length + 1, warnaToken: "neutral", isTerminal: false });
    setNewLabel("");
  };

  return (
    <div>
      <h3 className="text-[15px] font-bold">{title}</h3>
      <ul className="mt-3 flex flex-col gap-2">
        {list.map((o, i) => (
          <OptionRow
            key={o.id}
            option={o}
            title={title}
            isFirst={i === 0}
            isLast={i === list.length - 1}
            dragId={dragId}
            onPatch={onPatch}
            onRemove={onRemove}
            onMove={(direction) => onMove(tipe, o.id, direction)}
            onDragStart={onDragStart}
            onDrop={(targetId) => onDrop(tipe, targetId)}
          />
        ))}
        <li className="flex items-center gap-2">
          <Input
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder={`Tambah ${title.toLowerCase()} baru`}
            aria-label={`Nama ${title} baru`}
            onKeyDown={(e) => {
              if (e.key === "Enter") submitNew();
            }}
          />
          <Button size="sm" variant="secondary" disabled={!newLabel.trim()} onClick={submitNew}>
            <Plus size={14} aria-hidden /> Tambah
          </Button>
        </li>
      </ul>
    </div>
  );
}

function SampleDataCard() {
  const qc = useQueryClient();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const remove = useMutation({
    mutationFn: () => api.delete("/api/sample-data"),
    onSuccess: () => {
      qc.invalidateQueries();
      setConfirming(false);
      toast("Data contoh dihapus.");
    },
    onError: () => toast("Gagal menghapus data contoh. Coba lagi.", "error"),
  });

  return (
    <Card>
      <CardTitle>Hapus Data Contoh</CardTitle>
      <p className="mt-1 text-[13px] text-text-secondary">
        Menghapus semua data contoh (portal, lamaran, dokumen, dan lainnya) milikmu. Data asli yang kamu buat sendiri tidak terhapus.
      </p>
      <div className="mt-4 flex items-center gap-3">
        <Button variant="danger" size="sm" onClick={() => setConfirming(true)}>
          <Trash2 size={15} aria-hidden /> Hapus Data Contoh
        </Button>
      </div>
      <AnimatePresence>
        {confirming && (
          <SampleDataConfirm
            key="sample-confirm"
            loading={remove.isPending}
            onClose={() => { if (!remove.isPending) setConfirming(false); }}
            onConfirm={() => remove.mutate()}
          />
        )}
      </AnimatePresence>
    </Card>
  );
}

function SampleDataConfirm({ loading, onClose, onConfirm }: {
  loading: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const dialogRef = useDialog<HTMLDivElement>(onClose);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
      <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 cursor-pointer bg-text-primary/45" onClick={onClose} tabIndex={-1} aria-hidden="true" />
      <motion.div ref={dialogRef} tabIndex={-1} variants={popVariants} initial="hidden" animate="show" exit="exit" className="soft-panel relative w-full max-w-md p-card">
        <h2 id="confirm-title" className="text-xl font-extrabold">Hapus semua data contoh?</h2>
        <p className="mt-2 text-[15px] text-text-secondary">
          Semua data contoh akan dihapus permanen. Data yang kamu buat sendiri tetap aman. Tindakan ini tidak bisa dibatalkan.
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <Button variant="ghost" size="sm" data-autofocus onClick={onClose} disabled={loading}>Batal</Button>
          <Button variant="danger" size="sm" loading={loading} onClick={onConfirm}>Ya, Hapus</Button>
        </div>
      </motion.div>
    </div>
  );
}
