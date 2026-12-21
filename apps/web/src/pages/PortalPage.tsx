import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { Globe, Plus, ExternalLink, Pencil, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { Button, Input, Textarea, Field, Card, Chip, Select, useToast } from "@/components/ui";
import { useDialog } from "@/hooks/useDialog";
import { popVariants, SPRING_SOFT, staggerContainer, staggerItem } from "@/lib/motion";
import { api } from "@/lib/api";

/**
 * Portal Job (spesifikasi MD §4): toggle Tabel ↔ Kartu (?view=),
 * filter chip per tipe, CRUD penuh. Toggle disimpan di URL (prompt §8.4).
 */

interface Portal {
  id: string;
  namaPortal: string;
  fokus: string | null;
  tipe: string | null;
  link: string | null;
  cocokUntuk: string | null;
  catatan: string | null;
  isSample: boolean;
}

interface Paginated<T> {
  items: T[];
  pagination: { page: number; take: number; total: number };
}

export function PortalPage() {
  const [params, setParams] = useSearchParams();
  const view = params.get("view") === "table" ? "table" : "cards";
  const tipe = params.get("tipe") ?? "";
  const fokus = params.get("fokus") ?? "";
  // Query tanpa filter: sumber daftar tipe/fokus + total portal terdaftar.
  const all = usePortals();
  // Query terfilter server-side (?tipe= & ?fokus=): daftar yang ditampilkan.
  const list = usePortals({ tipe, fokus });
  const items = list.data?.items ?? [];
  const isLoading = all.isLoading || list.isPending;
  const [editing, setEditing] = useState<Portal | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Portal | null>(null);

  const setParam = (key: string, value: string) => {
    const p = new URLSearchParams(params);
    if (value) p.set(key, value);
    else p.delete(key);
    setParams(p, { replace: true });
  };

  const resetFilter = () => {
    const p = new URLSearchParams(params);
    p.delete("tipe");
    p.delete("fokus");
    setParams(p, { replace: true });
  };

  const tipeList = Array.from(new Set((all.data?.items ?? []).map((p) => p.tipe).filter(Boolean))) as string[];
  const fokusList = Array.from(new Set((all.data?.items ?? []).map((p) => p.fokus).filter(Boolean))) as string[];
  const hasFilter = Boolean(tipe || fokus);

  return (
    <div className="flex flex-col gap-gap">
      <div className="flex min-h-16 flex-wrap items-center justify-between gap-4 rounded-lg border border-line bg-emerald-soft px-6 py-3 shadow-soft-sm">
        <Globe size={20} className="shrink-0 text-success-text" aria-hidden />
        <p className="flex-1 text-[15px] font-semibold text-success-text">
          Portal yang umum dipakai pencari kerja di Indonesia, plus portal tambahan pilihanmu sendiri.
        </p>
        <span className="whitespace-nowrap text-[13px] text-text-secondary">
          {hasFilter
            ? `Menampilkan ${items.length} dari ${all.data?.pagination.total ?? 0} portal`
            : `Total: ${all.data?.pagination.total ?? 0} portal`}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 rounded-pill border border-line bg-surface-sunken p-1" role="group" aria-label="Tampilan portal">
          {([["cards", "Kartu"], ["table", "Tabel"]] as const).map(([v, label]) => (
            <button
              key={v}
              aria-pressed={view === v}
              onClick={() => setParam("view", v === "cards" ? "" : v)}
              className={`relative h-11 cursor-pointer rounded-pill px-4 text-[13px] font-bold transition-colors focus-visible:outline-3 focus-visible:outline-focus ${
                view === v ? "text-accent-text" : "text-text-muted hover:text-text-primary"
              }`}
            >
              {view === v && (
                <motion.span aria-hidden="true" layoutId="portal-view-pill" transition={SPRING_SOFT}
                  className="absolute inset-0 rounded-pill border border-line bg-surface shadow-soft-sm" />
              )}
              <span className="relative">{label}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="group flex min-h-11 cursor-pointer items-center rounded-pill" aria-pressed={!tipe} onClick={() => setParam("tipe", "")}>
            <Chip active={!tipe} interactive>Semua</Chip>
          </button>
          {tipeList.map((t) => (
            <button key={t} className="group flex min-h-11 cursor-pointer items-center rounded-pill" aria-pressed={t === tipe} onClick={() => setParam("tipe", t === tipe ? "" : t)}>
              <Chip active={t === tipe} interactive>{t}</Chip>
            </button>
          ))}
        </div>
        <Select value={fokus} onChange={(e) => setParam("fokus", e.target.value)} className="!w-52" aria-label="Filter fokus">
          <option value="">Semua fokus</option>
          {fokusList.map((f) => <option key={f} value={f}>{f}</option>)}
        </Select>
        <div className="ml-auto">
          <Button size="sm" onClick={() => setCreating(true)}><Plus size={15} aria-hidden /> Tambah Portal</Button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-gap sm:grid-cols-2 xl:grid-cols-3" role="status" aria-busy="true" aria-label="Memuat portal">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-44 animate-pulse rounded-lg bg-surface shadow-soft-md" />)}
        </div>
      ) : list.isError || all.isError ? (
        <Card className="flex flex-col items-center gap-3 py-14 text-center">
          <p className="text-[15px] font-bold" role="alert">Daftar portal gagal dimuat</p>
          <p className="max-w-md text-[13px] text-text-secondary">Ini bukan berarti portalmu kosong. Periksa koneksi lalu coba lagi.</p>
          <Button size="sm" variant="secondary" loading={list.isFetching} onClick={() => { all.refetch(); list.refetch(); }}>Coba Lagi</Button>
        </Card>
      ) : items.length === 0 ? (
        <EmptyPortal hasFilter={hasFilter} onReset={resetFilter} onCreate={() => setCreating(true)} />
      ) : view === "table" ? (
        <PortalTable items={items} onEdit={setEditing} onDelete={setDeleting} />
      ) : (
        <motion.div
          variants={items.length > 24 ? undefined : staggerContainer}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 gap-gap sm:grid-cols-2 xl:grid-cols-3"
        >
          {items.map((p, i) => (
            <motion.div key={p.id} variants={i < 12 ? staggerItem : undefined} className="h-full">
              <PortalCard portal={p} onEdit={setEditing} onDelete={setDeleting} />
            </motion.div>
          ))}
        </motion.div>
      )}

      <AnimatePresence>
        {(creating || editing) && (
          <PortalForm
            key="portal-form"
            portal={editing}
            onClose={() => { setCreating(false); setEditing(null); }}
          />
        )}
        {deleting && <DeletePortalConfirm key="portal-delete" portal={deleting} onClose={() => setDeleting(null)} />}
      </AnimatePresence>
    </div>
  );
}

