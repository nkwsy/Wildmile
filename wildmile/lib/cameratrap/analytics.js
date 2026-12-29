// Camera-trap project analytics.
//
// Every number shown on the project analytics pages (and the statistics card
// on the camera-trap landing page) comes from the one summary computed here.
// It is built from a handful of index-covered aggregations, then cached, so a
// page view never has to scan the observation or media collections itself.
//
// Server-only: import this from route handlers, server components and server
// actions. Client components read it through /api/cameratrap/analytics/summary.
import { unstable_cache } from "next/cache";
import dbConnect from "lib/db/setup";
import Observation from "models/cameratrap/Observation";
import CameratrapMedia from "models/cameratrap/Media";
import User from "models/User";

export const ANALYTICS_CACHE_TAG = "cameratrap-analytics";

// How long a computed summary is served before it is refreshed. Refreshes
// happen in the background: the visitor who triggers one still gets the
// previous summary immediately (see MAX_STALE_MS for the limit on that).
export const ANALYTICS_TTL_SECONDS = 600;

// Shared by every route that returns analytics derived from the summary.
// The CDN answers repeat requests without invoking a function, and keeps
// serving the last response while it fetches a newer one. Browsers do not
// keep their own copy (max-age=0), so there is only one cache to reason about.
export const ANALYTICS_CACHE_CONTROL =
  "public, max-age=0, s-maxage=60, stale-while-revalidate=600";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

// Indexes the aggregations below are written against (see the Observation
// model). Hinting them keeps each aggregation an index-only scan.
const BY_CREATOR = { creator: 1, createdAt: 1 };
const BY_MEDIA = { mediaId: 1, scientificName: 1, createdAt: 1 };
const BY_TYPE = { observationType: 1, creator: 1 };

const monthOf = (field) => ({ $dateTrunc: { date: field, unit: "month" } });

async function aggregateWithIndex(Model, pipeline, hint) {
  try {
    return await Model.aggregate(pipeline).option({ hint, allowDiskUse: true });
  } catch (error) {
    // Mongoose builds new indexes in the background the first time a model is
    // used after a deploy. Until the index exists the hint is rejected, so run
    // the same pipeline unhinted: slower, but the numbers are identical.
    console.warn(
      `Analytics: index ${JSON.stringify(hint)} unavailable, running unhinted:`,
      error.message
    );
    return Model.aggregate(pipeline).option({ allowDiskUse: true });
  }
}

// One row per volunteer per month: how many observations they made and how
// long they were active. Active time adds up the gaps between a volunteer's
// consecutive observations within the month, ignoring gaps of an hour or more.
function creatorMonthsPipeline(sevenDaysAgo) {
  return [
    { $sort: BY_CREATOR },
    {
      $group: {
        _id: { creator: "$creator", month: monthOf("$createdAt") },
        observations: { $sum: 1 },
        last7Days: {
          $sum: { $cond: [{ $gte: ["$createdAt", sevenDaysAgo] }, 1, 0] },
        },
        times: { $push: "$createdAt" },
      },
    },
    {
      $project: {
        observations: 1,
        last7Days: 1,
        activeMs: {
          $reduce: {
            input: { $range: [1, { $size: "$times" }] },
            initialValue: 0,
            in: {
              $let: {
                vars: {
                  gap: {
                    $subtract: [
                      { $arrayElemAt: ["$times", "$$this"] },
                      {
                        $arrayElemAt: ["$times", { $subtract: ["$$this", 1] }],
                      },
                    ],
                  },
                },
                in: {
                  $add: [
                    "$$value",
                    { $cond: [{ $lt: ["$$gap", HOUR_MS] }, "$$gap", 0] },
                  ],
                },
              },
            },
          },
        },
      },
    },
  ];
}

// Distinct images that received at least one observation in each month.
const IMAGES_OBSERVED_PIPELINE = [
  { $group: { _id: { month: monthOf("$createdAt"), mediaId: "$mediaId" } } },
  { $group: { _id: "$_id.month", count: { $sum: 1 } } },
];

