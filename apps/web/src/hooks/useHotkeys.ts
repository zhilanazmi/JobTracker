import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

/**
 * Hotkey global: "/" fokus pencarian, "n" membuka form tambah di halaman
 * aktif (atau form lamaran baru bila halaman tidak punya tombol Tambah).
 * Escape ditangani masing-masing dialog lewat useDialog, bukan di sini,
 * agar modal bertumpuk menutup satu lapis saja.
 * Hotkey diam saat pengguna mengetik, fokus di kontrol interaktif, atau
 * ada dialog terbuka.
 */
export function useHotkeys(): void {
  const navigate = useNavigate();

  useEffect(() => {
    const isBusy = (t: EventTarget | null): boolean => {
      const el = t as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable) return true;
      if (tag === "BUTTON" || tag === "A") return true;
      return Boolean(document.querySelector('[role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"]'));
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isBusy(e.target)) return;

      if (e.key === "/") {
        const search = document.querySelector<HTMLInputElement>(
          "#global-search, input[aria-label='Cari lamaran'], input[type='search']",
        );
        if (search && search.offsetParent !== null) {
          e.preventDefault();
          search.focus();
        }
        return;
      }

      if (e.key === "n") {
        const addBtn = Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find(
          (b) => b.textContent?.trim().startsWith("Tambah") && b.offsetParent !== null,
        );
        e.preventDefault();
        if (addBtn) addBtn.click();
        else navigate("/tracker?add=1");
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);
}
