import { NextResponse } from "next/server";
import dbConnect from "lib/db/setup";
import Deployment from "models/cameratrap/Deployment";
import Camera from "models/cameratrap/Camera";
import DeploymentLocation from "models/cameratrap/DeploymentLocations";
import Media from "models/cameratrap/Media";
import Observation from "models/cameratrap/Observation";
import User from "models/User";
export const dynamic = "force-dynamic";

// Count documents per deployment inside MongoDB. Populating the mediaCount and
// observationCount virtuals instead downloads one record per photo to count them,
// which takes longer than the function is allowed to run. Matching on
// deploymentId lets MongoDB answer from that index without reading the photos.
async function countByDeployment(model, deploymentIds) {
  const counts = await model.aggregate([
    { $match: { deploymentId: { $in: deploymentIds } } },
    { $group: { _id: "$deploymentId", count: { $sum: 1 } } },
  ]);
  return new Map(counts.map(({ _id, count }) => [String(_id), count]));
}

export async function GET() {
  try {
    await dbConnect();

    // Fetch all deployments and populate related data
    const deployments = await Deployment.find()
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

    const ids = deployments.map((deployment) => deployment._id);
    const [mediaCounts, observationCounts] = await Promise.all([
      countByDeployment(Media, ids),
      countByDeployment(Observation, ids),
    ]);
    for (const deployment of deployments) {
      const id = String(deployment._id);
      deployment.mediaCount = mediaCounts.get(id) ?? 0;
      deployment.observationCount = observationCounts.get(id) ?? 0;
    }

    // Sort deployments by start date (most recent first)
    const sortedDeployments = deployments.sort(
      (a, b) => new Date(b.deploymentStart) - new Date(a.deploymentStart)
    );

    return NextResponse.json(sortedDeployments);
  } catch (error) {
    console.error("Error fetching deployments:", error);
    return NextResponse.json(
      { error: "Failed to fetch deployments" },
      { status: 500 }
    );
  }
}
