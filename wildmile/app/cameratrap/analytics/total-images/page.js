"use client";
import { ScrollArea } from "@mantine/core";
import { CompositeChart } from "@mantine/charts";
import AnalyticsChartCard from "components/analytics/AnalyticsChartCard";
import AnalyticsStats from "components/analytics/AnalyticsStats";
import { totalImagesRows } from "lib/cameratrap/analyticsCharts";

const thousands = (value) =>
  value >= 1000 ? `${(value / 1000).toFixed(0)} K` : value.toString();

export default function TotalImagesPage() {
  return (
    <>
      <AnalyticsStats page="total-images" />
      <AnalyticsChartCard title="Total Images with Observations">
        {(summary) => {
          const data = totalImagesRows(summary.months);
          return (
            <ScrollArea w="100%" type="auto" scrollbars="x">
              <CompositeChart
                h={400}
                data={data}
                dataKey="month"
                valueFormatter={(value) => value.toLocaleString()}
                series={[
                  { name: "Total Images", color: "orange.6", type: "area" },
                  {
                    name: "Images with Observations",
                    color: "green.6",
                    type: "area",
                  },
                  { name: "Validated Images", color: "blue.6", type: "area" },
                ]}
                yAxisLabel="Cumulative Count"
                xAxisLabel="Months"
                legendProps={{
                  verticalAlign: "top",
                  align: "right",
                  itemSorter: null, // keep the order of the series
                }}
                withLegend
                yAxisProps={{ tickFormatter: thousands }}
                xAxisProps={{
                  // Label every other month so the axis stays readable
                  tickFormatter: (value, index) =>
                    index % 2 === 0 ? value : "",
                }}
                referenceLines={data
                  // A dashed line at the start of each year
                  .filter((row) => row.month.startsWith("1/"))
                  .map((row) => ({
                    x: row.month,
                    color: "blue.2",
                    strokeDasharray: "5 5",
                  }))}
              />
            </ScrollArea>
          );
        }}
      </AnalyticsChartCard>
    </>
  );
}
