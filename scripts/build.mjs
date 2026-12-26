// Validates work/storyboard.json against work/config.json, voices it with Munsit in one continuous take (Egyptian script,
// phonetic spelling, emotion tags, word timestamps), listens back to every take with Munsit speech-to-text and keeps the
// one that is spoken most accurately, tightens the pauses, mixes the sound design and writes work/props.json for Remotion.
// Exit 0 = OK, 2 = storyboard invalid or a word is not spoken correctly (fix and rerun), 1 = TTS or other error,
// 3 = no voice credits: the Munsit balance is empty or this task used its voice requests (never retry by itself).
// Usage: node scripts/build.mjs        (live, needs MUNSIT_API_KEY)
//        node scripts/build.mjs --dry  (offline test: tone audio, even word timing)
import fs from "node:fs";
import crypto from "node:crypto";
import { runFfmpeg, hookProblem } from "./lib.mjs";
import { validateVisual, validateScenes, validateEscalation, PHASES, wordsOf, norm } from "./scenes.mjs";
import { mix } from "./sfx.mjs";

const DRY = process.argv.includes("--dry");
const base = JSON.parse(fs.readFileSync("work/config.json", "utf8"));
const sb = JSON.parse(fs.readFileSync("work/storyboard.json", "utf8"));
// The script format ("arc30" or "escalation") overrides words, beats and length.
const FORMAT = sb.format || "arc30";
const cfg = { ...base, ...((base.formats || {})[FORMAT] || {}) };
const FPS = cfg.fps;
const TONES = ["angry", "excited", "serious", "happy", "calm", "sad", "fearful"];

const words = wordsOf;
const sentences = (t) => t.split(/[.!?؟\n]+/).map((s) => s.trim()).filter(Boolean);
const latinCount = (t) => words(t).filter((w) => /[A-Za-z]/.test(w)).length;

const errors = [];
const need = (cond, msg) => { if (!cond) errors.push(msg); };
need(sb.pillar === "faceless", "pillar must be faceless");
need(typeof sb.topic === "string" && sb.topic.length > 0, "topic is required");
need(FORMAT === "arc30" || Boolean((base.formats || {})[FORMAT]), `format must be arc30 or one of ${Object.keys(base.formats || {}).join(", ")}`);
const beats = Array.isArray(sb.beats) ? sb.beats : [];
need(beats.length >= cfg.beats_min && beats.length <= cfg.beats_max, `beats must be ${cfg.beats_min}-${cfg.beats_max}`);
need(beats.length > 0 && beats[beats.length - 1].visual && beats[beats.length - 1].visual.type === "waitlist", "the last beat must be a waitlist scene");
need(beats.filter((x) => x.visual && x.visual.type === "waitlist").length === 1, "only the last beat may be a waitlist scene");
validateScenes(beats, need, { demoMin: cfg.demo_scenes_min });
if (FORMAT === "escalation") validateEscalation(beats, need); else need(!beats.some((b) => b.visual?.type === "verdict"), "verdict scenes belong to the escalation format");

