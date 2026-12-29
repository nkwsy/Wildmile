"use client";
import { ScrollArea } from "@mantine/core";
import { BarChart } from "@mantine/charts";
import AnalyticsChartCard from "components/analytics/AnalyticsChartCard";
import AnalyticsStats from "components/analytics/AnalyticsStats";
import YearSelect, { useYearFilter } from "components/analytics/YearSelect";
import { volunteerActivityRows } from "lib/cameratrap/analyticsCharts";

const hideZero = (value) => (value === 0 ? "" : value);

export default function VolunteerActivityPage() {
  const yearFilter = useYearFilter();

  return (
    <>
      <AnalyticsStats page="volunteer-activity" />
      <AnalyticsChartCard
        title="Volunteer Activity"
        controls={<YearSelect {...yearFilter} />}
        height={832}
      >
        {(summary) => {
          const data = volunteerActivityRows(summary.months, yearFilter.year);
          return (
            <ScrollArea w="100%" h="100%" type="auto" scrollbars="x">
              <BarChart
                h={400}
                data={data}
                dataKey="month"
                series={[
                  { name: "Active Volunteers", color: "blue.6" },
                  { name: "New Volunteers", color: "green.6" },
                ]}
                yAxisLabel="Count"
                withLegend
                withBarValueLabel
                valueFormatter={hideZero}
              />
              <BarChart
                h={400}
                mt="xl"
                data={data}
                dataKey="month"
                series={[{ name: "Volunteer Hours", color: "orange.6" }]}
                yAxisLabel="Hours"
                withLegend
                withBarValueLabel
                valueFormatter={hideZero}
              />
            </ScrollArea>
          );
        }}
      </AnalyticsChartCard>
    </>
  );
}
