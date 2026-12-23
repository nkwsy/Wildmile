"use client";
import { ScrollArea } from "@mantine/core";
import { BarChart } from "@mantine/charts";
import AnalyticsChartCard from "components/analytics/AnalyticsChartCard";
import AnalyticsStats from "components/analytics/AnalyticsStats";
import YearSelect, { useYearFilter } from "components/analytics/YearSelect";
import {
  ALL_YEARS,
  observationActivityRows,
} from "lib/cameratrap/analyticsCharts";

export default function ObservationActivityPage() {
  const yearFilter = useYearFilter();
  const { year } = yearFilter;

  return (
    <>
      <AnalyticsStats page="observation-activity" />
      <AnalyticsChartCard
        title="Image Observation Activity"
        controls={<YearSelect {...yearFilter} />}
      >
        {(summary) => {
          const data = observationActivityRows(summary.months, year);
          return (
            <ScrollArea w="100%" h="100%" type="auto" scrollbars="x">
              <BarChart
                h={400}
                data={data}
                dataKey="month"
                series={[
                  {
                    name: "Observations",
                    label: "Total Observations",
                    color: "blue.6",
                  },
                  {
                    name: "Images with observations",
                    label: "Images observed",
                    color: "orange.6",
                  },
                ]}
                tickLine="y"
                yAxisLabel="Count"
                xAxisLabel="Months"
                withLegend
                withBarValueLabel
                valueFormatter={(value) => (value === 0 ? "" : value)}
                style={{
                  width: year === ALL_YEARS ? `${data.length * 100}px` : "100%",
                }}
              />
            </ScrollArea>
          );
        }}
      </AnalyticsChartCard>
    </>
  );
}
