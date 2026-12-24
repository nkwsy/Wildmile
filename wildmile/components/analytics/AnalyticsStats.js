"use client";
import { Grid, Paper, Skeleton, Text } from "@mantine/core";
import { useAnalyticsSummary } from "./useAnalyticsSummary";

const count = (value) => value.toLocaleString();

const share = (part, whole) =>
  whole > 0
    ? `${count(part)} (${((part / whole) * 100).toFixed(1)}%)`
    : count(part);

const hours = (value) =>
  value.toLocaleString(undefined, { maximumFractionDigits: 1 });

// Which tiles each analytics page shows.
const TILES = {
  "total-images": [
    ["Total Images", (t) => count(t.totalImages)],
    [
      "Total Images with Observations",
      (t) => share(t.totalImagesWithObservations, t.totalImages),
    ],
    [
      "Total Validated Images",
      (t) => share(t.totalValidatedImages, t.totalImages),
    ],
  ],
  "observation-activity": [
    ["Total Observations", (t) => count(t.totalObservations)],
    [
      "Total Images with Observations",
      (t) => share(t.totalImagesWithObservations, t.totalImages),
    ],
  ],
  "volunteer-activity": [
    ["Total Volunteers", (t) => count(t.totalVolunteers)],
    ["Total Volunteer Hours", (t) => hours(t.totalVolunteerHours)],
  ],
  overview: [
    ["Total Images", (t) => count(t.totalImages)],
    [
      "Images with Observations",
      (t) => share(t.totalImagesWithObservations, t.totalImages),
    ],
    ["Validated Images", (t) => share(t.totalValidatedImages, t.totalImages)],
    ["Total Volunteers", (t) => count(t.totalVolunteers)],
  ],
};

function StatTile({ title, value }) {
  return (
    <Paper withBorder p="md" radius="md">
      <Text size="xs" c="dimmed">
        {title}
      </Text>
      {value === undefined ? (
        // Same line height as the value, so nothing shifts when it loads.
        <Skeleton height={18} width="55%" my={5} />
      ) : (
        <Text size="lg" fw={500}>
          {value}
        </Text>
      )}
    </Paper>
  );
}

export default function AnalyticsStats({ page = "overview" }) {
  const { summary, error } = useAnalyticsSummary();
  const tiles = TILES[page] || TILES.overview;
  const span = tiles.length === 3 ? 3 : 4;

  const valueOf = (format) => {
    if (summary) return format(summary.totals);
    return error ? "\u2014" : undefined;
  };

  return (
    <Grid>
      {tiles.map(([title, format]) => (
        <Grid.Col key={title} span={{ base: 12, sm: span }}>
          <StatTile title={title} value={valueOf(format)} />
        </Grid.Col>
      ))}
    </Grid>
  );
}
