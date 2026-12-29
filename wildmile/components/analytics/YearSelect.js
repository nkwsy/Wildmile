"use client";
import { useState } from "react";
import { Select } from "@mantine/core";
import { ALL_YEARS, activityYears } from "lib/cameratrap/analyticsCharts";
import { useAnalyticsSummary } from "./useAnalyticsSummary";

/**
 * Year filter state for the activity charts. Defaults to the current year, or
 * the latest year with activity when the current one has none yet. Changing
 * the year only re-slices the summary already in the browser.
 */
export function useYearFilter() {
  const { summary } = useAnalyticsSummary();
  const [chosen, setChosen] = useState(null);

  const years = activityYears(summary?.months);
  const thisYear = String(new Date().getFullYear());
  const fallback = years.includes(thisYear) ? thisYear : years[0] || thisYear;
  const year = chosen || fallback;
  const options = [
    ALL_YEARS,
    ...[...new Set([...years, year])].filter((y) => y !== ALL_YEARS).sort(),
  ];

  return { year, options, setYear: setChosen };
}

export default function YearSelect({ year, options, setYear }) {
  return (
    <Select
      label="Select Year"
      value={year}
      onChange={(value) => value && setYear(value)}
      data={options}
      allowDeselect={false}
      mb="md"
    />
  );
}
