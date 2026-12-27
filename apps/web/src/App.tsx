import { lazy, Suspense } from "react";
import { Routes, Route, Link } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui";

/** Semua halaman di-lazy-load per route agar bundle awal tetap ramping. */
const LandingPage = lazy(() => import("@/pages/LandingPage").then((m) => ({ default: m.LandingPage })));
const DashboardPage = lazy(() => import("@/pages/DashboardPage").then((m) => ({ default: m.DashboardPage })));
const TrackerPage = lazy(() => import("@/pages/TrackerPage").then((m) => ({ default: m.TrackerPage })));
const SetupPage = lazy(() => import("@/pages/SetupPage").then((m) => ({ default: m.SetupPage })));
const PanduanPage = lazy(() => import("@/pages/PanduanPage").then((m) => ({ default: m.PanduanPage })));
const PortalPage = lazy(() => import("@/pages/PortalPage").then((m) => ({ default: m.PortalPage })));
const DocumentsPage = lazy(() => import("@/pages/DocumentsPage").then((m) => ({ default: m.DocumentsPage })));
const ContactsPage = lazy(() => import("@/pages/ContactsPage").then((m) => ({ default: m.ContactsPage })));
const UpskillPage = lazy(() => import("@/pages/UpskillPage").then((m) => ({ default: m.UpskillPage })));
const InterviewPage = lazy(() => import("@/pages/InterviewPage").then((m) => ({ default: m.InterviewPage })));
const InterviewPracticePage = lazy(() => import("@/pages/InterviewPage").then((m) => ({ default: m.InterviewPracticePage })));
const SalaryPage = lazy(() => import("@/pages/SalaryPage").then((m) => ({ default: m.SalaryPage })));
const OffersPage = lazy(() => import("@/pages/OffersPage").then((m) => ({ default: m.OffersPage })));
const AuthPage = lazy(() => import("@/pages/AuthPage").then((m) => ({ default: m.AuthPage })));
const PrivacyPage = lazy(() => import("@/pages/LegalPage").then((m) => ({ default: m.PrivacyPage })));
const TermsPage = lazy(() => import("@/pages/LegalPage").then((m) => ({ default: m.TermsPage })));
// Katalog komponen hanya untuk pengembangan: di build produksi route dan
// chunk-nya dibuang Vite, tidak bisa dibuka pengguna.
const ComponentsPage = import.meta.env.DEV
  ? lazy(() => import("@/pages/dev/ComponentsPage").then((m) => ({ default: m.ComponentsPage })))
  : null;

function RouteFallback() {
  return (
    <div className="flex flex-col gap-gap" role="status" aria-busy="true" aria-label="Memuat halaman">
      <div className="soft-card h-32 animate-pulse" />
      <div className="soft-card h-64 animate-pulse" />
    </div>
  );
}

/** Skeleton halaman publik: terpusat dan berpadding seperti halaman tujuannya. */
function PublicFallback() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col justify-center gap-gap px-5 py-10" role="status" aria-busy="true" aria-label="Memuat halaman">
      <div className="soft-card h-16 animate-pulse" />
      <div className="soft-card h-72 animate-pulse" />
    </div>
  );
}

function NotFoundPage() {
  return (
    <div className="soft-card mx-auto flex max-w-lg flex-col items-center gap-3 px-6 py-14 text-center">
      <p className="text-[13px] font-bold text-accent-text">404</p>
      <h2 className="text-2xl font-extrabold">Halaman tidak ditemukan</h2>
      <p className="max-w-sm text-sm text-text-secondary">
        Alamat yang kamu buka tidak ada. Mungkin tautannya sudah berubah atau ada salah ketik.
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-3">
        <Link to="/dashboard">
          <Button size="sm">Ke Dashboard</Button>
        </Link>
        <Link to="/">
          <Button size="sm" variant="ghost">Ke Beranda</Button>
        </Link>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Suspense fallback={<PublicFallback />}><LandingPage /></Suspense>} />
      <Route path="/login" element={<Suspense fallback={<PublicFallback />}><AuthPage mode="login" /></Suspense>} />
      <Route path="/register" element={<Suspense fallback={<PublicFallback />}><AuthPage mode="register" /></Suspense>} />
      <Route path="/privacy" element={<Suspense fallback={<PublicFallback />}><PrivacyPage /></Suspense>} />
      <Route path="/terms" element={<Suspense fallback={<PublicFallback />}><TermsPage /></Suspense>} />
      <Route element={<Layout />}>
        <Route path="/dashboard" element={<Suspense fallback={<RouteFallback />}><DashboardPage /></Suspense>} />
        <Route path="/panduan" element={<Suspense fallback={<RouteFallback />}><PanduanPage /></Suspense>} />
        <Route path="/setup" element={<Suspense fallback={<RouteFallback />}><SetupPage /></Suspense>} />
        <Route path="/portal" element={<Suspense fallback={<RouteFallback />}><PortalPage /></Suspense>} />
        <Route path="/tracker" element={<Suspense fallback={<RouteFallback />}><TrackerPage /></Suspense>} />
        <Route path="/dokumen" element={<Suspense fallback={<RouteFallback />}><DocumentsPage /></Suspense>} />
        <Route path="/kontak" element={<Suspense fallback={<RouteFallback />}><ContactsPage /></Suspense>} />
        <Route path="/upskill" element={<Suspense fallback={<RouteFallback />}><UpskillPage /></Suspense>} />
        <Route path="/interview" element={<Suspense fallback={<RouteFallback />}><InterviewPage /></Suspense>} />
        <Route path="/interview/latihan" element={<Suspense fallback={<RouteFallback />}><InterviewPracticePage /></Suspense>} />
        <Route path="/gaji" element={<Suspense fallback={<RouteFallback />}><SalaryPage /></Suspense>} />
        <Route path="/offer" element={<Suspense fallback={<RouteFallback />}><OffersPage /></Suspense>} />
        {ComponentsPage && (
          <Route path="/dev/components" element={<Suspense fallback={<RouteFallback />}><ComponentsPage /></Suspense>} />
        )}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
