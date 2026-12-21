import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, BookOpen, Settings, Globe, Briefcase, FileText, Users,
  GraduationCap, MessagesSquare, TrendingUp, Scale, Search, Moon, Sun, Menu, LogOut, X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { Avatar } from "@/components/ui/Avatar";
import { useHotkeys } from "@/hooks/useHotkeys";
import { pageVariants, popVariants, pressable, SPRING_SOFT } from "@/lib/motion";

/**
 * Shell global mengikuti FinFlow: sidebar soft panel dengan active pill
 * yang meluncur antar menu (shared layout), topbar judul + search pill +
 * toggle tema + avatar, dan bottom nav floating di mobile. Semua 11
 * halaman tetap terjangkau: 4 tujuan utama di bottom nav, sisanya lewat
 * drawer menu.
 */

const NAV_SECTIONS = [
  {
    title: "Ringkasan",
    items: [
      { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, chip: "bg-lime-soft" },
      { to: "/panduan", label: "Panduan", icon: BookOpen, chip: "bg-teal-soft" },
    ],
  },
  {
    title: "Lamaran",
    items: [
      { to: "/portal", label: "Portal Job", icon: Globe, chip: "bg-emerald-soft" },
      { to: "/tracker", label: "Job Tracker", icon: Briefcase, chip: "bg-lime-soft" },
      { to: "/dokumen", label: "Dokumen", icon: FileText, chip: "bg-teal-soft" },
      { to: "/kontak", label: "Kontak", icon: Users, chip: "bg-coral-soft" },
    ],
  },
  {
    title: "Pengembangan",
    items: [
      { to: "/upskill", label: "Upskill", icon: GraduationCap, chip: "bg-emerald-soft" },
      { to: "/interview", label: "Interview", icon: MessagesSquare, chip: "bg-lime-soft" },
      { to: "/gaji", label: "Riset Gaji", icon: TrendingUp, chip: "bg-teal-soft" },
      { to: "/offer", label: "Offer", icon: Scale, chip: "bg-coral-soft" },
    ],
  },
  {
    title: "Pengaturan",
    items: [{ to: "/setup", label: "Setup", icon: Settings, chip: "bg-surface-sunken" }],
  },
];

const BOTTOM_NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/tracker", label: "Tracker", icon: Briefcase },
  { to: "/portal", label: "Portal", icon: Globe },
  { to: "/dokumen", label: "Dokumen", icon: FileText },
];

const TITLES: Record<string, { title: string; desc: string }> = {
  "/dashboard": { title: "Dashboard", desc: "Kelola semua lamaran, dokumen, dan kontak dari satu tempat." },
  "/panduan": { title: "Panduan", desc: "Mulai dari sini: 6 langkah setup awal." },
  "/setup": { title: "Setup", desc: "Profil, status kustom, dan data contoh." },
  "/portal": { title: "Portal Job", desc: "Daftar portal rekomendasi untuk hunting." },
  "/tracker": { title: "Job Tracker", desc: "Lacak semua lamaran dalam satu pipeline." },
  "/dokumen": { title: "Dokumen & Drive", desc: "Rapihin berkas sebelum dibutuhkan." },
  "/kontak": { title: "Kontak & Networking", desc: "Networking jangan didiemin." },
  "/upskill": { title: "Upskill", desc: "Skill yang lagi dan harus dipelajari." },
  "/interview": { title: "Bank Persiapan Interview", desc: "STAR story siap tempur." },
  "/interview/latihan": { title: "Mode Latihan Interview", desc: "Latihan jawab dengan timer." },
  "/gaji": { title: "Riset & Benchmark Gaji", desc: "Pahami nilai pasarmu." },
  "/offer": { title: "Perbandingan Offer", desc: "Keputusan berdasarkan angka, bukan perasaan." },
};

