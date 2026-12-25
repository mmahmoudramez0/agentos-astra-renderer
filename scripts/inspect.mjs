// Visual self-inspection of out/master.mp4 before upload. Extracts one frame per scene (three quarters in) plus the first
// frame and the end card to out/inspect/, then checks automatically:
//  - safe zone: nothing bright above y 216 or below y 1564, and the captions never touch the edges of their band
//  - opening: frame 0 already shows the situation, the first 2 seconds keep moving, and something hits in the first second
//  - visual beats: a clear change on screen at least every max_gap_s seconds, and never a frozen half second
// Writes work/inspection.json. Exit 0 = automatic checks passed, 2 = a check failed, 1 = error.
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { ffmpegPath } from "./lib.mjs";

const cfg = JSON.parse(fs.readFileSync("work/config.json", "utf8")), props = JSON.parse(fs.readFileSync("work/props.json", "utf8"));
const FPS = cfg.fps, I = cfg.inspect, IW = 1080, IH = 1920;
const total = props.beats.reduce((s, b) => s + b.durationInFrames, 0) + props.endCard.durationInFrames;
const run = (args, max = 64) => { const r = spawnSync(ffmpegPath(), ["-hide_banner", "-loglevel", "error", "-nostdin", ...args], { maxBuffer: max * 1024 * 1024 }); if (r.status !== 0) throw new Error(`ffmpeg: ${r.stderr.toString().slice(-300)}`); return r.stdout; };
const grab = (frame) => { const b = run(["-ss", (frame / FPS).toFixed(3), "-i", "out/master.mp4", "-frames:v", "1", "-vf", "format=gray", "-f", "rawvideo", "-"]); if (b.length !== IW * IH) throw new Error(`frame grab failed at ${frame}`); return b; };

try {
  fs.mkdirSync("out/inspect", { recursive: true });
  for (const f of fs.readdirSync("out/inspect")) fs.unlinkSync(`out/inspect/${f}`);
  const errors = [], warnings = [];
  const frames = [0];
  let a = 0;
  props.beats.forEach((b, i) => { const last = i === props.beats.length - 1 && b.visual.type === "waitlist"; if (!last) frames.push(a + Math.round(b.durationInFrames * 0.75)); a += b.durationInFrames; });
  frames.push(total - 15);
  const files = frames.map((f, i) => { const file = `out/inspect/frame-${String(i + 1).padStart(2, "0")}-${(f / FPS).toFixed(1)}s.jpg`; run(["-y", "-ss", (f / FPS).toFixed(3), "-i", "out/master.mp4", "-frames:v", "1", "-vf", "scale=540:960", "-q:v", "3", file]); return file; });
  const cols = 4, rows = Math.ceil(files.length / cols), n = cols * rows, pads = Array.from({ length: n - files.length }, () => ["-f", "lavfi", "-i", "color=black:s=540x960:d=1"]).flat();
  run(["-y", ...files.flatMap((f) => ["-i", f]), ...pads, "-filter_complex", `${Array.from({ length: n }, (_, i) => `[${i}:v]`).join("")}xstack=inputs=${n}:layout=${Array.from({ length: n }, (_, i) => `${(i % cols) * 540}_${Math.floor(i / cols) * 960}`).join("|")}[o]`, "-map", "[o]", "-frames:v", "1", "-q:v", "3", "out/inspect/sheet.jpg"]);

  for (const f of frames) {
    const px = grab(f), at = (f / FPS).toFixed(1);
    let outside = 0, cap = 0;
    for (let y = 0; y < IH; y++) for (let x = 0; x < IW; x++) { const v = px[y * IW + x]; if ((y < 216 || y > 1564) && v > I.margin_luma_max) outside++; if (y >= 1290 && y < 1400 && ((x >= 40 && x < 56) || (x > 944 && x <= 960)) && v > 150) cap++; }
    if (outside > 40) errors.push(`safe zone: ${outside} bright pixels above or below the safe zone at ${at} s`);
    if (cap > 60) errors.push(`captions: text touches the edge of the caption band at ${at} s (shorten the words around it)`);
  }

  // Every frame of the stage in small, to measure movement.
  const SW = 270, SH = 480, y0 = 82, y1 = 308, size = SW * SH, raw = run(["-i", "out/master.mp4", "-vf", `scale=${SW}:${SH},format=gray`, "-f", "rawvideo", "-"], 256), N = Math.floor(raw.length / size), d = [];
  const diff = (p, q) => { let s = 0; for (let y = y0; y < y1; y++) for (let x = 0; x < SW; x++) s += Math.abs(raw[p * size + y * SW + x] - raw[q * size + y * SW + x]); return s / ((y1 - y0) * SW); };
  for (let i = 1; i < N; i++) d.push(diff(i, i - 1));
  let bright = 0; for (let y = y0; y < y1; y++) for (let x = 0; x < SW; x++) if (raw[y * SW + x] > 140) bright++;
  const share = bright / ((y1 - y0) * SW), steps = Array.from({ length: 10 }, (_, k) => diff(k * 6 + 6, k * 6)), hit = Math.max(...steps.slice(0, 5)), moving = steps.filter((x) => x >= 0.6).length;
  if (share < I.opening.first_frame_bright_min) errors.push(`opening: the first frame is almost empty (${(share * 100).toFixed(1)}% bright)`);
  if (moving < I.opening.moving_steps_min) errors.push(`opening: only ${moving} of 10 steps move in the first 2 seconds`);
  if (hit < I.opening.hit_min) errors.push(`opening: nothing hits in the first second`);
  // A visual beat = the picture changes by 6 or more within a third of a second.
  const beats = [0]; for (let i = 5; i + 5 < N; i++) if (diff(i + 5, i - 5) >= 6 && i - beats[beats.length - 1] >= 8) beats.push(i);
  const endFrom = total - props.endCard.durationInFrames; let gap = 0, gapAt = 0;
  for (let i = 1; i <= beats.length; i++) { const e = Math.min(beats[i] ?? endFrom, endFrom), g = (e - beats[i - 1]) / FPS; if (g > gap) { gap = g; gapAt = beats[i - 1] / FPS; } }
  if (gap > I.max_gap_s) errors.push(`visual beats: nothing new happens for ${gap.toFixed(1)} s from ${gapAt.toFixed(1)} s (at most ${I.max_gap_s} s); add an event there or split the beat`);
  let still = 1e9, stillAt = 0; for (let i = 0; i + 15 <= Math.min(d.length, endFrom); i++) { let s = 0; for (let k = 0; k < 15; k++) s += d[i + k]; if (s / 15 < still) { still = s / 15; stillAt = i / FPS; } }
  if (still < I.static_min) errors.push(`motion: the picture freezes at ${stillAt.toFixed(1)} s`);

  const result = { ok: errors.length === 0, frames: files, sheet: "out/inspect/sheet.jpg", opening: { first_frame_bright: +share.toFixed(3), moving_steps: moving, biggest_hit: +hit.toFixed(1) }, visual_beats: beats.length, longest_gap_s: +gap.toFixed(2), calmest_half_second: +still.toFixed(2), errors, warnings };
  fs.writeFileSync("work/inspection.json", JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result));
  process.exit(result.ok ? 0 : 2);
} catch (e) { console.log(JSON.stringify({ ok: false, errors: [String(e.message || e)] })); process.exit(1); }
