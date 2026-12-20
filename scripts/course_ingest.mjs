// Stage 1C ingest of one Cohort 1 recording (task ingest_recording).
// Downloads the recording from Google Drive, keeps only the audio, splits it into segments,
// uploads the segments to the private bucket course-audio, transcribes every segment with Munsit STT
// (word timestamps) and saves the words through the agentos-course Edge Function.
// Usage: node scripts/course_ingest.mjs                       (live; needs work/wake.txt, work/course_config.json, MUNSIT_API_KEY)
//        node scripts/course_ingest.mjs --local <audio file>  (test; no Drive, no Edge Function; writes work/local_ingest.json)
// Prints one JSON line. Exit 0 = OK, 3 = STT budget would be exceeded, 1 = error.
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { ffmpegPath, ffmpegStderr } from "./lib.mjs";

const LOCAL = process.argv[2] === "--local" ? process.argv[3] : null;
const cc = JSON.parse(fs.readFileSync("work/course_config.json", "utf8"));
const out = (o, code) => { console.log(JSON.stringify(o)); process.exit(code); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const progress = (msg) => console.error(`[ingest] ${new Date().toISOString().slice(11, 19)} ${msg}`);
fs.mkdirSync("work/ingest", { recursive: true });
for (const f of fs.readdirSync("work/ingest")) fs.unlinkSync(`work/ingest/${f}`);

const wake = LOCAL ? {} : Object.fromEntries(fs.readFileSync("work/wake.txt", "utf8").split(/\r?\n/)
  .map((l) => l.trim()).filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));

const edge = async (action, extra = {}) => {
  const res = await fetch(cc.edge_url, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, task_id: wake.TASK_ID, wake_id: wake.WAKE_ID, ...extra }),
  });
  const text = await res.text();
  let body; try { body = JSON.parse(text); } catch { body = { ok: false, error: text.slice(0, 300) }; }
  if (res.status !== 200 || body.ok !== true) throw new Error(`edge ${action} ${res.status}: ${body.error || text.slice(0, 300)}`);
  return body;
};

const durationOf = (file) => {
  const err = spawnSync(ffmpegPath(), ["-hide_banner", "-i", file], { encoding: "utf8" }).stderr || "";
  const m = err.match(/Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!m) throw new Error(`cannot read duration of ${file}`);
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
};

const stt = async (file) => {
  for (let attempt = 1; attempt <= 5; attempt++) {
    const form = new FormData();
    form.append("file", new Blob([fs.readFileSync(file)], { type: "audio/mpeg" }), "segment.mp3");
    form.append("model", cc.stt.model);
    form.append("language", cc.stt.language);
    const res = await fetch(cc.stt.url, { method: "POST", headers: { "x-api-key": process.env.MUNSIT_API_KEY || "" }, body: form });
    const text = await res.text();
    if ((res.status === 429 || res.status >= 500) && attempt < 5) { await sleep(10000 * attempt); continue; }
    if (res.status !== 200) throw new Error(`Munsit STT ${res.status}: ${text.slice(0, 300)}`);
    const body = JSON.parse(text);
    if (!body || typeof body.data !== "object" || body.data === null) throw new Error(`Munsit STT returned no data: ${text.slice(0, 200)}`);
    // A segment with no speech (a break, silence, music) comes back without timestamps: keep it as zero words.
    const ts = Array.isArray(body.data.timestamps) ? body.data.timestamps : [];
    return { words: ts.filter((t) => typeof t.word === "string" && t.word.trim()), credits: body.data.stats?.billing?.total_credits ?? null };
  }
  throw new Error("Munsit STT kept failing");
};