function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === "dark");
  const toggle = () => {
    const next = !dark;
    document.documentElement.dataset.theme = next ? "dark" : "light";
    localStorage.setItem("theme", next ? "dark" : "light");
    setDark(next);
  };
  return (
    <motion.button
      onClick={toggle}
      whileTap={pressable.whileTap}
      transition={pressable.transition}
      aria-label={dark ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
      className="soft-button flex h-11 w-11 cursor-pointer items-center justify-center bg-surface text-text-secondary hover:text-accent-text focus-visible:outline-3 focus-visible:outline-focus"
    >
      {dark ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
    </motion.button>
  );
}

/** Menu akun: klik avatar, dropdown dengan logout. */
function AccountMenu() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    qc.clear();
    navigate("/login", { replace: true });
  };
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onDown);
    };
  }, [open]);

  return (
    <div className="relative" ref={rootRef}>
      <motion.button
        onClick={() => setOpen(!open)}
        whileTap={pressable.whileTap}
        transition={pressable.transition}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Menu akun"
        className="flex cursor-pointer rounded-pill focus-visible:outline-3 focus-visible:outline-focus focus-visible:outline-offset-2"
      >
        <Avatar initials="Z" size={44} />
      </motion.button>
      <AnimatePresence>
        {open && (
          <motion.div
            variants={popVariants}
            initial="hidden"
            animate="show"
            exit="exit"
            className="soft-card absolute right-0 top-13 z-50 w-44 origin-top-right rounded-[20px] p-1.5"
            role="menu"
          >
            <button
              onClick={logout}
              role="menuitem"
              className="flex h-11 w-full cursor-pointer items-center gap-2 rounded-pill px-4 text-[14px] font-semibold text-danger-text hover:bg-danger-soft"
            >
              <LogOut size={15} aria-hidden /> Keluar
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function NavSections({ pillId }: { pillId: string }) {
  return (
    <nav className="flex flex-col gap-5" aria-label="Navigasi utama">
      {NAV_SECTIONS.map((section) => (
        <section key={section.title}>
          <p className="mb-2 px-2 text-xs font-bold text-text-muted">{section.title}</p>
          <div className="flex flex-col gap-1.5">
            {section.items.map(({ to, label, icon: Icon, chip }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/dashboard"}
                className={({ isActive }) =>
                  `relative flex min-h-11 items-center gap-3 rounded-[20px] px-3 py-2 text-[15px] font-bold transition-colors focus-visible:outline-3 focus-visible:outline-focus focus-visible:-outline-offset-2 ${
                    isActive ? "text-text-primary" : "text-text-secondary hover:bg-surface hover:text-text-primary"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {/* Shared active background glides between menu items. */}
                    {isActive && (
                      <motion.span
                        aria-hidden="true"
                        layoutId={pillId}
                        transition={SPRING_SOFT}
                        className="absolute inset-0 rounded-[20px] bg-lime-soft shadow-soft-sm"
                      />
                    )}
                    <span
                      className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] border border-line ${
                        isActive ? "bg-lime text-onbright" : `${chip} text-text-primary`
                      }`}
                    >
                      <Icon size={19} aria-hidden />
                    </span>
                    <span className="relative">{label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </section>
      ))}
    </nav>
  );
}

function BrandMark() {
  return (
    <div className="flex items-center gap-3">
      <span className="soft-card flex h-12 w-12 shrink-0 items-center justify-center rounded-[20px] bg-lime text-lg font-extrabold text-onbright">
        J
      </span>
      <span>
        <span className="block text-[17px] font-extrabold leading-tight">Job Application Manager</span>
        <span className="block text-xs font-semibold text-text-muted">Lacak lamaranmu</span>
      </span>
    </div>
  );
}

export function Layout() {
  useHotkeys();
  const { pathname } = useLocation();
  const meta = TITLES[pathname] ?? { title: "Job Application Manager", desc: "" };
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => setNavOpen(false), [pathname]);

  // Escape menutup drawer menu mobile.
  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setNavOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navOpen]);

  return (
    <div className="flex min-h-dvh">
      {/* Sidebar desktop: soft panel melayang di atas canvas, seperti FinFlow. */}
      <aside className="soft-panel sticky top-4 m-4 mr-0 hidden h-[calc(100dvh-2rem)] w-sidebar shrink-0 flex-col gap-6 overflow-y-auto bg-rail p-5 lg:flex">
        <BrandMark />
        <NavSections pillId="sidebar-active-pill" />
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col p-page pb-32 max-lg:p-4 max-lg:pb-32 lg:pb-8">
        {/* Topbar */}
        <header className="flex min-h-18 items-end justify-between gap-4 pb-4">
          <div className="min-w-0">
            <h1 className="text-[30px] font-extrabold leading-tight text-text-primary">{meta.title}</h1>
            <p className="text-[13px] text-text-secondary">{meta.desc}</p>
          </div>
          <div className="flex items-center gap-3 max-md:hidden">
            <div className="relative">
              <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted" aria-hidden />
              <input
                placeholder="Cari…  (tekan /)"
                id="global-search"
                aria-label="Pencarian global"
                className="soft-input h-11 w-70 rounded-pill bg-surface pl-10 pr-4 text-[15px] placeholder:text-text-muted"
              />
            </div>
            <ThemeToggle />
            <AccountMenu />
          </div>
          <motion.button
            className="soft-button flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center bg-surface lg:hidden"
            onClick={() => setNavOpen(true)}
            whileTap={pressable.whileTap}
            transition={pressable.transition}
            aria-label="Buka menu"
          >
            <Menu size={22} aria-hidden />
          </motion.button>
        </header>

        <AnimatePresence mode="wait">
          <motion.main
            key={pathname}
            variants={pageVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="min-w-0 flex-1"
          >
            <Outlet />
          </motion.main>
        </AnimatePresence>
      </div>

      {/* Drawer nav mobile: panel meluncur dari kiri dengan spring. */}
      <AnimatePresence>
        {navOpen && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu navigasi">
            <motion.button
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 cursor-pointer bg-text-primary/45"
              onClick={() => setNavOpen(false)}
              aria-label="Tutup menu"
            />
            <motion.div
              initial={{ x: -320 }}
              animate={{ x: 0, transition: SPRING_SOFT }}
              exit={{ x: -320, transition: { duration: 0.18 } }}
              className="soft-panel relative m-3 flex h-[calc(100dvh-1.5rem)] w-72 max-w-[85vw] flex-col gap-6 overflow-y-auto bg-rail p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <BrandMark />
                <button
                  onClick={() => setNavOpen(false)}
                  aria-label="Tutup menu"
                  className="soft-button flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center bg-surface transition-colors hover:bg-rail-strong focus-visible:outline-3 focus-visible:outline-focus"
                >
                  <X size={18} aria-hidden />
                </button>
              </div>
              <NavSections pillId="drawer-active-pill" />
              <div className="mt-auto flex items-center justify-between">
                <ThemeToggle />
                <AccountMenu />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Bottom nav mobile: floating pill bar, detached from screen edges. */}
      <nav
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(0.875rem,env(safe-area-inset-bottom))] lg:hidden"
        aria-label="Navigasi utama mobile"
      >
        <div className="floating-nav pointer-events-auto mx-auto max-w-md rounded-[2rem]">
          <div className="flex items-stretch justify-between px-2 py-2">
            {BOTTOM_NAV.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/dashboard"}
                className={({ isActive }) =>
                  `relative flex min-h-15 min-w-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-[1.35rem] px-1 py-2 text-xs font-bold transition-colors focus-visible:outline-3 focus-visible:outline-focus ${
                    isActive ? "text-text-primary" : "text-text-muted"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {/* One shared pill slides to the active tab. */}
                    {isActive && (
                      <motion.span
                        aria-hidden="true"
                        layoutId="bottom-nav-active-pill"
                        transition={SPRING_SOFT}
                        className="absolute inset-1 rounded-[1.35rem] bg-lime-soft shadow-soft-sm"
                      />
                    )}
                    <Icon size={21} aria-hidden className="relative" />
                    <span className="relative">{label}</span>
                  </>
                )}
              </NavLink>
            ))}
            <button
              onClick={() => setNavOpen(true)}
              className="relative flex min-h-15 min-w-14 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[1.35rem] px-1 py-2 text-xs font-bold text-text-muted transition-colors focus-visible:outline-3 focus-visible:outline-focus"
              aria-label="Buka menu semua halaman"
            >
              <Menu size={21} aria-hidden />
              Lainnya
            </button>
          </div>
        </div>
      </nav>
    </div>
  );
}
