/**
 * Klien API minimal: fetch + error format konsisten { error: {code,message} }.
 * Cookie auth dikirim otomatis (same-origin via Vite proxy).
 */

export class ApiError extends Error {
  code: string;
  status: number;
  fields?: Record<string, string[]>;

  constructor(status: number, code: string, message: string, fields?: Record<string, string[]>) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

interface RequestOptions {
  /** Jangan redirect ke /login saat 401 (cek sesi di landing, dsb). */
  silent401?: boolean;
}

const PUBLIC_PATHS = ["/", "/login", "/register"];

async function request<T>(path: string, init?: RequestInit, opts: RequestOptions = {}, retried = false): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (res.status === 401) {
    // 401 dari login/register adalah jawaban sah (kredensial salah),
    // bukan sesi kedaluwarsa: teruskan sebagai error agar form bisa
    // menampilkan pesannya, jangan reload halaman.
    const isAuthAttempt = path.startsWith("/api/auth/login") || path.startsWith("/api/auth/register");
    if (!isAuthAttempt && !retried) {
      const refreshed = await fetch("/api/auth/refresh", { method: "POST" });
      if (refreshed.ok) return request<T>(path, init, opts, true);
    }
    if (!isAuthAttempt && !opts.silent401 && !PUBLIC_PATHS.includes(window.location.pathname)) {
      const from = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.href = `/login?from=${from}`;
    }
    // Jatuh ke parsing error di bawah agar pemanggil menerima ApiError.
  }
  if (!res.ok) {
    let code = "ERROR";
    let message = "Terjadi kesalahan. Coba lagi sebentar.";
    let fields: Record<string, string[]> | undefined;
    try {
      const body = await res.json();
      code = body?.error?.code ?? code;
      message = body?.error?.message ?? message;
      fields = body?.error?.fields;
    } catch {
      // bukan JSON, pakai pesan generik berbahasa Indonesia di atas
    }
    throw new ApiError(res.status, code, message, fields);
  }
  return res.json() as Promise<T>;
}

export const api = {
  get: <T>(path: string, opts?: RequestOptions) => request<T>(path, undefined, opts),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "POST", body: body != null ? JSON.stringify(body) : undefined }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "PATCH", body: body != null ? JSON.stringify(body) : undefined }),
  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
};
