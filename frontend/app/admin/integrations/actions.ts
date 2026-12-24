"use server";

import { revalidatePath } from "next/cache";

import {
  fetchJob,
  setExternalItemVisibility,
  syncExternalSource,
  type BackgroundJob,
  type Job,
  type SyncOutcome,
} from "@/lib/admin-api";
import { ApiError, isApiError } from "@/lib/api-client";
import { type ActionResult } from "@/lib/action-result";
import type { ExternalItem } from "@/lib/types/admin";

export async function syncExternalSourceAction(
  id: string,
): Promise<ActionResult<BackgroundJob | SyncOutcome>> {
  try {
    const result = await syncExternalSource(id);
    revalidatePath("/admin/integrations");
    revalidatePath("/admin");
    return { success: true, data: result, message: "Sinkronisasi dijadwalkan." };
  } catch (error) {
    // The job lock is shared with personalization reindex (jobs.ErrActive).
    if (isApiError(error) && error.status === 409) {
      return {
        success: false,
        error: "Sinkronisasi atau reindex lain sedang berjalan. Coba lagi setelah selesai.",
      };
    }
    return normalizeIntegrationError(error, "Gagal sinkronisasi sumber.");
  }
}

// Polled every ~2s, so it must not revalidate. `data: null` means the backend
// answered 404 (jobs live in memory, so the API restarted or the job expired).
export async function getJobStatusAction(id: string): Promise<ActionResult<Job | null>> {
  try {
    const job = await fetchJob(id);
    return { success: true, data: job };
  } catch (error) {
    if (isApiError(error) && error.status === 404) {
      return { success: true, data: null };
    }
    return normalizeIntegrationError(error, "Gagal memeriksa status sinkronisasi.");
  }
}

export async function toggleExternalItemVisibilityAction(params: {
  id: string;
  visible: boolean;
}): Promise<ActionResult<ExternalItem>> {
  try {
    const updated = await setExternalItemVisibility(params.id, params.visible);
    revalidatePath("/admin/integrations");
    return { success: true, data: updated };
  } catch (error) {
    return normalizeIntegrationError(error, "Gagal memperbarui visibilitas konten.");
  }
}

function normalizeIntegrationError(error: unknown, fallback: string): ActionResult<never> {
  if (isApiError(error)) {
    const apiError = error as ApiError;
    return { success: false, error: apiError.message || fallback };
  }
  return { success: false, error: fallback };
}
