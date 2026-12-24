import { NextResponse } from "next/server";
import dbConnect from "lib/db/setup";
import CameratrapMedia from "models/cameratrap/Media";
// Import User so Mongoose registers the model — needed for populate().
// The original $lookup bypassed Mongoose and hit the "users" collection
// directly, but populate() resolves through Mongoose's model registry.
import "models/User";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(request) {
  try {
    await dbConnect();

    // Use the randomSeed index for O(log n) random lookup instead of
    // the O(n) $sample-after-$match aggregation.
    const randomFavorite = await CameratrapMedia.findOneRandom({
      favorite: true,
    });

    if (!randomFavorite) {
      return NextResponse.json(
        { message: "No favorite images found" },
        { status: 404 }
      );
    }

    // This route is public, so populate only the display name. Populating
    // whole User documents would send every favoriting user's email, password
    // hash, reset token and contact details to anyone who asks.
    await randomFavorite.populate("favorites", "profile.name");

    // Convert to plain object so we can add the favoriteUsers field.
    // Mongoose's toJSON() strips non-schema fields, so setting a property
    // directly on the document would be lost during NextResponse.json().
    const result = randomFavorite.toObject();
    result.favoriteUsers = result.favorites;

    const { searchParams } = new URL(request.url);
    const refresh = searchParams.has("refresh");

    return NextResponse.json(result, {
      headers: {
        "Cache-Control": refresh
          ? "no-cache"
          : "public, s-maxage=120, stale-while-revalidate=60",
      },
    });
  } catch (error) {
    console.error("Error fetching random favorite:", error);
    return NextResponse.json(
      { message: "Error fetching random favorite" },
      { status: 500 }
    );
  }
}
