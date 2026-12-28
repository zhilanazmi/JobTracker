import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, ExternalLink, Pencil, X, Search } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { Button, Card, Input, Select, Textarea, Field, useToast } from "@/components/ui";
import { useDialog } from "@/hooks/useDialog";
import { popVariants } from "@/lib/motion";
import { api, ApiError } from "@/lib/api";
import { safeHttpUrl } from "@/lib/url";

/**
 * CRUD table generik untuk resource simple: daftar + pencarian + form modal
 * + hapus dengan konfirmasi. Dipakai Dokumen, Kontak, Upskill, Gaji, Offer.
 * State loading, error, kosong, dan pencarian tanpa hasil dibedakan;
 * simpan/hapus memberi toast; modal mengelola fokus lewat useDialog.
 */

interface Paginated<T> {
  items: T[];
  pagination: { page: number; take: number; total: number };
}

export interface ColumnDef<T> {
  key: string;
  label: string;
  render?: (row: T) => ReactNode;
  className?: string;
}

export interface FormFieldDef {
  name: string;
  label: string;
  type: "text" | "date" | "number" | "textarea" | "select" | "url";
  options?: string[];
  placeholder?: string;
  required?: boolean;
  min?: number;
  max?: number;
  step?: string;
  hint?: string;
}

interface CrudTableProps<T extends { id: string }> {
  resource: string;
  queryKey: string;
  columns: ColumnDef<T>[];
  formFields: FormFieldDef[];
  emptyTitle: string;
  emptyDesc: string;
  searchPlaceholder: string;
  extraQuery?: string;
  initialForm?: Record<string, string>;
  /** Nama baris untuk aria-label edit/hapus dan konfirmasi hapus. */
  rowLabel?: (row: T) => string;
  /** Validasi lintas-field; kembalikan pesan error atau null. */
  validate?: (form: Record<string, string>) => string | null;
  addLabel?: string;
}

function defaultRowLabel(row: Record<string, unknown>): string {
  const value =
    row.namaDokumen ?? row.nama ?? row.skill ?? row.role ?? row.perusahaan ?? row.pertanyaan;
  return typeof value === "string" && value ? value : "item ini";
}

