import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, Plus, LayoutGrid, Table2, X, CalendarClock, AlertTriangle, Flame, Briefcase, Pencil, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { StatusBadge, Button, Select, Input, Textarea, Field, useToast } from "@/components/ui";
import { useDialog } from "@/hooks/useDialog";
import { popVariants, SPRING_SOFT } from "@/lib/motion";
import { useApplications, useOptions, useChangeStatus, useTimeline, type Application } from "@/hooks/useDashboard";
import { formatDate } from "@/lib/format";
import { api } from "@/lib/api";
import { safeHttpUrl } from "@/lib/url";

/** Job Tracker: table/Kanban, filters, detail drawer, and application CRUD. */
function rowAccent(a: Application): { cls: string; icon: typeof AlertTriangle; label: string } | null {
  const today = new Date().toISOString().slice(0, 10);
  if (a.status === "Ditolak" || a.status === "Ghosting") return null;
  if (a.deadline && a.deadline < today) return { cls: "border-l-4 border-l-danger", icon: AlertTriangle, label: "Deadline terlewat" };
  if (a.deadline && a.deadline >= today && a.deadline <= new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10))
    return { cls: "border-l-4 border-l-warning", icon: CalendarClock, label: "Deadline mepet" };
  if ((a.status === "Applied" || a.status === "Screening HR") && Date.now() - new Date(a.statusChangedAt).getTime() >= 7 * 86400000)
    return { cls: "border-l-4 border-l-warning", icon: Flame, label: "Perlu follow-up" };
  if (a.status === "Offering") return { cls: "border-l-4 border-l-success bg-success-soft/30", icon: Flame, label: "Offering" };
  return null;
}

type ApplicationFormData = {
  tglApply: string; perusahaan: string; posisi: string; portalId: string; tipeKerja: string; modeKerja: string;
  lokasi: string; estGajiBawah: string; estGajiAtas: string; estGajiTeks: string; status: string; prioritas: string;
  deadline: string; tglInterview: string; nextAction: string; linkLowongan: string; catatan: string;
};
type ApplicationPayload = {
  tglApply: string | null; perusahaan: string; posisi: string; portalId: number | null; tipeKerja: string | null; modeKerja: string | null;
  lokasi: string | null; estGajiBawah: string | null; estGajiAtas: string | null; estGajiTeks: string | null; status: string; prioritas: string | null;
  deadline: string | null; tglInterview: string | null; nextAction: string | null; linkLowongan: string | null; catatan: string | null;
};

function toApplicationPayload(form: ApplicationFormData): ApplicationPayload {
  return {
    tglApply: form.tglApply || null,
    perusahaan: form.perusahaan.trim(),
    posisi: form.posisi.trim(),
    portalId: form.portalId ? Number(form.portalId) : null,
    tipeKerja: form.tipeKerja || null,
    modeKerja: form.modeKerja || null,
    lokasi: form.lokasi || null,
    estGajiBawah: form.estGajiBawah || null,
    estGajiAtas: form.estGajiAtas || null,
    estGajiTeks: form.estGajiTeks || null,
    status: form.status,
    prioritas: form.prioritas || null,
    deadline: form.deadline || null,
    tglInterview: form.tglInterview || null,
    nextAction: form.nextAction || null,
    linkLowongan: form.linkLowongan || null,
    catatan: form.catatan || null,
  };
}

