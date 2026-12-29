// node compare.mjs <before dir> <after dir> [diff dir]: pixel and error differences between two captures
import fs from "fs";
import { PNG } from "pngjs";
import pixelmatch from "pixelmatch";
const [a, b, out] = process.argv.slice(2);
if (out) fs.mkdirSync(out, { recursive: true });
const pngs = (d) => fs.readdirSync(d).filter((f) => f.endsWith(".png"));
let same = 0;
for (const f of new Set([...pngs(a), ...pngs(b)])) {
  if (!fs.existsSync(`${a}/${f}`) || !fs.existsSync(`${b}/${f}`)) { console.log("only in one capture:", f); continue; }
  const A = PNG.sync.read(fs.readFileSync(`${a}/${f}`)), B = PNG.sync.read(fs.readFileSync(`${b}/${f}`));
  const w = Math.min(A.width, B.width), h = Math.min(A.height, B.height);
  const crop = (P) => { const o = new PNG({ width: w, height: h }); PNG.bitblt(P, o, 0, 0, w, h, 0, 0); return o.data; };
  const d = new PNG({ width: w, height: h });
  const n = pixelmatch(crop(A), crop(B), d.data, w, h, { threshold: 0.1 });
  if (n === 0 && A.height === B.height) { same++; continue; }
  console.log(f, ((100 * n) / w / h).toFixed(3) + "%", A.height === B.height ? "" : `height ${A.height} -> ${B.height}`);
  if (out) fs.writeFileSync(`${out}/${f}`, PNG.sync.write(d));
}
console.log("identical:", same);
const load = (d) => fs.readdirSync(d).filter((f) => /^result-/.test(f)).flatMap((f) => JSON.parse(fs.readFileSync(`${d}/${f}`)));
const norm = (e) => e.replace(/[?&]dpl=\S+/g, "").replace(/https:\S+?vercel\.app/g, "").replace(/-[0-9a-f]{16}\.js|_rsc=\w+|:\d+:\d+/g, "").slice(0, 140);
for (const d of [a, b]) for (const r of load(d)) {
  if (r.fail) console.log(`FAILED in ${d}: ${r.v}${r.r} ${r.fail}`);
  if (r.height > 4000) console.log(`only the top 4000px compared in ${d}: ${r.v}${r.r} (${r.height}px)`);
}
const errs = (d) => new Set(load(d).flatMap((x) => [...x.errs, ...(x.flaky || []).map((e) => "flaky " + e)].map((e) => `${x.v}${x.r} | ${norm(e)}`)));
const x = errs(a), y = errs(b);
console.log("new errors:"); for (const e of y) if (!x.has(e)) console.log("  " + e);
console.log("errors gone:"); for (const e of x) if (!y.has(e)) console.log("  " + e);
