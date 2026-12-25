// Sound design: builds every effect from maths (no samples, no licences), places it on the cue list, adds a low rhythmic
// tension bed, ducks bed and effects under the voice, and writes one mix. Called by build.mjs and course_build.mjs.
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const esbuild = require("esbuild");
const load = async () => {
  fs.writeFileSync("work/timeline.mjs", esbuild.transformSync(fs.readFileSync("src/timeline.ts", "utf8"), { loader: "ts", format: "esm" }).code);
  return import(`${process.cwd()}/work/timeline.mjs`);
};
const SR = 48000, FPS = 30;
let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 31) - 1;
const make = (sec, fn) => { const a = new Float32Array(Math.floor(sec * SR)); fn(a); return a; };
// state-variable filter with a moving cutoff
const svf = (cut, res = 0.7) => { let l = 0, b = 0; return (x, t, mode) => { const f = 2 * Math.sin(Math.PI * Math.min(0.16, cut(t) / SR)); let h = 0; for (let k = 0; k < 2; k++) { h = x - l - res * b; b += f * h * 0.5; l += f * b * 0.5; } return mode === "l" ? l : mode === "h" ? h : b; }; };
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d));
const each = (a, fn) => { for (let i = 0; i < a.length; i++) a[i] = fn(i / SR, i); };
const whoosh = (sec, lo, hi) => make(sec, (a) => { const f = svf((t) => { const u = t / sec; return lo + (hi - lo) * Math.sin(Math.PI * Math.min(1, u * 1.1)) ** 2; }, 0.8); each(a, (t) => { const u = t / sec; return f(rnd(), t, "b") * Math.sin(Math.PI * u) ** 1.6 * 1.5; }); });
const kick = (sec, f0, f1, dec, click) => make(sec, (a) => { let p = 0; const n = svf(() => 2600, 0.9); each(a, (t) => { p += (2 * Math.PI * (f1 + (f0 - f1) * Math.exp(-t / 0.035))) / SR; return Math.tanh(1.8 * Math.sin(p)) * env(t, 0.001, dec) + click * n(rnd(), t, "b") * Math.exp(-t / 0.03); }); });
const bank = {
  impact: kick(0.8, 190, 46, 0.2, 1.5), thud: kick(0.35, 150, 62, 0.08, 0.6), slamwhoosh: whoosh(0.2, 700, 5200), whoosh: whoosh(0.46, 260, 3600), whooshS: whoosh(0.28, 700, 4800),
  buzz: make(0.34, (a) => { const f = svf(() => 1500, 1.1); each(a, (t) => { const on = t < 0.13 || (t > 0.17 && t < 0.32) ? 1 : 0; const s = Math.sign(Math.sin(2 * Math.PI * 118 * t)) + 0.6 * Math.sign(Math.sin(2 * Math.PI * 167 * t)); return f(s * on, t, "l") * 0.42; }); }),
  alert: make(0.4, (a) => each(a, (t) => { const k = t < 0.1 ? 0 : 1, u = k ? t - 0.1 : t; return (Math.sin(2 * Math.PI * (k ? 988 : 1319) * t) + 0.25 * Math.sin(2 * Math.PI * (k ? 2965 : 3957) * t)) * env(u, 0.002, 0.07) * 0.5; })),
  pop: make(0.12, (a) => { let p = 0; each(a, (t) => { p += (2 * Math.PI * (420 + 900 * Math.min(1, t / 0.05))) / SR; return Math.sin(p) * env(t, 0.002, 0.026) * 0.8; }); }),
  click: make(0.09, (a) => { const f = svf(() => 3200, 0.5); each(a, (t) => (f(rnd(), t, "b") * (Math.exp(-t / 0.004) + (t > 0.045 ? 0.7 * Math.exp(-(t - 0.045) / 0.004) : 0)) * 2 + Math.sin(2 * Math.PI * 210 * t) * Math.exp(-t / 0.012) * 0.6)); }),
  key: make(0.05, (a) => { const f = svf(() => 2300, 0.6); each(a, (t) => f(rnd(), t, "b") * Math.exp(-t / 0.006) * 1.6); }),
  tick: make(0.05, (a) => each(a, (t) => (Math.sin(2 * Math.PI * 2100 * t) + 0.5 * Math.sin(2 * Math.PI * 3300 * t)) * Math.exp(-t / 0.007) * 0.7)),
  shutter: make(0.24, (a) => { const f = svf(() => 4200, 0.7); each(a, (t) => f(rnd(), t, "b") * (Math.exp(-t / 0.012) + (t > 0.09 ? 0.9 * Math.exp(-(t - 0.09) / 0.02) : 0)) * 2); }),
  glass: make(0.7, (a) => { const g = Array.from({ length: 26 }, () => [Math.abs(rnd()) * 0.22, 1800 + Math.abs(rnd()) * 5200, 0.02 + Math.abs(rnd()) * 0.07]); const f = svf(() => 5200, 0.8); each(a, (t) => { let s = f(rnd(), t, "h") * Math.exp(-t / 0.05) * 0.7; for (const [o, fr, d] of g) if (t > o) s += 0.16 * Math.sin(2 * Math.PI * fr * (t - o)) * Math.exp(-(t - o) / d); return s; }); }),
  scan: make(0.36, (a) => { let p = 0; each(a, (t) => { p += (2 * Math.PI * (500 + 1500 * (t / 0.36))) / SR; return Math.sin(p) * (Math.sin(2 * Math.PI * 28 * t) > 0 ? 1 : 0.2) * Math.sin((Math.PI * t) / 0.36) * 0.3; }); }),
  riser: make(0.26, (a) => { const f = svf((t) => 500 + 6000 * (t / 0.26) ** 2, 0.5); each(a, (t) => f(rnd(), t, "b") * (t / 0.26) ** 2 * 1.4); }),
  success: make(0.5, (a) => each(a, (t) => { const u = t < 0.08 ? t : t - 0.08, f = t < 0.08 ? 784 : 1175; return (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(4 * Math.PI * f * t)) * env(u, 0.003, 0.1) * 0.45; })),
};
const GAIN = { impact: 0.62, thud: 0.42, slamwhoosh: 0.5, whoosh: 0.42, whooshS: 0.3, buzz: 0.4, alert: 0.26, pop: 0.26, click: 0.42, key: 0.2, tick: 0.2, shutter: 0.42, glass: 0.4, scan: 0.22, riser: 0.4, success: 0.26 };
// Reads work/props.json for the timing, the given voice file for the speech, and writes the finished mix.
export const mix = async (voiceFile, outFile) => {
const { plan } = await load();
const p = plan(JSON.parse(fs.readFileSync("work/props.json", "utf8")));
const N = Math.ceil((p.T / FPS) * SR);
const L = new Float32Array(N), R = new Float32Array(N);
p.sounds.forEach(([f, name, v], k) => { const s = bank[name]; if (!s) throw new Error("no sound " + name); const o = Math.max(0, Math.round((f / FPS) * SR)), g = GAIN[name] * v, pan = /impact|buzz|thud/.test(name) ? 0 : ((k * 37) % 9 - 4) / 11; for (let i = 0; i < s.length && o + i < N; i++) { L[o + i] += s[i] * g * (1 - Math.max(0, pan)); R[o + i] += s[i] * g * (1 + Math.min(0, pan)); } });
// voice
const wav = fs.readFileSync(voiceFile); let o = 12; while (wav.toString("latin1", o, o + 4) !== "data") o += 8 + wav.readUInt32LE(o + 4);
const V = new Float32Array(N); for (let i = 0; i < N && o + 8 + i * 2 + 1 < wav.length; i++) V[i] = wav.readInt16LE(o + 8 + i * 2) / 32768;
// Level the voice by how loud its spoken parts are, so a synthetic take and a lecture recording sit the same over the bed.
const win = 2400; let sum = 0, cnt = 0; const rs = []; for (let i = 0; i + win < N; i += win) { let e2 = 0; for (let k = 0; k < win; k++) e2 += V[i + k] ** 2; rs.push(e2 / win); }
const loud = Math.max(...rs) * 0.01; for (const r of rs) if (r > loud) { sum += r; cnt++; } const vg = 0.1426 / Math.sqrt(sum / Math.max(1, cnt));
// bed: heart-like low pulse, muted ticks, dark drone; lighter once the bug is reopened, gone under the end card
const beat = 60 / 112, B = new Float32Array(N), hat = svf(() => 6500, 0.6), dr = svf((t) => 170 + 70 * Math.sin(t * 0.9), 0.9), re = p.calmFrom / FPS, end = p.T / FPS; let ph = 0, ph2 = 0;
for (let i = 0; i < N; i++) { const t = i / SR, u = t % beat, h = t % (beat / 2), n = Math.floor(t / (beat / 2)); const k = Math.sin(2 * Math.PI * (52 * u + 1.6 * (1 - Math.exp(-u / 0.03)))) * Math.exp(-u / 0.11) + 0.55 * (u > 0.17 ? Math.sin(2 * Math.PI * 52 * (u - 0.17)) * Math.exp(-(u - 0.17) / 0.08) : 0);
  ph += 55 / SR; ph2 += 55.6 / SR; const d = dr(((ph % 1) * 2 - 1) + ((ph2 % 1) * 2 - 1), t, "l"), ha = hat(rnd(), t, "h") * Math.exp(-h / 0.018) * (n % 2 ? 0.5 : 0.24);
  const fade = Math.min(1, t / 0.25) * Math.min(1, (end - t) / 0.9) * (t > re ? 0.72 : 1); B[i] = (k * 0.5 + d * 0.16 + ha * 0.22) * fade; }
// ducking: follow the voice level; bed drops ~8 dB, effects ~4.5 dB, both recover in about 200 ms
const pcm = Buffer.alloc(N * 4); let e = 0; const A = Math.exp(-1 / (0.008 * SR)), Rl = Math.exp(-1 / (0.18 * SR)); let sb = 0, sv = 0;
for (let i = 0; i < N; i++) { const v = Math.tanh(V[i] * vg * 1.05) / 1.05, x = Math.abs(v); e = x > e ? A * e + (1 - A) * x : Rl * e + (1 - Rl) * x; const duck = Math.min(1, e / 0.12), bg = 0.30 * (1 - 0.6 * duck), fg = 1 - 0.4 * duck; sb += (B[i] * bg) ** 2; sv += v * v;
  const l = Math.tanh((v + B[i] * bg + L[i] * fg) * 0.95), r = Math.tanh((v + B[i] * bg + R[i] * fg) * 0.95); pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, l)) * 32000), i * 4); pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, r)) * 32000), i * 4 + 2); }
const hd = Buffer.alloc(44); hd.write("RIFF", 0); hd.writeUInt32LE(36 + pcm.length, 4); hd.write("WAVEfmt ", 8); hd.writeUInt32LE(16, 16); hd.writeUInt16LE(1, 20); hd.writeUInt16LE(2, 22); hd.writeUInt32LE(SR, 24); hd.writeUInt32LE(SR * 4, 28); hd.writeUInt16LE(4, 32); hd.writeUInt16LE(16, 34); hd.write("data", 36); hd.writeUInt32LE(pcm.length, 40);
fs.writeFileSync(outFile, Buffer.concat([hd, pcm]));
return { effects: p.sounds.length, bed_below_voice_db: +(10 * Math.log10(sv / sb)).toFixed(1) };
};
