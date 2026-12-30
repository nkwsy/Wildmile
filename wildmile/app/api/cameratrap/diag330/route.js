// TEMPORARY, issue 330: read-only query plans. Removed before the PR.
import { NextResponse } from "next/server";
import dbConnect from "lib/db/setup";
import Deployment from "models/cameratrap/Deployment";
import Media from "models/cameratrap/Media";
import Observation from "models/cameratrap/Observation";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const plan = (s, out = []) => {
  if (!s || typeof s !== "object") return out;
  if (s.stage) out.push([s.stage, s.indexName, s.nReturned].filter((x) => x != null).join(" "));
  for (const k of ["inputStage", "queryPlan", "winningPlan"]) if (s[k]) plan(s[k], out);
  return out;
};
const brief = (e) => {
  const c = e.stages?.[0]?.$cursor || e;
  const x = c.executionStats || {};
  return {
    ms: x.executionTimeMillis, keys: x.totalKeysExamined, docs: x.totalDocsExamined, returned: x.nReturned,
    plan: plan(x.executionStages?.stage ? x.executionStages : c.queryPlanner?.winningPlan),
  };
};
const group = [{ $group: { _id: "$deploymentId", n: { $sum: 1 } } }];
const hint = { flagged: 1, deploymentId: 1, timestamp: 1 };

export async function GET(req) {
  const conn = (await dbConnect()).connection;
  if (process.env.VERCEL_ENV !== "preview" || conn.name !== "wildmile_dev")
    return NextResponse.json({ error: "dev database only" }, { status: 403 });
  const q = new URL(req.url).searchParams.get("q");
  const ids = async () => (await Deployment.find().select("_id").lean()).map((d) => d._id);
  const t = Date.now();
  const run = {
    info: async () => ({
      deployments: await Deployment.estimatedDocumentCount(),
      media: await Media.estimatedDocumentCount(),
      observations: await Observation.estimatedDocumentCount(),
      mediaIdx: (await Media.collection.indexes()).map((i) => i.name),
      obsIdx: (await Observation.collection.indexes()).map((i) => i.name),
    }),
    mediaNow: async () => brief(await Media.find({ deploymentId: { $in: await ids() } }).select("deploymentId").explain("executionStats")),
    obsNow: async () => brief(await Observation.find({ deploymentId: { $in: await ids() } }).select("deploymentId").explain("executionStats")),
    mediaFetch: async () => (await Media.find({ deploymentId: { $in: await ids() } }).select("deploymentId").lean()).length,
    obsFetch: async () => (await Observation.find({ deploymentId: { $in: await ids() } }).select("deploymentId").lean()).length,
    mediaGroup: async () => brief(await Media.collection.aggregate(group).explain("executionStats")),
    mediaHint: async () => brief(await Media.collection.aggregate(group, { hint }).explain("executionStats")),
    obsGroup: async () => brief(await Observation.collection.aggregate(group).explain("executionStats")),
    mediaGroupRun: async () => (await Media.collection.aggregate(group).toArray()).length,
    mediaHintRun: async () => (await Media.collection.aggregate(group, { hint }).toArray()).length,
    obsGroupRun: async () => (await Observation.collection.aggregate(group).toArray()).length,
    // Do the grouped counts match a plain count?
    same: async () => {
      const m = (r) => JSON.stringify(r.map((x) => [String(x._id), x.n]).sort());
      const a = await Media.collection.aggregate(group).toArray();
      const b = await Media.collection.aggregate(group, { hint }).toArray();
      return { equal: m(a) === m(b), total: b.reduce((s, x) => s + x.n, 0) };
    },
  }[q];
  if (!run) return NextResponse.json({ error: "unknown q" }, { status: 400 });
  try {
    const r = await run();
    return NextResponse.json({ q, total: Date.now() - t, r });
  } catch (e) {
    return NextResponse.json({ q, total: Date.now() - t, error: e.message }, { status: 500 });
  }
}
