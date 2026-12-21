import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Play, Plus, Pencil, Trash2, X, ArrowLeft } from "lucide-react";
import { Button, Card, CardTitle, StatusBadge, Textarea, Input, Select, Field, useToast } from "@/components/ui";
import { useDialog } from "@/hooks/useDialog";
import { popVariants } from "@/lib/motion";
import { formatDate } from "@/lib/format";
import { api } from "@/lib/api";

/**
 * Bank Persiapan Interview: daftar pertanyaan dengan baris expandable ke
 * 4 field STAR, tambah/edit/hapus pertanyaan, dan Mode Latihan di route
 * /interview/latihan.
 */

interface Question {
  id: string;
  pertanyaan: string;
  kategori: string | null;
  untukRole: string | null;
  starSituation: string | null;
  starTask: string | null;
  starAction: string | null;
  starResult: string | null;
  contohKonkret: string | null;
  prioritas: string | null;
  status: string | null;
  catatan: string | null;
  terakhirDilatih: string | null;
}

const useQuestions = () =>
  useQuery({
    queryKey: ["questions"],
    queryFn: () => api.get<{ items: Question[]; pagination: { total: number } }>("/api/questions?take=100"),
  });

export function InterviewPage() {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Question | null>(null);
  const [deleting, setDeleting] = useState<Question | null>(null);
  const { data, isLoading, isError, isFetching, refetch } = useQuestions();
  const navigate = useNavigate();

  const items = data?.items ?? [];
  const total = data?.pagination.total ?? items.length;

  return (
    <div className="flex flex-col gap-gap">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-text-muted">
          Siapkan cerita STAR sebelum interview agar jawabanmu runtut dan konkret.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => setCreating(true)}>
            <Plus size={15} aria-hidden /> Tambah Pertanyaan
          </Button>
          <Button size="sm" onClick={() => navigate("/interview/latihan")} disabled={items.length === 0}>
            <Play size={15} aria-hidden /> Mode Latihan
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-2" role="status" aria-busy="true" aria-label="Memuat pertanyaan">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-md bg-surface shadow-soft-sm" />
          ))}
        </div>
      ) : isError ? (
        <Card className="flex flex-col items-center gap-3 py-12 text-center">
          <p className="text-[15px] font-semibold" role="alert">Pertanyaan gagal dimuat</p>
          <p className="max-w-md text-[13px] text-text-muted">Ini bukan berarti bank pertanyaanmu kosong. Periksa koneksi lalu coba lagi.</p>
          <Button size="sm" variant="secondary" loading={isFetching} onClick={() => refetch()}>Coba Lagi</Button>
        </Card>
      ) : items.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 py-12 text-center">
          <p className="text-[15px] font-semibold">Belum ada pertanyaan</p>
          <p className="max-w-md text-[13px] text-text-muted">
            Tambahkan pertanyaan yang mungkin ditanyakan perekrut, lalu isi cerita STAR-nya.
            Mode Latihan memakai daftar ini.
          </p>
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus size={15} aria-hidden /> Tambah Pertanyaan Pertama
          </Button>
        </Card>
      ) : (
        <>
          {/* Mobile: daftar kartu agar panel STAR tidak melebar keluar layar. */}
          <div className="flex flex-col gap-3 md:hidden">
            {items.map((q) => (
              <QuestionCard
                key={q.id}
                q={q}
                expanded={expanded === q.id}
                onToggle={() => setExpanded(expanded === q.id ? null : q.id)}
                onEdit={() => setEditing(q)}
                onDelete={() => setDeleting(q)}
              />
            ))}
          </div>
          <div className="soft-card hidden overflow-x-auto p-0 md:block">
            <table className="w-full min-w-table-md border-collapse text-[15px]">
              <caption className="sr-only">Bank pertanyaan interview</caption>
              <thead>
                <tr className="bg-surface-sunken text-left text-[13px] font-semibold text-text-secondary">
                  <th scope="col" className="w-10 px-4 py-3"><span className="sr-only">Buka cerita STAR</span></th>
                  <th scope="col" className="px-4 py-3">Pertanyaan</th>
                  <th scope="col" className="px-4 py-3">Kategori</th>
                  <th scope="col" className="px-4 py-3">Prioritas</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3">Terakhir Dilatih</th>
                  <th scope="col" className="sticky right-0 z-10 bg-surface-sunken px-4 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {items.map((q) => (
                  <QuestionRow
                    key={q.id}
                    q={q}
                    expanded={expanded === q.id}
                    onToggle={() => setExpanded(expanded === q.id ? null : q.id)}
                    onEdit={() => setEditing(q)}
                    onDelete={() => setDeleting(q)}
                  />
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[13px] text-text-muted">Menampilkan {items.length} dari {total} pertanyaan.</p>
        </>
      )}

      <AnimatePresence>
        {(creating || editing) && (
          <QuestionFormModal
            key={editing?.id ?? "new-question"}
            initial={editing}
            onClose={() => { setCreating(false); setEditing(null); }}
          />
        )}
        {deleting && (
          <DeleteQuestionConfirm
            key="delete-question"
            question={deleting}
            onClose={() => setDeleting(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function QuestionMeta({ q }: { q: Question }) {
  return (
    <span className="flex flex-wrap items-center gap-2">
      {q.kategori && <StatusBadge label={q.kategori} warnaToken="accent" />}
      {q.prioritas && <StatusBadge label={q.prioritas} />}
      {q.status && (
        <StatusBadge
          label={q.status}
          warnaToken={q.status === "Siap" ? "success" : q.status === "Perlu Latihan" ? "warning" : "neutral"}
        />
      )}
    </span>
  );
}

function StarEditor({ q }: { q: Question }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const patch = useMutation({
    mutationFn: (body: Partial<Question>) => api.patch(`/api/questions/${q.id}`, body),
    onMutate: () => setSaveState("saving"),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["questions"] });
      setSaveState("saved");
      setTimeout(() => setSaveState("idle"), 2500);
    },
    onError: () => {
      setSaveState("idle");
      toast("Gagal menyimpan cerita STAR. Periksa koneksi lalu coba lagi.", "error");
    },
  });

  return (
    <div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {([["starSituation", "Situation"], ["starTask", "Task"], ["starAction", "Action"], ["starResult", "Result"]] as const).map(([key, label]) => (
          <Field key={key} label={label}>
            <Textarea
              defaultValue={q[key] ?? ""}
              onBlur={(e) => e.target.value !== (q[key] ?? "") && patch.mutate({ [key]: e.target.value })}
              placeholder={`Ceritakan bagian ${label.toLowerCase()}…`}
            />
          </Field>
        ))}
      </div>
      <p aria-live="polite" className="mt-2 min-h-5 text-xs font-semibold text-text-muted">
        {saveState === "saving" ? "Menyimpan…" : saveState === "saved" ? "Tersimpan" : "Perubahan tersimpan saat kamu keluar dari kolom."}
      </p>
      {q.contohKonkret && (
        <p className="mt-2 rounded-md bg-surface p-3 text-[13px] text-text-secondary shadow-soft-inset">
          <strong className="font-semibold">Contoh konkret:</strong> {q.contohKonkret}
        </p>
      )}
    </div>
  );
}

function QuestionCard({ q, expanded, onToggle, onEdit, onDelete }: {
  q: Question;
  expanded: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const panelId = `star-${q.id}`;
  return (
    <Card className="p-4">
      <div className="flex items-start gap-2">
        <button
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={panelId}
          className="min-w-0 flex-1 cursor-pointer rounded-md text-left focus-visible:outline-3 focus-visible:outline-focus"
        >
          <span className="block text-[15px] font-bold">{q.pertanyaan}</span>
          <span className="mt-2 block"><QuestionMeta q={q} /></span>
          <span className="mt-2 block text-xs text-text-muted">
            Terakhir dilatih: {formatDate(q.terakhirDilatih)}
          </span>
        </button>
        <button
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={panelId}
          aria-label={`${expanded ? "Tutup" : "Buka"} cerita STAR: ${q.pertanyaan.slice(0, 40)}`}
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill hover:bg-accent-soft focus-visible:outline-3 focus-visible:outline-focus"
        >
          <ChevronDown size={16} className={`text-text-muted transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden />
        </button>
      </div>
      {expanded && (
        <div id={panelId} className="mt-4 border-t border-line pt-4">
          <StarEditor q={q} />
        </div>
      )}
      <div className="mt-3 flex gap-2 border-t border-line pt-3">
        <Button size="sm" variant="ghost" onClick={onEdit}>
          <Pencil size={14} aria-hidden /> Edit
        </Button>
        <Button size="sm" variant="ghost" className="text-danger-text" onClick={onDelete}>
          <Trash2 size={14} aria-hidden /> Hapus
        </Button>
      </div>
    </Card>
  );
}

function QuestionRow({ q, expanded, onToggle, onEdit, onDelete }: {
  q: Question;
  expanded: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const panelId = `star-row-${q.id}`;
  return (
    <>
      <tr className={`border-t border-line transition-colors ${expanded ? "bg-lime-soft/30" : "hover:bg-lime-soft/20"}`}>
        <td className="px-4 py-3">
          <button
            onClick={onToggle}
            aria-expanded={expanded}
            aria-controls={panelId}
            aria-label={`${expanded ? "Tutup" : "Buka"} cerita STAR: ${q.pertanyaan.slice(0, 40)}`}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-pill transition-colors hover:bg-accent-soft focus-visible:outline-3 focus-visible:outline-focus"
          >
            <ChevronDown size={16} className={`text-text-muted transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden />
          </button>
        </td>
        <td className="px-4 py-3 font-semibold">
          <button onClick={onToggle} aria-expanded={expanded} aria-controls={panelId} className="min-h-11 cursor-pointer rounded-md text-left focus-visible:outline-3 focus-visible:outline-focus">
            {q.pertanyaan}
          </button>
        </td>
        <td className="px-4 py-3">{q.kategori ? <StatusBadge label={q.kategori} warnaToken="accent" /> : "-"}</td>
        <td className="px-4 py-3">{q.prioritas ? <StatusBadge label={q.prioritas} /> : "-"}</td>
        <td className="px-4 py-3">{q.status ? <StatusBadge label={q.status} warnaToken={q.status === "Siap" ? "success" : q.status === "Perlu Latihan" ? "warning" : "neutral"} /> : "-"}</td>
        <td className="px-4 py-3 whitespace-nowrap text-text-secondary">{formatDate(q.terakhirDilatih)}</td>
        <td className="sticky right-0 bg-surface px-4 py-3">
          <div className="flex gap-1">
            <button onClick={onEdit} aria-label={`Edit pertanyaan: ${q.pertanyaan.slice(0, 40)}`} className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-pill text-text-muted hover:bg-accent-soft hover:text-accent-text focus-visible:outline-3 focus-visible:outline-focus">
              <Pencil size={15} aria-hidden />
            </button>
            <button onClick={onDelete} aria-label={`Hapus pertanyaan: ${q.pertanyaan.slice(0, 40)}`} className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-pill text-text-muted hover:bg-danger-soft hover:text-danger-text focus-visible:outline-3 focus-visible:outline-danger">
              <Trash2 size={15} aria-hidden />
            </button>
          </div>
        </td>
      </tr>
      {expanded && (
        <tr className="bg-surface-sunken/60">
          <td colSpan={7} className="px-6 py-4" id={panelId}>
            <StarEditor q={q} />
          </td>
        </tr>
      )}
    </>
  );
}

function QuestionFormModal({ initial, onClose }: { initial: Question | null; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState({
    pertanyaan: initial?.pertanyaan ?? "",
    kategori: initial?.kategori ?? "",
    untukRole: initial?.untukRole ?? "",
    prioritas: initial?.prioritas ?? "Sedang",
    status: initial?.status ?? "Belum Disiapkan",
    contohKonkret: initial?.contohKonkret ?? "",
    catatan: initial?.catatan ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => {
      const body = Object.fromEntries(
        Object.entries(form).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v !== ""),
      );
      return initial ? api.patch(`/api/questions/${initial.id}`, body) : api.post("/api/questions", body);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["questions"] });
      toast(initial ? "Pertanyaan diperbarui." : "Pertanyaan baru tersimpan.");
      onClose();
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Gagal menyimpan pertanyaan. Coba lagi."),
  });
  const dialogRef = useDialog<HTMLDivElement>(() => { if (!save.isPending) onClose(); });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (save.isPending) return;
    if (!form.pertanyaan.trim()) {
      setError("Pertanyaan wajib diisi.");
      return;
    }
    setError(null);
    save.mutate();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="question-form-title">
      <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 cursor-pointer bg-text-primary/45" onClick={onClose} tabIndex={-1} aria-hidden="true" />
      <motion.div ref={dialogRef} tabIndex={-1} variants={popVariants} initial="hidden" animate="show" exit="exit" className="relative w-full max-w-lg">
        <Card className="max-h-modal overflow-y-auto">
          <div className="flex items-start justify-between">
            <h2 id="question-form-title" className="text-xl font-extrabold">{initial ? "Edit Pertanyaan" : "Tambah Pertanyaan"}</h2>
            <button onClick={onClose} aria-label="Tutup" className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill text-text-muted hover:bg-surface-sunken focus-visible:outline-3 focus-visible:outline-focus">
              <X size={18} aria-hidden />
            </button>
          </div>
          <form onSubmit={onSubmit} noValidate>
            <div className="mt-4 flex flex-col gap-3">
              <Field label="Pertanyaan" required error={error && !form.pertanyaan.trim() ? error : null}>
                <Textarea data-autofocus required maxLength={1000} value={form.pertanyaan} disabled={save.isPending} onChange={(e) => setForm({ ...form, pertanyaan: e.target.value })} placeholder="misal: Ceritakan tantangan terbesar di proyek terakhirmu" />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Kategori">
                  <Input maxLength={50} value={form.kategori} disabled={save.isPending} onChange={(e) => setForm({ ...form, kategori: e.target.value })} placeholder="Behavioral / Teknis / HR" />
                </Field>
                <Field label="Untuk Posisi">
                  <Input maxLength={150} value={form.untukRole} disabled={save.isPending} onChange={(e) => setForm({ ...form, untukRole: e.target.value })} placeholder="misal: Frontend Developer" />
                </Field>
                <Field label="Prioritas">
                  <Select value={form.prioritas} disabled={save.isPending} onChange={(e) => setForm({ ...form, prioritas: e.target.value })}>
                    {["Tinggi", "Sedang", "Rendah"].map((o) => <option key={o} value={o}>{o}</option>)}
                  </Select>
                </Field>
                <Field label="Status">
                  <Select value={form.status} disabled={save.isPending} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    {["Belum Disiapkan", "Perlu Latihan", "Siap"].map((o) => <option key={o} value={o}>{o}</option>)}
                  </Select>
                </Field>
              </div>
              <Field label="Contoh Konkret">
                <Textarea maxLength={5000} value={form.contohKonkret} disabled={save.isPending} onChange={(e) => setForm({ ...form, contohKonkret: e.target.value })} />
              </Field>
              <Field label="Catatan">
                <Textarea maxLength={2000} value={form.catatan} disabled={save.isPending} onChange={(e) => setForm({ ...form, catatan: e.target.value })} />
              </Field>
            </div>
            <p className="mt-3 text-xs text-text-muted">Tanda * wajib diisi. Cerita STAR diisi dari daftar pertanyaan.</p>
            {error && form.pertanyaan.trim() && (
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

function DeleteQuestionConfirm({ question, onClose }: { question: Question; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const del = useMutation({
    mutationFn: () => api.delete(`/api/questions/${question.id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["questions"] });
      toast("Pertanyaan dihapus.");
      onClose();
    },
    onError: () => toast("Gagal menghapus pertanyaan. Coba lagi.", "error"),
  });
  const dialogRef = useDialog<HTMLDivElement>(() => { if (!del.isPending) onClose(); });
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="alertdialog" aria-modal="true" aria-labelledby="delete-question-title">
      <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 cursor-pointer bg-text-primary/45" onClick={onClose} tabIndex={-1} aria-hidden="true" />
      <motion.div ref={dialogRef} tabIndex={-1} variants={popVariants} initial="hidden" animate="show" exit="exit" className="relative w-full max-w-md">
        <Card>
          <h2 id="delete-question-title" className="text-xl font-extrabold">Hapus pertanyaan?</h2>
          <p className="mt-3 text-[15px] text-text-secondary">
            “{question.pertanyaan}” beserta cerita STAR-nya akan dihapus. Tindakan ini tidak bisa dibatalkan.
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

/* ===== Mode Latihan (/interview/latihan) ===== */

export function InterviewPracticePage() {
  const { data, isLoading, isError, isFetching, refetch } = useQuestions();
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const [idx, setIdx] = useState(0);
  const [duration, setDuration] = useState(90);
  const [remaining, setRemaining] = useState(90);
  const [showPoints, setShowPoints] = useState(false);

  // Prioritas "Tinggi" + status Perlu Latihan/Belum Disiapkan didahulukan.
  const order = useMemo(() => {
    const rank = (q: Question) =>
      (q.prioritas === "Tinggi" ? 0 : q.prioritas === "Sedang" ? 1 : 2) +
      (q.status === "Perlu Latihan" || q.status === "Belum Disiapkan" ? 0 : 10);
    return [...(data?.items ?? [])].sort((a, b) => rank(a) - rank(b));
  }, [data]);

  const q = order[idx % Math.max(order.length, 1)];
  const next = () => {
    setIdx((i) => i + 1);
    setShowPoints(false);
    setRemaining(duration);
  };

  const patch = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/api/questions/${id}`, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["questions"] });
      next();
    },
    onError: () => toast("Gagal menyimpan hasil latihan. Coba lagi.", "error"),
  });

  useEffect(() => {
    if (remaining <= 0) return;
    const t = setTimeout(() => setRemaining((r) => r - 1), 1000);
    return () => clearTimeout(t);
  }, [remaining]);

  // Shortcut: Spasi = poin, 1 = Siap, 2 = Perlu Latihan. Diam saat fokus
  // di tombol/tautan agar aktivasi keyboard bawaan tidak tertelan.
  useEffect(() => {
    if (!q) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "BUTTON" || el.tagName === "A" || el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT")) return;
      if (patch.isPending) return;
      if (e.key === " ") {
        e.preventDefault();
        setShowPoints((s) => !s);
      } else if (e.key === "1") {
        patch.mutate({ id: q.id, status: "Siap" });
      } else if (e.key === "2") {
        patch.mutate({ id: q.id, status: "Perlu Latihan" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [q, patch]);

  useEffect(() => {
    setRemaining(duration);
  }, [idx, duration]);

  if (isLoading) {
    return (
      <Card className="mx-auto max-w-xl animate-pulse text-center" aria-busy="true" aria-label="Memuat pertanyaan latihan">
        <div className="mx-auto h-7 w-52 rounded-md bg-surface-sunken" />
        <div className="mx-auto mt-4 h-4 w-72 max-w-full rounded-md bg-surface-sunken" />
      </Card>
    );
  }

  if (isError) {
    return (
      <Card className="mx-auto flex max-w-xl flex-col items-center gap-3 text-center">
        <CardTitle>Latihan gagal dimuat</CardTitle>
        <p className="text-[15px] text-text-secondary" role="alert">Pertanyaanmu tidak hilang. Periksa koneksi lalu coba lagi.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button size="sm" variant="secondary" loading={isFetching} onClick={() => refetch()}>Coba Lagi</Button>
          <Link to="/interview"><Button size="sm" variant="ghost">Kembali ke Interview</Button></Link>
        </div>
      </Card>
    );
  }

  if (!q) {
    return (
      <Card className="mx-auto flex max-w-xl flex-col items-center gap-3 text-center">
        <CardTitle>Belum ada pertanyaan</CardTitle>
        <p className="text-[15px] text-text-secondary">Tambah pertanyaan dulu di halaman Interview, lalu kembali ke sini untuk latihan.</p>
        <Link to="/interview">
          <Button size="sm">Tambah Pertanyaan</Button>
        </Link>
      </Card>
    );
  }

  const timeUp = remaining <= 0;

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto" style={{ background: "var(--bg-gradient)" }}>
      <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col items-center justify-center gap-5 p-4 py-8 sm:p-6">
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <Button size="sm" variant="ghost" onClick={() => navigate("/interview")}>
            <ArrowLeft size={15} aria-hidden /> Keluar Latihan
          </Button>
          <p className="text-[13px] text-text-muted">
            Pertanyaan {Math.min(idx + 1, order.length)} dari {order.length}
            <span className="max-sm:hidden"> · Spasi = lihat poin · 1 = Siap · 2 = Perlu Latihan</span>
          </p>
        </div>

        <Card className="w-full p-6 text-center sm:p-10">
          {q.kategori && <StatusBadge label={q.kategori} warnaToken="accent" />}
          <h1 className="mx-auto mt-4 max-w-2xl text-[26px] font-extrabold leading-tight sm:text-[30px]">{q.pertanyaan}</h1>

          <div
            className={`mx-auto mt-6 flex h-30 w-30 items-center justify-center rounded-pill shadow-soft-inset transition-colors ${
              remaining <= 10 ? "bg-danger-soft" : "bg-surface-sunken"
            }`}
            role="timer"
            aria-label={timeUp ? "Waktu habis" : `Sisa waktu ${remaining} detik`}
          >
            <span className={`text-2xl font-extrabold ${remaining <= 10 ? "text-danger-text" : ""}`}>
              {String(Math.floor(remaining / 60)).padStart(2, "0")}:{String(remaining % 60).padStart(2, "0")}
            </span>
          </div>
          <p aria-live="polite" className="mt-2 min-h-5 text-sm font-bold text-danger-text">
            {timeUp ? "Waktu habis. Tandai Siap atau Perlu Latihan untuk lanjut." : ""}
          </p>
          <div className="mt-2 flex justify-center gap-2" role="group" aria-label="Durasi timer">
            {[60, 90, 120].map((d) => (
              <button
                key={d}
                onClick={() => { setDuration(d); setRemaining(d); }}
                aria-pressed={duration === d}
                className={`min-h-11 cursor-pointer rounded-pill border border-line px-4 text-xs font-bold shadow-soft-sm focus-visible:outline-3 focus-visible:outline-focus ${duration === d ? "bg-lime text-onbright" : "bg-surface text-text-secondary"}`}
              >
                {d} detik
              </button>
            ))}
          </div>

          {showPoints && (
            <dl className="mx-auto mt-6 grid max-w-2xl grid-cols-1 gap-3 text-left sm:grid-cols-2">
              {([["Situation", q.starSituation], ["Task", q.starTask], ["Action", q.starAction], ["Result", q.starResult]] as const).map(([k, v]) => (
                <div key={k} className="rounded-[20px] border border-line bg-surface-sunken p-4">
                  <dt className="text-xs font-extrabold text-accent-text">{k}</dt>
                  <dd className="text-[13px] text-text-secondary">{v ?? "Belum diisi."}</dd>
                </div>
              ))}
            </dl>
          )}

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button size="lg" variant="ghost" aria-expanded={showPoints} onClick={() => setShowPoints(!showPoints)}>
              {showPoints ? "Sembunyikan poin" : "Lihat poin jawaban"}
            </Button>
            <Button
              size="lg"
              className="bg-success text-onbright"
              loading={patch.isPending}
              onClick={() => patch.mutate({ id: q.id, status: "Siap" })}
            >
              Siap
            </Button>
            <Button
              size="lg"
              className="bg-warning text-onbright"
              loading={patch.isPending}
              onClick={() => patch.mutate({ id: q.id, status: "Perlu Latihan" })}
            >
              Perlu Latihan
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