const allNarration = beats.map((b) => b.narration || "").join(" ");
const wc = words(allNarration).length;
need(wc >= cfg.words_min && wc <= cfg.words_max, `narration has ${wc} words; must be ${cfg.words_min}-${cfg.words_max}`);
need(typeof sb.hook === "string" && words(sb.hook).length <= cfg.hook_max_words, `hook must be at most ${cfg.hook_max_words} words`);
need(beats.length > 0 && typeof sb.hook === "string" && (beats[0].narration || "").trim().startsWith(sb.hook.trim()), "beat 1 narration must start with the hook");
for (const [label, text] of [["hook", sb.hook], ["beat 1 (hook) line1", `${beats[0]?.visual?.line1_small} ${beats[0]?.visual?.line1_big}`]]) {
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
{ const hookWords = words(beats[0]?.narration).length; need(hookWords >= cfg.hook_words_min && hookWords <= cfg.hook_words_max, `beat 1 narration has ${hookWords} words; must be ${cfg.hook_words_min}-${cfg.hook_words_max}`); }
need(questions >= (cfg.questions_min || 0), `narration needs at least ${cfg.questions_min} direct questions to the viewer ending in ؟ (has ${questions})`);
need(exclamations >= (cfg.exclamations_min || 0), `narration needs at least ${cfg.exclamations_min} short reaction ending in ! (has ${exclamations})`);
const narrationTokens = new Set(words(allNarration.replace(/[.,!?؟،:؛]/g, " ")));
for (const w of cfg.dialect_banned_words) if (narrationTokens.has(w)) errors.push(`not Egyptian dialect: "${w}" (use spoken Egyptian Arabic)`);

beats.forEach((b, i) => {
  const L = `beat ${i + 1} (${b.visual?.type}):`;
  need(typeof b.narration === "string" && b.narration.trim().length > 0, `${L} narration required`);
  need(typeof b.say === "string" && b.say.trim().length > 0, `${L} say required (the same words, spelled the way they are pronounced)`);
  const n = words(b.narration), p = words(b.say);
  need(n.length === p.length, `${L} say has ${p.length} words but narration has ${n.length}; write exactly one spoken word for each written word`);
  n.forEach((w, k) => { if (/[A-Za-z]/.test(w) && p[k] !== undefined) need(p[k].replace(/[^A-Za-z]/g, "") === w.replace(/[^A-Za-z]/g, ""), `${L} English word "${w}" must stay the same in say (got "${p[k]}")`); });
  need(!/[0-9\u0660-\u0669\[\]<>]/.test(b.say || ""), `${L} say must not contain digits or [ ] < >`);
  need(b.tone === undefined || TONES.includes(b.tone), `${L} tone must be one of ${TONES.join(", ")}`);
  if (b.visual) validateVisual(b.visual, L, n, need);
});

const cta = (cfg.cta_variants || []).find((c) => c.id === sb.cta_variant_id);
need(Boolean(cta), "cta_variant_id must be one of config.cta_variants");
need(sb.cta_variant_id !== sb.previous_cta_variant_id, "cta_variant_id must differ from previous_cta_variant_id");
if (cta && beats.length) need((beats[beats.length - 1].narration || "").includes(cta.text), "the waitlist beat narration must contain the chosen CTA text exactly");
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

const AR = (w) => norm(w).replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/ث/g, "ت").replace(/ذ/g, "د").replace(/[اه]$/, "").replace(/^و(?=.{3})/, "");
const near = (a, b) => { // same word, allowing one different letter in words of 4 letters or more
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  let j = 0; while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return Math.max(a.length, b.length) - i - j <= 1;
};
// Which Arabic words of the script were not heard back.
const missed = (heard) => {
  const H = words(heard).map(AR), joined = H.join(""), out = [];
  let at = 0;
  beats.forEach((b, bi) => words(b.narration).forEach((w) => {
    if (/[A-Za-z]/.test(w) || norm(w).length < 3) return;
    const t = AR(w);
    let k = -1;
    for (let i = at; i < Math.min(H.length, at + 9); i++) if (near(t, H[i]) || (H[i + 1] && t === H[i] + H[i + 1])) { k = i; break; }
    if (k >= 0) at = k + 1; else if (!joined.includes(t)) out.push({ beat: bi + 1, word: w });
  }));
  return out;
};
const checked = beats.flatMap((b) => words(b.narration)).filter((w) => !/[A-Za-z]/.test(w) && norm(w).length >= 3).length;

// Credit guard. Every paid voice request of this task is counted in work/voice_budget.json, over all runs of this script.
class NoCredits extends Error {}
const BUDGET = "work/voice_budget.json", MAX_REQ = cfg.tts.max_requests_per_task ?? 6;
const used = () => (fs.existsSync(BUDGET) ? JSON.parse(fs.readFileSync(BUDGET, "utf8")).used : 0);
const count = () => fs.writeFileSync(BUDGET, JSON.stringify({ used: used() + 1 }));

