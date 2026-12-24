import { SettingsTheme } from "@/components/admin/SettingsTheme";

export const dynamic = "force-dynamic";

export default function SettingsPage() {
  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Pengaturan</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">Sesuaikan tampilan panel admin.</p>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white/80 p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Preferensi tema</h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Pilih mode gelap atau terang. Perubahan akan diterapkan ke seluruh panel admin.
        </p>
        <div className="mt-4">
          <SettingsTheme />
        </div>
      </section>
    </div>
  );
}
