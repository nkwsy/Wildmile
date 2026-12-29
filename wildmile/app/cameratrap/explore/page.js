"use client";
import { useState, useEffect, useMemo, Suspense } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import {
  Alert,
  Button,
  Container,
  Grid,
  Paper,
  Text,
  Title,
  LoadingOverlay,
  ScrollArea,
} from "@mantine/core";
import { useDebouncedCallback } from "@mantine/hooks";
import { GalleryFilter } from "components/cameratrap/images/GalleryFilter";
import { IdentificationProvider } from "components/cameratrap/ContextCamera";
import { ImageGallery } from "components/cameratrap/images/ImageGallery";
import { DeploymentMapProvider } from "components/cameratrap/deployments/DeploymentMapContext";

const ITEMS_PER_PAGE = 20;

// --- URL <-> Filter Serialization Helpers ---
// These keys are stored as "true"/"false" strings in the URL but
// need to be actual booleans in the filter state.
const BOOLEAN_KEYS = [
  "reviewed",
  "reviewedByUser",
  "userFavorite",
  "favorites",
  "accepted",
  "needsReview",
];

// Date keys need special handling: stored as ISO strings in URL,
// converted to Date objects for the DateInput components.
const DATE_KEYS = ["startDate", "endDate"];

/**
 * Parse URL search params into a filter object that the filter
 * components understand. Handles type coercion for booleans, dates,
 * and comma-separated arrays (species).
 */
function parseFiltersFromParams(searchParams) {
  const filters = {};
  for (const [key, value] of searchParams.entries()) {
    // Skip pagination params — handled separately
    if (key === "page" || key === "limit") continue;

    if (BOOLEAN_KEYS.includes(key)) {
      // "true" -> true, "false" -> false
      filters[key] = value === "true";
    } else if (DATE_KEYS.includes(key)) {
      // ISO string -> Date object for Mantine DateInput
      const parsed = new Date(value);
      filters[key] = isNaN(parsed.getTime()) ? null : parsed;
    } else if (key === "species") {
      // Comma-separated list -> array: "Deer,Raccoon" -> ["Deer","Raccoon"]
      filters[key] = value.split(",").filter(Boolean);
    } else {
      filters[key] = value;
    }
  }
  return filters;
}

/**
 * Convert a filter object + page number into URLSearchParams.
 * Skips null/undefined/empty values so the URL stays clean.
 * Dates are serialized as ISO strings, arrays as comma-separated.
 */
function filtersToParams(filters, page) {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(filters)) {
    // Skip empty/null values to keep URL clean
    if (value === null || value === undefined || value === "") continue;

    if (Array.isArray(value)) {
      // Only include non-empty arrays
      if (value.length > 0) params.set(key, value.join(","));
    } else if (value instanceof Date) {
      // Serialize dates as ISO strings for URL portability
      params.set(key, value.toISOString());
    } else {
      params.set(key, String(value));
    }
  }

  // Only include page in URL when it's not the first page
  if (page > 1) params.set("page", String(page));

  return params;
}

/**
 * Convert a filter object into the query string the images API expects.
 * Two filter objects that ask for the same images give the same string, so it
 * doubles as the key that decides whether anything needs to be fetched again.
 */
function filtersToApiQuery(filters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value === null || value === undefined || value === "") continue;
    if (value instanceof Date) {
      params.set(key, value.toISOString());
    } else if (Array.isArray(value)) {
      if (value.length > 0) params.set(key, value.join(","));
    } else {
      params.set(key, String(value));
    }
  }
  // The filter panel adds its default sort a moment after the page mounts.
  // Applying the same default here keeps that from counting as a change.
  if (!params.has("sort")) {
    params.set("sort", "timestamp");
    params.set("sortDirection", "desc");
  }
  params.sort();
  return params.toString();
}

const IMAGES_API = "/api/cameratrap/getCameratrapImages";

/**
 * Inner component that uses useSearchParams (requires Suspense boundary).
 * Manages the two-way sync between filter state and URL params.
 */
function ExploreContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  // --- Initialize state from URL on first render ---
  // This lets users bookmark/share filtered views and have them restore.
  const initialFilters = parseFiltersFromParams(searchParams);
  const initialPage = parseInt(searchParams.get("page") || "1", 10);

  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(initialPage);
  // Number of pages for the current filters, null until it has been counted.
  const [countedPages, setCountedPages] = useState(null);
  const [currentFilters, setCurrentFilters] = useState(initialFilters);
  // Bumped by "Try again" to repeat the last request.
  const [attempt, setAttempt] = useState(0);

  const filterQuery = useMemo(
    () => filtersToApiQuery(currentFilters),
    [currentFilters]
  );

  /**
   * Update the browser URL to reflect the current filter + page state.
   * Uses router.replace (not push) so that each filter tweak doesn't
   * create a new browser history entry — the back button stays usable.
   * Debounced to 500ms so rapid filter changes don't thrash the URL.
   */
  const updateUrl = useDebouncedCallback((filters, pg) => {
    const params = filtersToParams(filters, pg);
    const queryString = params.toString();
    router.replace(`${pathname}${queryString ? `?${queryString}` : ""}`, {
      scroll: false,
    });
  }, 500);

  // Fetch the page of images whenever the filters or the page change.
  // A newer request cancels the one before it, so a slow answer to an
  // earlier request can never replace the images of a later one.
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(false);

    (async () => {
      try {
        const response = await fetch(
          `${IMAGES_API}?${filterQuery}&page=${page}&limit=${ITEMS_PER_PAGE}&count=skip`,
          { signal: controller.signal }
        );
        const data = await response.json().catch(() => null);
        if (!response.ok || !Array.isArray(data?.images)) {
          throw new Error(
            data?.message || `Images request failed (${response.status})`
          );
        }
        setImages(data.images);
        setHasMore(Boolean(data.hasMore));
        setLoading(false);
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error("Error fetching images:", err);
        setImages([]);
        setHasMore(false);
        setError(true);
        setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [filterQuery, page, attempt]);

  // Count the pages separately, once per set of filters. Counting can take
  // much longer than fetching one page, so the images do not wait for it;
  // until it arrives (or if it never does) the pager offers the next page.
  useEffect(() => {
    const controller = new AbortController();
    setCountedPages(null);

    fetch(`${IMAGES_API}?${filterQuery}&limit=${ITEMS_PER_PAGE}&count=only`, {
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (typeof data?.totalPages === "number") {
          setCountedPages(data.totalPages);
        }
      })
      .catch(() => {});

    return () => controller.abort();
  }, [filterQuery, attempt]);

  // Keep the address bar in step with the filters and page.
  useEffect(() => {
    updateUrl(currentFilters, page);
  }, [page, currentFilters]);

  /**
   * Called by GalleryFilter when the user changes any filter.
   * Resets to page 1 (changing filters invalidates the current page)
   * and stores the new filters. The filter panel also calls this once when
   * it mounts; nothing has changed then, so the page from the URL is kept.
   */
  const handleFilterChange = (filters) => {
    if (filtersToApiQuery(filters) !== filterQuery) {
      setPage(1);
    }
    setCurrentFilters(filters);
  };

  // The page-number box reports every keystroke, including an empty box.
  const handlePageChange = (value) => {
    const next = Number(value);
    if (Number.isInteger(next) && next >= 1) setPage(next);
  };

  // The count stops at a ceiling, and may be missing; a further page that is
  // known to exist is always offered.
  const totalPages = Math.max(countedPages ?? 1, page + (hasMore ? 1 : 0));

  return (
    <Container fluid size="xl" py="xl">
      <Title order={1} mb="xl">
        Explore Wildlife
      </Title>
      <Grid>
        <Grid.Col
          span={{ base: 12, md: 6, lg: 5, xl: 3 }}
          style={{ height: "100%" }}
        >
          <ScrollArea style={{ height: "100%" }} offsetScrollbars>
            <Paper p="md" mb="xl">
              {/* Pass initialFilters so the filter controls can
                  hydrate their state from the URL on first render */}
              <GalleryFilter
                onFilterChange={handleFilterChange}
                initialFilters={initialFilters}
              />
            </Paper>
          </ScrollArea>
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 7 }}>
          {error ? (
            <Alert color="red" title="The images could not be loaded">
              <Text size="sm" mb="sm">
                Something went wrong while fetching this page of images.
              </Text>
              <Button
                size="xs"
                variant="light"
                color="red"
                onClick={() => setAttempt((n) => n + 1)}
              >
                Try again
              </Button>
            </Alert>
          ) : (
            <ImageGallery
              images={images}
              totalPages={totalPages}
              imagesPerPage={ITEMS_PER_PAGE}
              page={page}
              loading={loading}
              emptyMessage="No images found"
              onPageChange={handlePageChange}
            />
          )}
        </Grid.Col>
      </Grid>
    </Container>
  );
}

/**
 * Page wrapper with Suspense boundary.
 * useSearchParams() requires a Suspense boundary in Next.js App Router
 * to avoid de-opting the entire page from static rendering.
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingOverlay visible />}>
      <IdentificationProvider>
        <DeploymentMapProvider>
          <ExploreContent />
        </DeploymentMapProvider>
      </IdentificationProvider>
    </Suspense>
  );
}