function usePortals(filter?: { tipe?: string; fokus?: string }) {
  const qs = new URLSearchParams({ take: "100" });
  if (filter?.tipe) qs.set("tipe", filter.tipe);
  if (filter?.fokus) qs.set("fokus", filter.fokus);
  const s = qs.toString();
  return useQuery({
    queryKey: ["portals", s],
    queryFn: () => api.get<Paginated<Portal>>(`/api/portals?${s}`),
    placeholderData: keepPreviousData,
  });
}

const INITIALS_COLORS = ["bg-accent-soft text-accent-text", "bg-info-soft text-info-text", "bg-success-soft text-success-text", "bg-warning-soft text-warning-text", "bg-danger-soft text-danger-text"];

function PortalCard({ portal, onEdit, onDelete }: { portal: Portal; onEdit: (p: Portal) => void; onDelete: (p: Portal) => void }) {
  const colorIdx = (portal.tipe?.length ?? 0) % INITIALS_COLORS.length;
  const initials = portal.namaPortal.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  let domain: string | null = null;
  if (portal.link) {
    try {
      domain = new URL(portal.link).hostname.replace("www.", "");
    } catch {
      domain = portal.link;
    }
  }
  return (
    <Card className="relative flex h-full flex-col">
      <div className="absolute right-4 top-4 flex gap-1">
        <button onClick={() => onEdit(portal)} aria-label={`Edit ${portal.namaPortal}`} className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-pill text-text-muted transition-colors hover:bg-accent-soft hover:text-accent-text focus-visible:outline-3 focus-visible:outline-focus">
          <Pencil size={15} aria-hidden />
        </button>
        <button onClick={() => onDelete(portal)} aria-label={`Hapus ${portal.namaPortal}`} className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-pill text-text-muted transition-colors hover:bg-danger-soft hover:text-danger-text focus-visible:outline-3 focus-visible:outline-danger">
          <Trash2 size={15} aria-hidden />
        </button>
      </div>
      <div className="flex items-center gap-3 pr-24">
        <span aria-hidden className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] border border-line text-[15px] font-extrabold shadow-soft-sm ${INITIALS_COLORS[colorIdx]}`}>
          {initials}
        </span>
        <div className="min-w-0">
          <h3 className="truncate text-lg font-bold" title={portal.namaPortal}>{portal.namaPortal}</h3>
          {portal.tipe && <Chip>{portal.tipe}</Chip>}
        </div>
      </div>
      <p className="mt-3 line-clamp-2 text-[13px] text-text-secondary">{portal.fokus}</p>
      <p className="mt-2 line-clamp-2 text-xs text-text-muted">{portal.catatan}</p>
      <div className="mt-auto flex items-center justify-between pt-4">
        {portal.link && /^https?:\/\//.test(portal.link) ? (
          <a href={portal.link} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 text-[13px] font-semibold text-accent-text hover:underline">
            {domain} <ExternalLink size={13} aria-hidden />
          </a>
        ) : (
          <span className="text-[13px] text-text-muted">{portal.link ?? ""}</span>
        )}
        {portal.cocokUntuk && <span className="text-xs text-text-muted">Cocok: {portal.cocokUntuk}</span>}
      </div>
    </Card>
  );
}

function PortalTable({ items, onEdit, onDelete }: { items: Portal[]; onEdit: (p: Portal) => void; onDelete: (p: Portal) => void }) {
  return (
    <div className="soft-card overflow-x-auto p-0">
      <table className="w-full min-w-table-sm border-collapse text-[15px]">
        <caption className="sr-only">Daftar portal lowongan</caption>
        <thead>
          <tr className="bg-surface-sunken text-left text-[13px] font-semibold text-text-secondary">
            <th scope="col" className="px-4 py-3">Nama Portal</th>
            <th scope="col" className="px-4 py-3">Fokus</th>
            <th scope="col" className="px-4 py-3">Tipe</th>
            <th scope="col" className="px-4 py-3">Link</th>
            <th scope="col" className="px-4 py-3">Cocok Untuk</th>
            <th scope="col" className="px-4 py-3">Catatan</th>
            <th scope="col" className="sticky right-0 z-10 w-24 bg-surface-sunken px-4 py-3">Aksi</th>
          </tr>
        </thead>
        <tbody>
          {items.map((p) => (
            <tr key={p.id} className="border-t border-line hover:bg-lime-soft/30">
              <td className="px-4 py-3 font-semibold">{p.namaPortal}</td>
              <td className="px-4 py-3 text-text-secondary">{p.fokus ?? "-"}</td>
              <td className="px-4 py-3">{p.tipe ? <Chip>{p.tipe}</Chip> : "-"}</td>
              <td className="px-4 py-3">{p.link && /^https?:\/\//.test(p.link) ? <a href={p.link} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-semibold text-accent-text hover:underline">Buka</a> : <span className="text-text-muted">{p.link ?? "-"}</span>}</td>
              <td className="px-4 py-3 text-text-secondary">{p.cocokUntuk ?? "-"}</td>
              <td className="max-w-60 truncate px-4 py-3 text-text-muted" title={p.catatan ?? undefined}>{p.catatan ?? "-"}</td>
              <td className="sticky right-0 bg-surface px-4 py-3">
                <div className="flex gap-1">
                  <button onClick={() => onEdit(p)} aria-label={`Edit ${p.namaPortal}`} className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-pill text-text-muted transition-colors hover:bg-accent-soft hover:text-accent-text focus-visible:outline-3 focus-visible:outline-focus">
                    <Pencil size={15} aria-hidden />
                  </button>
                  <button onClick={() => onDelete(p)} aria-label={`Hapus ${p.namaPortal}`} className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-pill text-text-muted transition-colors hover:bg-danger-soft hover:text-danger-text focus-visible:outline-3 focus-visible:outline-danger">
                    <Trash2 size={15} aria-hidden />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PortalForm({ portal, onClose }: { portal: Portal | null; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState({
    namaPortal: portal?.namaPortal ?? "",
    fokus: portal?.fokus ?? "",
    tipe: portal?.tipe ?? "",
    link: portal?.link ?? "",
    cocokUntuk: portal?.cocokUntuk ?? "",
    catatan: portal?.catatan ?? "",
  });
  const [localError, setLocalError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => {
      const body = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()]));
      return portal ? api.patch(`/api/portals/${portal.id}`, body) : api.post("/api/portals", body);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["portals"] });
      toast(portal ? "Perubahan portal tersimpan." : "Portal baru tersimpan.");
      onClose();
    },
    onError: (e) => setLocalError(e instanceof Error ? e.message : "Gagal menyimpan portal. Coba lagi."),
  });
  const dialogRef = useDialog<HTMLDivElement>(() => { if (!save.isPending) onClose(); });

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (save.isPending) return;
    if (!form.namaPortal.trim()) {
      setLocalError("Nama portal wajib diisi.");
      return;
    }
    if (form.link.trim() && !/^https?:\/\/\S+$/.test(form.link.trim())) {
      setLocalError("Link harus diawali http:// atau https://.");
      return;
    }
    setLocalError(null);
    save.mutate();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="portal-form-title">
      <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 cursor-pointer bg-text-primary/45" onClick={onClose} tabIndex={-1} aria-hidden="true" />
      <motion.div ref={dialogRef} tabIndex={-1} variants={popVariants} initial="hidden" animate="show" exit="exit" className="relative w-full max-w-lg">
        <Card className="max-h-modal overflow-y-auto">
          <h2 id="portal-form-title" className="text-xl font-extrabold">{portal ? "Edit Portal" : "Tambah Portal"}</h2>
          <form onSubmit={onSubmit} noValidate>
            <div className="mt-4 flex flex-col gap-3">
              <Field label="Nama Portal" required><Input data-autofocus required value={form.namaPortal} disabled={save.isPending} onChange={(e) => setForm({ ...form, namaPortal: e.target.value })} /></Field>
              <Field label="Fokus"><Input value={form.fokus} disabled={save.isPending} onChange={(e) => setForm({ ...form, fokus: e.target.value })} /></Field>
              <Field label="Tipe"><Input value={form.tipe} placeholder="Umum / Tech & Startup / Pemerintah…" disabled={save.isPending} onChange={(e) => setForm({ ...form, tipe: e.target.value })} /></Field>
              <Field label="Link"><Input type="url" inputMode="url" value={form.link} placeholder="https://…" disabled={save.isPending} onChange={(e) => setForm({ ...form, link: e.target.value })} /></Field>
              <Field label="Cocok Untuk"><Input value={form.cocokUntuk} disabled={save.isPending} onChange={(e) => setForm({ ...form, cocokUntuk: e.target.value })} /></Field>
              <Field label="Catatan"><Textarea value={form.catatan} disabled={save.isPending} onChange={(e) => setForm({ ...form, catatan: e.target.value })} /></Field>
            </div>
            <p className="mt-3 text-xs text-text-muted">Tanda * wajib diisi.</p>
            {localError && (
              <p className="mt-3 rounded-md bg-danger-soft px-4 py-2 text-[13px] font-semibold text-danger-text" role="alert">
                {localError}
              </p>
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

function DeletePortalConfirm({ portal, onClose }: { portal: Portal; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const del = useMutation({
    mutationFn: () => api.delete(`/api/portals/${portal.id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["portals"] });
      toast(`Portal ${portal.namaPortal} dihapus.`);
      onClose();
    },
  });
  const dialogRef = useDialog<HTMLDivElement>(() => { if (!del.isPending) onClose(); });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="alertdialog" aria-modal="true" aria-labelledby="portal-delete-title">
      <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 cursor-pointer bg-text-primary/45" onClick={onClose} tabIndex={-1} aria-hidden="true" />
      <motion.div ref={dialogRef} tabIndex={-1} variants={popVariants} initial="hidden" animate="show" exit="exit" className="relative w-full max-w-md">
      <Card>
        <h2 id="portal-delete-title" className="text-xl font-extrabold">Hapus Portal</h2>
        <p className="mt-3 text-[15px] text-text-secondary">
          Yakin ingin menghapus <span className="font-semibold text-text-primary">{portal.namaPortal}</span>?
        </p>
        <p className="mt-1 text-[13px] text-text-muted">
          Lamaran yang terhubung dengan portal ini tidak ikut terhapus, hanya kolom portal-nya yang dikosongkan.
        </p>
        {del.isError && (
          <p className="mt-3 rounded-md bg-danger-soft px-4 py-2 text-[13px] font-semibold text-danger-text" role="alert">
            {(del.error as Error).message}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-3">
          <Button variant="ghost" size="sm" data-autofocus onClick={onClose} disabled={del.isPending}>Batal</Button>
          <Button variant="danger" size="sm" loading={del.isPending} onClick={() => del.mutate()}>Hapus</Button>
        </div>
      </Card>
      </motion.div>
    </div>
  );
}

function EmptyPortal({ hasFilter, onReset, onCreate }: { hasFilter: boolean; onReset: () => void; onCreate: () => void }) {
  return (
    <Card className="flex flex-col items-center gap-2 py-14 text-center">
      <Globe size={28} className="text-text-muted" aria-hidden />
      <p className="text-[15px] font-bold">
        {hasFilter ? "Tidak ada portal yang cocok dengan filter" : "Belum ada portal"}
      </p>
      <p className="max-w-md text-[13px] text-text-secondary">
        {hasFilter
          ? "Coba ubah tipe atau fokus, atau reset filter untuk melihat semua portal."
          : "Daftarkan portal lowongan pertamamu agar mudah dibuka lagi nanti."}
      </p>
      {hasFilter ? (
        <Button variant="ghost" size="sm" className="mt-2" onClick={onReset}>
          Reset Filter
        </Button>
      ) : (
        <Button size="sm" className="mt-2" onClick={onCreate}>
          <Plus size={15} aria-hidden /> Tambah Portal
        </Button>
      )}
    </Card>
  );
}
