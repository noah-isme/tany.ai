import { AnalyticsDashboard } from "@/components/admin/analytics/AnalyticsDashboard";
import { fetchAnalyticsAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  const now = new Date();
  const toDate = now.toISOString().slice(0, 10);
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 6));
  const fromDate = from.toISOString().slice(0, 10);

  let initialData = null;
  let initialError: string | null = null;
  try {
    const result = await fetchAnalyticsAction({ from: fromDate, to: toDate });
    if (result.success) {
      initialData = result.data;
    } else {
      initialError = result.error;
    }
  } catch (error) {
    initialError = error instanceof Error && error.message ? error.message : "Gagal memuat data analytics.";
  }

  return (
    <AnalyticsDashboard
      initialData={initialData}
      initialError={initialError}
      initialFetchedAt={now.toISOString()}
      defaultRange={{ from: fromDate, to: toDate }}
      fetchAnalytics={fetchAnalyticsAction}
    />
  );
}
