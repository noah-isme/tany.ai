"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";

import type { BackgroundJob, Job, SyncOutcome } from "@/lib/admin-api";
import type { ActionResult } from "@/lib/action-result";
import type { ExternalItem, ExternalSource } from "@/lib/types/admin";

import { Button } from "./ui/button";
import { Switch } from "./ui/switch";

type Status = { type: "success" | "error" | "info"; message: string } | null;

type PollingState = { jobId: string; sourceId: string } | null;

const POLL_INTERVAL_MS = 2000;
const POLL_TIMEOUT_MS = 60_000;

const POLL_TIMEOUT_MESSAGE =
  "Sinkronisasi masih berjalan di latar belakang. Muat ulang halaman ini beberapa saat lagi untuk melihat hasilnya.";
const JOB_GONE_MESSAGE = "Status sinkronisasi tidak tersedia lagi. Muat ulang untuk melihat hasil.";

function formatOutcome(outcome: { message?: string; itemsUpserted?: number }): string {
  const message = outcome.message?.trim() || "Sinkronisasi selesai.";
  if (typeof outcome.itemsUpserted === "number") {
    return `${message} (${outcome.itemsUpserted} item diperbarui)`;
  }
  return message;
}

// Job results come from the backend in English ("sync completed", "no changes"), so build Indonesian copy.
function formatJobSuccess(result: { message?: string; itemsUpserted?: number }): string {
  const count = result.itemsUpserted;
  if (count === 0 || result.message?.trim().toLowerCase() === "no changes") {
    return "Tidak ada perubahan";
  }
  return typeof count === "number"
    ? `Sinkronisasi selesai (${count} item diperbarui)`
    : "Sinkronisasi selesai";
}

const JOB_ERROR_MAX_LENGTH = 160;

function formatJobFailure(error?: string): string {
  const detail = error?.trim();
  if (!detail) return "Sinkronisasi gagal";
  const clipped =
    detail.length > JOB_ERROR_MAX_LENGTH ? `${detail.slice(0, JOB_ERROR_MAX_LENGTH).trimEnd()}…` : detail;
  return `Sinkronisasi gagal: ${clipped}`;
}

function hasJobId(data: BackgroundJob | SyncOutcome): data is BackgroundJob {
  return "jobId" in data && typeof data.jobId === "string" && data.jobId !== "";
}

type ExternalIntegrationViewProps = {
  initialSources: ExternalSource[];
  initialItems: ExternalItem[];
  syncSource: (id: string) => Promise<ActionResult<BackgroundJob | SyncOutcome>>;
  getJobStatus: (id: string) => Promise<ActionResult<Job | null>>;
  toggleItem: (params: { id: string; visible: boolean }) => Promise<ActionResult<ExternalItem>>;
};

