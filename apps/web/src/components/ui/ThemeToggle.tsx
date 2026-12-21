import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { motion } from "framer-motion";
import { pressable } from "@/lib/motion";

/**
 * Toggle tema bersama (shell, landing, auth). Semua instance sinkron lewat
 * MutationObserver pada data-theme, dan theme-color browser ikut berubah.
 */
export function applyTheme(dark: boolean) {
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  localStorage.setItem("theme", dark ? "dark" : "light");
  document
    .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
    .forEach((m) => m.removeAttribute("media"));
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = dark ? "#0b1f17" : "#f4fff7";
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === "dark");

  useEffect(() => {
    const sync = () => setDark(document.documentElement.dataset.theme === "dark");
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  return (
    <motion.button
      onClick={() => applyTheme(!dark)}
      whileTap={pressable.whileTap}
      transition={pressable.transition}
      aria-label={dark ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
      aria-pressed={dark}
      className={`soft-button flex h-11 w-11 cursor-pointer items-center justify-center bg-surface text-text-secondary hover:text-accent-text focus-visible:outline-3 focus-visible:outline-focus ${className}`}
    >
      {dark ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
    </motion.button>
  );
}
