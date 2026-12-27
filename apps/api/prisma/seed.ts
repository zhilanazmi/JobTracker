import { root } from "../src/db.js";
import { DEFAULT_PRIORITIES, DEFAULT_STATUSES } from "@jam/shared";
import { todayWIB, addDays } from "@jam/shared";

const DAY = 86_400_000;

function dateN(n: number, base = todayWIB()): Date {
  return new Date(`${addDays(base, n)}T00:00:00Z`);
}
function dateTimeN(n: number, base = new Date()): Date {
  return new Date(base.getTime() + n * DAY);
}

export async function seedOptionLists(userId: bigint): Promise<void> {
  await root.optionList.createMany({
    data: [
      ...DEFAULT_STATUSES.map((s) => ({
        userId, tipe: "status_lamaran", label: s.label,
        urutan: s.urutan, warnaToken: s.warnaToken, isTerminal: s.isTerminal,
      })),
      ...DEFAULT_PRIORITIES.map((p) => ({
        userId, tipe: "prioritas", label: p.label,
        urutan: p.urutan, warnaToken: p.warnaToken, isTerminal: false,
      })),
    ],
  });
}

const PORTALS: [string, string, string, string, string, string][] = [
  ["LinkedIn", "Networking + lowongan semua bidang", "Umum/Global", "https://linkedin.com/jobs", "Networking, semua level", "Sumber terbesar; perlu profil kuat"],
];

interface SeedApp {
  perusahaan: string; posisi: string; portal: string;
  tglApply: number; status: string; prioritas: string;
  tipeKerja: string; modeKerja: string; lokasi: string;
  gajiBawah?: string; gajiAtas?: string; gajiTeks?: string;
  deadline?: number; tglInterview?: number; nextAction?: string;
  catatan?: string;
  /** Kapan status berubah menjadi status sekarang (hari lalu). */
  statusChanged: number;
  /** Jalur status yang sudah dilewati (untuk log & funnel). */
  path?: string[];
}

const APPS: SeedApp[] = [
  { perusahaan: "PT Kreatif Digital", posisi: "UI/UX Designer", portal: "LinkedIn",
    tglApply: -12, status: "Interview User", prioritas: "Tinggi",
    tipeKerja: "Full-time", modeKerja: "Hybrid", lokasi: "Jakarta",
    gajiBawah: "8000000", gajiAtas: "11000000",
    deadline: 5, tglInterview: 2, nextAction: "Siapin portfolio walkthrough",
    catatan: "HR responsif, balas < 1 hari.", statusChanged: -4,
    path: ["Applied", "Screening HR", "Tes/Assignment", "Interview User"] },
];

const DOCS: [string, string, string, string | null, number | null, string, string][] = [
  ["CV/Resume ATS-friendly", "CV", "v1", null, -30, "Perlu Update", "1 halaman, sesuaikan keyword per lowongan"],
];