const post = async (path, init, paid = false) => {
  for (let attempt = 1; attempt <= 4; attempt++) {
    if (paid && used() >= MAX_REQ) throw new NoCredits(`voice_limit: this task used its ${MAX_REQ} voice requests`);
    const res = await fetch(`https://api.munsit.com/api/v1/${path}`, { method: "POST", ...init, headers: { "x-api-key": process.env.MUNSIT_API_KEY || "", ...(init.headers || {}) } });
    if (res.status === 402) throw new NoCredits("munsit_credits_empty: top up Munsit, then approve this task");
    if (paid && res.status !== 429) count();
    if ((res.status === 429 || (res.status >= 500 && (!paid || attempt < 2))) && attempt < 4) { await sleep(5000 * attempt); continue; }
    if (!res.ok) throw new Error(`Munsit ${res.status}: ${(await res.text()).slice(0, 400)}`);
    return res;
  }
  throw new Error("Munsit kept returning errors");
};

// A verdict stays on screen for a moment before the next scene: the stamp is the payoff.
const pauseAfter = (i) => { const v = beats[i].visual || {}; return i === 0 ? cfg.pause_hook_s : v.type === "verdict" ? (v.result === "pass" ? cfg.pause_pass_s ?? 0.9 : cfg.pause_fail_s ?? 0.5) : cfg.pause_beat_s; };
const toneOf = (i) => beats[i].tone || (i === 0 ? "angry" : i === beats.length - 1 ? "happy" : "serious");
const speech = () => beats.map((b, i) => `${i === 0 || toneOf(i) !== toneOf(i - 1) ? `[${toneOf(i)}] ` : ""}${b.say.trim()}${i < beats.length - 1 ? ` <break time="${i === 0 ? 260 : 120}ms"/>` : ""}`).join(" ");

const take = async () => {
  const t = cfg.tts, SR = t.sample_rate;
  const res = await post(`text-to-speech/${t.model_id}/with-timestamps`, { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ voice_id: t.voice_id, text: speech(), stability: t.stability, speed: t.speed, sample_rate: SR }) }, true);
  const pcm = [], timed = [];
  for (const line of (await res.text()).split("\n")) {
    if (!line.trim()) continue;
    const msg = JSON.parse(line);
    if (msg.audio_base64) pcm.push(Buffer.from(msg.audio_base64, "base64"));
    if (msg.alignment) timed.push(...wordTimes(msg.alignment));
  }
  const w = timed.filter((x) => !/^(<break|time=|\[)/.test(x.text)), flat = beats.flatMap((b, bi) => words(b.narration).map((text) => ({ b: bi, text })));
  if (!pcm.length || w.length !== flat.length) throw new Error(`Munsit returned ${w.length} timed words, expected ${flat.length}`);
  const raw = Buffer.concat(pcm), wav = Buffer.concat([wavHeader(raw.length, SR), raw]);
  const form = new FormData();
  form.append("model", "munsit"); form.append("file", new Blob([wav], { type: "audio/wav" }), "take.wav");
  const j = await (await post("audio/transcribe", { body: form })).json();
  const heard = (j.data && j.data.transcription) || j.transcription || "";
  const miss = missed(heard);
  return { raw, words: flat.map((x, i) => ({ ...x, s: w[i].start, e: w[i].end })), miss, match: 1 - miss.length / Math.max(1, checked), heard, seconds: raw.length / 2 / SR };
};

