// TEMPORARY measurement route for the deployments timeout investigation.
// Read-only. Answers only on the dev copy of the database and only to a
// caller holding the one-off key whose hash is below. Removed before merge.
import { NextResponse } from "next/server";
import crypto from "crypto";
import mongoose from "mongoose";
import dbConnect from "lib/db/setup";
import Deployment from "models/cameratrap/Deployment";
import Camera from "models/cameratrap/Camera";
import DeploymentLocation from "models/cameratrap/DeploymentLocations";
import User from "models/User";
import Media from "models/cameratrap/Media";
import Observation from "models/cameratrap/Observation";
import { addDeploymentCounts } from "lib/cameratrap/deploymentCounts";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const KEY_SHA256 =
  "72a63cb317acb525bae8a61344eb3adb736422eb12baea823aaec62507cc6b17";
const DEV_DB = "wildmile_dev";

const now = () => performance.now();
const ms = (t0) => Math.round(performance.now() - t0);

function planTree(node, depth = 0) {
  if (!node || typeof node !== "object" || depth > 12) return null;
  const out = { stage: node.stage };
  for (const k of [
    "indexName",
    "nReturned",
    "keysExamined",
    "docsExamined",
    "seeks",
    "executionTimeMillisEstimate",
  ]) {
    if (node[k] !== undefined) out[k] = node[k];
  }
  const kids = [];
  if (node.inputStage) kids.push(node.inputStage);
  if (Array.isArray(node.inputStages)) kids.push(...node.inputStages);
  for (const k of ["thenStage", "elseStage", "outerStage", "innerStage"]) {
    if (node[k]) kids.push(node[k]);
  }
  if (kids.length) out.input = kids.map((k) => planTree(k, depth + 1));
  return out;
}

function summarizeExplain(ex) {
  const first = Array.isArray(ex?.stages) ? ex.stages[0]?.$cursor : null;
  const cursor = first ?? ex ?? {};
  const qp = cursor.queryPlanner ?? {};
  const es = cursor.executionStats ?? {};
  const wp = qp.winningPlan?.queryPlan ?? qp.winningPlan;
  return {
    winningPlan: planTree(wp),
    rejectedPlans: (qp.rejectedPlans || []).length,
    executionStats: {
      nReturned: es.nReturned,
      executionTimeMillis: es.executionTimeMillis,
      totalKeysExamined: es.totalKeysExamined,
      totalDocsExamined: es.totalDocsExamined,
    },
    pipelineStages: Array.isArray(ex?.stages)
      ? ex.stages.map((s) => {
          const name = Object.keys(s).find((k) => k.startsWith("$"));
          return `${name}:${s.executionTimeMillisEstimate ?? "?"}ms:${s.nReturned ?? "?"}`;
        })
      : undefined,
    serverVersion: ex?.serverInfo?.version,
  };
}

async function collInfo(model) {
  const coll = model.collection;
  const indexes = await coll.indexes();
  const [stats] = await coll
    .aggregate([{ $collStats: { storageStats: {} } }])
    .toArray();
  const s = stats?.storageStats ?? {};
  return {
    collection: coll.collectionName,
    count: s.count,
    sizeMB: s.size && Math.round(s.size / 1048576),
    avgObjSize: s.avgObjSize,
    storageSizeMB: s.storageSize && Math.round(s.storageSize / 1048576),
    totalIndexSizeMB: s.totalIndexSize && Math.round(s.totalIndexSize / 1048576),
    indexSizesKB: Object.fromEntries(
      Object.entries(s.indexSizes ?? {}).map(([k, v]) => [k, Math.round(v / 1024)])
    ),
    indexes: indexes.map((i) => ({
      name: i.name,
      key: i.key,
      ...(i.partialFilterExpression
        ? { partialFilterExpression: i.partialFilterExpression }
        : {}),
      ...(i.sparse ? { sparse: true } : {}),
      ...(i.unique ? { unique: true } : {}),
    })),
  };
}

function countBy(docs) {
  const counts = {};
  for (const d of docs) {
    const k = String(d.deploymentId);
    counts[k] = (counts[k] || 0) + 1;
  }
  return counts;
}

