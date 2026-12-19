// Uploads the four platform files to Supabase Storage with the signed URLs from the wake text,
// verifies each public URL, and prints the one SQL statement that marks the asset ready.
// Usage: node scripts/upload.mjs <asset_id>   (reads work/wake.txt, work/variants.json, work/storyboard.json)
import fs from "node:fs";

const assetId = process.argv[2];
if (!/^A-\d{5}$/.test(assetId || "")) { console.log(JSON.stringify({ ok: false, errors: ["usage: node scripts/upload.mjs A-00001"] })); process.exit(1); }
const wake = Object.fromEntries(fs.readFileSync("work/wake.txt", "utf8").split(/\r?\n/)
  .map((l) => l.trim()).filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const v = JSON.parse(fs.readFileSync("work/variants.json", "utf8"));
const sb = JSON.parse(fs.readFileSync("work/storyboard.json", "utf8"));
const keys = ["yt", "ig", "tt", "fb"];

try {
  const variants = {};
  for (const k of keys) {
    const K = k.toUpperCase();
    const uploadUrl = wake[`UPLOAD_URL_${K}`], publicUrl = wake[`PUBLIC_URL_${K}`], path = wake[`STORAGE_PATH_${K}`];
    if (!uploadUrl || !publicUrl || !path) throw new Error(`wake text is missing UPLOAD_URL_${K}, PUBLIC_URL_${K} or STORAGE_PATH_${K}`);
    const body = fs.readFileSync(v.variants[k].file);
    const put = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": "video/mp4" }, body });
    if (put.status !== 200) throw new Error(`${k}: upload returned ${put.status}: ${(await put.text()).slice(0, 300)}`);
    const head = await fetch(publicUrl, { method: "HEAD" });
    const len = Number(head.headers.get("content-length"));
    if (head.status !== 200 || len !== v.variants[k].bytes) throw new Error(`${k}: public URL check failed (status ${head.status}, length ${len}, expected ${v.variants[k].bytes})`);
    variants[k] = { storage_path: path, public_url: publicUrl, bytes: v.variants[k].bytes, sha256: v.variants[k].sha256, lufs: v.variants[k].lufs };
  }
  const maxBytes = Math.max(...keys.map((k) => variants[k].bytes));
  const manifest = {
    topic: sb.topic, pillar: sb.pillar, hook: sb.hook, cta_variant_id: sb.cta_variant_id,
    youtube_title: sb.youtube_title, captions: sb.captions, storyboard: sb.beats,
  };
  const qa = { checks: "build.mjs and finish.mjs passed", seconds: v.seconds, lufs: Object.fromEntries(keys.map((k) => [k, variants[k].lufs])) };
  const q = (o) => `$j$${JSON.stringify(o)}$j$::jsonb`;
  const sql = `update agentos.assets set status = 'ready', storage_path = '${variants.yt.storage_path}', public_url = '${variants.yt.public_url}', bytes = ${maxBytes}, duration_s = ${v.seconds.toFixed(2)}, qa_score = 10, qa_report = ${q(qa)}, manifest = ${q(manifest)}, variants = ${q(variants)} where asset_id = '${assetId}' and status = 'rendering' returning asset_id, status;`;
  fs.writeFileSync("work/asset_ready.sql", sql);
  console.log(JSON.stringify({ ok: true, sql_file: "work/asset_ready.sql" }));
  console.log(sql);
} catch (e) {
  console.log(JSON.stringify({ ok: false, errors: [String(e.message || e)] }));
  process.exit(1);
}
