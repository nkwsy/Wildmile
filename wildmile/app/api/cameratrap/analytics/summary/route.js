import { analyticsResponse } from "lib/cameratrap/analyticsResponse";

// Never prerendered at build time: the response is cached at runtime instead.
export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Everything the project analytics pages show, in one cached response.
export async function GET() {
  return analyticsResponse((summary) => summary);
}