try {
  let source = LOCAL;
  let ctx = { recording_id: "LOCAL" };
  let downloadedBytes = null;
  if (!LOCAL) {
    ctx = await edge("ingest_context");
    const url = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(ctx.drive_file_id)}&export=download&confirm=t`;
    source = "work/ingest/recording.bin";
    progress(`downloading ${ctx.recording_id} from Drive`);
    let ok = false;
    for (let attempt = 1; attempt <= 3 && !ok; attempt++) {
      const r = spawnSync("curl", ["-sS", "-L", "--fail", "--retry", "2", "-o", source, "-w", "%{http_code} %{size_download} %{content_type}", url], { encoding: "utf8", maxBuffer: 1024 * 1024 });
      const [code, size, type] = (r.stdout || "").trim().split(" ");
      downloadedBytes = Number(size);
      ok = r.status === 0 && code === "200" && !String(type).includes("text/html") && downloadedBytes > 1000000;
      if (!ok && attempt === 3) throw new Error(`Drive download failed: exit ${r.status}, http ${code}, ${size} bytes, type ${type}, ${(r.stderr || "").slice(0, 200)}`);
    }
  }

  progress(`extracting audio`);
  // Audio only: mono 48 kHz MP3 for the clips, split into fixed segments.
  const segS = cc.segment_seconds;
  ffmpegStderr(["-hide_banner", "-y", "-i", source, "-vn", "-map", "0:a:0", "-ac", "1", "-ar", "48000", "-c:a", "libmp3lame", "-b:a", cc.audio_bitrate,
    "-f", "segment", "-segment_time", String(segS), "-reset_timestamps", "1", "work/ingest/seg-%03d.mp3"]);
  if (!LOCAL) fs.unlinkSync(source);
  const segFiles = fs.readdirSync("work/ingest").filter((f) => /^seg-\d{3}\.mp3$/.test(f)).sort();
  if (segFiles.length === 0) throw new Error("no audio segments were produced");
  let start = 0;
  const segs = segFiles.map((f, i) => {
    const d = durationOf(`work/ingest/${f}`);
    const s = { seg_index: i, file: `work/ingest/${f}`, start_s: Number(start.toFixed(3)), duration_s: Number(d.toFixed(3)) };
    start += d;
    return s;
  });
  const totalS = start;

  // Budget check and signed upload URLs (live), then upload.
  if (!LOCAL) {
    let up;
    try { up = await edge("ingest_upload_urls", { count: segs.length, duration_s: Number(totalS.toFixed(1)) }); }
    catch (e) { if (String(e.message).includes("stt_budget")) out({ ok: false, errors: [String(e.message)] }, 3); throw e; }
    for (const s of segs) {
      const u = up.uploads.find((x) => x.seg_index === s.seg_index);
      const put = await fetch(u.upload_url, { method: "PUT", headers: { "Content-Type": "audio/mpeg" }, body: fs.readFileSync(s.file) });
      if (put.status !== 200) throw new Error(`segment ${s.seg_index} upload returned ${put.status}: ${(await put.text()).slice(0, 200)}`);
      s.storage_path = u.path;
    }
  }

  // Transcribe each segment (16 kHz copy keeps the upload small; timestamps are the same).
  let words = 0, credits = 0;
  const local = [];
  for (const s of segs) {
    const sttFile = s.file.replace(".mp3", "-stt.mp3");
    ffmpegStderr(["-hide_banner", "-y", "-i", s.file, "-ac", "1", "-ar", "16000", "-c:a", "libmp3lame", "-b:a", "48k", sttFile]);
    const r = await stt(sttFile);
    progress(`segment ${s.seg_index + 1}/${segs.length} transcribed (${r.words.length} words)`);
    credits += r.credits || 0;
    const abs = r.words.map((t) => [t.word.trim(), Number((s.start_s + t.start).toFixed(2)), Number((s.start_s + t.end).toFixed(2))]);
    words += abs.length;
    if (LOCAL) local.push({ seg_index: s.seg_index, start_s: s.start_s, duration_s: s.duration_s, file: s.file, words: abs });
    else await edge("save_segment", { seg_index: s.seg_index, start_s: s.start_s, duration_s: s.duration_s, storage_path: s.storage_path, words: abs });
  }

  if (LOCAL) {
    fs.writeFileSync("work/local_ingest.json", JSON.stringify({ duration_s: totalS, segments: local }));
  } else {
    await edge("finish_ingest", { duration_s: Number(totalS.toFixed(1)), segments: segs.length, bytes: downloadedBytes, stt_credits: credits });
  }
  out({ ok: true, recording_id: ctx.recording_id, duration_s: Number(totalS.toFixed(1)), segments: segs.length, words, stt_credits: credits }, 0);
} catch (e) {
  out({ ok: false, errors: [String(e.message || e)] }, 1);
}
