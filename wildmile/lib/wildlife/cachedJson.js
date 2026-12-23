import { NextResponse } from "next/server";

// Wildlife analytics are the same for every visitor and change slowly, so the
// CDN keeps each response (one per combination of filters) for five minutes,
// then serves it for up to ten more while it fetches a newer one. Only use
// this for successful responses; errors must not be cached.
const CACHE_CONTROL = "public, s-maxage=300, stale-while-revalidate=600";

export default function cachedJson(data) {
  return NextResponse.json(data, {
    headers: { "Cache-Control": CACHE_CONTROL },
  });
}