// Deliberate micro-pauses: cut at the quietest point between two words and insert silence.
const tighten = (t) => {
  const SR = cfg.tts.sample_rate, y = new Int16Array(t.raw.buffer.slice(t.raw.byteOffset, t.raw.byteOffset + t.raw.length)), W = t.words, L = cfg.lead_s;
  const rms = (c) => { let s = 0, n = 0; for (let i = Math.max(0, Math.round((c - 0.012) * SR)); i < Math.min(y.length, Math.round((c + 0.012) * SR)); i++) { s += y[i] * y[i]; n++; } return n ? Math.sqrt(s / n) : 1e9; };
  const out = [new Int16Array(Math.round(L * SR))], shift = [[0, L]];
  let pos = 0, tot = L;
  for (let i = 0; i < W.length - 1; i++) {
    if (W[i].b === W[i + 1].b) continue;
    const p = pauseAfter(W[i].b);
    let c = W[i].e, best = 1e9;
    for (let x = W[i].e - 0.06; x <= W[i + 1].s + 0.06; x += 0.005) { const r = rms(x); if (r < best) { best = r; c = x; } }
    const seg = y.slice(Math.round(pos * SR), Math.round(c * SR)), n = Math.round(0.006 * SR);
    for (let k = 0; k < n && k < seg.length; k++) seg[seg.length - 1 - k] = Math.round((seg[seg.length - 1 - k] * k) / n);
    out.push(seg, new Int16Array(Math.round(p * SR))); pos = c; tot += p; shift.push([c, tot]);
  }
  out.push(y.slice(Math.round(pos * SR)));
  const n = out.reduce((s, a) => s + a.length, 0), all = new Int16Array(n); let o = 0; for (const a of out) { all.set(a, o); o += a.length; }
  const at = (x) => x + shift.filter((q) => x >= q[0] - 1e-6).pop()[1];
  const body = Buffer.from(all.buffer);
  fs.writeFileSync("public/work/voice.wav", Buffer.concat([wavHeader(body.length, SR), body]));
  return W.map((w, i) => { const s = at(w.s); return { ...w, s, e: Math.min(s + (w.e - w.s), i + 1 < W.length ? at(W[i + 1].s) : 1e9) }; });
};

