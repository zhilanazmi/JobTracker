import { useEffect } from "react";
import { BriefcaseBusiness } from "lucide-react";
import { Link } from "react-router-dom";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

/**
 * Halaman publik Kebijakan Privasi dan Ketentuan Layanan.
 * Isinya ditulis mengikuti data yang benar-benar disimpan aplikasi
 * (lihat schema.prisma dan alur auth), bukan template generik.
 * Kedua halaman harus bisa dibuka tanpa login: tautannya dipakai
 * di layar persetujuan Google dan footer halaman depan.
 */

const CONTACT_EMAIL = "zhilannazmi@gmail.com";
const EFFECTIVE_DATE = "28 Desember 2026";
const PRIVACY_UPDATED_DATE = "29 Desember 2026";

type Section = {
  heading: string;
  paragraphs?: string[];
  items?: string[];
};

const privacySections: Section[] = [
  {
    heading: "Siapa yang mengelola layanan ini",
    paragraphs: [
      "Job Application Manager adalah aplikasi pencatat lamaran kerja yang dikelola oleh Zhillan Azmi sebagai pengembang perorangan. Kebijakan ini menjelaskan data apa saja yang disimpan aplikasi, untuk apa data itu dipakai, dan bagaimana kamu bisa meminta data itu diubah atau dihapus.",
    ],
  },
  {
    heading: "Data akun",
    items: [
      "Alamat email dan nama yang kamu pakai saat mendaftar.",
      "Untuk akun email dan password: password tidak pernah disimpan apa adanya. Yang disimpan hanya hasil hash argon2, dan hash itu tidak bisa dibalik menjadi password aslimu.",
      "Untuk akun yang masuk dengan Google: ID akun Google, alamat email yang sudah terverifikasi oleh Google, dan nama dari profil Google kamu. Izin yang diminta hanya openid, email, dan profile. Aplikasi ini tidak meminta akses ke Gmail, Google Drive, atau data Google lain milikmu.",
      "Jika email Google kamu sama dengan email akun password yang sudah ada, kedua cara masuk itu dihubungkan ke satu akun yang sama.",
    ],
  },
  {
    heading: "Data profil yang kamu isi sendiri",
    paragraphs: [
      "Di halaman Setup kamu bisa mengisi target posisi, target industri, preferensi lokasi, ekspektasi gaji, tautan LinkedIn, email kontak, nomor HP, target jumlah lamaran, dan status pencarian kerja. Semua kolom itu opsional kecuali nama, dan isinya sepenuhnya dari kamu.",
    ],
  },
  {
    heading: "Data pencatatan lamaran",
    paragraphs: [
      "Inti aplikasi ini adalah catatan yang kamu buat sendiri, antara lain:",
    ],
    items: [
      "Lamaran kerja: perusahaan, posisi, portal, lokasi, estimasi gaji, status, deadline, jadwal interview, tautan lowongan, dan catatanmu, termasuk riwayat perubahan statusnya.",
      "Portal lowongan, dokumen (nama dokumen dan tautan yang kamu simpan, bukan isi berkasnya), dan kontak beserta catatan tindak lanjutnya.",
      "Rencana belajar (upskill), pertanyaan interview beserta jawaban STAR yang kamu tulis, catatan riset gaji, dan detail offer yang kamu terima.",
    ],
  },
  {
    heading: "Cookie, sesi masuk, dan statistik pengunjung",
    paragraphs: [
      "Setelah masuk, aplikasi memasang dua cookie sesi bersifat httpOnly, artinya tidak bisa dibaca oleh JavaScript di browser. Cookie akses berlaku 15 menit dan cookie penyegar berlaku 30 hari. Di server, token penyegar hanya disimpan dalam bentuk hash SHA-256 dan diganti setiap kali dipakai. Cookie ini hanya untuk menjaga kamu tetap masuk, bukan untuk iklan atau pelacakan.",
      "Untuk statistik pengunjung, aplikasi memakai dua alat: Cloudflare Web Analytics dan Umami yang di-host sendiri di server pengelola. Keduanya mencatat data agregat seperti halaman yang dibuka, sumber kunjungan (situs asal dan tanda kampanye UTM pada tautan, misalnya dari LinkedIn atau Instagram), negara, serta jenis perangkat dan browser. Keduanya tidak memasang cookie, tidak memakai fingerprinting, dan datanya tidak dipakai untuk iklan atau dijual. Data Umami tersimpan di server pengelola sendiri, bukan di pihak ketiga. Statistik ini tidak bisa dipakai untuk mengenali siapa pengunjungnya secara perorangan.",
    ],
  },
  {
    heading: "Untuk apa data dipakai",
    items: [
      "Menjalankan fitur pencatatan lamaran dan menampilkan datamu kembali kepadamu.",
      "Memverifikasi identitas saat kamu masuk, baik dengan password maupun Google.",
      "Menjaga keamanan akun, misalnya membatasi percobaan masuk dan memutus sesi.",
      "Memahami jumlah dan pola kunjungan secara agregat lewat statistik pengunjung, agar pengelola tahu halaman mana yang dipakai.",
    ],
    paragraphs: [
      "Data dari Google hanya dipakai untuk masuk dan menghubungkan akun. Data itu tidak dipakai untuk iklan, tidak dijual, dan tidak dibagikan untuk tujuan lain di luar yang dijelaskan di halaman ini.",
    ],
  },
  {
    heading: "Berbagi data ke pihak lain",
    paragraphs: [
      "Datamu tidak dijual dan tidak dipakai untuk iklan. Data hanya melewati pihak yang memang diperlukan agar layanan berjalan: penyedia server dan database tempat aplikasi ini dihosting, Google saat kamu memilih masuk dengan Google, dan Cloudflare untuk statistik pengunjung agregat seperti dijelaskan di atas; statistik Umami tersimpan di server pengelola sendiri. Tautan eksternal yang kamu simpan sendiri, misalnya tautan lowongan atau dokumen, adalah tanggung jawabmu; membuka tautan itu berarti kamu masuk ke layanan pihak lain dengan kebijakan mereka sendiri.",
    ],
  },
  {
    heading: "Keamanan",
    items: [
      "Password disimpan sebagai hash argon2, bukan teks asli.",
      "Cookie sesi bersifat httpOnly dan token penyegar disimpan sebagai hash yang dirotasi.",
      "Data setiap pengguna terpisah: permintaan data selalu dibatasi ke akun yang sedang masuk, jadi akun lain tidak bisa membaca atau mengubah catatanmu.",
    ],
    paragraphs: [
      "Tidak ada sistem yang bisa menjamin keamanan mutlak. Jika kamu menemukan celah keamanan, laporkan lewat email kontak di bawah.",
    ],
  },
  {
    heading: "Berapa lama data disimpan",
    paragraphs: [
      "Data akun dan catatanmu disimpan selama akunmu aktif. Token penyegar yang sudah kedaluwarsa atau sudah dipakai tidak berlaku lagi. Jika akun dihapus, data yang terhubung ke akun itu ikut terhapus dari database.",
    ],
  },
  {
    heading: "Hak kamu atas datamu",
    paragraphs: [
      "Kamu bisa mengubah sebagian besar datamu langsung di dalam aplikasi. Untuk meminta salinan data, koreksi yang tidak bisa kamu ubah sendiri, atau penghapusan akun beserta seluruh datanya, kirim email ke alamat kontak di bawah dari alamat email akunmu. Saat ini penghapusan akun belum tersedia sebagai tombol mandiri di aplikasi, jadi permintaan lewat email adalah jalurnya. Permintaan akan diproses setelah kepemilikan akun terverifikasi.",
    ],
  },
  {
    heading: "Perubahan kebijakan ini",
    paragraphs: [
      "Jika isi kebijakan ini berubah, tanggal pembaruan di atas ikut berubah. Perubahan yang berdampak besar pada cara data dipakai akan diumumkan di halaman ini sebelum berlaku.",
    ],
  },
  {
    heading: "Kontak",
    paragraphs: [
      `Pertanyaan soal privasi atau permintaan terkait data bisa dikirim ke ${CONTACT_EMAIL}.`,
    ],
  },
];

