// Validates work/storyboard.json against work/config.json, voices every beat with Munsit
// (Saudi voice, word timestamps in the same call) and writes work/props.json for Remotion.
// Exit 0 = OK, 2 = storyboard invalid (fix and rerun), 1 = TTS or other error.
// Usage: node scripts/build.mjs        (live, needs MUNSIT_API_KEY)
//        node scripts/build.mjs --dry  (offline test: tone audio, even word timing)
import fs from "node:fs";
import { runFfmpeg, hookProblem } from "./lib.mjs";

const DRY = process.argv.includes("--dry");
const cfg = JSON.parse(fs.readFileSync("work/config.json", "utf8"));
const sb = JSON.parse(fs.readFileSync("work/storyboard.json", "utf8"));
const FPS = cfg.fps;

const words = (t) => String(t || "").trim().split(/\s+/).filter(Boolean);
const sentences = (t) => t.split(/[.!?؟\n]+/).map((s) => s.trim()).filter(Boolean);
const latinCount = (t) => words(t).filter((w) => /[A-Za-z]/.test(w)).length;

const errors = [];
const need = (cond, msg) => { if (!cond) errors.push(msg); };
const short = (val, maxWords, maxChars, label) => {
  need(typeof val === "string" && val.trim().length > 0, `${label} is required`);
  if (typeof val === "string") {
    need(words(val).length <= maxWords, `${label} must be at most ${maxWords} words`);
    need(val.length <= maxChars, `${label} must be at most ${maxChars} characters`);
  }
};
const outcome = (v, label) => need(v === "bug" || v === "fix", `${label}.outcome must be "bug" or "fix"`);
const secs = (v, label) => need(typeof v === "number" && v >= 0.1 && v <= 30, `${label} must be a number from 0.1 to 30`);

const UI = ["login", "cart", "load_time", "rbac", "bug_report"];
const TYPES = ["hook", ...UI, "steps", "term", "challenge"];

need(sb.pillar === "faceless", "pillar must be faceless");
need(typeof sb.topic === "string" && sb.topic.length > 0, "topic is required");
const beats = Array.isArray(sb.beats) ? sb.beats : [];
need(beats.length >= cfg.beats_min && beats.length <= cfg.beats_max, `beats must be ${cfg.beats_min}-${cfg.beats_max}`);
need(beats[0] && beats[0].visual && beats[0].visual.type === "hook", "beat 1 must be a hook scene");
need(beats.length > 0 && beats[beats.length - 1].visual && beats[beats.length - 1].visual.type === "challenge", "the last beat must be a challenge scene");
need(beats.filter((b) => b.visual && UI.includes(b.visual.type)).length >= cfg.ui_scenes_min, `use at least ${cfg.ui_scenes_min} UI demo scenes (${UI.join(", ")})`);
for (let i = 1; i < beats.length; i++) if (beats[i].visual && beats[i - 1].visual && beats[i].visual.type === beats[i - 1].visual.type) errors.push(`beats ${i} and ${i + 1} use the same scene type`);

const allNarration = beats.map((b) => b.narration || "").join(" ");
const wc = words(allNarration).length;
need(wc >= cfg.words_min && wc <= cfg.words_max, `narration has ${wc} words; must be ${cfg.words_min}-${cfg.words_max}`);
need(typeof sb.hook === "string" && words(sb.hook).length <= cfg.hook_max_words, `hook must be at most ${cfg.hook_max_words} words`);
need(beats.length > 0 && typeof sb.hook === "string" && (beats[0].narration || "").trim().startsWith(sb.hook.trim()), "beat 1 narration must start with the hook");
for (const [label, text] of [["hook", sb.hook], ["beat 1 (hook) text", beats[0]?.visual?.text]]) {
  const p = hookProblem(text, cfg.hook_banned_starts);
  if (p) errors.push(`${label}: ${p}`);
}
need(!/[0-9\u0660-\u0669]/.test(allNarration), "narration must write numbers as spoken words, no digits");
need(!/[\[\]<>]/.test(allNarration), "narration must not contain [ ] < > characters");
for (const s of sentences(allNarration)) {
  if (words(s).length > cfg.sentence_max_words) errors.push(`sentence over ${cfg.sentence_max_words} words: "${s}"`);
  if (latinCount(s) > cfg.latin_tokens_per_sentence_max) errors.push(`too many English words in: "${s}"`);
}
const questions = (allNarration.match(/[?؟]/g) || []).length;
const exclamations = (allNarration.match(/!/g) || []).length;
need(questions >= (cfg.questions_min || 0), `narration needs at least ${cfg.questions_min} direct questions to the viewer ending in ؟ (has ${questions})`);
need(exclamations >= (cfg.exclamations_min || 0), `narration needs at least ${cfg.exclamations_min} short reaction ending in ! (has ${exclamations})`);
const narrationTokens = new Set(words(allNarration.replace(/[.,!?؟،:؛]/g, " ")));
for (const w of cfg.dialect_banned_words) if (narrationTokens.has(w)) errors.push(`not Saudi dialect: "${w}" (use natural Saudi Arabic)`);

