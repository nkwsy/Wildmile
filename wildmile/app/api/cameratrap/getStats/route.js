import { analyticsResponse } from "lib/cameratrap/analyticsResponse";
import { summaryToStats } from "lib/cameratrap/analyticsCharts";

// Never prerendered at build time: the response is cached at runtime instead.
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET() {
  return analyticsResponse(summaryToStats);
}
