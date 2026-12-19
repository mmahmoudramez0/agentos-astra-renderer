// Normalises loudness, strips metadata and makes one unique MP4 per platform from out/master.mp4.
// Writes work/variants.json. Exit 0 = OK, 2 = a QA check failed, 1 = other error.
import fs from "node:fs";
import crypto from "node:crypto";
import { ffmpegStderr, lastJson } from "./lib.mjs";

const cfg = JSON.parse(fs.readFileSync("work/config.json", "utf8"));
const props = JSON.parse(fs.readFileSync("work/props.json", "utf8"));
const FPS = cfg.fps;
const seconds = (props.beats.reduce((s, b) => s + b.durationInFrames, 0) + props.endCard.durationInFrames) / FPS;
const VARIANTS = [["yt", 22], ["ig", 23], ["tt", 24], ["fb", 25]];
const LN = `I=${cfg.lufs_target}:TP=-1.5:LRA=11`;

try {
  const m = lastJson(ffmpegStderr(["-hide_banner", "-i", "out/master.mp4", "-map", "0:a:0", "-af", `loudnorm=${LN}:print_format=json`, "-f", "null", "-"]));
  const filter = `loudnorm=${LN}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
  const out = {};
  const errors = [];
  const hashes = new Set();
  for (const [key, crf] of VARIANTS) {
    const file = `out/${key}.mp4`;
    ffmpegStderr(["-hide_banner", "-y", "-i", "out/master.mp4", "-map", "0:v:0", "-map", "0:a:0",
      "-c:v", "libx264", "-preset", "medium", "-crf", String(crf), "-pix_fmt", "yuv420p", "-r", String(FPS),
      "-af", filter, "-c:a", "aac", "-b:a", "160k", "-ar", "48000",
      "-map_metadata", "-1", "-metadata", "creation_time=", "-movflags", "+faststart", file]);
    const meas = lastJson(ffmpegStderr(["-hide_banner", "-i", file, "-map", "0:a:0", "-af", `loudnorm=${LN}:print_format=json`, "-f", "null", "-"]));
    const lufs = Number(meas.input_i);
    const bytes = fs.statSync(file).size;
    const sha256 = crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
    if (bytes > cfg.max_bytes) errors.push(`${key}: ${bytes} bytes is over ${cfg.max_bytes}`);
    if (Math.abs(lufs - cfg.lufs_target) > cfg.lufs_tolerance) errors.push(`${key}: loudness ${lufs} LUFS is outside ${cfg.lufs_target} +/- ${cfg.lufs_tolerance}`);
    if (hashes.has(sha256)) errors.push(`${key}: sha256 is not unique`);
    hashes.add(sha256);
    out[key] = { file, bytes, sha256, lufs };
  }
  if (seconds < cfg.duration_min_s || seconds > cfg.duration_max_s) errors.push(`duration ${seconds.toFixed(2)} s outside ${cfg.duration_min_s}-${cfg.duration_max_s} s`);
  const result = { ok: errors.length === 0, seconds, variants: out, errors };
  fs.writeFileSync("work/variants.json", JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result));
  process.exit(result.ok ? 0 : 2);
} catch (e) {
  console.log(JSON.stringify({ ok: false, errors: [String(e.message || e)] }));
  process.exit(1);
}
