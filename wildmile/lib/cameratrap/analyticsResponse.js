import { NextResponse } from "next/server";
import {
  ANALYTICS_CACHE_CONTROL,
  getAnalyticsSummary,
} from "lib/cameratrap/analytics";

/**
 * Responds with data derived from the cached analytics summary.
 * `select` picks what the route returns. Failures are never cached, so a
 * database blip is retried on the next request instead of sticking around.
 */
export async function analyticsResponse(select) {
  try {
    const summary = await getAnalyticsSummary();
    return NextResponse.json(select(summary), {
      headers: { "Cache-Control": ANALYTICS_CACHE_CONTROL },
    });
  } catch (error) {
    console.error("Error loading camera trap analytics:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}

/** The `year` query parameter: a four-digit year, or every year. */
export function yearParam(request) {
  const year = new URL(request.url).searchParams.get("year");
  return /^\d{4}$/.test(year || "") ? year : "All";
}