beats.forEach((b, i) => {
  const v = b.visual || {};
  const L = `beat ${i + 1} (${v.type})`;
  need(typeof b.narration === "string" && b.narration.trim().length > 0, `beat ${i + 1}: narration required`);
  need(TYPES.includes(v.type), `beat ${i + 1}: visual.type must be one of ${TYPES.join(", ")}`);
  if (v.type === "hook") {
    short(v.text, 10, 48, `${L} text`);
    need(typeof v.emphasis === "string" && words(v.text).some((w) => w.includes(v.emphasis)), `${L} emphasis must be a word from text`);
  }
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
  if (v.type === "steps") {
    need(Array.isArray(v.items) && v.items.length >= 2 && v.items.length <= 3, `${L} items must have 2-3 entries`);
    (v.items || []).forEach((s, j) => short(s, 5, 26, `${L} item ${j + 1}`));
  }
  if (v.type === "term") {
    need(typeof v.term === "string" && /^[A-Za-z][A-Za-z ]{1,20}$/.test(v.term), `${L} term must be an English QA term`);
    short(v.explain, 8, 40, `${L} explain`);
  }
  if (v.type === "challenge") { short(v.scenario, 14, 80, `${L} scenario`); short(v.question, 10, 50, `${L} question`); }
});

const cta = (cfg.cta_variants || []).find((c) => c.id === sb.cta_variant_id);
need(Boolean(cta), "cta_variant_id must be one of config.cta_variants");
need(sb.cta_variant_id !== sb.previous_cta_variant_id, "cta_variant_id must differ from previous_cta_variant_id");
if (cta && beats.length) need((beats[beats.length - 1].narration || "").includes(cta.text), "the challenge beat narration must contain the chosen CTA text exactly");
need(typeof sb.youtube_title === "string" && sb.youtube_title.length > 0 && sb.youtube_title.length <= 90, "youtube_title required, at most 90 characters");
for (const [platform, rule] of Object.entries(cfg.caption_rules)) {
  const cap = sb.captions && sb.captions[platform];
  need(typeof cap === "string" && cap.length > 0, `captions.${platform} required`);
  if (typeof cap === "string") {
    need(cap.includes(cfg.ai_disclosure_caption), `captions.${platform} must include the AI disclosure line`);
    for (const m of rule.must_contain) need(cap.includes(m), `captions.${platform} must contain: ${m}`);
    for (const w of cfg.caption_banned_terms || []) need(!cap.includes(w), `captions.${platform} must not mention: ${w}`);
  }
}
const everything = [allNarration, sb.youtube_title || "", ...Object.values(sb.captions || {}), ...beats.map((b) => JSON.stringify(b.visual || {}))].join(" \n ");
for (const u of everything.match(/https?:\/\/\S+/g) || []) if (!u.startsWith(cfg.allowed_url_prefix)) errors.push(`URL not allowed (only ${cfg.allowed_url_prefix}...): ${u}`);
const noUrls = everything.replace(/https?:\/\/\S+/g, " ").toLowerCase();
for (const term of cfg.banned_terms) {
  const t = term.toLowerCase();
  const hit = /[a-z]/.test(t) ? new RegExp(`(^|[^a-z])${t.replace(/[.]/g, "\\.")}([^a-z]|$)`).test(noUrls) : noUrls.includes(t);
  if (hit) errors.push(`banned term used: ${term}`);
}

if (errors.length) {
  console.log(JSON.stringify({ ok: false, errors }, null, 2));
  process.exit(2);
}

fs.mkdirSync("public/work", { recursive: true });

const wavHeader = (dataBytes, rate) => {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + dataBytes, 4); h.write("WAVE", 8); h.write("fmt ", 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(dataBytes, 40);
  return h;
};

