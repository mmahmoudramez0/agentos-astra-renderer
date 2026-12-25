// Stage 1C course clip build (make_video / revise_video for pillar course).
// Uses Ramez's real recorded voice: fetches the clip's words and signed audio URLs from the agentos-course
// Edge Function, validates work/storyboard.json, cuts the audio on word boundaries, shortens long pauses
// (keeps 0.18 s after the last word of a phrase so final Arabic consonants are not clipped), and writes
// public/work/course.wav and work/props.json for Remotion. No TTS, no AI voice label.
// Usage: node scripts/course_build.mjs           (live; needs work/wake.txt, work/config.json, work/course_config.json)
//        node scripts/course_build.mjs --local   (test; reads work/local_ingest.json from course_ingest.mjs --local)
// Exit 0 = OK, 2 = storyboard invalid (fix and rerun), 1 = other error.
import fs from "node:fs";
import { ffmpegStderr, hookProblem } from "./lib.mjs";

const LOCAL = process.argv.includes("--local");
const cfg = JSON.parse(fs.readFileSync("work/config.json", "utf8"));
const cc = JSON.parse(fs.readFileSync("work/course_config.json", "utf8"));
const sb = JSON.parse(fs.readFileSync("work/storyboard.json", "utf8"));
const FPS = cfg.fps;
const out = (o, code) => { console.log(JSON.stringify(o)); process.exit(code); };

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

const wordsOf = (t) => String(t || "").trim().split(/\s+/).filter(Boolean);
const errors = [];
const need = (cond, msg) => { if (!cond) errors.push(msg); };
const short = (val, maxWords, maxChars, label) => {
  need(typeof val === "string" && val.trim().length > 0, `${label} is required`);
  if (typeof val === "string") {
    need(wordsOf(val).length <= maxWords, `${label} must be at most ${maxWords} words`);
    need(val.length <= maxChars, `${label} must be at most ${maxChars} characters`);
  }
};
const outcome = (v, label) => need(v === "bug" || v === "fix", `${label}.outcome must be "bug" or "fix"`);
const secs = (v, label) => need(typeof v === "number" && v >= 0.1 && v <= 30, `${label} must be a number from 0.1 to 30`);
const UI = ["login", "cart", "load_time", "rbac", "bug_report"];
const TYPES = ["hook", ...UI, "steps", "term", "challenge"];

// English word display: "bug" → "Bug", "qa" → "QA" (Munsit returns English terms in lower case).
const displayWord = (w) => w.replace(/[A-Za-z][A-Za-z']*/g, (m) => {
  const k = m.toLowerCase();
  if (cc.term_case && cc.term_case[k]) return cc.term_case[k];
  return m === k ? m.charAt(0).toUpperCase() + m.slice(1) : m;
});

