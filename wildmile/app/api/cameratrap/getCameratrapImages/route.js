import { NextResponse } from "next/server";
import dbConnect from "lib/db/setup";
import CameratrapMedia, {
  MAX_HUMAN_CONFIDENCE,
} from "models/cameratrap/Media";
import Deployment from "models/cameratrap/Deployment";
import DeploymentLocation from "models/cameratrap/DeploymentLocations";
import Observation from "models/cameratrap/Observation";
import User from "models/User";
import { getSession } from "lib/getSession";
import { headers } from "next/headers";

export const maxDuration = 30;

// Fields the gallery may be sorted by.
const SORT_FIELDS = new Set([
  "timestamp",
  "createdAt",
  "reviewCount",
  "favoriteCount",
]);
// Counting every match means reading every matching image, which takes far
// longer than a request may run once the gallery is browsed without a location
// or deployment. Those totals stop here and are reported as "at least".
const TOTAL_CAP = 10000;
// A slow total must never hold back or fail the page of images.
const TOTAL_TIMEOUT_MS = 8000;
// Leave time to answer with a readable error before the platform cuts us off.
const FIND_TIMEOUT_MS = 25000;

const RESPONSE_HEADERS = { "Cache-Control": "no-store", tags: ["media"] };

/**
 * Total number of images matching `query`, or null when it could not be
 * counted in time. `capped` is true when counting stopped at TOTAL_CAP.
 */
async function countImages(query, exact) {
  try {
    const total = await CameratrapMedia.countDocuments(query, {
      maxTimeMS: TOTAL_TIMEOUT_MS,
      ...(exact ? {} : { limit: TOTAL_CAP }),
    });
    return { total, capped: !exact && total >= TOTAL_CAP };
  } catch (error) {
    console.warn("Image total not available:", error.message);
    return { total: null, capped: false };
  }
}

