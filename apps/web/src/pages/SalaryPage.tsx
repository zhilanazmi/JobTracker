import { useQuery } from "@tanstack/react-query";
import { TrendingUp } from "lucide-react";
import { Button, Card, CardTitle, StatusBadge } from "@/components/ui";
import { CrudTable, LinkCell, type ColumnDef, type FormFieldDef } from "@/components/CrudTable";
import { api } from "@/lib/api";
import { formatRupiah, formatRupiahShort } from "@/lib/format";
import { medianGaji } from "@jam/shared";

interface Salary {
  id: string;
  role: string;
  level: string | null;
  industri: string | null;
  lokasi: string | null;
  gajiBawah: string | null;
  gajiAtas: string | null;
  sumber: string | null;
  catatan: string | null;
}

interface Profile {
  ekspektasiGajiBawah: string | null;
  ekspektasiGajiAtas: string | null;
}

/**
 * Rentang gaji per role sebagai bar HTML: label selalu terbaca di mobile,
 * tidak bertabrakan, dan tiap bar punya teks rentang yang sama dengan tabel.
 * Garis ekspektasi memakai batas bawah profil, atau batas atas bila hanya
 * itu yang diisi.
 */
function SalaryChart({ items, expectation }: { items: Salary[]; expectation: number | null }) {
  const withData = items.filter((s) => s.gajiBawah && s.gajiAtas);
  if (withData.length === 0) {
    return (
      <Card>
        <CardTitle>Rentang Gaji per Posisi</CardTitle>
        <p className="mt-2 text-sm text-text-secondary">
          Grafik muncul setelah ada data benchmark dengan gaji bawah dan atas. Tambahkan lewat tabel di bawah.
        </p>
      </Card>
    );
  }
  const max = Math.max(...withData.map((s) => Number(s.gajiAtas)), expectation ?? 0) * 1.05;
  const expectationPct = expectation != null ? Math.min(100, (expectation / max) * 100) : null;

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle>Rentang Gaji per Posisi</CardTitle>
        {expectation == null ? (
          <p className="text-[13px] text-text-muted">Isi ekspektasi gaji di Setup untuk garis pembanding.</p>
        ) : (
          <p className="text-[13px] font-semibold text-accent-text">
            Garis putus-putus = ekspektasi kamu ({formatRupiahShort(String(expectation))})
          </p>
        )}
      </div>
      <ul className="mt-5 flex flex-col gap-5" aria-label="Rentang gaji per posisi">
        {withData.map((s) => {
          const lo = (Number(s.gajiBawah) / max) * 100;
          const hi = (Number(s.gajiAtas) / max) * 100;
          return (
            <li key={s.id}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <span className="text-sm font-bold">{s.role}</span>
                <span className="text-tabular text-[13px] font-semibold text-text-secondary">
                  {formatRupiahShort(s.gajiBawah)} sampai {formatRupiahShort(s.gajiAtas)}
                </span>
              </div>
              <div className="relative mt-2 h-5 rounded-pill bg-surface-sunken" aria-hidden>
                <div
                  className="absolute top-0 h-5 rounded-pill bg-emerald-deep"
                  style={{ left: `${lo}%`, width: `${Math.max(hi - lo, 2)}%` }}
                />
                {expectationPct != null && (
                  <div
                    className="absolute -top-1 h-7 border-l-2 border-dashed border-teal-deep"
                    style={{ left: `${expectationPct}%` }}
                  />
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

const columns: ColumnDef<Salary>[] = [
  { key: "role", label: "Posisi", className: "font-semibold" },
  { key: "level", label: "Level", render: (s) => (s.level ? <StatusBadge label={s.level} warnaToken="info" /> : "-") },
  { key: "industri", label: "Industri" },
  { key: "lokasi", label: "Lokasi" },
  { key: "gajiBawah", label: "Gaji Bawah", render: (s) => formatRupiah(s.gajiBawah) },
  { key: "gajiAtas", label: "Gaji Atas", render: (s) => formatRupiah(s.gajiAtas) },
  { key: "median", label: "Median", render: (s) => formatRupiah(medianGaji(s.gajiBawah, s.gajiAtas)) },
  { key: "sumber", label: "Sumber", render: (s) => <LinkCell url={s.sumber} label="Buka sumber" /> },
  { key: "catatan", label: "Catatan", className: "max-w-48 truncate" },
];

const fields: FormFieldDef[] = [
  { name: "role", label: "Posisi", type: "text", required: true },
  { name: "level", label: "Level", type: "select", options: ["Fresh Grad", "Junior", "Mid", "Senior"] },
  { name: "industri", label: "Industri", type: "text" },
  { name: "lokasi", label: "Lokasi", type: "text" },
  { name: "gajiBawah", label: "Gaji Bawah (Rp)", type: "number", min: 0, step: "any" },
  { name: "gajiAtas", label: "Gaji Atas (Rp)", type: "number", min: 0, step: "any" },
  { name: "sumber", label: "Sumber", type: "text", placeholder: "LinkedIn Salary / Glassdoor / tautan…", hint: "Nama sumber atau tautan lengkap." },
  { name: "catatan", label: "Catatan", type: "textarea" },
];

export function SalaryPage() {
  const salaries = useQuery({
    queryKey: ["salaries"],
    queryFn: () => api.get<{ items: Salary[] }>("/api/salaries?take=100"),
  });
  const { data: profile } = useQuery({
    queryKey: ["profile"],
    queryFn: () => api.get<Profile>("/api/profile"),
  });

  const expectation = profile?.ekspektasiGajiBawah
    ? Number(profile.ekspektasiGajiBawah)
    : profile?.ekspektasiGajiAtas
      ? Number(profile.ekspektasiGajiAtas)
      : null;

  return (
    <div className="flex flex-col gap-gap">
      <div className="flex items-center gap-2 text-[13px] text-text-muted">
        <TrendingUp size={15} aria-hidden /> Pahami nilai pasar sebelum negosiasi gaji.
      </div>
      {salaries.isLoading ? (
        <Card className="animate-pulse" aria-busy="true" aria-label="Memuat grafik gaji">
          <div className="h-7 w-56 rounded-md bg-surface-sunken" />
          <div className="mt-5 flex flex-col gap-5">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-10 rounded-md bg-surface-sunken" />
            ))}
          </div>
        </Card>
      ) : salaries.isError ? (
        <Card className="flex flex-col items-start gap-3">
          <CardTitle>Rentang Gaji per Posisi</CardTitle>
          <p className="text-sm text-text-secondary" role="alert">Grafik gagal dimuat. Tabel di bawah tetap bisa dicoba lagi.</p>
          <Button size="sm" variant="secondary" loading={salaries.isFetching} onClick={() => salaries.refetch()}>Coba Lagi</Button>
        </Card>
      ) : (
        <SalaryChart items={salaries.data?.items ?? []} expectation={expectation} />
      )}
      <CrudTable<Salary>
        resource="salaries"
        queryKey="salaries"
        columns={columns}
        formFields={fields}
        validate={(form) => {
          const bawah = form.gajiBawah ? Number(form.gajiBawah) : null;
          const atas = form.gajiAtas ? Number(form.gajiAtas) : null;
          if (bawah != null && atas != null && bawah > atas) {
            return "Gaji bawah tidak boleh lebih besar dari gaji atas.";
          }
          return null;
        }}
        emptyTitle="Belum ada data benchmark"
        emptyDesc="Simpan hasil riset gaji dari LinkedIn, Glassdoor, atau sumber lain di sini."
        searchPlaceholder="Cari posisi…"
      />
    </div>
  );
}