export function TrackerPage() {
  const [params, setParams] = useSearchParams();
  const view = params.get("view") === "kanban" ? "kanban" : "table";
  const { data: options } = useOptions();
  const statuses = options?.items.filter((o) => o.tipe === "status_lamaran").sort((a, b) => a.urutan - b.urutan) ?? [];
  const priorities = options?.items.filter((o) => o.tipe === "prioritas").sort((a, b) => a.urutan - b.urutan) ?? [];
  const queryClient = useQueryClient();
  const [qInput, setQInput] = useState(params.get("q") ?? "");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [selected, setSelected] = useState<Application | null>(null);
  const [editing, setEditing] = useState<Application | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Application | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const toast = useToast();

  const setParam = (key: string, value: string) => {
    const p = new URLSearchParams(params);
    if (value) p.set(key, value);
    else p.delete(key);
    setParams(p, { replace: true });
  };
  const setQDebounced = (value: string) => {
    setQInput(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setParam("q", value), 300);
  };
  useEffect(() => () => { if (debounceRef.current) clearTimeout(debounceRef.current); }, []);

  // Sinkronkan kotak pencarian bila q berubah dari luar (search global).
  const qParam = params.get("q") ?? "";
  useEffect(() => { setQInput(qParam); }, [qParam]);

  // ?add=1 (hotkey "n", CTA dashboard) membuka form lamaran baru sekali.
  const addParam = params.get("add");
  useEffect(() => {
    if (addParam === "1") {
      setCreateError(null);
      setCreating(true);
      const p = new URLSearchParams(params);
      p.delete("add");
      setParams(p, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addParam]);

  const qs = useMemo(() => {
    const p = new URLSearchParams(params);
    p.delete("view");
    return p;
  }, [params]);
  const { data, isLoading, isError, isFetching, refetch } = useApplications(qs);
  const { data: portalsData } = useQuery({
    queryKey: ["application-portals"],
    queryFn: () => api.get<{ items: { id: string; namaPortal: string }[] }>("/api/portals?take=100"),
  });
  const changeStatusMutation = useChangeStatus();
  const changeStatus = {
    mutate: (vars: { id: string; status: string }) =>
      changeStatusMutation.mutate(vars, {
        onSuccess: () => toast(`Status diubah ke ${vars.status}.`),
        onError: () => toast("Gagal mengubah status. Coba lagi.", "error"),
      }),
  };
  const create = useMutation({
    mutationFn: (body: ApplicationPayload) => api.post<Application>("/api/applications", body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["applications"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setCreating(false);
      setCreateError(null);
      toast("Lamaran baru tersimpan.");
    },
    onError: (error) => setCreateError(error instanceof Error ? error.message : "Gagal menyimpan lamaran."),
  });
  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: ApplicationPayload }) => api.patch<Application>(`/api/applications/${id}`, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["applications"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setEditing(null);
      setCreateError(null);
      toast("Perubahan lamaran tersimpan.");
    },
    onError: (error) => setCreateError(error instanceof Error ? error.message : "Gagal menyimpan perubahan."),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/api/applications/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["applications"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setDeleting(null);
      setSelected(null);
      setDeleteError(null);
      toast("Lamaran dihapus.");
    },
    onError: (error) => setDeleteError(error instanceof Error ? error.message : "Gagal menghapus lamaran."),
  });

  const filter = params.get("filter");
  const hasAnyFilter = Boolean(params.get("q") || params.get("status") || params.get("prioritas") || filter);
  const clearAllFilters = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const p = new URLSearchParams();
    if (view !== "table") p.set("view", view);
    setQInput("");
    setParams(p, { replace: true });
  };

  return (
    <div className="flex flex-col gap-gap">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" aria-hidden />
          <input value={qInput} onChange={(e) => setQDebounced(e.target.value)} placeholder="Cari perusahaan/posisi…" aria-label="Cari lamaran" type="search" className="soft-input h-11 w-60 rounded-pill pl-10 pr-4 text-[15px] placeholder:text-text-muted" />
        </div>
        <Select value={params.get("status") ?? ""} onChange={(e) => setParam("status", e.target.value)} className="!w-44" aria-label="Filter status"><option value="">Semua status</option>{statuses.map((s) => <option key={s.id} value={s.label}>{s.label}</option>)}</Select>
        <Select value={params.get("prioritas") ?? ""} onChange={(e) => setParam("prioritas", e.target.value)} className="!w-36" aria-label="Filter prioritas"><option value="">Semua prioritas</option>{priorities.map((p) => <option key={p.id} value={p.label}>{p.label}</option>)}</Select>
        {hasAnyFilter && <Button variant="ghost" size="sm" onClick={clearAllFilters}><X size={14} aria-hidden /> Bersihkan</Button>}
        <div className="ml-auto flex items-center gap-2">
          <Button size="sm" onClick={() => { setCreateError(null); create.reset(); setCreating(true); }}><Plus size={16} aria-hidden /> Tambah Lamaran</Button>
        </div>
      </div>

      <div className="flex items-center gap-1 self-start rounded-pill border border-line bg-surface-sunken p-1" role="group" aria-label="Tampilan tracker">
        {([["table", "Tabel", Table2], ["kanban", "Kanban", LayoutGrid]] as const).map(([v, label, Icon]) => (
          <button key={v} aria-pressed={view === v} onClick={() => setParam("view", v === "table" ? "" : v)} className={`relative flex h-11 cursor-pointer items-center gap-2 rounded-pill px-4 text-[13px] font-bold transition-colors focus-visible:outline-3 focus-visible:outline-focus ${view === v ? "text-accent-text" : "text-text-muted hover:text-text-primary"}`}>
            {view === v && (
              <motion.span aria-hidden="true" layoutId="tracker-view-pill" transition={SPRING_SOFT}
                className="absolute inset-0 rounded-pill border border-line bg-surface shadow-soft-sm" />
            )}
            <Icon size={15} aria-hidden className="relative" /> <span className="relative">{label}</span>
          </button>
        ))}
      </div>
      {filter && <div className="flex items-center gap-2 text-[13px] text-text-muted">Filter aktif: <span className="rounded-pill bg-accent-soft px-2.5 py-0.5 font-semibold text-accent-text">{filter}</span><button onClick={() => setParam("filter", "")} aria-label="Hapus filter" className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-pill hover:bg-surface-sunken focus-visible:outline-3 focus-visible:outline-focus"><X size={14} aria-hidden /></button></div>}
      {isLoading ? (
        <div className="flex flex-col gap-2" role="status" aria-busy="true" aria-label="Memuat lamaran">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-14 animate-pulse rounded-md bg-surface shadow-soft-sm" />)}</div>
      ) : isError ? (
        <div role="alert" className="soft-card flex flex-col items-center gap-3 p-12 text-center">
          <p className="text-[15px] font-semibold">Lamaran gagal dimuat</p>
          <p className="max-w-md text-[13px] text-text-muted">Ini bukan berarti datamu kosong. Periksa koneksi lalu coba lagi.</p>
          <Button size="sm" variant="secondary" loading={isFetching} onClick={() => refetch()}>Coba Lagi</Button>
        </div>
      ) : !data || data.items.length === 0 ? (
        <EmptyState hasFilter={hasAnyFilter} onClear={clearAllFilters} onCreate={() => { setCreateError(null); create.reset(); setCreating(true); }} />
      ) : view === "kanban" ? (
        <KanbanView items={data.items} statuses={statuses.map((s) => s.label)} onSelect={setSelected} onDrop={(id, status) => changeStatus.mutate({ id, status })} />
      ) : (
        <TableView items={data.items} onSelect={setSelected} onEdit={(app) => { setCreateError(null); update.reset(); setEditing(app); }} onDelete={(app) => { setDeleteError(null); remove.reset(); setDeleting(app); }} />
      )}
      <AnimatePresence>
        {selected && <Drawer key="drawer" app={selected} portalName={portalsData?.items.find((p) => p.id === selected.portalId)?.namaPortal ?? null} onChangeStatus={(status) => changeStatus.mutate({ id: selected.id, status })} onClose={() => setSelected(null)} onEdit={() => { setCreateError(null); update.reset(); setEditing(selected); }} onDelete={() => { setDeleteError(null); remove.reset(); setDeleting(selected); }} />}
        {(creating || editing) && <ApplicationFormModal key={editing?.id ?? "new"} initial={editing} statuses={statuses.map((s) => s.label)} priorities={priorities.map((p) => p.label)} portals={portalsData?.items ?? []} loading={create.isPending || update.isPending} error={createError} onClose={() => { if (create.isPending || update.isPending) return; setCreating(false); setEditing(null); }} onSave={(body) => editing ? update.mutate({ id: editing.id, body }) : create.mutate(body)} />}
        {deleting && <DeleteApplicationConfirm key="delete" app={deleting} loading={remove.isPending} error={deleteError} onClose={() => { if (remove.isPending) return; setDeleting(null); }} onConfirm={() => remove.mutate(deleting.id)} />}
      </AnimatePresence>
    </div>
  );
}

