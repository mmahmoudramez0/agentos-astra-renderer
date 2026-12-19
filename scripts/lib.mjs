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