const wordTimes = (alignment) => {
  const out = [];
  let cur = null;
  alignment.characters.forEach((ch, i) => {
    if (/\s/.test(ch)) { cur = null; return; }
    if (!cur) { cur = { text: "", start: alignment.character_start_times_seconds[i], end: 0 }; out.push(cur); }
    cur.text += ch;
    cur.end = alignment.character_end_times_seconds[i];
  });
  return out;
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const tts = async (text, file) => {
  const t = cfg.tts;
  if (DRY) {
    const ws = words(text);
    const dur = Math.max(1.5, ws.length * 0.34);
    runFfmpeg(["-y", "-f", "lavfi", "-i", `sine=frequency=220:sample_rate=${t.sample_rate}:duration=${dur}`, "-af", "volume=-12dB", "-ac", "1", "-c:a", "pcm_s16le", file]);
    const chars = [], starts = [], ends = [];
    let x = 0;
    ws.forEach((w, wi) => {
      const per = 0.34 / w.length;
      for (const ch of w) { chars.push(ch); starts.push(x); x += per; ends.push(x); }
      if (wi < ws.length - 1) { chars.push(" "); starts.push(x); ends.push(x); }
    });
    return { characters: chars, character_start_times_seconds: starts, character_end_times_seconds: ends };
  }
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(`https://api.munsit.com/api/v1/text-to-speech/${t.model_id}/with-timestamps`, {
      method: "POST",
      headers: { "x-api-key": process.env.MUNSIT_API_KEY || "", "Content-Type": "application/json" },
      body: JSON.stringify({ voice_id: t.voice_id, text, stability: t.stability, speed: t.speed, sample_rate: t.sample_rate }),
    });
    if (res.status === 429 && attempt < 4) { await sleep(5000 * attempt); continue; }
    if (!res.ok) throw new Error(`Munsit ${res.status}: ${(await res.text()).slice(0, 400)}`);
    const body = await res.text();
    const chunks = [];
    let alignment = null;
    for (const line of body.split("\n")) {
      if (!line.trim()) continue;
      const msg = JSON.parse(line);
      if (msg.audio_base64) chunks.push(Buffer.from(msg.audio_base64, "base64"));
      if (msg.alignment) alignment = msg.alignment;
    }
    if (!alignment || !chunks.length) throw new Error("Munsit returned no audio or no alignment");
    const pcm = Buffer.concat(chunks);
    fs.writeFileSync(file, Buffer.concat([wavHeader(pcm.length, t.sample_rate), pcm]));
    return alignment;
  }
  throw new Error("Munsit kept returning 429");
};

try {
  const outBeats = [];
  for (let i = 0; i < beats.length; i++) {
    const name = `work/beat-${String(i + 1).padStart(2, "0")}.wav`;
    const alignment = await tts(beats[i].narration, `public/${name}`);
    const wt = wordTimes(alignment);
    const lastEnd = wt.length ? wt[wt.length - 1].end : 1;
    outBeats.push({
      visual: beats[i].visual,
      durationInFrames: Math.ceil(lastEnd * FPS) + 12,
      audio: name,
      words: wt.map((w) => ({ text: w.text, startFrame: Math.floor(w.start * FPS), endFrame: Math.max(Math.floor(w.start * FPS) + 1, Math.ceil(w.end * FPS)) })),
    });
  }
  const endFrames = Math.round(cfg.end_card.seconds * FPS);
  const props = { beats: outBeats, endCard: { durationInFrames: endFrames, line1: cfg.end_card.line1, line2: cfg.end_card.line2 }, aiLabel: cfg.ai_label };
  const total = outBeats.reduce((s, b) => s + b.durationInFrames, 0) + endFrames;
  fs.writeFileSync("work/props.json", JSON.stringify(props));
  const seconds = total / FPS;
  const okDur = seconds >= cfg.duration_min_s && seconds <= cfg.duration_max_s;
  console.log(JSON.stringify({ ok: okDur, seconds, frames: total, words: wc, errors: okDur ? [] : [`video would be ${seconds.toFixed(1)} s; must be ${cfg.duration_min_s}-${cfg.duration_max_s} s. Shorten or lengthen the narration.`] }));
  process.exit(okDur ? 0 : 2);
} catch (e) {
  console.log(JSON.stringify({ ok: false, errors: [String(e.message || e)] }));
  process.exit(1);
}
