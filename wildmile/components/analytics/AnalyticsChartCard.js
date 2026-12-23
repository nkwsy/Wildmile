"use client";
import {
  Button,
  Center,
  Paper,
  Skeleton,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { formatAsOf, useAnalyticsSummary } from "./useAnalyticsSummary";

/**
 * Frame for one analytics chart: title, data freshness, optional controls,
 * and the chart itself once the summary has loaded. `children` is called with
 * the summary. The placeholder is the same height as the chart, so the page
 * does not jump when the data arrives.
 */
export default function AnalyticsChartCard({
  title,
  controls,
  height = 400,
  children,
}) {
  const { summary, error, retry } = useAnalyticsSummary();

  let body;
  if (summary) {
    body = children(summary);
  } else if (error) {
    body = (
      <Center h={height}>
        <Stack align="center" gap="xs">
          <Text c="red">The analytics could not be loaded.</Text>
          <Button variant="light" onClick={retry}>
            Try again
          </Button>
        </Stack>
      </Center>
    );
  } else {
    body = <Skeleton height={height} radius="sm" />;
  }

  return (
    <Paper shadow="md" p="md">
      <Title order={2}>{title}</Title>
      <Text size="sm" c="dimmed" fs="italic" mb="md">
        {summary ? `Data as of ${formatAsOf(summary.generatedAt)}` : "\u00a0"}
      </Text>
      {controls}
      {body}
    </Paper>
  );
}
