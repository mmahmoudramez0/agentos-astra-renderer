// The single source of timing. Picture (Remotion) and sound (scripts/sfx.mjs) both read it, so they always hit together.
export type W = { t: string; s: number; e: number }; // absolute frames
export type Visual = { type: string; [k: string]: any };
export type PropsBeat = { visual: Visual; durationInFrames: number; audio?: string; words: { text: string; startFrame: number; endFrame: number }[] };
export type FilmProps = { beats: PropsBeat[]; endCard: { durationInFrames: number; line1: string; line2: string; question?: string }; aiLabel: string; headerLabel?: string; audio: string; format?: string };
export type Q = Record<string, number>;
export type Beat = { i: number; type: string; v: Visual; a: number; z: number; w: W[]; q: Q; x: number; y: number };
type Pose = [f: number, dx: number, dy: number, z: number, rx: number, ry: number, whip?: boolean];
type Snd = [number, string, number];

export const norm = (t: string) => String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/[؟?!.،,:;"“”…]/g, "").trim().toLowerCase();
export const total = (p: FilmProps) => p.beats.reduce((s, b) => s + b.durationInFrames, 0) + p.endCard.durationInFrames;
const Y = [0, 240, -140, 220, -110, 190, -60, 210];
const WHIP = 13;

// The frame a spoken word starts. `on` is a word copied from the narration; without it the cue sits at a fraction of the beat.
const cue = (b: { a: number; z: number; w: W[] }, on: string | undefined, frac: number) => {
  const n = on ? norm(on) : "", k = n ? b.w.find((x) => norm(x.t) === n) : undefined;
  return k ? k.s : Math.round(b.a + (b.z - b.a) * frac);
};

const CUES: Record<string, (b: any, v: Visual) => Q> = {
  hook: (b, v) => { const hit = cue(b, v.hit_on, 0.62); return { stamp: 5, turn: Math.min(hit - 3, cue(b, v.turn_on, 0.5)), hit }; },
  chat: (b, v) => { const q: Q = { term: b.a - 4, msg: b.a - 2, type: cue(b, v.text_on, 0.12) - 1 }; (v.extras || []).forEach((x: any, i: number) => (q[`x${i}`] = cue(b, x.on, 0.35 + i * 0.2) - 1)); if (v.reply) q.reply = cue(b, v.reply.on, 0.8); return q; },
  site: (b, v) => { const click = cue(b, v.click_on, 0.4) + 4; return { site: b.a - 6, click, fill: cue(b, v.fill_on, 0.2) - 3, done: Math.max(click + 9, cue(b, v.done_on, 0.85)) }; },
  phone: (b, v) => { const miss = cue(b, v.missing_on, 0.55) + 1; const q: Q = { phone: b.a - 5, notice: cue(b, v.notice_on, 0.12) - 1, where: miss - 11, miss }; if (v.shot_on) { q.shot = Math.max(miss + 10, cue(b, v.shot_on, 0.75) + 1); q.fly = Math.max(q.shot + 26, b.z - 12); } return q; },
  report: (b, v) => { const q: Q = { jira: b.a - 2, steps: cue(b, v.steps_on, 0.2), expected: cue(b, v.expected_on, 0.4), actual: cue(b, v.actual_on, 0.55) }; if (v.proof_text) q.proof = cue(b, v.proof_on, 0.7); q.button = cue(b, v.button_on, 0.88) + 3; return q; },
  proof: (b, v) => { const q: Q = { calm: b.a - 3, reply: cue(b, v.reply_on, 0.35), badge: cue(b, v.badge_on, 0.8) + 4 }; if (v.loud_on) q.loud = cue(b, v.loud_on, 0.6); return q; },
  steps: (b, v) => { const q: Q = { in: b.a - 4 }; v.items.forEach((x: any, i: number) => (q[`x${i}`] = cue(b, x.on, 0.15 + i * 0.27) - 1)); return q; },
  compare: (b, v) => ({ in: b.a - 4, left: cue(b, v.left.on, 0.1) - 1, right: cue(b, v.right.on, 0.42) - 1, verdict: Math.min(cue(b, v.verdict_on, 0.75), b.z - 24) }),
  verdict: (b, v) => { const stamp = cue(b, v.stamp_on, 0.75); return { card: b.a - 4, reply: cue(b, v.reply_on, 0.3) - 1, stamp: Math.min(stamp, b.z - 20) }; },
  waitlist: (b, v) => { const list = cue(b, v.list_on, 0.4) - 1, last = b.w.length ? b.w[b.w.length - 1].e : b.a + 34; const url = Math.max(list + 14, Math.min(last - 8, list + 26)); return { end: b.a - 3, list, url, join: Math.max(url + 20, last + 18) }; },
};
const POSES: Record<string, (q: Q, b: Beat) => Pose[]> = {
  hook: (q) => [[0, 0, 0, -160, -10, 16], [q.stamp + 5, 0, 0, 20, -4, 6, true], [q.hit - 3, 0, 0, 60, -2, -6], [q.hit + 5, -10, 10, 40, 2, -7, true]],
  chat: (q, b) => { const p: Pose[] = [[b.a + 9, 0, -60, 0, -5, 14, true]]; const n = (b.v.extras || []).length; for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1; p.push([q[`x${i}`] - 1, 15, -10, 80, 2, s * -9]); p.push([q[`x${i}`] + 9, 0, i ? 40 : -20, i % 2 ? -20 : 40, i % 2 ? -4 : 2, s * 8, true]); } if (q.reply) { p.push([q.reply - 1, 20, 40, 60, -2, 8]); p.push([q.reply + 9, 40, 90, 150, 0, 12, true]); } return p; },
  site: (q, b) => [[b.a + 9, 0, -30, -120, -14, -20, true], [q.click - 2, 0, 60, 40, -6, -4], [q.click + 9, 0, 20, 120, 4, 12, true], [q.done - 2, 0, 20, 60, 2, 4], [q.done + 7, 0, 60, 90, 0, 14, true]],
  phone: (q, b) => { const p: Pose[] = [[b.a + 9, 0, 60, -190, -8, 26, true], [q.where - 2, 0, -20, -60, -4, 8], [q.miss + 1, 0, 0, 30, 0, -4, true]]; if (q.shot) { p.push([q.shot - 2, 0, 0, 60, 2, 4]); p.push([q.shot + 14, 0, 50, -190, 0, -10, true]); } return p; },
  report: (q, b) => { const p: Pose[] = [[b.a + 11, 0, 0, -220, -10, -22, true], [q.steps + 2, 0, -30, -40, -4, 6], [q.expected + 2, 0, 0, -50, 0, -8], [q.actual + 4, 0, 20, -20, 2, 8]]; if (q.proof) p.push([q.proof + 5, 0, 40, -30, 4, -6]); p.push([q.button, 0, 45, 0, 2, 4], [q.button + 9, 0, 0, -130, 0, -8, true]); return p; },
  proof: (q, b) => [[b.a + 9, 0, 0, -120, -8, 20, true], [q.reply + 6, 0, 10, -40, -2, 6], [q.badge, 0, 20, -10, 0, -6]],
  steps: (q, b) => { const p: Pose[] = [[b.a + 9, 0, 0, -160, -9, 18, true]]; b.v.items.forEach((_: any, i: number) => p.push([q[`x${i}`] + 7, 0, -40 + i * 40, 20 + i * 15, -2, i % 2 ? 9 : -9, true])); return p; },
  compare: (q, b) => [[b.a + 9, 0, 0, -150, -8, 18, true], [q.left + 8, 40, -40, 20, -2, 9, true], [q.right + 8, -40, 40, 30, 2, -9, true], [q.verdict + 8, 0, 0, -70, 0, 5, true]],
  verdict: (q, b) => [[b.a + 9, 0, 0, -130, -8, 18, true], [q.reply + 7, 0, 40, 10, 2, -7, true], [q.stamp - 2, 0, 10, 20, 0, 3], [q.stamp + 5, 0, -10, b.v.result === "pass" ? -60 : 50, 0, -5, true]],
  waitlist: (q, b) => [[b.a + 11, 0, 0, -220, -12, 24, true], [q.url + 4, 0, 10, 0, -3, 4]],
};
const SOUNDS: Record<string, (q: Q, b: Beat) => Snd[]> = {
  hook: (q) => [[0, "slamwhoosh", 0.9], [q.stamp, "impact", 1], [q.stamp + 1, "buzz", 0.8], [q.hit - 7, "riser", 0.6], [q.hit, "impact", 0.85], [q.hit + 1, "alert", 0.7]],
  chat: (q, b) => { const s: Snd[] = [[b.a - 6, "whoosh", 0.9], [q.msg, "pop", 0.8]]; for (const d of [3, 5, 7, 9, 11, 13, 15]) s.push([q.type + d, "key", 0.5]);
    (b.v.extras || []).forEach((x: any, i: number) => { const f = q[`x${i}`]; if (x.kind === "countdown") { s.push([f, "whooshS", 0.7], [f + 5, "thud", 0.7], [f + 8, "tick", 0.7], [f + 14, "tick", 0.7], [f + 20, "tick", 0.7]); } else if (x.kind === "lost") s.push([f + 3, "glass", 0.9], [f + 6, "buzz", 0.55]); else s.push([f, "whooshS", 0.6], [f + 4, "pop", 0.6], ...(x.bad ? ([[f + 5, "buzz", 0.5]] as Snd[]) : [])); });
    if (q.reply) for (const d of [0, 2, 4, 6, 12, 14, 16, 18, 20]) s.push([q.reply + d, "key", 0.5]); return s; },
  site: (q, b) => [[b.a - 7, "whoosh", 0.9], [q.site + 8, "pop", 0.4], [q.site + 13, "pop", 0.4], [q.site + 18, "pop", 0.4], [q.fill + 1, "whooshS", 0.7], [q.fill + 9, "thud", 0.5], [q.click, "click", 1], [q.done, b.v.outcome === "bug" ? "buzz" : b.v.outcome === "fix" ? "success" : "pop", 0.8]],
  phone: (q, b) => { const s: Snd[] = [[b.a - 6, "whoosh", 0.9], [q.notice, "alert", 0.8], [q.notice + 2, "thud", 0.6], [q.where, "scan", 0.6], [q.miss, "impact", 0.6], [q.miss + 1, "buzz", 0.8]]; if (q.shot) s.push([q.shot, "shutter", 1], [q.fly + 2, "whooshS", 0.7]); return s; },
  report: (q, b) => { const s: Snd[] = [[b.a - 4, "whoosh", 0.8], [q.jira + 9, "thud", 0.8]]; b.v.steps.forEach((_: any, i: number) => s.push([q.steps + i * 7, "pop", 0.55])); s.push([q.expected, "whooshS", 0.45], [q.expected + 5, "pop", 0.6], [q.actual, "whooshS", 0.45], [q.actual + 4, "buzz", 0.5]); if (q.proof) s.push([q.proof - 7, "whooshS", 0.6], [q.proof + 4, "thud", 0.6]); s.push([q.button, "click", 1], [q.button + 5, "impact", 0.75]); return s; },
  proof: (q, b) => { const s: Snd[] = [[b.a - 6, "whoosh", 0.85], [q.reply, "whooshS", 0.5], [q.reply + 3, "pop", 0.6], [q.reply + 7, "pop", 0.6], [q.badge, "success", 0.8]]; if (q.loud) s.push([q.loud, "pop", 0.4]); return s; },
  steps: (q, b) => { const s: Snd[] = [[b.a - 6, "whoosh", 0.85]]; b.v.items.forEach((_: any, i: number) => s.push([q[`x${i}`], "whooshS", 0.5], [q[`x${i}`] + 6, "thud", 0.6], [q[`x${i}`] + 12, "pop", 0.5])); return s; },
  compare: (q, b) => [[b.a - 6, "whoosh", 0.85], [q.left, "whooshS", 0.55], [q.left + 6, "thud", 0.6], [q.right, "whooshS", 0.55], [q.right + 6, "thud", 0.6], [q.verdict, "impact", 0.7], ...((b.v.verdict_bad ? [[q.verdict + 1, "buzz", 0.6]] : [[q.verdict + 2, "pop", 0.7]]) as Snd[])],
  verdict: (q, b) => [[b.a - 6, "whoosh", 0.85], [q.card + 8, "thud", 0.5], [q.reply, "whooshS", 0.5], [q.reply + 4, "pop", 0.7], [q.stamp - 7, "riser", 0.6], [q.stamp, "impact", 1], b.v.result === "pass" ? [q.stamp + 3, "success", 0.95] : [q.stamp + 1, "buzz", 0.85]],
  waitlist: (q, b) => [[b.a - 8, "whoosh", 0.95], [q.end + 8, "thud", 0.6], [q.list, "whooshS", 0.5], [q.list + 7, "impact", 0.6], [q.url, "pop", 0.8], [q.join, "click", 1], [q.join + 3, "success", 0.55]],
};
const SHAKES: Record<string, (q: Q, b: Beat) => [number, number][]> = {
  hook: (q) => [[q.stamp, 1.1], [q.hit, 0.7]],
  chat: (q, b) => (b.v.extras || []).map((x: any, i: number) => [q[`x${i}`] + (x.kind === "lost" ? 3 : 4), x.kind === "lost" ? 0.8 : 0.25] as [number, number]),
  site: (q, b) => (b.v.outcome === "bug" ? [[q.done, 0.6]] : []), phone: (q) => [[q.notice + 1, 0.35], [q.miss, 0.6]], report: (q) => [[q.button + 5, 0.5]], proof: () => [],
  steps: (q, b) => b.v.items.map((_: any, i: number) => [q[`x${i}`] + 6, 0.25]), compare: (q) => [[q.verdict, 0.5]], verdict: (q, b) => [[q.stamp, b.v.result === "pass" ? 0.6 : 1]], waitlist: (q) => [[q.list + 7, 0.3]],
};