export function CrudTable<T extends { id: string }>({
  resource, queryKey, columns, formFields, emptyTitle, emptyDesc, searchPlaceholder,
  extraQuery = "", initialForm = {}, rowLabel, validate, addLabel = "Tambah",
}: CrudTableProps<T>) {
  const [qInput, setQInput] = useState("");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<T | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<T | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onSearch = (value: string) => {
    setQInput(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setQ(value.trim()), 300);
  };
  useEffect(() => () => { if (debounceRef.current) clearTimeout(debounceRef.current); }, []);

  const qs = `q=${encodeURIComponent(q)}&take=100${extraQuery}`;
  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: [queryKey, q, extraQuery],
    queryFn: () => api.get<Paginated<T>>(`/api/${resource}?${qs}`),
  });

  const items = data?.items ?? [];
  const total = data?.pagination.total ?? items.length;
  const labelOf = (row: T) => rowLabel?.(row) ?? defaultRowLabel(row as Record<string, unknown>);

  return (
    <div className="flex flex-col gap-gap">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text-muted" aria-hidden />
          <Input
            value={qInput}
            onChange={(e) => onSearch(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            type="search"
            className="!w-64 max-w-[calc(100vw-8rem)] rounded-pill pl-10"
          />
        </div>
        <div className="ml-auto">
          <Button size="sm" onClick={() => setCreating(true)}><Plus size={15} aria-hidden /> {addLabel}</Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-2" role="status" aria-busy="true" aria-label="Memuat data">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-14 animate-pulse rounded-md bg-surface shadow-soft-sm" />)}
        </div>
      ) : isError ? (
        <Card className="flex flex-col items-center gap-3 py-12 text-center">
          <p className="text-[15px] font-semibold">Data gagal dimuat</p>
          <p className="max-w-md text-[13px] text-text-muted">
            Ini bukan berarti datamu kosong. Periksa koneksi lalu coba lagi.
          </p>
          <Button size="sm" variant="secondary" loading={isFetching} onClick={() => refetch()}>Coba Lagi</Button>
        </Card>
      ) : items.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 py-12 text-center">
          {q ? (
            <>
              <p className="text-[15px] font-semibold">Tidak ada hasil untuk “{q}”</p>
              <p className="max-w-md text-[13px] text-text-muted">Coba kata kunci lain atau bersihkan pencarian.</p>
              <Button size="sm" variant="secondary" onClick={() => { setQInput(""); setQ(""); }}>
                <X size={15} aria-hidden /> Bersihkan Pencarian
              </Button>
            </>
          ) : (
            <>
              <p className="text-[15px] font-semibold">{emptyTitle}</p>
              <p className="max-w-md text-[13px] text-text-muted">{emptyDesc}</p>
              <Button size="sm" onClick={() => setCreating(true)}><Plus size={15} aria-hidden /> Tambah Sekarang</Button>
            </>
          )}
        </Card>
      ) : (
        <>
          <div className="soft-card overflow-x-auto p-0" aria-busy={isFetching || undefined}>
            <table className="w-full min-w-table-sm border-collapse text-[15px]">
              <caption className="sr-only">{emptyTitle.replace(/^Belum ada /, "Daftar ")}</caption>
              <thead>
                <tr className="bg-surface-sunken text-left text-[13px] font-semibold text-text-secondary">
                  {columns.map((c) => (
                    <th key={c.key} scope="col" className={`px-4 py-3 ${c.className ?? ""}`}>{c.label}</th>
                  ))}
                  <th scope="col" className="sticky right-0 z-10 w-24 bg-surface-sunken px-4 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr key={row.id} className="border-t border-line hover:bg-lime-soft/30">
                    {columns.map((c) => (
                      <td key={c.key} className={`px-4 py-3 ${c.className ?? ""}`} title={c.className?.includes("truncate") ? String((row as Record<string, unknown>)[c.key] ?? "") : undefined}>
                        {c.render ? c.render(row) : String((row as Record<string, unknown>)[c.key] ?? "-")}
                      </td>
                    ))}
                    <td className="sticky right-0 bg-surface px-4 py-3">
                      <div className="flex gap-1">
                        <button onClick={() => setEditing(row)} aria-label={`Edit ${labelOf(row)}`} className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-pill text-text-muted transition-colors hover:bg-accent-soft hover:text-accent-text focus-visible:outline-3 focus-visible:outline-focus">
                          <Pencil size={15} aria-hidden />
                        </button>
                        <button
                          onClick={() => setDeleting(row)}
                          aria-label={`Hapus ${labelOf(row)}`}
                          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-pill text-text-muted transition-colors hover:bg-danger-soft hover:text-danger-text focus-visible:outline-3 focus-visible:outline-danger"
                        >
                          <Trash2 size={15} aria-hidden />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[13px] text-text-muted" aria-live="polite">
            Menampilkan {items.length} dari {total} data.
            {total > items.length && " Persempit dengan pencarian untuk melihat sisanya."}
          </p>
        </>
      )}

      <AnimatePresence>
        {(creating || editing) && (
          <CrudFormModal
            key="crud-form"
            resource={resource}
            queryKey={queryKey}
            fields={formFields}
            validate={validate}
            initial={(editing as unknown as Record<string, unknown>) ?? initialForm}
            onClose={() => { setCreating(false); setEditing(null); }}
          />
        )}
        {deleting && (
          <CrudDeleteConfirm
            key="crud-delete"
            resource={resource}
            queryKey={queryKey}
            target={deleting}
            label={labelOf(deleting)}
            onClose={() => setDeleting(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function CrudDeleteConfirm<T extends { id: string }>({
  resource, queryKey, target, label, onClose,
}: {
  resource: string;
  queryKey: string;
  target: T;
  label: string;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const del = useMutation({
    mutationFn: (id: string) => api.delete(`/api/${resource}/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [queryKey] });
      toast(`“${label}” dihapus.`);
      onClose();
    },
  });
  const dialogRef = useDialog<HTMLDivElement>(() => { if (!del.isPending) onClose(); });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="alertdialog" aria-modal="true" aria-labelledby="crud-delete-title">
      <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 cursor-pointer bg-text-primary/45" onClick={onClose} tabIndex={-1} aria-hidden="true" />
      <motion.div ref={dialogRef} tabIndex={-1} variants={popVariants} initial="hidden" animate="show" exit="exit" className="relative w-full max-w-md">
        <Card>
          <div className="flex items-start justify-between">
            <h2 id="crud-delete-title" className="text-xl font-extrabold">Hapus item?</h2>
            <button onClick={onClose} aria-label="Tutup" className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill text-text-muted transition-colors hover:bg-surface-sunken focus-visible:outline-3 focus-visible:outline-focus">
              <X size={18} aria-hidden />
            </button>
          </div>
          <p className="mt-3 text-[15px] text-text-secondary">
            Yakin ingin menghapus <span className="font-semibold text-text-primary">{label}</span>? Tindakan ini tidak bisa dibatalkan.
          </p>
          {del.isError && (
            <p className="mt-3 rounded-md bg-danger-soft px-4 py-2 text-[13px] font-semibold text-danger-text" role="alert">
              {(del.error as Error).message}
            </p>
          )}
          <div className="mt-5 flex justify-end gap-3">
            <Button variant="ghost" size="sm" data-autofocus onClick={onClose} disabled={del.isPending}>Batal</Button>
            <Button variant="danger" size="sm" loading={del.isPending} onClick={() => del.mutate(target.id)}>Ya, Hapus</Button>
          </div>
        </Card>
      </motion.div>
    </div>
  );
}

function CrudFormModal({
  resource, queryKey, fields, validate, initial, onClose,
}: {
  resource: string;
  queryKey: string;
  fields: FormFieldDef[];
  validate?: (form: Record<string, string>) => string | null;
  initial: Record<string, unknown>;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState<Record<string, string>>(
    Object.fromEntries(fields.map((f) => [f.name, String(initial[f.name] ?? "")])),
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const isEdit = !!initial.id;

  const save = useMutation({
    mutationFn: () => {
      const body = Object.fromEntries(
        Object.entries(form)
          .map(([k, v]) => [k, typeof v === "string" ? v.trim() : v])
          .filter(([, v]) => v !== ""),
      );
      return isEdit
        ? api.patch(`/api/${resource}/${initial.id}`, body)
        : api.post(`/api/${resource}`, body);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [queryKey] });
      toast(isEdit ? "Perubahan tersimpan." : "Data baru tersimpan.");
      onClose();
    },
    onError: (e) => {
      if (e instanceof ApiError && e.fields) {
        const next: Record<string, string> = {};
        for (const [key, messages] of Object.entries(e.fields)) {
          if (messages?.length) next[key] = messages.join(" ");
        }
        setFieldErrors(next);
        if (Object.keys(next).length === 0) setFormError(e.message);
      } else {
        setFormError(e instanceof Error ? e.message : "Gagal menyimpan. Coba lagi.");
      }
    },
  });
  const dialogRef = useDialog<HTMLDivElement>(() => { if (!save.isPending) onClose(); });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (save.isPending) return;
    const next: Record<string, string> = {};
    for (const f of fields) {
      const value = (form[f.name] ?? "").trim();
      if (f.required && !value) next[f.name] = `${f.label} wajib diisi.`;
      else if (value && f.type === "url" && !/^https?:\/\/\S+$/.test(value)) {
        next[f.name] = "Link harus diawali http:// atau https://.";
      } else if (value && f.type === "number") {
        const n = Number(value);
        if (Number.isNaN(n)) next[f.name] = `${f.label} harus berupa angka.`;
        else if (f.min != null && n < f.min) next[f.name] = `${f.label} minimal ${f.min}.`;
        else if (f.max != null && n > f.max) next[f.name] = `${f.label} maksimal ${f.max}.`;
      }
    }
    setFieldErrors(next);
    setFormError(null);
    if (Object.keys(next).length > 0) return;
    const crossError = validate?.(form) ?? null;
    if (crossError) {
      setFormError(crossError);
      return;
    }
    save.mutate();
  };

  const set = (name: string, value: string) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: "" }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="crud-form-title">
      <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 cursor-pointer bg-text-primary/45" onClick={onClose} tabIndex={-1} aria-hidden="true" />
      <motion.div ref={dialogRef} tabIndex={-1} variants={popVariants} initial="hidden" animate="show" exit="exit" className="relative w-full max-w-lg">
        <Card className="max-h-modal overflow-y-auto">
          <div className="flex items-start justify-between">
            <h2 id="crud-form-title" className="text-xl font-extrabold">{isEdit ? "Edit Data" : "Tambah Baru"}</h2>
            <button onClick={onClose} aria-label="Tutup" className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill text-text-muted transition-colors hover:bg-surface-sunken focus-visible:outline-3 focus-visible:outline-focus">
              <X size={18} aria-hidden />
            </button>
          </div>
          <form onSubmit={onSubmit} noValidate>
            <div className="mt-4 flex flex-col gap-3">
              {fields.map((f, i) => (
                <Field key={f.name} label={f.label} required={f.required} hint={f.hint} error={fieldErrors[f.name] || null}>
                  {f.type === "textarea" ? (
                    <Textarea
                      value={form[f.name] ?? ""}
                      placeholder={f.placeholder}
                      required={f.required}
                      disabled={save.isPending}
                      aria-invalid={Boolean(fieldErrors[f.name])}
                      data-autofocus={i === 0 || undefined}
                      onChange={(e) => set(f.name, e.target.value)}
                    />
                  ) : f.type === "select" ? (
                    <Select
                      value={form[f.name] ?? ""}
                      required={f.required}
                      disabled={save.isPending}
                      aria-invalid={Boolean(fieldErrors[f.name])}
                      data-autofocus={i === 0 || undefined}
                      onChange={(e) => set(f.name, e.target.value)}
                    >
                      <option value="" disabled={f.required}>Pilih…</option>
                      {(f.options ?? []).map((o) => <option key={o} value={o}>{o}</option>)}
                    </Select>
                  ) : (
                    <Input
                      type={f.type}
                      inputMode={f.type === "number" ? "decimal" : f.type === "url" ? "url" : undefined}
                      min={f.min}
                      max={f.max}
                      step={f.step}
                      value={form[f.name] ?? ""}
                      placeholder={f.placeholder}
                      required={f.required}
                      disabled={save.isPending}
                      aria-invalid={Boolean(fieldErrors[f.name])}
                      data-autofocus={i === 0 || undefined}
                      onChange={(e) => set(f.name, e.target.value)}
                    />
                  )}
                </Field>
              ))}
            </div>
            {fields.some((f) => f.required) && (
              <p className="mt-3 text-xs text-text-muted">Tanda * wajib diisi.</p>
            )}
            {formError && (
              <p className="mt-3 rounded-md bg-danger-soft px-4 py-2 text-[13px] font-semibold text-danger-text" role="alert">
                {formError}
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

/**
 * Sel link: URL http(s) jadi tautan 44px; teks non-URL (email, nomor WA,
 * nama sumber) ditampilkan apa adanya, bukan disembunyikan. Kosong = "-".
 */
export function LinkCell({ url, label = "Buka" }: { url: string | null; label?: string }) {
  if (!url) return <span className="text-text-muted">-</span>;
  const safeUrl = safeHttpUrl(url);
  if (!safeUrl) {
    const href = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(url) ? `mailto:${url}` : null;
    if (!href) return <span className="text-[13px] text-text-secondary">{url}</span>;
    return (
      <a href={href} className="inline-flex min-h-11 items-center text-[13px] font-semibold text-accent-text hover:underline">
        {url}
      </a>
    );
  }
  return (
    <a
      href={safeUrl}
      target="_blank"
      rel="noreferrer"
      className="inline-flex min-h-11 items-center gap-1 text-[13px] font-semibold text-accent-text hover:underline"
    >
      {label} <ExternalLink size={12} aria-hidden />
    </a>
  );
}
