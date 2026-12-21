import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, AlertCircle, X } from "lucide-react";
import { popVariants } from "@/lib/motion";

/**
 * Toast feedback bersama: konfirmasi simpan/hapus/ganti status tidak lagi
 * senyap atau memakai alert() yang memblokir. Diumumkan lewat aria-live.
 */
type Tone = "success" | "error";
interface ToastItem {
  id: number;
  message: string;
  tone: Tone;
}

const ToastContext = createContext<(message: string, tone?: Tone) => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const push = useCallback((message: string, tone: Tone = "success") => {
    const id = nextId.current++;
    setItems((prev) => [...prev.slice(-2), { id, message, tone }]);
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 4000);
  }, []);

  const dismiss = (id: number) => setItems((prev) => prev.filter((t) => t.id !== id));

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-28 z-[70] flex flex-col items-center gap-2 px-4 lg:bottom-6"
      >
        <AnimatePresence>
          {items.map((t) => (
            <motion.div
              key={t.id}
              variants={popVariants}
              initial="hidden"
              animate="show"
              exit="exit"
              role={t.tone === "error" ? "alert" : "status"}
              className={`soft-card pointer-events-auto flex min-h-11 max-w-md items-center gap-2.5 py-2 pl-4 pr-2 text-sm font-semibold ${
                t.tone === "error" ? "text-danger-text" : "text-text-primary"
              }`}
            >
              {t.tone === "error" ? (
                <AlertCircle size={17} aria-hidden className="shrink-0" />
              ) : (
                <CheckCircle2 size={17} aria-hidden className="shrink-0 text-success-text" />
              )}
              <span className="min-w-0">{t.message}</span>
              <button
                onClick={() => dismiss(t.id)}
                aria-label="Tutup notifikasi"
                className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill text-text-muted hover:bg-surface-sunken focus-visible:outline-3 focus-visible:outline-focus"
              >
                <X size={15} aria-hidden />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
