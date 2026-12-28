import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import App from "./App";
import { ToastProvider } from "@/components/ui/Toast";
import { loadUmami } from "@/lib/umami";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";
import "@fontsource/inter/latin-800.css";
import "./styles/theme.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 15_000, refetchOnWindowFocus: false },
  },
});

/* Tema awal diterapkan inline script di index.html sebelum render pertama,
   jadi tidak ada kilatan terang untuk pengguna mode gelap. */

// Setelah deploy baru, tab lama masih memegang index.html lama dan chunk
// lazy per halaman (mis. Portal Job) bisa 404 karena nama hash-nya berubah.
// Tanpa penanganan, dynamic import gagal dan halaman tidak pernah terbuka
// sampai refresh manual. Muat ulang sekali untuk mengambil index terbaru;
// guard waktu mencegah reload berulang kalau chunk memang rusak.
window.addEventListener("vite:preloadError", (event) => {
  const KEY = "chunk-reload-at";
  const last = Number(sessionStorage.getItem(KEY) ?? 0);
  if (Date.now() - last < 10_000) return;
  sessionStorage.setItem(KEY, String(Date.now()));
  event.preventDefault();
  window.location.reload();
});

loadUmami();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        {/* Reduced motion is honored globally; content is never gated
            behind animation, same rule as FinFlow. */}
        <MotionConfig reducedMotion="user">
          <ToastProvider>
            <App />
          </ToastProvider>
        </MotionConfig>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
