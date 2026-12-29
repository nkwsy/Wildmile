import { NextResponse } from "next/server";

// Wildlife analytics are the same for every visitor and change slowly, so the
// CDN keeps each response (one per combination of filters) for five minutes.
// For the following hour it still answers immediately with that copy while it
// fetches a newer one, so only a visitor arriving after a long quiet spell
// waits for the queries. Only use this for successful responses; errors must
// not be cached.
const CACHE_CONTROL =
  "public, max-age=0, s-maxage=300, stale-while-revalidate=3600";

export default function cachedJson(data) {
  return NextResponse.json(data, {
    headers: { "Cache-Control": CACHE_CONTROL },
  });
}