function TableView({ items, onSelect, onEdit, onDelete }: { items: Application[]; onSelect: (a: Application) => void; onEdit: (a: Application) => void; onDelete: (a: Application) => void }) {
  return (
    <div className="soft-card overflow-x-auto p-0">
      <table className="w-full min-w-table-lg border-collapse text-[15px]">
        <caption className="sr-only">Daftar lamaran kerja</caption>
        <thead><tr className="bg-surface-sunken text-left text-[13px] font-semibold text-text-secondary">
          <th scope="col" className="px-4 py-3">Tgl Apply</th><th scope="col" className="sticky left-0 z-10 bg-surface-sunken px-4 py-3">Perusahaan</th><th scope="col" className="px-4 py-3">Posisi</th><th scope="col" className="px-4 py-3">Lokasi</th><th scope="col" className="px-4 py-3">Status</th><th scope="col" className="px-4 py-3">Prioritas</th><th scope="col" className="px-4 py-3">Deadline</th><th scope="col" className="px-4 py-3">Interview</th><th scope="col" className="px-4 py-3">Tindak Lanjut</th><th scope="col" className="sticky right-0 z-10 bg-surface-sunken px-4 py-3">Aksi</th>
        </tr></thead>
        <tbody>{items.map((a) => {
          const accent = rowAccent(a);
          const AccentIcon = accent?.icon;
          return <tr key={a.id} onClick={() => onSelect(a)} className={`cursor-pointer border-t border-line transition-colors hover:bg-lime-soft/30 ${accent?.cls ?? ""}`}>
            <td className="px-4 py-3 whitespace-nowrap text-text-secondary">{formatDate(a.tglApply)}</td><td className="sticky left-0 z-10 bg-surface px-4 py-3 font-semibold whitespace-nowrap"><button onClick={(e) => { e.stopPropagation(); onSelect(a); }} aria-label={`Detail ${a.perusahaan}, posisi ${a.posisi}`} className="inline-flex min-h-11 cursor-pointer flex-col items-start justify-center rounded-md px-1 text-left focus-visible:outline-3 focus-visible:outline-focus"><span>{accent && AccentIcon && <AccentIcon size={13} aria-hidden className="mr-1.5 inline text-text-muted" />}{a.perusahaan}</span>{accent && <span className="text-[11px] font-bold text-danger-text">{accent.label}</span>}</button></td><td className="px-4 py-3">{a.posisi}</td><td className="px-4 py-3 text-text-secondary">{a.lokasi ?? "-"}</td><td className="px-4 py-3"><StatusBadge label={a.status} /></td><td className="px-4 py-3">{a.prioritas ? <StatusBadge label={a.prioritas} /> : "-"}</td><td className={`px-4 py-3 whitespace-nowrap ${a.deadline && a.deadline < new Date().toISOString().slice(0, 10) ? "font-bold text-danger-text" : ""}`}>{formatDate(a.deadline)}</td><td className="px-4 py-3 whitespace-nowrap">{formatDate(a.tglInterview)}</td><td className="max-w-52 truncate px-4 py-3 text-text-secondary" title={a.nextAction ?? undefined}>{a.nextAction ?? "-"}</td>
            <td className="sticky right-0 z-10 bg-surface px-4 py-3" onClick={(e) => e.stopPropagation()}><div className="flex items-center gap-1"><button onClick={() => onEdit(a)} aria-label={`Edit lamaran ${a.perusahaan}`} className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-pill text-text-muted transition-colors hover:bg-accent-soft hover:text-accent-text focus-visible:outline-3 focus-visible:outline-focus"><Pencil size={15} aria-hidden /></button><button onClick={() => onDelete(a)} aria-label={`Hapus lamaran ${a.perusahaan}`} className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-pill text-text-muted transition-colors hover:bg-danger-soft hover:text-danger-text focus-visible:outline-3 focus-visible:outline-danger"><Trash2 size={15} aria-hidden /></button></div></td>
          </tr>;
        })}</tbody>
      </table>
    </div>
  );
}