try {
  // 1. Storyboard shape (field limits are the same as faceless videos).
  need(sb.pillar === "course", "pillar must be course");
  need(typeof sb.moment_id === "string" && /^M-\d{5}$/.test(sb.moment_id), "moment_id must look like M-00001");
  need(typeof sb.topic === "string" && sb.topic.length > 0, "topic is required");
  need(typeof sb.clip_start_s === "number" && typeof sb.clip_end_s === "number" && sb.clip_end_s > sb.clip_start_s, "clip_start_s and clip_end_s are required numbers");
  const beats = Array.isArray(sb.beats) ? sb.beats : [];
  need(beats.length >= cc.beats_min && beats.length <= cc.beats_max, `beats must be ${cc.beats_min}-${cc.beats_max}`);
  need(beats[0] && beats[0].visual && beats[0].visual.type === "hook", "beat 1 must be a hook scene");
  { const p = hookProblem(beats[0]?.visual?.text, cfg.hook_banned_starts); if (p) errors.push(`beat 1 (hook) text: ${p}`); }
  need(beats.filter((b) => b.visual && UI.includes(b.visual.type)).length >= cc.ui_scenes_min, `use at least ${cc.ui_scenes_min} UI demo scene (${UI.join(", ")})`);
  for (let i = 1; i < beats.length; i++) if (beats[i].visual && beats[i - 1].visual && beats[i].visual.type === beats[i - 1].visual.type) errors.push(`beats ${i} and ${i + 1} use the same scene type`);
  beats.forEach((b, i) => {
    const v = b.visual || {};
    const L = `beat ${i + 1} (${v.type})`;
    need(Number.isInteger(b.start_word), `beat ${i + 1}: start_word must be an integer word index`);
    need(TYPES.includes(v.type), `beat ${i + 1}: visual.type must be one of ${TYPES.join(", ")}`);
    if (v.type === "hook") { short(v.text, 10, 48, `${L} text`); need(typeof v.emphasis === "string" && wordsOf(v.text).some((w) => w.includes(v.emphasis)), `${L} emphasis must be a word from text`); }
    if (v.type === "login") { short(v.expected, 6, 28, `${L} expected`); short(v.actual, 6, 28, `${L} actual`); outcome(v.outcome, L); }
    if (v.type === "cart") { short(v.product, 4, 22, `${L} product`); short(v.price, 3, 14, `${L} price`); short(v.note, 6, 30, `${L} note`); outcome(v.outcome, L); }
    if (v.type === "load_time") {
      short(v.label_a, 4, 20, `${L} label_a`); short(v.label_b, 4, 20, `${L} label_b`); short(v.verdict, 6, 30, `${L} verdict`);
      secs(v.seconds_a, `${L} seconds_a`); secs(v.seconds_b, `${L} seconds_b`); secs(v.threshold, `${L} threshold`); outcome(v.outcome, L);
    }
    if (v.type === "rbac") { short(v.action, 3, 18, `${L} action`); short(v.verdict, 6, 30, `${L} verdict`); outcome(v.outcome, L); }
    if (v.type === "bug_report") {
      short(v.title, 7, 34, `${L} title`);
      need(Array.isArray(v.steps) && v.steps.length >= 2 && v.steps.length <= 3, `${L} steps must have 2-3 items`);
      (v.steps || []).forEach((s, j) => short(s, 6, 30, `${L} step ${j + 1}`));
      short(v.expected, 6, 30, `${L} expected`); short(v.actual, 6, 30, `${L} actual`);
      need(["Critical", "High", "Medium", "Low"].includes(v.severity), `${L} severity must be Critical, High, Medium or Low`);
    }
    if (v.type === "steps") { need(Array.isArray(v.items) && v.items.length >= 2 && v.items.length <= 3, `${L} items must have 2-3 entries`); (v.items || []).forEach((s, j) => short(s, 5, 26, `${L} item ${j + 1}`)); }
    if (v.type === "term") { need(typeof v.term === "string" && /^[A-Za-z][A-Za-z ]{1,20}$/.test(v.term), `${L} term must be an English QA term`); short(v.explain, 8, 40, `${L} explain`); }
    if (v.type === "challenge") { short(v.scenario, 14, 80, `${L} scenario`); short(v.question, 10, 50, `${L} question`); }
  });
  need(typeof sb.youtube_title === "string" && sb.youtube_title.length > 0 && sb.youtube_title.length <= 90, "youtube_title required, at most 90 characters");
  for (const [platform, rule] of Object.entries(cfg.caption_rules)) {
    const cap = sb.captions && sb.captions[platform];
    need(typeof cap === "string" && cap.length > 0, `captions.${platform} required`);
    if (typeof cap === "string") {
      need(!cap.includes(cfg.ai_disclosure_caption), `captions.${platform} must NOT include the AI disclosure line (course clips use Ramez's real voice)`);
      for (const m of rule.must_contain) need(cap.includes(m), `captions.${platform} must contain: ${m}`);
      for (const w of cfg.caption_banned_terms || []) need(!cap.includes(w), `captions.${platform} must not mention: ${w}`);
    }
  }
  const visText = [sb.youtube_title || "", ...Object.values(sb.captions || {}), ...beats.map((b) => JSON.stringify(b.visual || {}))].join(" \n ");
  for (const u of visText.match(/https?:\/\/\S+/g) || []) if (!u.startsWith(cfg.allowed_url_prefix)) errors.push(`URL not allowed (only ${cfg.allowed_url_prefix}...): ${u}`);

  // 2. Words and audio for the clip.
  let clipWords, audio;
  if (LOCAL) {
    const li = JSON.parse(fs.readFileSync("work/local_ingest.json", "utf8"));
    clipWords = li.segments.flatMap((s) => s.words).filter((w) => w[1] >= sb.clip_start_s && w[2] <= sb.clip_end_s);
    audio = li.segments.map((s) => ({ start_s: s.start_s, duration_s: s.duration_s, file: s.file }));
  } else {
    const ctx = await edge("render_context", { clip_start_s: sb.clip_start_s, clip_end_s: sb.clip_end_s });
    need(ctx.moment.moment_id === sb.moment_id, `moment_id ${sb.moment_id} is not this task's moment (${ctx.moment.moment_id})`);
    need(sb.clip_start_s >= ctx.moment.start_s - cc.clip_adjust_s && sb.clip_end_s <= ctx.moment.end_s + cc.clip_adjust_s,
      `clip_start_s/clip_end_s must stay within ${cc.clip_adjust_s} s of the moment (${ctx.moment.start_s}-${ctx.moment.end_s})`);
    clipWords = ctx.words;
    audio = ctx.audio;
  }
  need(clipWords.length >= 20, `the clip has only ${clipWords.length} spoken words`);
  const spoken = clipWords.map((w) => w[0]).join(" ").toLowerCase();
  for (const term of cfg.banned_terms) {
    const t = term.toLowerCase();
    const hit = /[a-z]/.test(t) ? new RegExp(`(^|[^a-z])${t}([^a-z]|$)`).test(spoken) : spoken.includes(t);
    if (hit) errors.push(`banned term spoken in the clip: ${term} (choose another clip range or fail the task)`);
  }
  beats.forEach((b, i) => {
    if (i === 0) need(b.start_word === 0, "beat 1 start_word must be 0");
    else need(b.start_word > beats[i - 1].start_word && b.start_word < clipWords.length, `beat ${i + 1} start_word must be greater than beat ${i}'s and below ${clipWords.length}`);
  });
  // Caption corrections: display text only (the audio is never changed), e.g. "والاكسبكتد" → "والـ Expected".
  const fixes = Array.isArray(sb.word_fixes) ? sb.word_fixes : [];
  need(fixes.length <= Math.ceil(clipWords.length * cc.word_fix_max_ratio), `word_fixes may change at most ${Math.round(cc.word_fix_max_ratio * 100)}% of the clip's words`);
  const fixMap = new Map();
  fixes.forEach((f, j) => {
    need(Number.isInteger(f.i) && f.i >= 0 && f.i < clipWords.length && typeof f.text === "string" && f.text.trim().length > 0 && wordsOf(f.text).length <= 3,
      `word_fixes[${j}] must be {"i": <word index 0-${clipWords.length - 1}>, "text": "<1-3 words>"}`);
    fixMap.set(f.i, String(f.text).trim());
  });
  if (errors.length) out({ ok: false, errors }, 2);

  // 3. Phrases: split where the speaker pauses longer than max_pause_s; keep small pads so nothing is clipped.
  const runs = [];
  let cur = null;
  clipWords.forEach((w, i) => {
    if (!cur || w[1] - clipWords[i - 1][2] > cc.max_pause_s) {
      cur = { from: i, a: Math.max(0, w[1] - cc.pad_before_s), b: w[2] + cc.pad_after_s };
      runs.push(cur);
    } else cur.b = w[2] + cc.pad_after_s;
    cur.to = i;
  });
  for (let k = 1; k < runs.length; k++) if (runs[k].a < runs[k - 1].b) runs[k].a = runs[k - 1].b;
  let t = 0;
  runs.forEach((r) => { r.newStart = t; t += r.b - r.a; });
  const speechS = t;
  const mapT = (s, ri) => runs[ri].newStart + (s - runs[ri].a);
  const timed = [];
  // A fix of 2-3 words becomes 2-3 caption words sharing the original word's time (RTL order stays correct).
  runs.forEach((r, ri) => {
    for (let i = r.from; i <= r.to; i++) {
      const s0 = mapT(clipWords[i][1], ri), e0 = mapT(clipWords[i][2], ri);
      const parts = wordsOf(fixMap.get(i) ?? clipWords[i][0]);
      parts.forEach((p, k) => timed.push({ src: i, text: displayWord(p), s: s0 + ((e0 - s0) * k) / parts.length, e: s0 + ((e0 - s0) * (k + 1)) / parts.length }));
    }
  });
  const firstOf = (src) => timed.findIndex((w) => w.src === src);

  // 4. Audio: join the needed segments, cut the phrases, light clean-up (loudness is set later by finish.mjs).
  const needSegs = audio.filter((s) => s.start_s < runs[runs.length - 1].b + 1 && s.start_s + s.duration_s > runs[0].a - 1).sort((x, y) => x.start_s - y.start_s);
  if (needSegs.length === 0) throw new Error("no audio segment covers the clip");
  fs.mkdirSync("work/course", { recursive: true });
  const files = [];
  for (const [i, s] of needSegs.entries()) {
    let f = s.file;
    if (!f) {
      f = `work/course/seg-${i}.mp3`;
      const res = await fetch(s.url);
      if (res.status !== 200) throw new Error(`audio download returned ${res.status}`);
      fs.writeFileSync(f, Buffer.from(await res.arrayBuffer()));
    }
    files.push(f);
  }
  fs.writeFileSync("work/course/list.txt", files.map((f) => `file '${fs.realpathSync(f)}'`).join("\n"));
  ffmpegStderr(["-hide_banner", "-y", "-f", "concat", "-safe", "0", "-i", "work/course/list.txt", "-ac", "1", "-ar", "48000", "work/course/joined.wav"]);
  const base = needSegs[0].start_s;
  const parts = runs.map((r, k) => `[0:a]atrim=start=${(r.a - base).toFixed(3)}:end=${(r.b - base).toFixed(3)},asetpts=PTS-STARTPTS[p${k}]`);
  const graph = `${parts.join(";")};${runs.map((_, k) => `[p${k}]`).join("")}concat=n=${runs.length}:v=0:a=1,${cc.audio_filter}[out]`;
  fs.mkdirSync("public/work", { recursive: true });
  ffmpegStderr(["-hide_banner", "-y", "-i", "work/course/joined.wav", "-filter_complex", graph, "-map", "[out]", "-ac", "1", "-ar", "48000", "-c:a", "pcm_s16le", "public/work/course.wav"]);

  // 5. Beats: each beat runs from its start_word to the next beat's start_word (the last beat to the end of speech).
  const beatStartS = beats.map((b, i) => (i === 0 ? 0 : timed[firstOf(b.start_word)].s));
  const endS = speechS + cc.tail_s;
  const outBeats = beats.map((b, i) => {
    const from = Math.round(beatStartS[i] * FPS);
    const to = Math.round((i + 1 < beats.length ? beatStartS[i + 1] : endS) * FPS);
    const lastSrc = i + 1 < beats.length ? beats[i + 1].start_word : clipWords.length;
    const ws = timed.filter((w) => w.src >= b.start_word && w.src < lastSrc).map((w) => ({
      text: w.text, startFrame: Math.max(0, Math.floor(w.s * FPS) - from), endFrame: Math.max(Math.floor(w.s * FPS) - from + 1, Math.ceil(w.e * FPS) - from),
    }));
    return { visual: b.visual, durationInFrames: to - from, audio: "", words: ws };
  });
  outBeats.forEach((b, i) => {
    const s = b.durationInFrames / FPS;
    if (s < cc.beat_min_s || s > cc.beat_max_s) errors.push(`beat ${i + 1} lasts ${s.toFixed(1)} s; must be ${cc.beat_min_s}-${cc.beat_max_s} s (move start_word)`);
  });
  const endFrames = Math.round(cfg.end_card.seconds * FPS);
  const total = outBeats.reduce((s, b) => s + b.durationInFrames, 0) + endFrames;
  const seconds = total / FPS;
  if (seconds < cfg.duration_min_s || seconds > cfg.duration_max_s) errors.push(`video would be ${seconds.toFixed(1)} s; must be ${cfg.duration_min_s}-${cfg.duration_max_s} s. Move clip_start_s/clip_end_s to other sentence boundaries.`);
  if (errors.length) out({ ok: false, seconds, errors }, 2);

  const props = { beats: outBeats, endCard: { durationInFrames: endFrames, line1: cfg.end_card.line1, line2: cfg.end_card.line2 }, aiLabel: "", audio: "work/course.wav", headerLabel: cc.header_label };
  fs.writeFileSync("work/props.json", JSON.stringify(props));
  fs.writeFileSync("work/clip_words.json", JSON.stringify(timed.map((w) => ({ i: w.src, w: w.text, s: Number(w.s.toFixed(2)) }))));
  out({ ok: true, seconds, frames: total, words: timed.length, pauses_shortened: runs.length - 1, errors: [] }, 0);
} catch (e) {
  out({ ok: false, errors: [String(e.message || e)] }, 1);
}
