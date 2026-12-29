import { analyticsResponse, yearParam } from "lib/cameratrap/analyticsResponse";
import { observationActivityRows } from "lib/cameratrap/analyticsCharts";

export const maxDuration = 30;

export async function GET(request) {
  const year = yearParam(request);
  return analyticsResponse((summary) =>
    observationActivityRows(summary.months, year)
  );
}