try {
  let timed, info = {};
  if (DRY) {
    let x = cfg.lead_s;
    timed = beats.flatMap((b, bi) => { const r = words(b.narration).map((text) => { const s = x; x += 0.38; return { b: bi, text, s, e: x - 0.03 }; }); x += pauseAfter(bi); return r; });
    runFfmpeg(["-y", "-f", "lavfi", "-i", `sine=frequency=220:sample_rate=48000:duration=${x}`, "-af", "volume=-12dB", "-ac", "1", "-c:a", "pcm_s16le", "public/work/voice.wav"]);
  } else {
    // Same words, same voice settings: reuse the recorded take. A change to the visuals only costs no credits.
    const key = crypto.createHash("sha256").update(JSON.stringify([speech(), beats.map((b) => b.narration), cfg.tts.voice_id, cfg.tts.model_id, cfg.tts.stability, cfg.tts.speed, cfg.tts.sample_rate])).digest("hex").slice(0, 16);
    const file = `work/take_${key}`, reused = fs.existsSync(`${file}.json`);
    let best = reused ? { ...JSON.parse(fs.readFileSync(`${file}.json`, "utf8")), raw: fs.readFileSync(`${file}.pcm`) } : null; const log = [];
    // A take of the wrong length stays the wrong length: do not pay for a second one.
    const added = cfg.lead_s + beats.slice(0, -1).reduce((x, _, i) => x + pauseAfter(i), 0) + cfg.end_card.seconds;
    const fits = (t) => t.seconds + added > cfg.faceless_min_s - 1 && t.seconds + added < cfg.faceless_max_s + 1;
    for (let k = 0; k < cfg.tts.takes && !reused; k++) {
      if (best && used() >= MAX_REQ) break;
      let t;
      try { t = await take(); } catch (e) { if (best && e instanceof NoCredits) break; throw e; } // keep the take already paid for
      log.push({ match: Number(t.match.toFixed(3)), seconds: Number(t.seconds.toFixed(1)), missed: t.miss.map((m) => m.word) });
      if (!best || t.match > best.match) best = t;
      if (best.match >= cfg.tts.good_match || !fits(t)) break;
    }
    if (!reused && best.match >= cfg.tts.min_match) { const { raw, ...rest } = best; fs.writeFileSync(`${file}.pcm`, raw); fs.writeFileSync(`${file}.json`, JSON.stringify(rest)); }
    info = { takes: log, reused, voice_requests_left: MAX_REQ - used(), match: Number(best.match.toFixed(3)) };
    if (best.match < cfg.tts.min_match) { console.log(JSON.stringify({ ok: false, ...info, errors: best.miss.map((m) => `beat ${m.beat}: "${m.word}" is not spoken clearly; respell it in say (full tashkeel) or use another word`) }, null, 2)); process.exit(2); }
    timed = tighten(best);
  }
  const F = (t) => Math.round(t * FPS), first = beats.map((_, i) => timed.find((w) => w.b === i).s);
  const startF = first.map((t, i) => (i === 0 ? 0 : F(t))), lastE = F(timed[timed.length - 1].e);
  const outBeats = beats.map((b, i) => {
    const from = startF[i], to = i + 1 < beats.length ? startF[i + 1] : lastE + 4;
    return { visual: b.visual, durationInFrames: to - from, words: timed.filter((w) => w.b === i).map((w) => ({ text: w.text, startFrame: Math.max(0, F(w.s) - from), endFrame: Math.max(F(w.s) - from + 1, F(w.e) - from) })) };
  });
  const endFrames = Math.round(cfg.end_card.seconds * FPS);
  const props = { beats: outBeats, endCard: { durationInFrames: endFrames, line1: cfg.end_card.line1, line2: cfg.end_card.line2, question: cfg.end_card.question }, aiLabel: cfg.ai_label, headerLabel: "", audio: "work/mix.wav", format: FORMAT, limits: { min_s: cfg.faceless_min_s, max_s: cfg.faceless_max_s } };
  const frames = outBeats.reduce((s, b) => s + b.durationInFrames, 0) + endFrames, seconds = frames / FPS, bad = [];
  if (seconds < cfg.faceless_min_s || seconds > cfg.faceless_max_s) bad.push(`video would be ${seconds.toFixed(1)} s; must be ${cfg.faceless_min_s}-${cfg.faceless_max_s} s. Shorten or lengthen the narration.`);
  outBeats.forEach((b, i) => { const d = b.durationInFrames / FPS; if (i < outBeats.length - 1 && (d < cfg.beat_min_s || d > cfg.beat_max_s)) bad.push(`beat ${i + 1} lasts ${d.toFixed(1)} s; must be ${cfg.beat_min_s}-${cfg.beat_max_s} s (move words to another beat)`); });
  let phases;
  if (cfg.phase_ends) {
    phases = {}; let x = 0; outBeats.forEach((b, i) => { x += b.durationInFrames / FPS; phases[beats[i].phase] = Number(x.toFixed(1)); });
    for (const p of PHASES) if (cfg.phase_ends[p] && phases[p] !== undefined) { const [lo, hi] = cfg.phase_ends[p]; if (phases[p] < lo || phases[p] > hi) bad.push(`${p} ends at ${phases[p]} s; must end between ${lo} and ${hi} s (${phases[p] < lo ? "add" : "cut"} words before it)`); }
  }
  fs.writeFileSync("work/props.json", JSON.stringify(props));
  const sound = bad.length ? null : await mix("public/work/voice.wav", "public/work/mix.wav");
  console.log(JSON.stringify({ ok: !bad.length, seconds, frames, words: wc, format: FORMAT, phases, ...info, sound, errors: bad }));
  process.exit(bad.length ? 2 : 0);
} catch (e) {
  console.log(JSON.stringify({ ok: false, errors: [String(e.message || e)] }));
  process.exit(e instanceof NoCredits ? 3 : 1);
}
