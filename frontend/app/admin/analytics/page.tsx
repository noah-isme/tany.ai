import { AnalyticsDashboard } from "@/components/admin/analytics/AnalyticsDashboard";
import {
  fetchAnalyticsEvents,
  fetchAnalyticsLeads,
  fetchAnalyticsSummary,
} from "@/lib/admin-api";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  const now = new Date();
  const toDate = now.toISOString().slice(0, 10);
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 6));
  const fromDate = from.toISOString().slice(0, 10);

  const [summary, events, leads] = await Promise.all([
    fetchAnalyticsSummary({ from: fromDate, to: toDate }),
    fetchAnalyticsEvents({ from: fromDate, to: toDate, limit: 25, page: 1 }),
    fetchAnalyticsLeads({ from: fromDate, to: toDate, limit: 25, page: 1 }),
  ]);

  return (
    <AnalyticsDashboard
      initialSummary={summary}
      initialEvents={events}
      initialLeads={leads}
    defaultRange={{ from: fromDate, to: toDate }}
    />
  );
}