const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function ExternalIntegrationView({
  initialSources,
  initialItems,
  syncSource,
  getJobStatus,
  toggleItem,
}: ExternalIntegrationViewProps) {
  const router = useRouter();
  const sources = initialSources;
  const [items, setItems] = useState(initialItems);
  const [prevInitialItems, setPrevInitialItems] = useState(initialItems);
  const [status, setStatus] = useState<Status>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [startingSourceId, setStartingSourceId] = useState<string | null>(null);
  const [polling, setPolling] = useState<PollingState>(null);
  const [isPending, startTransition] = useTransition();

  // Resync local items when the server re-renders with fresh data (router.refresh()).
  if (prevInitialItems !== initialItems) {
    setPrevInitialItems(initialItems);
    setItems(initialItems);
  }

  // Latest callbacks for the polling effect, so a new router/action identity never restarts the poll.
  const callbacksRef = useRef({ getJobStatus, refresh: () => router.refresh() });
  useEffect(() => {
    callbacksRef.current = { getJobStatus, refresh: () => router.refresh() };
  });

  const startingRef = useRef(false);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const syncBusy = startingSourceId !== null || polling !== null;
  const firstEnabledSource = useMemo(
    () => sources.find((source) => source.enabled) ?? null,
    [sources],
  );

  useEffect(() => {
    if (!polling) return;
    const { jobId } = polling;
    let cancelled = false;
    let pollTimer: ReturnType<typeof setTimeout> | undefined;

    const finish = (next: Status, refresh: boolean) => {
      if (cancelled) return;
      cancelled = true;
      clearTimeout(pollTimer);
      clearTimeout(capTimer);
      setPolling(null);
      setStatus(next);
      if (refresh) callbacksRef.current.refresh();
    };

    const capTimer = setTimeout(
      () => finish({ type: "info", message: POLL_TIMEOUT_MESSAGE }, false),
      POLL_TIMEOUT_MS,
    );

    const schedule = () => {
      pollTimer = setTimeout(async () => {
        try {
          const result = await callbacksRef.current.getJobStatus(jobId);
          if (cancelled) return;
          if (!result.success) {
            finish({ type: "error", message: result.error }, false);
            return;
          }
          const job = result.data;
          if (job === null) {
            finish({ type: "info", message: JOB_GONE_MESSAGE }, true);
          } else if (job.status === "succeeded") {
            finish({ type: "success", message: formatJobSuccess(job.result ?? {}) }, true);
          } else if (job.status === "failed") {
            finish({ type: "error", message: formatJobFailure(job.error) }, false);
          } else {
            schedule();
          }
        } catch {
          finish({ type: "error", message: "Gagal memeriksa status sinkronisasi." }, false);
        }
      }, POLL_INTERVAL_MS);
    };

    schedule();

    return () => {
      cancelled = true;
      clearTimeout(pollTimer);
      clearTimeout(capTimer);
    };
  }, [polling]);

  const visibleCounts = useMemo(() => {
    const total = items.length;
    const visible = items.filter((item) => item.visible).length;
    return { total, visible };
  }, [items]);

  const handleSync = async (source: ExternalSource) => {
    // The ref closes the window between a click and the re-render that disables the buttons.
    if (syncBusy || startingRef.current) return;
    startingRef.current = true;
    setStartingSourceId(source.id);
    try {
      const result = await syncSource(source.id);
      if (!mountedRef.current) return;
      if (!result.success) {
        setStatus({ type: "error", message: result.error });
      } else if (hasJobId(result.data)) {
        setStatus({ type: "info", message: "Sinkronisasi berjalan…" });
        setPolling({ jobId: result.data.jobId, sourceId: source.id });
      } else {
        // Synchronous path: the backend already finished the sync.
        setStatus({ type: "success", message: formatOutcome(result.data) });
        router.refresh();
      }
    } catch {
      if (mountedRef.current) {
        setStatus({ type: "error", message: "Gagal sinkronisasi sumber." });
      }
    } finally {
      startingRef.current = false;
      if (mountedRef.current) setStartingSourceId(null);
    }
  };

  const activeSyncSourceId = startingSourceId ?? polling?.sourceId ?? null;

  const handleToggleVisibility = (item: ExternalItem, visible: boolean) => {
    setPendingId(item.id);
    startTransition(async () => {
      const result = await toggleItem({ id: item.id, visible });
      if (result.success) {
        setItems((prev) =>
          prev.map((entry) => (entry.id === item.id ? { ...entry, visible: result.data.visible } : entry)),
        );
      } else {
        setStatus({ type: "error", message: result.error });
      }
      setPendingId(null);
    });
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-xl font-semibold text-foreground">Integrasi Konten Eksternal</h1>
        <p className="text-sm text-muted-foreground">
          Sinkronkan proyek dan artikel dari noahis.me agar muncul di jawaban AI secara otomatis.
        </p>
      </div>

      {/* Always mounted so screen readers register the live region before the first message. */}
      <div role="status" aria-live="polite">
        {status ? (
          <p
            className={clsx(
              "rounded-lg border px-4 py-3 text-sm",
              status.type === "success"
                ? "border-emerald-400/70 bg-emerald-500/10 text-emerald-300"
                : status.type === "info"
                  ? "border-border bg-muted/60 text-foreground"
                  : "border-rose-400/70 bg-rose-500/10 text-rose-200",
            )}
          >
            {status.message}
          </p>
        ) : null}
      </div>

      <section className="space-y-4">
        <header className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-foreground">Sumber Terhubung</h2>
            <p className="text-xs text-muted-foreground">
              Daftar sumber yang disinkronkan secara otomatis sesuai jadwal.
            </p>
          </div>
          <span className="text-xs text-muted-foreground">
            {visibleCounts.visible} konten aktif dari {visibleCounts.total} total item.
          </span>
        </header>

        <div className="overflow-x-auto rounded-2xl border border-border bg-card/95 shadow-sm supports-[backdrop-filter]:bg-card/80 supports-[backdrop-filter]:backdrop-blur">
          <table className="min-w-full divide-y divide-border/70 text-sm">
            <thead className="bg-muted/80">
              <tr>
                <th className="px-4 py-3 text-left font-semibold text-muted-foreground">Sumber</th>
                <th className="px-4 py-3 text-left font-semibold text-muted-foreground">Terakhir Sinkron</th>
                <th className="w-40 px-4 py-3 text-right font-semibold text-muted-foreground">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {sources.map((source) => (
                <tr key={source.id} className="bg-card/80">
                  <td className="px-4 py-3 align-top">
                    <div className="font-medium text-foreground">{source.name}</div>
                    <div className="break-all text-xs text-muted-foreground">{source.baseUrl}</div>
                  </td>
                  <td className="px-4 py-3 text-sm text-muted-foreground">
                    {source.lastSyncedAt ? dateFormatter.format(new Date(source.lastSyncedAt)) : "Belum pernah"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      size="sm"
                      onClick={() => handleSync(source)}
                      disabled={syncBusy}
                    >
                      {activeSyncSourceId === source.id ? "Menyinkronkan..." : "Sinkron sekarang"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-4">
        <header>
          <h2 className="text-base font-semibold text-foreground">Konten yang Tersedia</h2>
          <p className="text-xs text-muted-foreground">
            Aktifkan atau sembunyikan konten eksternal tanpa menghapus data aslinya.
          </p>
        </header>

        {items.length === 0 ? (
          <div className="space-y-3 rounded-2xl border border-dashed border-border bg-card/60 px-4 py-8 text-center">
            <p className="text-sm text-foreground">Belum ada konten. Sinkronkan sumber untuk mulai.</p>
            {firstEnabledSource ? (
              <>
                {!firstEnabledSource.lastSyncedAt ? (
                  <p className="text-xs text-muted-foreground">Belum pernah disinkronkan</p>
                ) : null}
                <Button size="sm" onClick={() => handleSync(firstEnabledSource)} disabled={syncBusy}>
                  {activeSyncSourceId === firstEnabledSource.id ? "Menyinkronkan..." : "Sinkron sekarang"}
                </Button>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">Belum ada sumber aktif untuk disinkronkan.</p>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border bg-card/95 shadow-sm supports-[backdrop-filter]:bg-card/80 supports-[backdrop-filter]:backdrop-blur">
            <table className="min-w-full divide-y divide-border/70 text-sm">
              <thead className="bg-muted/80">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold text-muted-foreground">Judul</th>
                  <th className="px-4 py-3 text-left font-semibold text-muted-foreground">Sumber</th>
                  <th className="px-4 py-3 text-left font-semibold text-muted-foreground">Jenis</th>
                  <th className="px-4 py-3 text-left font-semibold text-muted-foreground">Terbit</th>
                  <th className="w-28 px-4 py-3 text-center font-semibold text-muted-foreground">Tayang</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {items.map((item) => (
                  <tr key={item.id} className="bg-card/80">
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">{item.title}</div>
                      {item.summary ? (
                        <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{item.summary}</p>
                      ) : null}
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-block break-all text-xs font-medium text-primary hover:underline"
                      >
                        {item.url}
                      </a>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{item.sourceName}</td>
                    <td className="px-4 py-3 text-xs uppercase text-muted-foreground">{item.kind}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {item.publishedAt ? dateFormatter.format(new Date(item.publishedAt)) : "-"}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Switch
                        checked={item.visible}
                        onChange={(event) => handleToggleVisibility(item, event.target.checked)}
                        disabled={isPending && pendingId === item.id}
                        aria-label={`Atur visibilitas ${item.title}`}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