export async function GET(request) {
  const params = request.nextUrl.searchParams;
  const given = crypto
    .createHash("sha256")
    .update(params.get("key") || "")
    .digest("hex");
  if (given !== KEY_SHA256) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await dbConnect();
  if (
    mongoose.connection.name !== DEV_DB ||
    process.env.VERCEL_ENV === "production"
  ) {
    return NextResponse.json({ error: "dev copy only" }, { status: 403 });
  }

  const step = params.get("step") || "info";
  const out = { step, db: mongoose.connection.name };
  const t0 = now();

  try {
    const ids = (await Deployment.find().select("_id").lean()).map((d) => d._id);
    out.deployments = ids.length;

    // Deployments of one location, for the location-scoped variants
    let scoped = ids;
    const locationId = params.get("locationId");
    if (locationId) {
      scoped = (
        await Deployment.find({ locationId }).select("_id").lean()
      ).map((d) => d._id);
      out.scopedDeployments = scoped.length;
    }

    if (step === "info") {
      out.media = await collInfo(Media);
      out.observations = await collInfo(Observation);
      out.deploymentsColl = await collInfo(Deployment);
      const perLocation = await Deployment.aggregate([
        { $group: { _id: "$locationId", n: { $sum: 1 } } },
        { $sort: { n: -1 } },
      ]);
      out.locationsWithDeployments = perLocation.length;
      out.topLocations = perLocation.slice(0, 5);
    } else if (step === "base") {
      let t = now();
      await Deployment.find().lean();
      out.findOnlyMs = ms(t);
      t = now();
      const docs = await Deployment.find()
        .populate({ path: "cameraId", model: Camera, select: "name model serialNumber" })
        .populate({
          path: "locationId",
          model: DeploymentLocation,
          select: "locationName projectArea zone location favorite retired notes",
        })
        .populate({ path: "creator", model: User, select: "name" })
        .lean();
      out.findWithRefsMs = ms(t);
      out.bytes = JSON.stringify(docs).length;
    } else if (step === "oldMediaExplain") {
      const ex = await Media.find({ deploymentId: { $in: scoped } })
        .select("deploymentId")
        .explain("executionStats");
      out.explain = summarizeExplain(ex);
    } else if (step === "oldMedia") {
      const t = now();
      const docs = await Media.find({ deploymentId: { $in: scoped } })
        .select("deploymentId")
        .lean();
      out.queryMs = ms(t);
      out.returned = docs.length;
      out.counts = countBy(docs);
    } else if (step === "oldObsExplain") {
      const ex = await Observation.find({ deploymentId: { $in: scoped } })
        .select("deploymentId")
        .explain("executionStats");
      out.explain = summarizeExplain(ex);
    } else if (step === "oldObs") {
      const t = now();
      const docs = await Observation.find({ deploymentId: { $in: scoped } })
        .select("deploymentId")
        .lean();
      out.queryMs = ms(t);
      out.returned = docs.length;
    } else if (step === "oldRoute") {
      // The route body as it is on master, unchanged.
      const t = now();
      const deployments = await Deployment.find()
        .populate({ path: "cameraId", model: Camera, select: "name model serialNumber" })
        .populate({
          path: "locationId",
          model: DeploymentLocation,
          select: "locationName projectArea zone location favorite retired notes",
        })
        .populate({ path: "creator", model: User, select: "name" })
        .populate("mediaCount")
        .populate("observationCount")
        .lean();
      out.routeMs = ms(t);
      out.returned = deployments.length;
      out.counts = Object.fromEntries(
        deployments.map((d) => [String(d._id), d.mediaCount])
      );
      out.observationCountTotal = deployments.reduce(
        (s, d) => s + (d.observationCount || 0),
        0
      );
    } else if (step === "flagged") {
      // Do any images lack `flagged`? (decides whether the existing
      // {flagged, deploymentId, ...} indexes could give complete counts)
      let t = now();
      const one = await Media.findOne({ flagged: null }).select("_id").lean();
      out.anyWithoutFlaggedMs = ms(t);
      out.anyWithoutFlagged = !!one;
      t = now();
      out.withoutFlagged = await Media.countDocuments({ flagged: null }).maxTimeMS(8000);
      out.countWithoutFlaggedMs = ms(t);
      t = now();
      out.flaggedTrue = await Media.countDocuments({ flagged: true }).maxTimeMS(8000);
      out.countFlaggedTrueMs = ms(t);
    } else if (step === "cand") {
      const variant = params.get("variant") || "A";
      const group = { $group: { _id: "$deploymentId", n: { $sum: 1 } } };
      let pipeline;
      let hint;
      if (variant === "A") {
        // one grouped count, whatever plan the server picks today
        pipeline = [{ $match: { deploymentId: { $in: scoped } } }, group];
      } else if (variant === "B") {
        // same count answered from the existing flagged-first index
        pipeline = [
          { $match: { flagged: { $in: [false, true] }, deploymentId: { $in: scoped } } },
          group,
        ];
        hint = { flagged: 1, deploymentId: 1, timestamp: 1 };
      } else if (variant === "C") {
        // one index-only count per deployment instead of one grouped query
        const t = now();
        const counts = await Promise.all(
          scoped.map((id) => Media.countDocuments({ deploymentId: id }))
        );
        out.variant = variant;
        out.queryMs = ms(t);
        out.total = counts.reduce((a, b) => a + b, 0);
        out.totalMs = ms(t0);
        return NextResponse.json(out);
      } else {
        return NextResponse.json({ error: "unknown variant" }, { status: 400 });
      }
      out.variant = variant;
      if (params.get("explain") !== "0") {
        out.explain = summarizeExplain(
          await mongoose.connection.db.command({
            explain: {
              aggregate: Media.collection.collectionName,
              pipeline,
              cursor: {},
              ...(hint ? { hint } : {}),
            },
            verbosity: "executionStats",
          })
        );
      }
      if (params.get("run") === "1") {
        let run = Media.aggregate(pipeline);
        if (hint) run = run.option({ hint });
        const t = now();
        const rows = await run;
        out.queryMs = ms(t);
        out.groups = rows.length;
        out.counts = Object.fromEntries(rows.map((r) => [String(r._id), r.n]));
      }
    } else if (step === "newRoute") {
      // The work the fixed route does, timed inside the function, three times.
      const filter = locationId ? { locationId } : {};
      out.runsMs = [];
      for (let i = 0; i < 3; i++) {
        const t = now();
        const docs = await Deployment.find(filter)
          .sort({ deploymentStart: -1, _id: 1 })
          .populate({ path: "cameraId", model: Camera, select: "name model serialNumber" })
          .populate({
            path: "locationId",
            model: DeploymentLocation,
            select: "locationName projectArea zone location favorite retired notes",
          })
          .populate({ path: "creator", model: User, select: "name" })
          .lean();
        const tCounts = now();
        await addDeploymentCounts(docs);
        out.runsMs.push({ total: ms(t), counts: ms(tCounts), returned: docs.length });
      }
    } else if (step === "compare") {
      // Old way (count populate) against the new grouped counts, for every
      // deployment or for one location's, computed side by side.
      const filter = locationId ? { locationId } : {};
      let t = now();
      const fresh = await addDeploymentCounts(
        await Deployment.find(filter).select("_id").lean()
      );
      out.newMs = ms(t);
      t = now();
      const old = await Deployment.find(filter)
        .select("_id")
        .populate("mediaCount")
        .populate("observationCount")
        .lean();
      out.oldMs = ms(t);
      const oldById = new Map(old.map((d) => [String(d._id), d]));
      const mismatches = fresh.filter((d) => {
        const o = oldById.get(String(d._id));
        return (
          !o ||
          o.mediaCount !== d.mediaCount ||
          o.observationCount !== d.observationCount
        );
      });
      out.compared = fresh.length;
      out.sameLength = fresh.length === old.length;
      out.mismatches = mismatches.length;
      out.mismatchSample = mismatches.slice(0, 5).map((d) => ({
        id: String(d._id),
        new: d.mediaCount,
        old: oldById.get(String(d._id))?.mediaCount,
      }));
      out.totalImagesNew = fresh.reduce((sum, d) => sum + d.mediaCount, 0);
      out.totalImagesOld = old.reduce((sum, d) => sum + d.mediaCount, 0);
      const wanted = (params.get("ids") || "").split(",").filter(Boolean);
      out.sample = Object.fromEntries(
        fresh
          .filter((d) => wanted.includes(String(d._id)))
          .map((d) => [String(d._id), d.mediaCount])
      );
    } else {
      return NextResponse.json({ error: "unknown step" }, { status: 400 });
    }
  } catch (error) {
    out.error = String(error?.message || error);
  }

  out.totalMs = ms(t0);
  return NextResponse.json(out);
}
