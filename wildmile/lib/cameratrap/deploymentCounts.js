// Image and observation counts per camera-trap deployment.
//
// Use this instead of populating the `mediaCount` / `observationCount`
// virtuals on the Deployment model. Populating a count virtual makes Mongoose
// fetch one row for every matching image and count them in JavaScript, which
// for the whole project is several hundred thousand rows per request. Here
// MongoDB does the counting, in one grouped query per collection that is
// answered from the `deploymentId` index alone.
//
// Server-only: import from route handlers, server components and server
// actions.
import mongoose from "mongoose";
import CameratrapMedia from "models/cameratrap/Media";
import Observation from "models/cameratrap/Observation";

/**
 * Count the documents of `Model` that belong to each of the given deployments.
 * Deployments with no documents are left out of the result.
 *
 * @returns {Promise<Map<string, number>>} deployment id -> count
 */
async function countByDeployment(Model, deploymentIds) {
  if (deploymentIds.length === 0) return new Map();
  const rows = await Model.aggregate([
    { $match: { deploymentId: { $in: deploymentIds } } },
    { $group: { _id: "$deploymentId", count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((row) => [String(row._id), row.count]));
}

/**
 * Set `mediaCount` and `observationCount` on each deployment, in place.
 *
 * @param {Array<object>} deployments plain deployment objects (from `.lean()`
 *   or `toObject()`), each with an `_id`
 * @returns {Promise<Array<object>>} the same array
 */
export async function addDeploymentCounts(deployments) {
  // Aggregation pipelines are not cast by Mongoose, so the ids have to be
  // real ObjectIds or nothing would match.
  const ids = deployments.map(
    (deployment) => new mongoose.Types.ObjectId(String(deployment._id))
  );
  const [mediaCounts, observationCounts] = await Promise.all([
    countByDeployment(CameratrapMedia, ids),
    countByDeployment(Observation, ids),
  ]);
  for (const deployment of deployments) {
    const id = String(deployment._id);
    deployment.mediaCount = mediaCounts.get(id) ?? 0;
    deployment.observationCount = observationCounts.get(id) ?? 0;
  }
  return deployments;
}
