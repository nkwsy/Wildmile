"use client";
import useSWR from "swr";

const SUMMARY_URL = "/api/cameratrap/analytics/summary";

async function fetchSummary(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Failed to load analytics");
  return response.json();
}

/**
 * The camera-trap analytics summary. Every analytics page and the stat tiles
 * share this one request, so moving between the pages shows data immediately
 * instead of loading again.
 */
export function useAnalyticsSummary() {
  const { data, error, mutate } = useSWR(SUMMARY_URL, fetchSummary, {
    revalidateOnFocus: false,
    dedupingInterval: 60 * 1000,
    errorRetryCount: 2,
  });
  return { summary: data, error, retry: () => mutate() };
}

/** "Dec 23, 2026, 5:04 PM CT" for the summary's generatedAt timestamp. */
export function formatAsOf(generatedAt) {
  const formatted = new Date(generatedAt).toLocaleString("en-US", {
    timeZone: "America/Chicago",
    dateStyle: "medium",
    timeStyle: "short",
  });
  return `${formatted} CT`;
}
