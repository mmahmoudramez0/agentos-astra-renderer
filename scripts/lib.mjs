import { execFileSync, spawnSync } from "node:child_process";

let cached = null;
export const ffmpegPath = () => {
  if (!cached) cached = execFileSync("python3", ["-c", "import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())"]).toString().trim();
  return cached;
};

// Runs ffmpeg and returns its stderr (where loudnorm and stats are printed). Throws on a non-zero exit.
export const ffmpegStderr = (args) => {
  const r = spawnSync(ffmpegPath(), args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${(r.stderr || "").slice(-2000)}`);
  return r.stderr || "";
};

export const runFfmpeg = (args) => ffmpegStderr(args);

export const lastJson = (text) => {
  const start = text.lastIndexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < start) throw new Error("no JSON block in ffmpeg output");
  return JSON.parse(text.slice(start, end + 1));
};

// Positioning rule: a video never opens with a definition, a comparison title or a greeting.
// starts = config.hook_banned_starts. Returns an error text, or null when the opening is fine.
export const hookProblem = (text, starts = []) => {
  const norm = (t) => String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/[؟?!.،,:"“”]/g, " ").replace(/\s+/g, " ").trim();
  const t = norm(text);
  const hit = starts.find((s) => { const n = norm(s); return t === n || t.startsWith(n + " "); });
  if (hit) return `the opening must be a real work situation or bug, not a definition or an introduction (starts with "${hit}")`;
  if (/^(ال ?)?[A-Za-z][A-Za-z ]*\s(هو|هي|يعني|معناه|معناها|عباره عن)(\s|$)/.test(t)) return "the opening must be a real work situation or bug, not the definition of a term";
  return null;
};