export type Key = { f: number; x: number; y: number; z: number; rx: number; ry: number; whip?: boolean };
export const plan = (p: FilmProps) => {
  const T = total(p), beats: Beat[] = [];
  let a = 0;
  p.beats.forEach((b, i) => { beats.push({ i, type: b.visual.type, v: b.visual, a, z: a + b.durationInFrames, w: b.words.map((x) => ({ t: x.text, s: a + x.startFrame, e: a + x.endFrame })), q: {}, x: 0, y: 0 }); a += b.durationInFrames; });
  if (beats.length && beats[beats.length - 1].type === "waitlist") beats[beats.length - 1].z = T;
  else beats.push({ i: beats.length, type: "waitlist", v: { type: "waitlist", question: p.endCard.question || p.endCard.line1 }, a, z: T, w: [], q: {}, x: 0, y: 0 });
  const keys: Key[] = [], sounds: Snd[] = [], shakes: { f: number; a: number }[] = [], hits: number[] = [];
  beats.forEach((b, i) => {
    b.x = -1450 * i; b.y = b.type === "waitlist" ? 0 : Y[i % Y.length];
    b.q = CUES[b.type](b, b.v);
    const next = beats[i + 1], exit = next ? next.a - 5 : T;
    let poses = POSES[b.type](b.q, b).filter((k, n, all) => k[0] < exit - 3 && (n === 0 || k[0] > all[n - 1][0]));
    // drop poses that come too early or out of order (cues can sit close together)
    const ok: Pose[] = [];
    for (const k of poses) if (!ok.length || k[0] >= ok[ok.length - 1][0] + 4) ok.push(k);
    // never let the camera only drift for more than 1.9 s: add a quick move with a soft whoosh
    const full: Pose[] = [];
    ok.forEach((k, n) => {
      full.push(k);
      const end = ok[n + 1] ? ok[n + 1][0] - (ok[n + 1][6] ? 8 : 0) : b.type === "waitlist" ? k[0] : exit;
      let f = k[0], m = 0;
      while (end - f > 57) { const e = f + 46; const s = (m++ + i) % 2 ? 1 : -1; full.push([e, s * 10, 10, 10, s * 2, s * 7]); full.push([e + 9, s * -20, 20, b.type === "hook" ? (s > 0 ? 20 : -40) : s > 0 ? 70 : -40, s * -3, s * -9, true]); sounds.push([e + 1, "whooshS", 0.35]); hits.push(e + 5); f = e + 9; }
    });
    const lp = full[full.length - 1];
    full.push([exit, lp[1], lp[2], lp[3] + 30, lp[4] + 1, lp[5] > 0 ? lp[5] - 9 : lp[5] + 9]);
    full.forEach(([f, dx, dy, z, rx, ry, whip]) => keys.push({ f, x: b.x + dx, y: b.y + dy, z, rx, ry, whip }));
    SOUNDS[b.type](b.q, b).forEach((s) => sounds.push(s));
    SHAKES[b.type](b.q, b).forEach(([f, k]) => shakes.push({ f, a: k }));
    hits.push(b.a, ...Object.values(b.q));
  });
  const clean = keys.filter((k, i) => i === 0 || k.f > keys[i - 1].f);
  const lastWord = Math.max(0, ...beats.flatMap((b) => b.w.map((x) => x.e)));
  return { T, beats, keys: clean, shakes, sounds: sounds.filter((s) => s[0] < T), hits: hits.filter((h) => h >= 0 && h < T).sort((x, y) => x - y), lastWord, calmFrom: (beats.find((b) => b.type === "proof" || (b.type === "verdict" && b.v.result === "pass")) || beats[beats.length - 1]).a };
};
export type Plan = ReturnType<typeof plan>;
export { WHIP };
