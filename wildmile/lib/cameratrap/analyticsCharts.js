// Turns the analytics summary (lib/cameratrap/analytics.js) into the rows each
// chart needs. Pure functions with no server imports, so the pages can slice
// the summary in the browser (changing the year never needs another request)
// and the API routes can return the same shapes.

export const ALL_YEARS = "All";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

// Images taken before this year are folded into its first month so camera
// clock errors do not stretch the cumulative chart back by decades.
const FIRST_CHART_YEAR = 2024;

const monthLabel = (row) => `${row.month}/${row.year}`;

/** Years that have observation activity, newest first, as strings. */
export function activityYears(months = []) {
  const years = new Set(
    months
      .filter((row) => row.observations > 0)
      .map((row) => String(row.year))
  );
  return [...years].sort().reverse();
}

// All-time view: one row per month that has data. Single-year view: all twelve
// months, with zeros where nothing happened.
function monthlyRows(months, year, hasData, toRow, emptyRow) {
  if (year === ALL_YEARS) {
    return months.filter(hasData).map((row) => ({
      month: monthLabel(row),
      ...toRow(row),
    }));
  }
  const byMonth = new Map(
    months
      .filter((row) => String(row.year) === String(year) && hasData(row))
      .map((row) => [row.month, row])
  );
  return MONTH_NAMES.map((name, index) => {
    const row = byMonth.get(index + 1);
    return { month: name, ...(row ? toRow(row) : emptyRow) };
  });
}

export function observationActivityRows(months = [], year = ALL_YEARS) {
  return monthlyRows(
    months,
    year,
    (row) => row.observations > 0,
    (row) => ({
      Observations: row.observations,
      "Images with observations": row.imagesObserved,
      year: row.year,
      monthNum: row.month,
    }),
    { Observations: 0, "Images with observations": 0 }
  );
}

export function volunteerActivityRows(months = [], year = ALL_YEARS) {
  return monthlyRows(
    months,
    year,
    (row) => row.activeVolunteers > 0,
    (row) => ({
      "Active Volunteers": row.activeVolunteers,
      "New Volunteers": row.newVolunteers,
      "Volunteer Hours": row.volunteerHours,
    }),
    { "Active Volunteers": 0, "New Volunteers": 0, "Volunteer Hours": 0 }
  );
}

/** Cumulative image totals by month, starting at FIRST_CHART_YEAR. */
export function totalImagesRows(months = []) {
  const firstKey = `${FIRST_CHART_YEAR}-01`;
  const byKey = new Map();
  const add = (key, year, month, row) => {
    const entry = byKey.get(key) || {
      year,
      month,
      taken: 0,
      observed: 0,
      validated: 0,
    };
    entry.taken += row.imagesTaken;
    entry.observed += row.imagesFirstObserved;
    entry.validated += row.imagesValidated;
    byKey.set(key, entry);
  };

  months.forEach((row) => {
    if (!row.imagesTaken && !row.imagesFirstObserved && !row.imagesValidated) {
      return;
    }
    if (row.year < FIRST_CHART_YEAR) add(firstKey, FIRST_CHART_YEAR, 1, row);
    else add(row.key, row.year, row.month, row);
  });
  // The chart always starts at the first month, even with nothing before it.
  add(firstKey, FIRST_CHART_YEAR, 1, {
    imagesTaken: 0,
    imagesFirstObserved: 0,
    imagesValidated: 0,
  });

  let taken = 0;
  let observed = 0;
  let validated = 0;
  return [...byKey.keys()].sort().map((key) => {
    const entry = byKey.get(key);
    taken += entry.taken;
    observed += entry.observed;
    validated += entry.validated;
    return {
      month: monthLabel(entry),
      "Total Images": taken,
      "Images with Observations": observed,
      "Validated Images": validated,
    };
  });
}

/**
 * The statistics object the landing page and older callers expect
 * (the shape previously returned by the getStats action).
 */
export function summaryToStats(summary) {
  const { totals } = summary;
  return {
    totalImages: totals.totalImages,
    totalObservations: totals.totalObservations,
    totalImagesWithObservations: totals.totalImagesWithObservations,
    totalValidatedImages: totals.totalValidatedImages,
    totalVolunteers: totals.totalVolunteers,
    totalObservationTime: totals.totalVolunteerHours,
    uniqueMediaIds: totals.totalImagesWithObservations,
    newImages30Days: totals.newImages30Days,
    topCreators: summary.topCreators,
    mostActive7Days: summary.mostActive7Days || {
      id: "",
      name: "No activity",
      count: 0,
    },
    mostBlanks: summary.mostBlanks || { id: "", name: "No blanks", count: 0 },
    generatedAt: summary.generatedAt,
  };
}