// Images counted in the month of their first observation.
const IMAGES_FIRST_OBSERVED_PIPELINE = [
  { $group: { _id: "$mediaId", first: { $min: "$createdAt" } } },
  { $group: { _id: monthOf("$first"), count: { $sum: 1 } } },
];

// Validated images: two or more observations agree on what is in the image.
// Each is counted in the month of the earliest agreeing observation.
// Observations without a species (blanks, people, vehicles) agree with each
// other whether the field is null or absent.
const IMAGES_VALIDATED_PIPELINE = [
  {
    $group: {
      _id: {
        mediaId: "$mediaId",
        scientificName: { $ifNull: ["$scientificName", null] },
      },
      observations: { $sum: 1 },
      first: { $min: "$createdAt" },
    },
  },
  { $match: { observations: { $gte: 2 } } },
  { $group: { _id: "$_id.mediaId", first: { $min: "$first" } } },
  { $group: { _id: monthOf("$first"), count: { $sum: 1 } } },
];

// Images by the month the camera took them. Covered by the timestamp index.
const IMAGES_TAKEN_PIPELINE = [
  { $match: { timestamp: { $type: "date" } } },
  { $group: { _id: monthOf("$timestamp"), count: { $sum: 1 } } },
];

const MOST_BLANKS_PIPELINE = [
  { $match: { observationType: "blank" } },
  { $group: { _id: "$creator", count: { $sum: 1 } } },
  { $sort: { count: -1 } },
  { $limit: 1 },
];