/** Seed user baru: konfigurasi lengkap + 1 data contoh per kategori. */
export async function seedUserData(userId: bigint, withSample = true): Promise<void> {
  await seedOptionLists(userId);

  if (!withSample) return;

  await root.jobPortal.createMany({
    data: PORTALS.map(([namaPortal, fokus, tipe, link, cocokUntuk, catatan]) => ({
      userId, namaPortal, fokus, tipe, link, cocokUntuk, catatan, isSample: true,
    })),
  });

  const portals = await root.jobPortal.findMany({ where: { userId } });
  const portalId = (name: string) => portals.find((p) => p.namaPortal.startsWith(name))?.id ?? null;

  for (const a of APPS) {
    const app = await root.jobApplication.create({
      data: {
        userId,
        tglApply: dateN(a.tglApply),
        perusahaan: a.perusahaan,
        posisi: a.posisi,
        portalId: portalId(a.portal),
        tipeKerja: a.tipeKerja,
        modeKerja: a.modeKerja,
        lokasi: a.lokasi,
        estGajiBawah: a.gajiBawah,
        estGajiAtas: a.gajiAtas,
        estGajiTeks: a.gajiTeks,
        status: a.status,
        prioritas: a.prioritas,
        deadline: a.deadline != null ? dateN(a.deadline) : null,
        tglInterview: a.tglInterview != null ? dateN(a.tglInterview) : null,
        nextAction: a.nextAction,
        catatan: a.catatan,
        statusChangedAt: dateTimeN(-a.statusChanged),
        isSample: true,
      } as any,
    });
    // Log pertama: statusLama null (lamaran dibuat), lalu jalur statusnya.
    await root.applicationStatusLog.create({
      data: { jobApplicationId: app.id, statusLama: null, statusBaru: "Wishlist", changedAt: dateTimeN(a.tglApply) },
    });
    const path = a.path ?? [];
    let prev = "Wishlist";
    // sebar log antara tglApply dan statusChanged
    const startAt = a.tglApply + 1;
    const endAt = a.statusChanged;
    const span = Math.max(1, endAt - startAt);
    for (let i = 0; i < path.length; i++) {
      const at = dateTimeN(-Math.min(startAt + Math.round((span * i) / Math.max(1, path.length - 1)), endAt));
      await root.applicationStatusLog.create({
        data: { jobApplicationId: app.id, statusLama: prev, statusBaru: path[i]!, changedAt: at },
      });
      prev = path[i]!;
    }
  }

  await root.document.createMany({
    data: DOCS.map(([namaDokumen, jenis, versi, linkDrive, upd, status, catatan]) => ({
      userId, namaDokumen, jenis, versi, linkDrive,
      updateTerakhir: upd != null ? dateN(upd) : null,
      status, catatan, isSample: true,
    })),
  });

  await root.contact.createMany({
    data: [
      { userId, nama: "Rina", perusahaan: "PT Maju Jaya", posisi: "HR Recruiter",
        hubungan: "Recruiter", kontak: "https://linkedin.com/in/rina",
        kontakTerakhir: dateN(-18), statusFollowUp: "Perlu Follow-up",
        catatan: "Kenal di job fair Kemnaker.", isSample: true },
    ],
  });

  await root.upskill.createMany({
    data: [
      { userId, skill: "Excel/Spreadsheet lanjutan", kategori: "Tools", platform: "YouTube/Coursera",
        linkCourse: "https://coursera.org/excel", prioritas: "Tinggi", status: "Sedang Belajar",
        progress: 40, isSample: true },
    ],
  });

  await root.interviewQuestion.createMany({
    data: [
      { userId, pertanyaan: "Ceritakan tentang diri Anda", kategori: "Umum", untukRole: "Semua",
        starSituation: "Saya fresh grad jurusan SI...", status: "Siap", prioritas: "Tinggi",
        contohKonkret: "Fokus 90 detik: pendidikan, pengalaman organisasi, kenapa fit.", isSample: true },
    ],
  });

  await root.salaryBenchmark.createMany({
    data: [
      { userId, role: "UI/UX Designer", level: "Mid", industri: "Tech/Startup", lokasi: "Jakarta",
        gajiBawah: "9000000", gajiAtas: "15000000", sumber: "LinkedIn Salary", isSample: true },
    ],
  });

  // 1 offer contoh, terhubung ke lamaran contoh di atas.
  const sampleApp = await root.jobApplication.findFirst({
    where: { userId, perusahaan: "PT Kreatif Digital" },
  });
  await root.jobOffer.createMany({
    data: [
      { userId, jobApplicationId: sampleApp?.id ?? null, perusahaan: "PT Kreatif Digital",
        posisi: "UI/UX Designer", gajiPokok: "9500000",
        tunjangan: "BPJS, THR, bonus tahunan", thpEstimasi: "11000000",
        wlb: 4, jenjang: 4, budaya: 4, catatan: "Contoh offer untuk dibandingkan", isSample: true },
    ],
  });
}
