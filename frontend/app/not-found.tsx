import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Halaman tidak ditemukan · tany.ai",
  description: "Halaman yang Anda cari tidak ada atau sudah dipindahkan.",
};

export default function NotFound() {
  return (
    // Always-dark on purpose: matches the other standalone pages (/403, /login), which are not theme-aware.
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-6 py-16 text-slate-100">
      <div className="w-full max-w-md space-y-6 text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-rose-300">404</p>
        <h1 className="text-2xl font-semibold text-white">Halaman tidak ditemukan</h1>
        <p className="text-sm text-slate-300">
          Halaman yang Anda cari tidak ada atau sudah dipindahkan. Periksa kembali alamatnya atau kembali ke beranda.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-md bg-indigo-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400"
          >
            Kembali ke beranda
          </Link>
        </div>
      </div>
    </div>
  );
}
