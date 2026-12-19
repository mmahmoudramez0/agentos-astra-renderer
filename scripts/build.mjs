// Validates work/storyboard.json against work/config.json, voices every beat with ElevenLabs,
// and writes work/props.json for Remotion. Exit 0 = OK, 2 = storyboard invalid, 1 = other error.
// Usage: node scripts/build.mjs            (live, needs ELEVENLABS_API_KEY)
//        node scripts/build.mjs --dry      (offline test: tone audio, even word timing)
import fs from "node:fs";
import { runFfmpeg } from "./lib.mjs";

const DRY = process.argv.includes("--dry");
const cfg = JSON.parse(fs.readFileSync("work/config.json", "utf8"));
const sb = JSON.parse(fs.readFileSync("work/storyboard.json", "utf8"));
const FPS = cfg.fps;

const words = (t) => t.trim().split(/\s+/).filter(Boolean);
const sentences = (t) => t.split(/[.!?؟\n]+/).map((s) => s.trim()).filter(Boolean);
const latinCount = (t) => words(t).filter((w) => /[A-Za-z]/.test(w)).length;

const errors = [];
const need = (cond, msg) => { if (!cond) errors.push(msg); };

need(sb.pillar === "faceless", "pillar must be faceless in Stage 1B");
need(typeof sb.topic === "string" && sb.topic.length > 0, "topic is required");
need(Array.isArray(sb.beats) && sb.beats.length >= cfg.beats_min && sb.beats.length <= cfg.beats_max,
  `beats must be ${cfg.beats_min}-${cfg.beats_max}`);
const beats = Array.isArray(sb.beats) ? sb.beats : [];
const allNarration = beats.map((b) => b.narration || "").join(" ");
const wc = words(allNarration).length;
need(wc >= cfg.words_min && wc <= cfg.words_max, `narration has ${wc} words; must be ${cfg.words_min}-${cfg.words_max}`);
need(typeof sb.hook === "string" && words(sb.hook).length <= cfg.hook_max_words, `hook must be at most ${cfg.hook_max_words} words`);
need(beats.length > 0 && typeof sb.hook === "string" && (beats[0].narration || "").trim().startsWith(sb.hook.trim()),
  "beat 1 narration must start with the hook");
need(!/[0-9\u0660-\u0669]/.test(allNarration), "narration must write numbers as spoken words, no digits");
for (const s of sentences(allNarration)) {
  if (words(s).length > cfg.sentence_max_words) errors.push(`sentence over ${cfg.sentence_max_words} words: "${s}"`);
  if (latinCount(s) > cfg.latin_tokens_per_sentence_max) errors.push(`too many English words in: "${s}"`);
}
const allowedVisuals = ["title", "bug", "fix", "steps", "term"];
beats.forEach((b, i) => {
  const v = b.visual || {};
  need(typeof b.narration === "string" && b.narration.trim().length > 0, `beat ${i + 1}: narration required`);
  need(allowedVisuals.includes(v.type), `beat ${i + 1}: visual.type must be one of ${allowedVisuals.join(", ")}`);
  if (["title", "bug", "fix"].includes(v.type)) need(typeof v.text === "string" && words(v.text).length <= 10, `beat ${i + 1}: visual.text required, at most 10 words`);
  if (v.type === "steps") need(Array.isArray(v.items) && v.items.length >= 2 && v.items.length <= 3 && v.items.every((x) => typeof x === "string" && words(x).length <= 6), `beat ${i + 1}: steps needs 2-3 items of at most 6 words`);
  if (v.type === "term") need(typeof v.term === "string" && /^[A-Za-z][A-Za-z ]{1,24}$/.test(v.term) && typeof v.explain === "string" && words(v.explain).length <= 10, `beat ${i + 1}: term needs an English term and an explain of at most 10 words`);
});
const cta = (cfg.cta_variants || []).find((c) => c.id === sb.cta_variant_id);
need(Boolean(cta), "cta_variant_id must be one of config.cta_variants");
need(sb.cta_variant_id !== sb.previous_cta_variant_id, "cta_variant_id must differ from previous_cta_variant_id");
if (cta && beats.length) need((beats[beats.length - 1].narration || "").includes(cta.text), "last beat narration must contain the chosen CTA text exactly");
need(typeof sb.youtube_title === "string" && sb.youtube_title.length > 0 && sb.youtube_title.length <= 90, "youtube_title required, at most 90 characters");
for (const [platform, rule] of Object.entries(cfg.caption_rules)) {
  const cap = sb.captions && sb.captions[platform];
  need(typeof cap === "string" && cap.length > 0, `captions.${platform} required`);
  if (typeof cap === "string") {
    need(cap.includes(cfg.ai_disclosure_caption), `captions.${platform} must include the AI disclosure line`);
    for (const m of rule.must_contain) need(cap.includes(m), `captions.${platform} must contain: ${m}`);
  }
}
const everything = [allNarration, sb.youtube_title || "", ...Object.values(sb.captions || {}),
  ...beats.map((b) => JSON.stringify(b.visual || {}))].join(" \n ");
const urls = everything.match(/https?:\/\/\S+/g) || [];
for (const u of urls) if (!u.startsWith(cfg.allowed_url_prefix)) errors.push(`URL not allowed (only ${cfg.allowed_url_prefix}...): ${u}`);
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

const wordTimes = (text, alignment) => {
  const out = [];
  let cur = null;
  alignment.characters.forEach((ch, i) => {
    if (/\s/.test(ch)) { if (cur) { out.push(cur); cur = null; } return; }
    if (!cur) cur = { text: "", start: alignment.character_start_times_seconds[i], end: 0 };
    cur.text += ch;
    cur.end = alignment.character_end_times_seconds[i];
  });
  if (cur) out.push(cur);
  return out;
};

const tts = async (text, file) => {
  if (DRY) {
    const ws = words(text);
    const dur = Math.max(1.5, ws.length * 0.38);
    runFfmpeg(["-y", "-f", "lavfi", "-i", `sine=frequency=220:sample_rate=44100:duration=${dur}`, "-af", "volume=-12dB", "-c:a", "libmp3lame", "-b:a", "128k", file]);
    const chars = [], starts = [], ends = [];
    let t = 0;
    ws.forEach((w, wi) => {
      const per = 0.38 / w.length;
      for (const ch of w) { chars.push(ch); starts.push(t); t += per; ends.push(t); }
      if (wi < ws.length - 1) { chars.push(" "); starts.push(t); ends.push(t); }
    });
    return { alignment: { characters: chars, character_start_times_seconds: starts, character_end_times_seconds: ends } };
  }
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${cfg.voice_id}/with-timestamps?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY || "", "Content-Type": "application/json" },
    body: JSON.stringify({ text, model_id: cfg.model_id }),
  });
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${(await res.text()).slice(0, 500)}`);
  const data = await res.json();
  fs.writeFileSync(file, Buffer.from(data.audio_base64, "base64"));
  return data;
};

try {
  const outBeats = [];
  for (let i = 0; i < beats.length; i++) {
    const name = `work/beat-${String(i + 1).padStart(2, "0")}.mp3`;
    const data = await tts(beats[i].narration, `public/${name}`);
    const wt = wordTimes(beats[i].narration, data.alignment);
    const lastEnd = wt.length ? wt[wt.length - 1].end : 1;
    outBeats.push({
      visual: beats[i].visual,
      durationInFrames: Math.ceil(lastEnd * FPS) + 9,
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
