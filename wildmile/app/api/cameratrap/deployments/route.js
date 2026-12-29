import { NextResponse } from "next/server";
import mongoose from "mongoose";
import dbConnect from "lib/db/setup";
import Deployment from "models/cameratrap/Deployment";
import Camera from "models/cameratrap/Camera";
import DeploymentLocation from "models/cameratrap/DeploymentLocations";
import User from "models/User";
import { addDeploymentCounts } from "lib/cameratrap/deploymentCounts";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

// GET /api/cameratrap/deployments               every deployment
// GET /api/cameratrap/deployments?locationId=X  the deployments at one location
//
// Most recent deployment first. Each one carries its camera, location and
// creator, plus `mediaCount` and `observationCount`.
export async function GET(request) {
  const locationId = request.nextUrl.searchParams.get("locationId");
  if (locationId && !mongoose.isObjectIdOrHexString(locationId)) {
    return NextResponse.json({ error: "Invalid locationId" }, { status: 400 });
  }

  try {
    await dbConnect();

    const deployments = await Deployment.find(locationId ? { locationId } : {})
      // `_id` keeps deployments that start on the same day in a fixed order
      .sort({ deploymentStart: -1, _id: 1 })
      .populate({
        path: "cameraId",
        model: Camera,
        select: "name model serialNumber", // Add any other camera fields you need
      })
      .populate({
        path: "locationId",
        model: DeploymentLocation,
        select: "locationName projectArea zone location favorite retired notes", // Add any other location fields you need
      })
      .populate({
        path: "creator",
        model: User,
        select: "name",
      })
      .lean();

    await addDeploymentCounts(deployments);

    return NextResponse.json(deployments);
  } catch (error) {
    console.error("Error fetching deployments:", error);
    return NextResponse.json(
      { error: "Failed to fetch deployments" },
      { status: 500 }
    );
  }
}
