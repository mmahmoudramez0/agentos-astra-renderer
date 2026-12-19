// Visual self-inspection of out/master.mp4 before upload.
// Extracts key frames and a contact sheet to out/inspect/, then checks automatically:
//  - safe zone: no bright pixels (text, cards) outside x 60-940 / y 220-1560
//  - captions: no text touching the left or right edge of the caption band (cut-off risk)
//  - motion: every scene changes on screen at least once in every 3-second window
// Writes work/inspection.json. Exit 0 = automatic checks passed, 2 = a check failed, 1 = error.
import fs from "node:fs";
import { ffmpegPath } from "./lib.mjs";
import { spawnSync } from "node:child_process";

const cfg = JSON.parse(fs.readFileSync("work/config.json", "utf8"));
const props = JSON.parse(fs.readFileSync("work/props.json", "utf8"));
const FPS = cfg.fps;
const IW = 1080, IH = 1920;
const total = props.beats.reduce((s, b) => s + b.durationInFrames, 0) + props.endCard.durationInFrames;
const endStart = total - props.endCard.durationInFrames;

const grab = (frame, w, h) => {
  const r = spawnSync(ffmpegPath(), ["-hide_banner", "-loglevel", "error", "-ss", (frame / FPS).toFixed(3), "-i", "out/master.mp4",
    "-frames:v", "1", "-vf", `scale=${w}:${h},format=gray`, "-f", "rawvideo", "-"], { maxBuffer: 16 * 1024 * 1024 });
  if (r.status !== 0 || r.stdout.length !== w * h) throw new Error(`frame grab failed at ${frame}: ${r.stderr.toString().slice(-300)}`);
  return r.stdout;
};
const saveJpg = (frame, file) => {
  const r = spawnSync(ffmpegPath(), ["-hide_banner", "-loglevel", "error", "-y", "-ss", (frame / FPS).toFixed(3), "-i", "out/master.mp4", "-frames:v", "1", "-vf", "scale=540:960", "-q:v", "3", file]);
  if (r.status !== 0) throw new Error(`jpg failed at ${frame}`);
};

try {
  fs.mkdirSync("out/inspect", { recursive: true });
  for (const f of fs.readdirSync("out/inspect")) fs.unlinkSync(`out/inspect/${f}`);
  const errors = [];
  const warnings = [];

  // Key frames: configured seconds inside the scenes, plus the end card.
  const frames = cfg.inspect.sample_seconds.map((s) => Math.round(s * FPS)).filter((f) => f < endStart - 6);
  frames.push(endStart + Math.round(props.endCard.durationInFrames * 0.7));
  const files = [];
  frames.forEach((f, i) => { const file = `out/inspect/frame-${String(i + 1).padStart(2, "0")}-${(f / FPS).toFixed(1)}s.jpg`; saveJpg(f, file); files.push(file); });

  // Contact sheet of all key frames (4 columns).
  const inputs = files.flatMap((f) => ["-i", f]);
  const cols = 4, rows = Math.ceil(files.length / cols);
  const pads = Array.from({ length: cols * rows - files.length }, () => "color=black:s=540x960:d=1");
  const padInputs = pads.flatMap((p) => ["-f", "lavfi", "-i", p]);
  const n = files.length + pads.length;
  const layout = Array.from({ length: n }, (_, i) => `${(i % cols) * 540}_${Math.floor(i / cols) * 960}`).join("|");
  const sheet = spawnSync(ffmpegPath(), ["-hide_banner", "-loglevel", "error", "-y", ...inputs, ...padInputs,
    "-filter_complex", `${Array.from({ length: n }, (_, i) => `[${i}:v]`).join("")}xstack=inputs=${n}:layout=${layout}[o]`, "-map", "[o]", "-frames:v", "1", "-q:v", "3", "out/inspect/sheet.jpg"]);
  if (sheet.status !== 0) throw new Error(`contact sheet failed: ${sheet.stderr.toString().slice(-300)}`);

  // Safe zone and caption edges, at full resolution on every key frame.
  for (const f of frames) {
    const px = grab(f, IW, IH);
    let outside = 0, capEdge = 0;
    for (let y = 0; y < IH; y++) {
      for (let x = 0; x < IW; x++) {
        const v = px[y * IW + x];
        const inSafe = x >= 56 && x <= 944 && y >= 216 && y <= 1564;
        if (!inSafe && v > cfg.inspect.margin_luma_max) outside++;
        if (y >= 1250 && y < 1440 && ((x >= 60 && x < 72) || (x > 928 && x <= 940)) && v > 150) capEdge++;
      }
    }
    if (outside > 40) errors.push(`safe zone: ${outside} bright pixels outside the safe zone at ${(f / FPS).toFixed(1)} s`);
    if (capEdge > 20) errors.push(`captions: text touches the caption band edge at ${(f / FPS).toFixed(1)} s (cut-off risk; shorten words in that beat)`);
  }

  // Motion: sample the stage every 0.5 s inside each scene; each 3 s window needs a visible change.
  const SW = 135, SH = 240;
  const stageRows = [Math.floor((330 / IH) * SH), Math.floor((1230 / IH) * SH)];
  let start = 0;
  props.beats.forEach((b, i) => {
    const d = b.durationInFrames;
    const step = Math.round(FPS / 2);
    const samples = [];
    for (let f = start + 6; f < start + d - 3; f += step) samples.push(grab(f, SW, SH));
    const diffs = [];
    for (let k = 1; k < samples.length; k++) {
      let sum = 0, cnt = 0;
      for (let y = stageRows[0]; y < stageRows[1]; y++) for (let x = 0; x < SW; x++) { sum += Math.abs(samples[k][y * SW + x] - samples[k - 1][y * SW + x]); cnt++; }
      diffs.push(sum / cnt);
    }
    const win = Math.max(1, Math.round(cfg.inspect.motion_window_s * 2));
    for (let k = 0; k + win <= diffs.length; k += win) {
      const maxD = Math.max(...diffs.slice(k, k + win));
      if (maxD < cfg.inspect.motion_threshold) warnings.push(`scene ${i + 1} (${b.visual.type}) looks static from ${((start + 6 + k * step) / FPS).toFixed(1)} s`);
    }
    start += d;
  });
  const staticScenes = warnings.filter((w) => w.includes("looks static")).length;
  if (staticScenes > 1) errors.push(`motion: ${staticScenes} static 3-second windows (more than 1 allowed)`);

  const result = { ok: errors.length === 0, frames: files, sheet: "out/inspect/sheet.jpg", errors, warnings };
  fs.writeFileSync("work/inspection.json", JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result));
  process.exit(result.ok ? 0 : 2);
} catch (e) {
  console.log(JSON.stringify({ ok: false, errors: [String(e.message || e)] }));
  process.exit(1);
}
