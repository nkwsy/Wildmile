// node shots.mjs <baseUrl> <outDir> <shard/of> [routesRegex]
import { chromium, devices } from "playwright";
import fs from "fs";
import guard from "./guard.cjs";
const [base, out, shard = "0/1", only] = process.argv.slice(2);
guard(base);
const [si, sn] = shard.split("/").map(Number);
const ids = JSON.parse(fs.readFileSync("ids.json"));
const cred = JSON.parse(fs.readFileSync("cred.json"));
fs.mkdirSync(out, { recursive: true }); // use a new folder for each capture: old files are not removed
const pub = ["/", "/login", "/signup", "/forgot-password"];
const authed = [
  "/profile", "/admin/users", "/admin/achievements", "/admin/filters", "/admin/migrations",
  "/plants", "/plants/species", "/plants/species/Acer-rubrum",
  "/projects", "/projects/new", "/projects/Wildmile", "/projects/Wildmile/edit",
  `/projects/Wildmile/sections/${ids.section}`, "/projects/Wildmile/sections/edit/new",
  "/burp", "/burp/locations", "/burp/samples", "/burp/samples/new",
  "/trash", "/trash/history", "/trash/log", `/trash/log/${ids.trash}`, `/trash/log/${ids.trash}/edit`,
  "/cameratrap", "/cameratrap/explore", "/cameratrap/identify", `/cameratrap/identify/${ids.media}`,
  "/cameratrap/camera", `/cameratrap/camera/${ids.camera}`,
  "/cameratrap/deployment", "/cameratrap/deployment/new", `/cameratrap/deployment/edit/${ids.deployment}`,
  "/cameratrap/locations", `/cameratrap/locations/${ids.location}`, "/cameratrap/wildlife",
  "/cameratrap/analytics/observation-activity", "/cameratrap/analytics/total-images", "/cameratrap/analytics/volunteer-activity",
].filter((r) => { const ok = !/undefined|null/.test(r); if (!ok && si === 0) console.log("SKIPPED, no id:", r); return ok; });
let jobs = [];
for (const v of ["desktop", "mobile"]) for (const [auth, rs] of [[0, pub], [1, authed]]) for (const r of rs) jobs.push({ v, auth, r });
jobs = jobs.filter((_, i) => i % sn === si).filter((j) => !only || new RegExp(only).test(j.r));
const browser = await chromium.launch();
const common = { locale: "en-US", timezoneId: "America/Chicago", colorScheme: "light", reducedMotion: "reduce" };
const vp = { desktop: { viewport: { width: 1280, height: 900 } }, mobile: { ...devices["iPhone 13"], defaultBrowserType: undefined, deviceScaleFactor: 1 } };
const ctxs = {};
for (const v of ["desktop", "mobile"]) for (const a of [0, 1]) {
  const c = await browser.newContext({ ...common, ...vp[v] });
  // never let a test page upload to S3 or send mail
  await c.route(/amazonaws\.com|api\/forgot-password|api\/upload|sync-s3-images/, (rt) => (rt.request().method() === "GET" && !/sync-s3/.test(rt.request().url()) ? rt.continue() : rt.abort()));
  if (a) { const r = await c.request.post(base + "/api/login", { data: cred }); if (!r.ok()) throw new Error("login " + r.status()); }
  ctxs[v + a] = c;
}
const res = [];
async function run(j) {
  // Some pages fail on a cold server and work on the next request: retry once and record it.
  const is5xx = (e) => /^http 5/.test(e);
  let x = await capture(j);
  if (x.fail || x.errs.some(is5xx)) {
    const first = [...(x.fail ? [x.fail] : []), ...x.errs.filter(is5xx)];
    if (x.name) fs.rmSync(`${out}/${x.name}`);
    x = await capture(j);
    x.flaky = first;
  }
  res.push(x);
}
async function capture(j) {
  let x;
  const p = await ctxs[j.v + j.auth].newPage(); const errs = new Set(); const t = Date.now();
  p.on("console", (m) => m.type() === "error" && errs.add("console: " + m.text().slice(0, 300)));
  p.on("pageerror", (e) => errs.add("pageerror: " + String(e).slice(0, 300)));
  p.on("response", (r) => r.status() >= 400 && errs.add(`http ${r.status()} ${r.url().replace(base, "").slice(0, 160)}`));
  p.on("requestfailed", (r) => /BLOCKED_BY_RESPONSE/.test(r.failure()?.errorText) && errs.add(`blocked ${r.url().slice(0, 120)}`));
  let status = null;
  try {
    status = (await p.goto(base + j.r, { waitUntil: "domcontentloaded", timeout: 30000 }))?.status();
    await p.waitForLoadState("networkidle", { timeout: 12000 }).catch(() => errs.add("note: network not idle after 12s"));
    await p.waitForTimeout(700);
    const h = await p.evaluate(() => document.documentElement.scrollHeight);
    const w = vp[j.v].viewport.width;
    const name = `${j.v}__${j.r === "/" ? "home" : j.r.slice(1).replace(/\W+/g, "_")}.png`;
    await p.screenshot({ path: `${out}/${name}`, fullPage: true, clip: { x: 0, y: 0, width: w, height: Math.min(h, 4000) }, animations: "disabled" });
    x = ({ ...j, status, final: p.url().replace(base, ""), name, height: h, errs: [...errs], ms: Date.now() - t });
  } catch (e) { x = ({ ...j, status, fail: String(e).slice(0, 200), errs: [...errs], ms: Date.now() - t }); }
  await p.close();
  return x;
}
const q = [...jobs]; await Promise.all(Array.from({ length: 3 }, async () => { while (q.length) await run(q.shift()); }));
fs.writeFileSync(`${out}/result-${si}.json`, JSON.stringify(res, null, 1)); await browser.close();
console.log(`${res.length} pages, ${res.filter((r) => r.fail).length} failed`);