const monthKey = (date) =>
  `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;

async function computeAnalyticsSummary() {
  await dbConnect();

  const now = Date.now();
  const sevenDaysAgo = new Date(now - 7 * DAY_MS);
  const thirtyDaysAgo = new Date(now - 30 * DAY_MS);

  const [
    creatorMonths,
    imagesObserved,
    imagesFirstObserved,
    imagesValidated,
    imagesTaken,
    totalImages,
    newImages30Days,
    mostBlanksRows,
  ] = await Promise.all([
    aggregateWithIndex(
      Observation,
      creatorMonthsPipeline(sevenDaysAgo),
      BY_CREATOR
    ),
    aggregateWithIndex(Observation, IMAGES_OBSERVED_PIPELINE, BY_MEDIA),
    aggregateWithIndex(Observation, IMAGES_FIRST_OBSERVED_PIPELINE, BY_MEDIA),
    aggregateWithIndex(Observation, IMAGES_VALIDATED_PIPELINE, BY_MEDIA),
    CameratrapMedia.aggregate(IMAGES_TAKEN_PIPELINE),
    // Collection metadata rather than a scan of every image document.
    CameratrapMedia.estimatedDocumentCount(),
    CameratrapMedia.countDocuments({ createdAt: { $gte: thirtyDaysAgo } }),
    aggregateWithIndex(Observation, MOST_BLANKS_PIPELINE, BY_TYPE),
  ]);

  const months = new Map();
  const monthFor = (date) => {
    const key = monthKey(date);
    if (!months.has(key)) {
      months.set(key, {
        key,
        year: date.getUTCFullYear(),
        month: date.getUTCMonth() + 1,
        observations: 0,
        imagesObserved: 0,
        imagesFirstObserved: 0,
        imagesValidated: 0,
        imagesTaken: 0,
        activeVolunteers: 0,
        newVolunteers: 0,
        volunteerHours: 0,
      });
    }
    return months.get(key);
  };
  const addCounts = (rows, field) => {
    rows.forEach(({ _id, count }) => {
      if (_id) monthFor(_id)[field] += count;
    });
  };

  addCounts(imagesObserved, "imagesObserved");
  addCounts(imagesFirstObserved, "imagesFirstObserved");
  addCounts(imagesValidated, "imagesValidated");
  addCounts(imagesTaken, "imagesTaken");

  const volunteers = new Map();
  let totalActiveMs = 0;
  creatorMonths.forEach(({ _id, observations, last7Days, activeMs }) => {
    if (!_id.month) return;
    const row = monthFor(_id.month);
    row.observations += observations;
    if (!_id.creator) return;

    row.activeVolunteers += 1;
    row.volunteerHours += activeMs / HOUR_MS;
    totalActiveMs += activeMs;

    const id = _id.creator.toString();
    const volunteer = volunteers.get(id) || {
      id,
      count: 0,
      last7Days: 0,
      firstMonth: _id.month,
    };
    volunteer.count += observations;
    volunteer.last7Days += last7Days;
    if (_id.month < volunteer.firstMonth) volunteer.firstMonth = _id.month;
    volunteers.set(id, volunteer);
  });
  volunteers.forEach(({ firstMonth }) => {
    monthFor(firstMonth).newVolunteers += 1;
  });

  const sortedMonths = [...months.values()].sort((a, b) =>
    a.key.localeCompare(b.key)
  );
  const total = (field) =>
    sortedMonths.reduce((sum, row) => sum + row[field], 0);

  const ranked = [...volunteers.values()].sort((a, b) => b.count - a.count);
  const topCreators = ranked.slice(0, 5);
  const mostActive = ranked.reduce(
    (best, v) => (v.last7Days > (best?.last7Days || 0) ? v : best),
    null
  );
  const [mostBlanks] = mostBlanksRows;

  const nameIds = [
    ...topCreators.map((v) => v.id),
    mostActive?.id,
    mostBlanks?._id?.toString(),
  ].filter(Boolean);
  const users = nameIds.length
    ? await User.find({ _id: { $in: nameIds } }, "profile.name").lean()
    : [];
  const names = new Map(users.map((u) => [u._id.toString(), u.profile?.name]));
  const nameOf = (id) => names.get(id) || "Unknown User";

  return {
    generatedAt: new Date(now).toISOString(),
    totals: {
      totalImages,
      totalObservations: total("observations"),
      totalImagesWithObservations: total("imagesFirstObserved"),
      totalValidatedImages: total("imagesValidated"),
      totalVolunteers: volunteers.size,
      totalVolunteerHours: totalActiveMs / HOUR_MS,
      newImages30Days,
    },
    topCreators: topCreators.map(({ id, count }) => ({
      id,
      name: nameOf(id),
      count,
    })),
    mostActive7Days: mostActive
      ? {
          id: mostActive.id,
          name: nameOf(mostActive.id),
          count: mostActive.last7Days,
        }
      : null,
    mostBlanks: mostBlanks?._id
      ? {
          id: mostBlanks._id.toString(),
          name: nameOf(mostBlanks._id.toString()),
          count: mostBlanks.count,
        }
      : null,
    months: sortedMonths.map((row) => ({
      ...row,
      volunteerHours: Number(row.volunteerHours.toFixed(2)),
    })),
  };
}

// Next.js keys a cached function by its compiled source text as well as the
// key below, and this module is compiled separately into several routes, each
// with different minified names. Left alone, every one of them would keep (and
// recompute) its own copy of the summary. Giving the function one fixed
// identity makes them all share a single cache entry.
const summarySource = () => computeAnalyticsSummary();
summarySource.toString = () => "cameratrap-analytics-summary";

const getCachedSummary = unstable_cache(
  summarySource,
  ["cameratrap-analytics-summary"],
  { revalidate: ANALYTICS_TTL_SECONDS, tags: [ANALYTICS_CACHE_TAG] }
);

// A cached summary is refreshed in the background, so after a quiet spell the
// first visitor would otherwise be handed whatever was computed last, however
// old. Past this age the summary is recomputed before responding instead.
const MAX_STALE_MS = HOUR_MS;

async function loadSummary() {
  const summary = await getCachedSummary();
  const age = Date.now() - Date.parse(summary.generatedAt);
  return age > MAX_STALE_MS ? computeAnalyticsSummary() : summary;
}

let pending = null;

/**
 * The analytics summary: normally at most ANALYTICS_TTL_SECONDS old, never
 * more than an hour. Concurrent callers on the same server instance share one
 * lookup, so a page that renders several widgets from it triggers at most one
 * computation.
 */
export function getAnalyticsSummary() {
  if (!pending) {
    pending = loadSummary().finally(() => {
      pending = null;
    });
  }
  return pending;
}