export async function GET(request) {
  await dbConnect();

  const { searchParams } = new URL(request.url);
  const page = parseInt(searchParams.get("page")) || 1;
  const limit = parseInt(searchParams.get("limit")) || 12;
  const skip = (page - 1) * limit;
  // Filters
  const type = searchParams.get("type");
  const consensusStatus = searchParams.get("consensusStatus");
  const species = searchParams.get("species");
  const date = searchParams.get("date");
  const time = searchParams.get("time");
  const deploymentId = searchParams.get("deploymentId");
  const locationId = searchParams.get("locationId");
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");
  const startTime = searchParams.get("startTime");
  const endTime = searchParams.get("endTime");
  const reviewed = searchParams.get("reviewed");
  const favorites = searchParams.get("favorites");
  const reviewedByUser = searchParams.get("reviewedByUser");
  const userFavorite = searchParams.get("userFavorite"); // boolean must also have reviewedByUser present
  const accepted = searchParams.get("accepted"); // boolean
  const needsReview = searchParams.get("needsReview"); // boolean
  // Sorting methods
  const sort = searchParams.get("sort");
  const sortDirection = searchParams.get("sortDirection");
  const currentImageId = searchParams.get("currentImageId");
  // "skip": page of images only. "only": the total only. Otherwise both.
  // The gallery asks for the two separately so images never wait on the total.
  const countMode = searchParams.get("count");

  const session = await getSession({ headers });
  let query = {};
  let sortQuery = {};
  let timeQuery = [];

  query.flagged = { $ne: true };

  // Sorting methods. Without one, images come back in index order.
  if (SORT_FIELDS.has(sort)) {
    sortQuery = { [sort]: sortDirection === "asc" ? 1 : -1 };
  }
  if (deploymentId) {
    query.deploymentId = deploymentId;
  }

  // Only show images the AI screening did not take for a person.
  query["aiResults"] = {
    $elemMatch: { confHuman: { $lte: MAX_HUMAN_CONFIDENCE } },
  };
  // The same condition again, in the form MongoDB needs to see before it will
  // use the gallery indexes (see models/cameratrap/Media.js). It matches
  // exactly the images the line above does, so results do not change.
  query["aiResults.confHuman"] = { $lte: MAX_HUMAN_CONFIDENCE };
  if (type === "animals") {
    query["speciesConsensus"] = {
      $elemMatch: { observationType: "animal" },
    };
  } else if (type === "humans") {
    query["speciesConsensus"] = {
      $elemMatch: { observationType: "human" },
    };
  }

  if (consensusStatus) {
    query.consensusStatus = consensusStatus;
  }
  if (species) {
    // Split the species string into an array if it contains commas
    const speciesArray = Array.isArray(species)
      ? species
      : species.split(",").map((s) => s.trim());

    query["speciesConsensus.scientificName"] = { $in: speciesArray };
  }

  if (favorites === "true") {
    query.favoriteCount = { $gt: 0 };
  }

  if (reviewedByUser && reviewedByUser !== "false") {
    try {
      // Ensure it's a valid ObjectId
      if (session) {
        query.reviewers = session._id;
      }
    } catch (error) {
      console.warn("Invalid reviewedByUser ID:", reviewedByUser);
    }
  }

  if (userFavorite === "true") {
    try {
      if (session) {
        query.favorites = session._id;
      }
    } catch (error) {
      console.warn("Invalid session ID for favorites:", session?._id);
    }
  }

  if (needsReview === "true") {
    query.needsReview = true;
  }

  if (locationId) {
    // Find all deployments with this locationId
    const deployments = await Deployment.find({
      locationId: locationId,
    });
    const deploymentIds = deployments.map((d) => d._id);
    query.deploymentId = { $in: deploymentIds };
  } else if (deploymentId) {
    query.deploymentId = deploymentId;
  }

  if (startDate || endDate || startTime || endTime) {
    let timestampConditions = {};

    if (startDate && !isNaN(new Date(startDate).getTime())) {
      timestampConditions.$gte = new Date(startDate);
    }
    if (endDate && !isNaN(new Date(endDate).getTime())) {
      timestampConditions.$lte = new Date(endDate);
    }

    if (Object.keys(timestampConditions).length > 0) {
      query.timestamp = timestampConditions;
    }

    if (startTime || endTime) {
      if (startTime) {
        const [startHour, startMinute] = startTime.split(":").map(Number);
        timeQuery.push({
          $or: [
            {
              $and: [
                { $eq: [{ $hour: "$timestamp" }, startHour] },
                { $gte: [{ $minute: "$timestamp" }, startMinute] },
              ],
            },
            { $gt: [{ $hour: "$timestamp" }, startHour] },
          ],
        });
      }

      if (endTime) {
        const [endHour, endMinute] = endTime.split(":").map(Number);
        timeQuery.push({
          $or: [
            {
              $and: [
                { $eq: [{ $hour: "$timestamp" }, endHour] },
                { $lte: [{ $minute: "$timestamp" }, endMinute] },
              ],
            },
            { $lt: [{ $hour: "$timestamp" }, endHour] },
          ],
        });
      }
    }
  }

  if (timeQuery.length > 0) {
    query.$expr = { $and: timeQuery };
  }

  if (reviewed === "true") {
    query.reviewCount = { $gt: 0 };
  }

  // A location or deployment holds few enough images to count exactly.
  const exactTotal = Boolean(locationId || deploymentId);

  if (countMode === "only") {
    const { total, capped } = await countImages(query, exactTotal);
    return NextResponse.json(
      {
        totalImages: total,
        totalPages: total === null ? null : Math.ceil(total / limit),
        totalIsCapped: capped,
      },
      { headers: RESPONSE_HEADERS },
    );
  }

  try {
    // Run the paginated find and count in parallel.
    // .lean() skips Mongoose document hydration for faster serialization.
    // Populates are kept but use .lean() to reduce overhead.
    // One image more than the page holds tells us whether a next page exists.
    const [found, counted] = await Promise.all([
      CameratrapMedia.find(query)
        .populate({
          path: "deploymentId",
          model: Deployment,
          select: "locationId cameraId deploymentStart deploymentEnd",
          populate: {
            path: "locationId",
            model: DeploymentLocation,
            select: "name latitude longitude",
          },
        })
        .populate({
          path: "observations",
          model: Observation,
          select:
            "observationType scientificName count creator createdAt commonName",
          populate: {
            path: "creator",
            model: User,
            select: "profile.name email",
          },
        })
        .populate({
          path: "reviewers",
          model: User,
          select: "profile.name email",
        })
        .sort(sortQuery)
        .skip(skip)
        .limit(limit + 1)
        .maxTimeMS(FIND_TIMEOUT_MS)
        .lean(),
      countMode === "skip" ? null : countImages(query, exactTotal),
    ]);

    const hasMore = found.length > limit;
    const images = hasMore ? found.slice(0, limit) : found;

    let totalImages = null;
    let totalPages = null;
    let totalIsCapped = false;
    if (counted) {
      if (counted.total === null) {
        // No total in time: report what this page proves exists.
        totalImages = skip + images.length + (hasMore ? 1 : 0);
        totalIsCapped = hasMore;
      } else {
        totalImages = counted.total;
        totalIsCapped = counted.capped;
      }
      totalPages = Math.ceil(totalImages / limit);
    }

    return NextResponse.json(
      { images, totalImages, page, totalPages, hasMore, totalIsCapped },
      { headers: RESPONSE_HEADERS },
    );
  } catch (error) {
    console.error("Error fetching deployment images:", error);
    return NextResponse.json(
      { message: "Error fetching images", error: error.message },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