function KanbanView({
  items, statuses, onSelect, onDrop,
}: {
  items: Application[];
  statuses: string[];
  onSelect: (a: Application) => void;
  onDrop: (id: string, status: string) => void;
}) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<string | null>(null);

  return (
    <div className="flex gap-4 overflow-x-auto pb-4">
      {statuses.map((status) => {
        const col = items.filter((a) => a.status === status);
        return (
          <div
            key={status}
            onDragOver={(e) => { e.preventDefault(); setOverCol(status); }}
            onDragLeave={() => setOverCol(null)}
            onDrop={() => {
              if (dragId) onDrop(dragId, status);
              setDragId(null);
              setOverCol(null);
            }}
            className={`w-70 shrink-0 rounded-lg border border-line bg-surface-sunken/60 p-3 min-h-80 ${overCol === status ? "ring-2 ring-dashed ring-focus" : ""}`}
          >
            <h3 className="flex items-center justify-between px-1 pb-2 text-[15px] font-bold">
              {status}
              <span className="rounded-pill bg-surface px-2.5 py-0.5 text-xs font-semibold shadow-soft-sm">{col.length}</span>
            </h3>
            <div className="flex flex-col gap-3">
              {col.length === 0 && (
                <p className="rounded-[20px] border border-dashed border-line px-4 py-6 text-center text-[13px] text-text-muted">
                  Kosong
                </p>
              )}
              {col.map((a) => {
                const dateLabel = a.deadline
                  ? `Deadline ${formatDate(a.deadline)}`
                  : a.tglInterview
                    ? `Interview ${formatDate(a.tglInterview)}`
                    : a.tglApply
                      ? `Melamar ${formatDate(a.tglApply)}`
                      : null;
                return (
                  <div
                    key={a.id}
                    draggable
                    onDragStart={() => setDragId(a.id)}
                    onDragEnd={() => setDragId(null)}
                    className={`w-full cursor-grab rounded-[20px] border border-line bg-surface p-4 shadow-soft-sm transition-transform active:cursor-grabbing ${
                      dragId === a.id ? "rotate-2 opacity-95 shadow-soft-lg" : "hover:-translate-y-0.5"
                    }`}
                  >
                    <button
                      onClick={() => onSelect(a)}
                      aria-label={`Detail ${a.perusahaan}, posisi ${a.posisi}`}
                      className="block w-full cursor-pointer rounded-md text-left focus-visible:outline-3 focus-visible:outline-focus"
                    >
                      <span className="block text-base font-bold">{a.perusahaan}</span>
                      <span className="block text-[13px] text-text-secondary">{a.posisi}</span>
                    </button>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      {a.prioritas ? <StatusBadge label={a.prioritas} /> : <span />}
                      {dateLabel && <span className="text-xs text-text-muted">{dateLabel}</span>}
                    </div>
                    <Select
                      value={a.status}
                      onChange={(e) => e.target.value !== a.status && onDrop(a.id, e.target.value)}
                      aria-label={`Pindahkan ${a.perusahaan} ke status lain`}
                      className="mt-3 !h-11 text-[13px]"
                    >
                      {statuses.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </Select>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function EmptyState({ hasFilter, onClear, onCreate }: { hasFilter: boolean; onClear: () => void; onCreate: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-lg bg-surface p-12 text-center shadow-soft-md">
      <span className="flex h-16 w-16 items-center justify-center rounded-pill bg-accent-soft shadow-soft-sm">
        <Briefcase size={28} className="text-accent-text" aria-hidden />
      </span>
      {hasFilter ? (
        <>
          <p className="text-[15px] font-semibold">Tidak ada lamaran yang cocok</p>
          <p className="max-w-md text-[13px] text-text-muted">Coba ubah kata kunci atau filter status/prioritas.</p>
          <Button size="sm" variant="secondary" onClick={onClear}><X size={15} aria-hidden /> Bersihkan Filter</Button>
        </>
      ) : (
        <>
          <p className="text-[15px] font-semibold">Belum ada lamaran</p>
          <p className="max-w-md text-[13px] text-text-muted">Setiap melamar, tambahkan satu baris di sini agar tidak ada yang terlupa.</p>
          <Button size="sm" onClick={onCreate}><Plus size={16} aria-hidden /> Tambah Lamaran</Button>
        </>
      )}
    </div>
  );
}

/** Aksi cepat drawer (prompt §8.5): Buat Offer + Tambah pertanyaan interview. */
function QuickActions({ app }: { app: Application }) {
  const qc = useQueryClient();
  const toast = useToast();
  const makeOffer = useMutation({
    mutationFn: () => api.post(`/api/offers/from-application/${app.id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["offers"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast("Offer dibuat dari lamaran ini. Lihat halaman Offer.");
    },
    onError: () => toast("Gagal membuat offer. Coba lagi.", "error"),
  });
  const addQuestion = useMutation({
    mutationFn: () =>
      api.post("/api/questions", {
        pertanyaan: `Persiapan interview ${app.perusahaan}, posisi ${app.posisi}`,
        untukRole: app.posisi,
        status: "Belum Disiapkan",
        prioritas: "Tinggi",
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["questions"] });
      toast("Pertanyaan interview ditambahkan untuk posisi ini.");
    },
    onError: () => toast("Gagal menambah pertanyaan interview. Coba lagi.", "error"),
  });

  return (
    <>
      <Button size="sm" variant="secondary" loading={makeOffer.isPending} onClick={() => makeOffer.mutate()}>
        Buat Offer
      </Button>
      <Button size="sm" variant="ghost" loading={addQuestion.isPending} onClick={() => addQuestion.mutate()}>
        + Pertanyaan Interview
      </Button>
    </>
  );
}

function Drawer({ app, portalName, onChangeStatus, onClose, onEdit, onDelete }: {
  app: Application;
  portalName: string | null;
  onChangeStatus: (status: string) => void;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { data: timeline, isLoading: timelineLoading, isError: timelineError, refetch: refetchTimeline } = useTimeline(app.id);
  const { data: options } = useOptions();
  const statuses = options?.items.filter((o) => o.tipe === "status_lamaran").sort((a, b) => a.urutan - b.urutan) ?? [];
  const dialogRef = useDialog<HTMLDivElement>(onClose);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={`Detail ${app.perusahaan}`}>
      <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 cursor-pointer bg-text-primary/45" onClick={onClose} tabIndex={-1} aria-hidden="true" />
      <motion.div
        ref={dialogRef}
        tabIndex={-1}
        initial={{ x: 560 }}
        animate={{ x: 0, transition: SPRING_SOFT }}
        exit={{ x: 560, transition: { duration: 0.18 } }}
        className="soft-panel relative m-3 h-[calc(100dvh-1.5rem)] w-full max-w-drawer overflow-y-auto p-card"
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-2xl font-extrabold">{app.perusahaan}</h2>
            <p className="text-[15px] text-text-secondary">{app.posisi}</p>
            <div className="mt-2"><StatusBadge label={app.status} /></div>
          </div>
          <button onClick={onClose} data-autofocus aria-label="Tutup detail" className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill bg-surface-sunken shadow-soft-sm transition-colors hover:bg-accent-soft focus-visible:outline-3 focus-visible:outline-focus">
            <X size={18} aria-hidden />
          </button>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <Select
            value=""
            onChange={(e) => e.target.value && onChangeStatus(e.target.value)}
            className="!w-44"
            aria-label="Ubah status"
          >
            <option value="" disabled>Ubah status…</option>
            {statuses.map((s) => <option key={s.id} value={s.label}>{s.label}</option>)}
          </Select>
          <Button size="sm" variant="secondary" onClick={onEdit}><Pencil size={15} aria-hidden /> Edit</Button>
          <Button size="sm" variant="danger" onClick={onDelete}><Trash2 size={15} aria-hidden /> Hapus</Button>
          <QuickActions app={app} />
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-3 text-[15px]">
          {[ ["Tanggal Melamar", formatDate(app.tglApply)], ["Deadline", formatDate(app.deadline)], ["Interview", formatDate(app.tglInterview)],
            ["Lokasi", app.lokasi ?? "-"], ["Tipe", app.tipeKerja ?? "-"], ["Mode", app.modeKerja ?? "-"],
            ["Prioritas", app.prioritas ?? "-"], ["Portal", portalName ?? "-"],
            ["Estimasi Gaji", app.estGajiTeks ?? (app.estGajiBawah ? `${app.estGajiBawah} sampai ${app.estGajiAtas ?? "-"}` : "-")],
            ["Tindak Lanjut", app.nextAction ?? "-"]].map(([k, v]) => (
            <div key={k as string}>
              <dt className="text-[13px] font-semibold text-text-secondary">{k}</dt>
              <dd className="text-text-primary">{v}</dd>
            </div>
          ))}
          {safeHttpUrl(app.linkLowongan) && (
            <div>
              <dt className="text-[13px] font-semibold text-text-secondary">Link Lowongan</dt>
              <dd>
                <a href={safeHttpUrl(app.linkLowongan)!} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-semibold text-accent-text hover:underline">
                  Buka lowongan
                </a>
              </dd>
            </div>
          )}
        </dl>

        <h3 className="mt-6 text-lg font-bold">Riwayat Status</h3>
        {timelineLoading ? (
          <p className="mt-3 text-sm text-text-muted" role="status">Memuat riwayat…</p>
        ) : timelineError ? (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <p className="text-sm text-danger-text" role="alert">Riwayat gagal dimuat.</p>
            <Button size="sm" variant="secondary" onClick={() => refetchTimeline()}>Coba Lagi</Button>
          </div>
        ) : (timeline?.items ?? []).length === 0 ? (
          <p className="mt-3 text-sm text-text-muted">Belum ada perubahan status tercatat.</p>
        ) : (
          <ol className="mt-3 flex flex-col gap-0 border-l-2 border-line pl-5">
            {(timeline?.items ?? []).map((t, i) => (
              <li key={t.id} className="relative pb-4">
                <span className="absolute -left-[27px] flex h-6 w-6 items-center justify-center rounded-pill bg-accent-soft shadow-soft-sm text-[11px] font-extrabold text-accent-text">{i + 1}</span>
                <p className="text-[15px] font-semibold">{t.statusBaru}</p>
                <p className="text-xs text-text-muted">{formatDate(t.changedAt.slice(0, 10))}</p>
              </li>
            ))}
          </ol>
        )}

        <h3 className="mt-4 text-lg font-bold">Catatan</h3>
        {app.catatan ? (
          <p className="mt-2 rounded-md bg-surface-sunken p-4 text-[15px] text-text-secondary shadow-soft-inset">{app.catatan}</p>
        ) : (
          <p className="mt-2 text-sm text-text-muted">Belum ada catatan untuk lamaran ini.</p>
        )}
      </motion.div>
    </div>
  );
}

const EMPTY_APPLICATION_FORM: ApplicationFormData = {
  tglApply: new Date().toISOString().slice(0, 10), perusahaan: "", posisi: "", portalId: "", tipeKerja: "", modeKerja: "",
  lokasi: "", estGajiBawah: "", estGajiAtas: "", estGajiTeks: "", status: "Applied", prioritas: "",
  deadline: "", tglInterview: "", nextAction: "", linkLowongan: "", catatan: "",
};

function ApplicationFormModal({ initial, statuses, priorities, portals, loading, error, onClose, onSave }: {
  initial: Application | null; statuses: string[]; priorities: string[]; portals: { id: string; namaPortal: string }[];
  loading: boolean; error: string | null; onClose: () => void; onSave: (body: ApplicationPayload) => void;
}) {
  const [form, setForm] = useState<ApplicationFormData>(() => initial ? {
    tglApply: initial.tglApply ?? "", perusahaan: initial.perusahaan, posisi: initial.posisi, portalId: initial.portalId ?? "",
    tipeKerja: initial.tipeKerja ?? "", modeKerja: initial.modeKerja ?? "", lokasi: initial.lokasi ?? "",
    estGajiBawah: initial.estGajiBawah ?? "", estGajiAtas: initial.estGajiAtas ?? "", estGajiTeks: initial.estGajiTeks ?? "",
    status: initial.status, prioritas: initial.prioritas ?? "", deadline: initial.deadline ?? "", tglInterview: initial.tglInterview ?? "",
    nextAction: initial.nextAction ?? "", linkLowongan: initial.linkLowongan ?? "", catatan: initial.catatan ?? "",
  } : { ...EMPTY_APPLICATION_FORM });
  const [localError, setLocalError] = useState<string | null>(null);
  const set = (key: keyof ApplicationFormData) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm((prev) => ({ ...prev, [key]: event.target.value }));
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;
    const bawah = form.estGajiBawah ? Number(form.estGajiBawah) : null;
    const atas = form.estGajiAtas ? Number(form.estGajiAtas) : null;
    if ((bawah != null && (Number.isNaN(bawah) || bawah < 0)) || (atas != null && (Number.isNaN(atas) || atas < 0))) {
      setLocalError("Estimasi gaji harus berupa angka dan tidak boleh negatif.");
      return;
    }
    if (bawah != null && atas != null && bawah > atas) {
      setLocalError("Gaji bawah tidak boleh lebih besar dari gaji atas.");
      return;
    }
    if (form.linkLowongan && !/^https?:\/\/\S+$/.test(form.linkLowongan.trim())) {
      setLocalError("Link lowongan harus diawali http:// atau https://.");
      return;
    }
    setLocalError(null);
    onSave(toApplicationPayload(form));
  };
  const dialogRef = useDialog<HTMLFormElement>(() => { if (!loading) onClose(); });
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-text-primary/45 p-4" role="dialog" aria-modal="true" aria-label={initial ? "Edit lamaran" : "Tambah lamaran"}>
      <motion.form ref={dialogRef} tabIndex={-1} variants={popVariants} initial="hidden" animate="show" exit="exit" onSubmit={submit} className="soft-panel max-h-[90dvh] w-full max-w-3xl overflow-y-auto p-6">
        <div className="mb-5 flex items-start justify-between"><div><h2 className="text-2xl font-extrabold">{initial ? "Edit Lamaran" : "Tambah Lamaran"}</h2><p className="mt-1 text-sm text-text-secondary">Isi detail lowongan dan perkembangan lamaran. Tanda * wajib diisi.</p></div><button type="button" onClick={onClose} aria-label="Tutup" className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill hover:bg-surface-sunken focus-visible:outline-3 focus-visible:outline-focus"><X size={18} aria-hidden /></button></div>
        {(localError || error) && <p role="alert" className="mb-4 rounded-md bg-danger-soft p-3 text-sm font-semibold text-danger-text">{localError ?? error}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Perusahaan" required><Input required data-autofocus maxLength={150} value={form.perusahaan} onChange={set("perusahaan")} /></Field><Field label="Posisi" required><Input required maxLength={150} value={form.posisi} onChange={set("posisi")} /></Field>
          <Field label="Tanggal melamar"><Input type="date" value={form.tglApply} onChange={set("tglApply")} /></Field><Field label="Status"><Select value={form.status} onChange={set("status")} disabled={statuses.length === 0}>{statuses.length === 0 && <option value={form.status}>{form.status} (memuat pilihan…)</option>}{statuses.map((s) => <option key={s} value={s}>{s}</option>)}</Select></Field>
          <Field label="Prioritas"><Select value={form.prioritas} onChange={set("prioritas")}><option value="">Tanpa prioritas</option>{priorities.map((p) => <option key={p} value={p}>{p}</option>)}</Select></Field><Field label="Portal lamaran"><Select value={form.portalId} onChange={set("portalId")}><option value="">Pilih portal</option>{portals.map((p) => <option key={p.id} value={p.id}>{p.namaPortal}</option>)}</Select></Field>
          <Field label="Tipe kerja"><Select value={form.tipeKerja} onChange={set("tipeKerja")}><option value="">Pilih tipe</option>{["Full-time", "Part-time", "Contract", "Freelance", "Internship"].map((v) => <option key={v} value={v}>{v}</option>)}</Select></Field><Field label="Mode kerja"><Select value={form.modeKerja} onChange={set("modeKerja")}><option value="">Pilih mode</option>{["On-site", "Hybrid", "Remote"].map((v) => <option key={v} value={v}>{v}</option>)}</Select></Field>
          <Field label="Lokasi"><Input maxLength={150} value={form.lokasi} onChange={set("lokasi")} /></Field><Field label="Deadline"><Input type="date" value={form.deadline} onChange={set("deadline")} /></Field><Field label="Tanggal interview"><Input type="date" value={form.tglInterview} onChange={set("tglInterview")} /></Field>
          <Field label="Gaji bawah (Rp)"><Input type="number" min={0} step="any" inputMode="decimal" value={form.estGajiBawah} onChange={set("estGajiBawah")} /></Field><Field label="Gaji atas (Rp)"><Input type="number" min={0} step="any" inputMode="decimal" value={form.estGajiAtas} onChange={set("estGajiAtas")} /></Field><Field label="Rentang gaji teks"><Input maxLength={100} value={form.estGajiTeks} onChange={set("estGajiTeks")} /></Field><Field label="Link lowongan"><Input type="url" inputMode="url" placeholder="https://…" value={form.linkLowongan} onChange={set("linkLowongan")} /></Field><Field label="Tindak lanjut berikutnya"><Input maxLength={255} value={form.nextAction} onChange={set("nextAction")} /></Field>
          <div className="sm:col-span-2"><Field label="Catatan"><Textarea maxLength={5000} value={form.catatan} onChange={set("catatan")} /></Field></div>
        </div>
        <div className="mt-6 flex justify-end gap-3"><Button type="button" variant="ghost" onClick={onClose}>Batal</Button><Button type="submit" loading={loading}>{initial ? "Simpan Perubahan" : "Tambah Lamaran"}</Button></div>
      </motion.form>
    </div>
  );
}

function DeleteApplicationConfirm({ app, loading, error, onClose, onConfirm }: { app: Application; loading: boolean; error: string | null; onClose: () => void; onConfirm: () => void }) {
  const dialogRef = useDialog<HTMLDivElement>(() => { if (!loading) onClose(); });
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-text-primary/45 p-4" role="alertdialog" aria-modal="true" aria-labelledby="delete-title">
      <motion.div ref={dialogRef} tabIndex={-1} variants={popVariants} initial="hidden" animate="show" exit="exit" className="soft-panel w-full max-w-md p-6">
        <h2 id="delete-title" className="text-xl font-extrabold">Hapus lamaran?</h2>
        <p className="mt-3 text-sm text-text-secondary">Lamaran <strong>{app.perusahaan}, {app.posisi}</strong> akan dihapus dari tracker. Tindakan ini tidak bisa dibatalkan.</p>
        {error && <p role="alert" className="mt-3 text-sm font-semibold text-danger-text">{error}</p>}
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="ghost" data-autofocus onClick={onClose} disabled={loading}>Batal</Button>
          <Button variant="danger" loading={loading} onClick={onConfirm}>Hapus</Button>
        </div>
      </motion.div>
    </div>
  );
}