const termsSections: Section[] = [
  {
    heading: "Tentang layanan ini",
    paragraphs: [
      "Job Application Manager adalah alat bantu pribadi untuk mencatat proses pencarian kerja: lamaran, portal lowongan, dokumen, kontak, persiapan interview, riset gaji, dan offer. Layanan ini dikelola oleh Zhillan Azmi sebagai pengembang perorangan. Dengan membuat akun atau memakai layanan ini, kamu menyetujui ketentuan di halaman ini dan Kebijakan Privasi kami.",
    ],
  },
  {
    heading: "Akun dan keamanan kredensial",
    items: [
      "Satu akun untuk satu orang. Pakai alamat email yang benar-benar kamu kendalikan.",
      "Jaga kerahasiaan passwordmu dan keamanan akun Google yang kamu hubungkan. Aktivitas yang terjadi lewat akunmu dianggap aktivitasmu.",
      "Segera hubungi kami lewat email kontak jika kamu menduga akunmu dipakai orang lain.",
    ],
  },
  {
    heading: "Penggunaan yang wajar",
    paragraphs: ["Kamu setuju untuk tidak:"],
    items: [
      "Mengakses atau mencoba mengakses data pengguna lain.",
      "Mengganggu, membebani, atau mencoba menembus keamanan layanan, termasuk memindai celah tanpa izin.",
      "Memakai layanan untuk aktivitas yang melanggar hukum, penipuan, atau spam.",
      "Mengunggah atau menyimpan konten yang melanggar hak pihak lain.",
    ],
  },
  {
    heading: "Konten milikmu",
    paragraphs: [
      "Catatan yang kamu buat tetap milikmu. Kamu memberi izin terbatas kepada layanan ini untuk menyimpan, mengolah, dan menampilkannya kembali kepadamu, semata-mata agar fitur pencatatan bisa berjalan. Izin itu berakhir saat konten atau akunmu dihapus. Keakuratan isi catatan, termasuk tanggal, angka gaji, dan status lamaran, adalah tanggung jawabmu karena semuanya kamu isi sendiri.",
    ],
  },
  {
    heading: "Tidak ada jaminan hasil",
    paragraphs: [
      "Layanan ini membantu mencatat proses pencarian kerja, bukan menjamin kamu diterima bekerja, mendapat interview, atau memperoleh offer tertentu. Keputusan perekrutan sepenuhnya berada di tangan perusahaan yang kamu lamar. Informasi yang kamu catat dari sumber luar, misalnya estimasi gaji atau tenggat lowongan, bisa saja berubah atau keliru, jadi periksa kembali ke sumbernya sebelum mengambil keputusan penting.",
    ],
  },
  {
    heading: "Ketersediaan layanan",
    paragraphs: [
      "Layanan disediakan apa adanya. Kami berusaha menjaga aplikasi tetap berjalan dan data tetap aman, tetapi tidak menjamin layanan selalu tersedia tanpa gangguan, bebas dari kesalahan, atau cocok untuk kebutuhan tertentu. Fitur bisa berubah, ditambah, atau dihentikan. Simpan salinan catatan pentingmu di tempat lain jika catatan itu tidak boleh hilang.",
    ],
  },
  {
    heading: "Penghentian dan penangguhan akun",
    paragraphs: [
      "Akun yang dipakai untuk penyalahgunaan, misalnya mengganggu pengguna lain atau menyerang keamanan layanan, bisa ditangguhkan atau dihapus. Kamu juga bisa berhenti memakai layanan kapan saja dan meminta penghapusan akun lewat email kontak, seperti dijelaskan di Kebijakan Privasi.",
    ],
  },
  {
    heading: "Batas tanggung jawab",
    paragraphs: [
      "Sejauh diizinkan hukum yang berlaku, pengelola tidak bertanggung jawab atas kerugian tidak langsung yang timbul dari pemakaian atau ketidakmampuan memakai layanan ini, termasuk kehilangan kesempatan kerja atau kehilangan catatan yang kamu simpan. Ketentuan ini tidak membatasi tanggung jawab yang menurut hukum memang tidak boleh dibatasi.",
    ],
  },
  {
    heading: "Hukum yang berlaku",
    paragraphs: [
      "Ketentuan ini diatur oleh hukum Republik Indonesia. Jika ada perselisihan, langkah pertama yang kami harapkan adalah menyelesaikannya lewat komunikasi baik-baik melalui email kontak.",
    ],
  },
  {
    heading: "Perubahan ketentuan",
    paragraphs: [
      "Ketentuan ini bisa diperbarui. Tanggal pembaruan di atas menunjukkan versi terakhir. Terus memakai layanan setelah perubahan berlaku berarti kamu menerima versi terbaru.",
    ],
  },
  {
    heading: "Kontak",
    paragraphs: [
      `Pertanyaan soal ketentuan ini bisa dikirim ke ${CONTACT_EMAIL}.`,
    ],
  },
];

