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
  const match = async () => [{ $match: { deploymentId: { $in: await ids() } } }, ...group];
  const explain = async (M, pipeline, h) => brief(await M.db.db.command({
    explain: { aggregate: M.collection.collectionName, pipeline, cursor: {}, ...(h && { hint: h }) }, verbosity: "executionStats",
  }));
  const run = {
    mediaMatch: async () => explain(Media, await match()),
    mediaMatchSchemaIdx: async () => explain(Media, await match(), hint),
    mediaHint: async () => explain(Media, group, hint),
    obsMatch: async () => explain(Observation, await match()),
    obsNoIdx: async () => explain(Observation, await match(), { $natural: 1 }),
    same: async () => {
      const old = {};
      for (const d of await Media.find({ deploymentId: { $in: await ids() } }).select("deploymentId").lean())
        old[d.deploymentId] = (old[d.deploymentId] || 0) + 1;
      const now = await Media.aggregate(await match());
      return { deployments: now.length, total: now.reduce((s, x) => s + x.n, 0),
        equal: now.length === Object.keys(old).length && now.every((x) => old[x._id] === x.n) };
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
