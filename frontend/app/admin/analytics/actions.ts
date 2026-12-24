"use server";

import {
  fetchAnalyticsEvents,
  fetchAnalyticsLeads,
  fetchAnalyticsSummary,
  type AnalyticsFilter,
} from "@/lib/admin-api";
import { isApiError } from "@/lib/api-client";
import { type ActionResult } from "@/lib/action-result";
import type { AnalyticsEvent, AnalyticsSummary, PaginatedResponse } from "@/lib/types/admin";

export type AnalyticsData = {
  summary: AnalyticsSummary;
  events: PaginatedResponse<AnalyticsEvent>;
  leads: PaginatedResponse<AnalyticsEvent>;
};

const FALLBACK_ERROR = "Gagal memuat data analytics.";

export async function fetchAnalyticsAction(
  filter: AnalyticsFilter,
): Promise<ActionResult<AnalyticsData>> {
  try {
    const [summary, events, leads] = await Promise.all([
      fetchAnalyticsSummary(filter),
      fetchAnalyticsEvents({ ...filter, limit: 25, page: 1 }),
      fetchAnalyticsLeads({ ...filter, limit: 25, page: 1 }),
    ]);
    return { success: true, data: { summary, events, leads } };
  } catch (error) {
    if (isApiError(error)) {
      return { success: false, error: error.message || FALLBACK_ERROR };
    }
    return { success: false, error: FALLBACK_ERROR };
  }
}