function LegalLayout({
  title,
  intro,
  sections,
  otherLabel,
  otherPath,
  updatedDate = EFFECTIVE_DATE,
}: {
  title: string;
  intro: string;
  sections: Section[];
  otherLabel: string;
  otherPath: string;
  updatedDate?: string;
}) {
  useEffect(() => {
    document.title = `${title} · Job Application Manager`;
  }, [title]);

  return (
    <main className="min-h-dvh overflow-x-clip text-text-primary">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-5 py-5 sm:px-6">
        <Link
          to="/"
          className="flex min-h-11 items-center gap-3 rounded-2xl"
          aria-label="Job Application Manager, beranda"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-lime text-onbright shadow-soft-sm">
            <BriefcaseBusiness size={19} aria-hidden />
          </span>
          <span className="text-[15px] font-extrabold leading-tight">
            Job Application
            <br />
            Manager
          </span>
        </Link>
        <ThemeToggle />
      </header>

      <article className="mx-auto w-full max-w-3xl px-5 pb-16 sm:px-6">
        <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">{title}</h1>
        <p className="mt-3 text-sm font-semibold text-text-muted">
          Berlaku sejak {EFFECTIVE_DATE}. Terakhir diperbarui {updatedDate}.
        </p>
        <p className="mt-5 text-[15px] leading-relaxed text-text-secondary">{intro}</p>

        <div className="soft-panel mt-8 px-5 py-7 sm:px-8 sm:py-9">
          {sections.map((section, index) => (
            <section key={section.heading} className={index === 0 ? "" : "mt-9"}>
              <h2 className="text-lg font-extrabold leading-snug">{section.heading}</h2>
              {section.paragraphs?.map((paragraph) => (
                <p key={paragraph} className="mt-3 text-[15px] leading-relaxed text-text-secondary">
                  {paragraph.split(CONTACT_EMAIL).map((part, partIndex, parts) => (
                    <span key={partIndex}>
                      {part}
                      {partIndex < parts.length - 1 && (
                        <a
                          href={`mailto:${CONTACT_EMAIL}`}
                          className="font-semibold text-accent-text hover:underline"
                        >
                          {CONTACT_EMAIL}
                        </a>
                      )}
                    </span>
                  ))}
                </p>
              ))}
              {section.items && (
                <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-[15px] leading-relaxed text-text-secondary marker:text-accent-text">
                  {section.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>

        <nav
          className="mt-8 flex flex-wrap items-center gap-2 text-sm font-bold"
          aria-label="Navigasi halaman hukum"
        >
          <Link
            to="/"
            className="inline-flex min-h-11 items-center rounded-pill px-4 text-text-secondary hover:bg-surface hover:text-text-primary"
          >
            Kembali ke beranda
          </Link>
          <Link
            to={otherPath}
            className="inline-flex min-h-11 items-center rounded-pill px-4 text-accent-text hover:bg-surface hover:underline"
          >
            {otherLabel}
          </Link>
        </nav>
      </article>
    </main>
  );
}

export function PrivacyPage() {
  return (
    <LegalLayout
      title="Kebijakan Privasi"
      intro="Halaman ini menjelaskan data apa yang disimpan Job Application Manager, kenapa data itu dibutuhkan, dan pilihan yang kamu punya atas datamu. Ditulis sesingkat dan sejelas mungkin, sesuai cara aplikasi ini benar-benar bekerja."
      sections={privacySections}
      otherLabel="Ketentuan Layanan"
      otherPath="/terms"
      updatedDate={PRIVACY_UPDATED_DATE}
    />
  );
}

export function TermsPage() {
  return (
    <LegalLayout
      title="Ketentuan Layanan"
      intro="Ketentuan ini mengatur pemakaian Job Application Manager, alat pencatat lamaran kerja pribadi. Baca bagian akun, konten milikmu, dan batas tanggung jawab, tiga bagian yang paling berdampak buat pengguna."
      sections={termsSections}
      otherLabel="Kebijakan Privasi"
      otherPath="/privacy"
    />
  );
}
