// Every scene of renderer v3. Each one is a set of solid 3D objects in the same space; the camera flies between them.
import React from "react";
import { Easing, interpolate, random, useCurrentFrame } from "remotion";
import { C, FONT } from "./theme";
import { Check, Mixed, typed } from "./ui";
import { Leaf, P3, Slab, lerp, out, pop, pulse } from "./world";
import type { Beat } from "./timeline";

const MONO = "'DejaVu Sans Mono', 'Liberation Mono', monospace";
const abs = (l: number, t: number, extra: React.CSSProperties = {}): React.CSSProperties => ({ position: "absolute", left: l, top: t, ...extra });
const E = ({ children }: { children: React.ReactNode }) => <span dir="ltr" style={{ unicodeBidi: "isolate" }}>{children}</span>;
// Largest size at which `text` fits in `w` pixels on one line.
export const fit = (text: string, w: number, max: number, k = 0.57) => Math.min(max, Math.floor(w / (Math.max(1, String(text).replace(/[\u064B-\u0652]/g, "").length) * k)));
const one: React.CSSProperties = { whiteSpace: "nowrap" };
const RED = "linear-gradient(170deg,#7F1D1D,#4C1220)", PAPER = "linear-gradient(165deg,#F9FBFA,#E3EBE9)", TEAL = "linear-gradient(135deg,#6EC4BA,#3F7F79)";
type SP = { b: Beat };

export const Pointer: React.FC<{ keys: { f: number; x: number; y: number; click?: boolean }[]; z?: number }> = ({ keys, z = 70 }) => {
  const f = useCurrentFrame();
  if (f < keys[0].f) return null;
  const fs = keys.map((k) => k.f), o = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const, easing: Easing.inOut(Easing.cubic) };
  const x = interpolate(f, fs, keys.map((k) => k.x), o), y = interpolate(f, fs, keys.map((k) => k.y), o);
  const c = keys.find((k) => k.click && f >= k.f && f < k.f + 14);
  const p = c ? (f - c.f) / 14 : 0;
  return (
    <P3 x={x} y={y} z={z - (c && f - c.f < 5 ? 45 : 0)}>
      {c ? <div style={{ position: "absolute", left: -20 - p * 90, top: -20 - p * 90, width: 40 + p * 180, height: 40 + p * 180, borderRadius: "50%", border: `8px solid ${C.tealBright}`, boxSizing: "border-box", opacity: 1 - p }} /> : null}
      <svg width="104" height="104" viewBox="0 0 32 32" style={{ position: "absolute", left: -30, top: -16, filter: "drop-shadow(0 16px 14px rgba(0,0,0,0.5))" }}>
        <path d="M9 5 L9 27 L14.5 21.5 L18 29.5 L21.6 28 L18.2 20 L25.5 20 Z" fill="#FFFFFF" stroke={C.navyDark} strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    </P3>
  );
};

const Avatar: React.FC<{ t: string; c: string; size?: number }> = ({ t, c, size = 76 }) => (
  <div dir="ltr" style={{ width: size, height: size, borderRadius: "50%", background: c, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: size * 0.36, color: "#fff", flex: "0 0 auto" }}>{t}</div>
);
const Stamp: React.FC<{ text: string; color: string; size?: number }> = ({ text, color, size = 108 }) => (
  <Leaf><div dir="ltr" style={{ position: "absolute", left: 0, top: 0, transform: "translate(-50%,-50%)", whiteSpace: "nowrap", fontFamily: FONT, fontWeight: 1000, fontSize: size, lineHeight: 1.1, letterSpacing: 6, color, border: `12px solid ${color}`, borderRadius: 26, padding: "6px 40px 10px", background: "rgba(10,16,30,0.90)", boxShadow: `0 0 70px ${color}88, inset 0 0 30px ${color}44` }}>{text}</div></Leaf>
);


const Icon: React.FC<{ k: string; size: number; c: string }> = ({ k, size, c }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {k === "user" ? <><circle cx="12" cy="8" r="4.2" /><path d="M4 21 C4 16 8 14.5 12 14.5 C16 14.5 20 16 20 21" /></> : k === "form" ? <><rect x="4" y="3" width="16" height="18" rx="2.5" /><path d="M8 8 H16 M8 12 H16 M8 16 H13" /></> : k === "page" ? <><rect x="2.5" y="4" width="19" height="16" rx="2.5" /><path d="M2.5 9 H21.5 M6 6.6 H6.1 M9 6.6 H9.1" /></> : k === "lock" ? <><rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5" /><path d="M8 10.5 V7.5 a4 4 0 0 1 8 0 V10.5" /></> : <><path d="M4 14 V12 a8 8 0 0 1 16 0 V14" /><rect x="2.5" y="13" width="4.5" height="7" rx="2" fill={c} /><rect x="17" y="13" width="4.5" height="7" rx="2" fill={c} /></>}
  </svg>
);
const Bar: React.FC<{ url: string }> = ({ url }) => <div dir="ltr" style={{ height: 84, background: "#DFE8E5", display: "flex", alignItems: "center", gap: 14, padding: "0 28px" }}>{[0, 1, 2].map((i) => <div key={i} style={{ width: 18, height: 18, borderRadius: 9, background: "#9FB0BA" }} />)}<div style={{ marginLeft: 16, flex: 1, height: 50, background: "#fff", borderRadius: 25, display: "flex", alignItems: "center", padding: "0 24px", color: "#475569", fontSize: 28, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden" }}>{url}</div></div>;
const Sparks: React.FC<{ at: number; x: number; y: number; z: number }> = ({ at, x, y, z }) => { const f = useCurrentFrame(); return f >= at && f < at + 16 ? <>{Array.from({ length: 16 }, (_, i) => { const a = random(`sa${i}`) * 6.28, d = (f - at) * (16 + random(`sd${i}`) * 26); return <P3 key={i} x={x + Math.cos(a) * d * 1.5} y={y + Math.sin(a) * d} z={z + (f - at) * 14} o={1 - (f - at) / 16} rz={i * 40 + f * 12}><div style={{ position: "absolute", width: 26, height: 9, background: i % 3 ? "#F87171" : "#FECACA", borderRadius: 4 }} /></P3>; })}</> : null; };
const slam = (f: number, land: number) => interpolate(f, [land - 6, land], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.in(Easing.cubic) });

/* ---------- hook ---------- */
const Head: React.FC<{ lines: { at: number; text: string; max: number; hot?: boolean }[] }> = ({ lines }) => {
  const f = useCurrentFrame();
  return (
    <P3 g y={-255} z={90} ry={6 + Math.sin(f / 25) * 2}>
      <div dir="rtl" style={{ position: "absolute", left: -450, top: -170, width: 900, height: 340, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: FONT, fontWeight: 1000, color: "#fff", transformStyle: "preserve-3d" }}>
        {lines.map((l, i) => { const s = l.at <= 0 ? 1 : pop(f, l.at, 12, 280, 0.6); return (
          <div key={i} style={{ fontSize: fit(l.text, l.hot ? 690 : 730, l.max, 0.52), lineHeight: 1.24, whiteSpace: "nowrap", opacity: f >= l.at ? 1 : 0, transform: `translateZ(${(1 - s) * 520}px) rotateX(${(1 - s) * 40}deg)`, padding: "0 34px", borderRadius: 26, background: l.hot ? C.red : undefined, textShadow: l.hot ? "none" : "0 3px 0 #9FB3C8, 0 6px 0 #6D8299, 0 9px 0 #3B4C63, 0 24px 40px rgba(0,0,0,0.75)", boxShadow: l.hot ? "0 10px 0 #7F1D1D, 0 30px 60px rgba(239,68,68,0.45)" : undefined }}><Mixed text={l.text} /></div>); })}
      </div>
    </P3>
  );
};
const Blame: React.FC<{ v: any; red: boolean; b: number; y: number }> = ({ v, red, b, y }) => (
  <P3 y={y} z={40 + b * 60} s={1 + (red ? b * 0.06 : 0)}>
    <Slab w={770} h={134} r={28} depth={18} face={red ? RED : "linear-gradient(170deg,#304A78,#223759)"} edge={red ? "#360B14" : "#101C33"} border={red ? "#EF4444" : undefined}>
      <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 30px", ...one }}>
        <div style={{ fontSize: 34, fontWeight: 700, color: red ? "#FECACA" : C.muted }}><Mixed text={red ? v.after_label : v.before_label} /></div>
        <div style={{ fontSize: fit(red ? v.after_text : v.before_text, 400, 44), fontWeight: 900 }}><Mixed text={red ? v.after_text : v.before_text} /></div>
      </div>
    </Slab>
  </P3>
);
export const Hook: React.FC<SP> = ({ b: B }) => {
  const f = useCurrentFrame(), v = B.v, q = B.q, land = q.stamp, st = slam(f, land), hit = pulse(f, land, 10), b = pop(f, q.hit, 11, 240), red = f >= q.hit;
  const tilt = { ry: -7 + Math.sin(f / 30) * 2, rx: 5 - hit * 10, z: -hit * 90 }, glow = red ? "rgba(239,68,68,0.55)" : undefined, line = red ? "rgba(239,68,68,0.9)" : undefined;
  return (
    <>
      {f < q.turn ? <Head lines={[{ at: 0, text: v.line1_small, max: 70 }, { at: 0, text: v.line1_big, max: 86 }]} /> : <Head lines={[{ at: q.turn, text: v.line2_small, max: 78 }, { at: q.hit, text: v.line2_hot, max: 94, hot: true }]} />}
      {v.object === "phone" ? (
        <P3 g y={210} {...tilt}>
          <Slab w={620} h={560} r={70} face="#0A1120" edge="#26334B" border="#5A6C8C" depth={56} glow={glow}>
            <div style={{ position: "absolute", inset: 16, borderRadius: 56, overflow: "hidden", background: "#EEF3F1", color: C.ink }}>
              <div style={{ position: "absolute", left: "50%", top: 16, width: 150, height: 34, marginLeft: -75, borderRadius: 17, background: "#0A1120" }} />
              <div style={{ margin: "215px 30px 0", height: 280, borderRadius: 28, background: red ? "#FDE8E8" : "#fff", border: `5px ${red ? "dashed" : "solid"} ${red ? C.red : "#D5E0DD"}`, position: "relative", textAlign: "center" }}>
                <div style={{ fontSize: fit(v.title, 480, 38), fontWeight: 900, paddingTop: 20, color: "#475569", ...one }}><Mixed text={v.title} /></div>
                {red ? <div style={{ fontSize: fit(v.after_text, 460, 80), fontWeight: 1000, color: C.red, transform: `scale(${0.4 + 0.6 * b})`, marginTop: 14, ...one }}><Mixed text={v.after_text} /></div> : [0, 1, 2].map((i) => <div key={i} style={{ margin: "26px auto 0", width: [400, 300, 350][i], height: 24, borderRadius: 12, background: "#D5E0DD", opacity: 0.6 + 0.4 * Math.sin(f / 3 + i) }} />)}
              </div>
            </div>
          </Slab>
          <P3 y={-170} z={90 + (1 - st) * 900} rz={(1 - st) * -16}><Slab w={720} h={140} r={36} depth={16} face="#FFFFFF" edge="#B9C8C6" border="#FFFFFF"><div style={{ color: C.ink, display: "flex", alignItems: "center", gap: 26, height: "100%", padding: "0 30px", ...one }}><div style={{ width: 84, height: 84, borderRadius: 24, background: C.ink, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon k="form" size={50} c={C.tealBright} /></div><div><div style={{ fontSize: fit(v.stamp, 540, 46), fontWeight: 1000, lineHeight: 1.25 }}><Mixed text={v.stamp} /></div><div style={{ fontSize: 28, fontWeight: 700, color: "#64748B" }}><Mixed text={v.before_text} /></div></div></div></Slab></P3>
          <Sparks at={land} x={0} y={-170} z={100} />
        </P3>
      ) : v.object === "release" ? (
        <P3 g y={170} {...tilt}>
          <Slab w={850} h={450} border={line} glow={glow}>
            <div style={{ textAlign: "center", paddingTop: 40, fontSize: fit(v.title, 760, 50), fontWeight: 900, ...one }}><Mixed text={v.title} latinColor={C.tealBright} /></div>
            <div dir="ltr" style={{ textAlign: "center", fontSize: 150, fontWeight: 1000, lineHeight: 1.2, color: red ? "#FCA5A5" : C.text, fontVariantNumeric: "tabular-nums", transform: `scale(${1 + (1 - st) * 1.4})`, opacity: 0.3 + 0.7 * st }}>{clock(v.timer, f)}</div>
            <div style={{ margin: "10px 50px 0", height: 16, borderRadius: 8, background: "rgba(255,255,255,0.14)" }}><div style={{ width: `${Math.max(6, 70 - f * 0.7)}%`, height: 16, borderRadius: 8, background: C.red }} /></div>
          </Slab>
          <Blame v={v} red={red} b={b} y={165} /><Sparks at={land} x={0} y={0} z={90} />
        </P3>
      ) : v.object === "page" ? (
        <P3 g y={185} {...tilt}>
          <Slab w={850} h={540} face="#F4F7F3" edge="#8CA0A8" border={red ? C.red : "#FFFFFF"} glow={glow}><Bar url={v.id} /></Slab>
          <P3 y={-95} z={26}><Slab w={760} h={110} r={24} depth={12} face="#EAF1EF" edge="#C9D5D4" border="#CBD8D5"><div style={{ color: C.ink, fontSize: fit(v.title, 680, 40), fontWeight: 900, padding: "24px 32px", ...one }}><Mixed text={v.title} /></div></Slab></P3>
          <Blame v={v} red={red} b={b} y={160} />
          <P3 x={-10} y={20} z={70 + (1 - st) * 900} rz={-7 + (1 - st) * -16}><Stamp text={v.stamp} color={C.red} size={fit(v.stamp, 520, 84, 0.66)} /></P3><Sparks at={land} x={0} y={20} z={90} />
        </P3>
      ) : (
        <P3 g y={175} {...tilt}>
          <Slab w={850} h={500} border={line} glow={glow}>
            <div style={abs(40, 34, { right: 40, display: "flex", justifyContent: "space-between", alignItems: "center" })}><div style={{ fontSize: 34, fontWeight: 800, color: C.tealBright }}><E>{v.id}</E></div></div>
            <div style={abs(40, 100, { right: 40, fontSize: fit(v.title, 740, 46), fontWeight: 900, lineHeight: 1.35, ...one })}><Mixed text={v.title} /></div>
            <div style={abs(40, 262, { right: 40, height: 2, background: "rgba(203,213,225,0.18)" })} />
          </Slab>
          <Blame v={v} red={red} b={b} y={152} />
          <P3 x={-70} y={-8} z={60 + (1 - st) * 900} rz={-9 + (1 - st) * -16}><Stamp text={v.stamp} color={C.red} size={fit(v.stamp, 470, 104, 0.68)} /></P3><Sparks at={land} x={-70} y={0} z={80} />
        </P3>
      )}
    </>
  );
};
const clock = (t: string, f: number) => { const p = String(t).split(":").map(Number); let s = Math.max(0, p.reduce((a, x) => a * 60 + x, 0) * 30 - f * 51) / 30; const n = (x: number) => String(Math.floor(x)).padStart(2, "0"); return p.length === 3 ? `${n(s / 3600)}:${n((s % 3600) / 60)}:${n(s % 60)}` : `${n(s / 60)}:${n(s % 60)}`; };

/* ---------- chat: someone pushes back, and the pressure piles up around it ---------- */
export const Chat: React.FC<SP> = ({ b: B }) => {
  const f = useCurrentFrame(), v = B.v, q = B.q, ex: any[] = v.extras || [], ltr = !/[\u0600-\u06FF]/.test(v.text);
  const term = pop(f, q.term, 15, 120), msg = pop(f, q.msg, 13, 200), solo = ex.length === 1 && ex[0].kind === "note", first = ex.length && !solo ? q.x0 : 1e9, push = pop(f, first, 20, 70);
  const reply = q.reply ?? 1e9, back = pop(f, reply - 8, 18, 110), rt = v.reply ? String(v.reply.text) : "";
  const typedReply = f < reply + 9 ? typed(rt, f, reply - 1, reply + 8) : rt.slice(0, Math.max(0, Math.round(rt.length * (1 - Math.max(0, f - reply - 11) / 14))));
  const text = typed(v.text, f, q.type, q.type + 15), gone = v.reply ? reply : 1e9;
  const SLOT = [{ x: 0, y: -60, ry: 8 }, { x: -165, y: 215, ry: 12 }, { x: 250, y: 225, ry: -12 }];
  return (
    <>
      {v.terminal ? <P3 g x={-120} y={-300 + (1 - term) * -500 - push * 50} z={-260 - push * 200} ry={16} rx={-4} o={Math.min(1, term * 2)}>
        <Slab w={760} h={420} r={26} face="linear-gradient(180deg,#0C1424,#080E1A)" edge="#04070E" border="rgba(110,196,186,0.4)">
          <div dir="ltr" style={{ height: 60, background: "#15213A", display: "flex", alignItems: "center", gap: 12, padding: "0 24px", fontSize: 24, color: C.muted, fontWeight: 700 }}>{["#94A3B8", "#64748B", "#6EC4BA"].map((c) => <div key={c} style={{ width: 16, height: 16, borderRadius: 8, background: c }} />)}<span style={{ marginLeft: 14 }}>localhost:3000</span></div>
          <div dir="ltr" style={{ padding: "26px 30px", fontFamily: MONO, fontSize: 30, lineHeight: 1.75, color: "#CBD5E1" }}>{v.terminal.map((l: string, i: number) => <div key={i} style={{ whiteSpace: "pre", opacity: f > q.term + 4 + i * 5 ? 1 : 0, color: i === 0 ? "#F8FAFC" : C.tealBright }}>{l}</div>)}</div>
        </Slab>
      </P3> : null}
      <P3 g x={40} y={(v.terminal ? 60 : solo ? -90 : 0) + (1 - msg) * 500 - (push - back) * 60} z={60 - Math.max(0, push - back) * 330 + back * 40} ry={-9} rx={3} o={Math.min(1, msg * 2)}>
        <Slab w={820} h={back > 0.02 ? 330 + back * 110 : 330} face={PAPER} edge="#8FA3AC" border="#FFFFFF">
          <div style={{ padding: "30px 36px", color: C.ink }}>
            <div dir="ltr" style={{ display: "flex", alignItems: "center", gap: 20 }}><Avatar t={v.from_tag} c="#4B6EA8" /><div style={{ fontSize: 36, fontWeight: 900 }}>{v.from}</div><div style={{ fontSize: 26, color: "#64748B", fontWeight: 600 }}>6:42 PM</div></div>
            <div dir={ltr ? "ltr" : "rtl"} style={{ marginTop: 26, background: C.ink, color: "#fff", borderRadius: "8px 30px 30px 30px", padding: "20px 32px", fontSize: fit(v.text, 660, 54), fontWeight: 900, lineHeight: "76px", height: 76, boxSizing: "content-box", ...one }}>{f < q.type ? <span style={{ letterSpacing: 10, color: C.tealBright }}>{"•".repeat(1 + (Math.floor(f / 5) % 3))}</span> : <><Mixed text={text} /><span style={{ opacity: f % 10 < 5 ? 1 : 0, color: C.tealBright }}>|</span></>}</div>
            {back > 0.02 ? <div style={{ marginTop: 34, opacity: back, height: 84, borderRadius: 24, border: `4px solid ${f > reply + 9 ? C.red : "#94A3B8"}`, background: "#fff", display: "flex", alignItems: "center", padding: "0 28px", fontSize: fit(rt, 660, 40), fontWeight: 800, color: f > reply + 9 ? C.red : C.ink, ...one }}>{typedReply}<span style={{ opacity: f % 8 < 4 ? 1 : 0 }}>|</span></div> : null}
          </div>
        </Slab>
      </P3>
      {ex.map((x, i) => {
        const at = q[`x${i}`], s = pop(f, at, 13, 155), later = i === 0 ? pop(f, ex.length > 1 ? q.x1 : 1e9, 20, 80) : 0, S = solo ? { x: -20, y: 262, ry: 9 } : SLOT[i], o = out(f, gone - 8);
        if (f < at || f >= gone) return null;
        const pos = { x: S.x + (1 - s) * (i % 2 ? -800 : i ? 700 : -900) + later * 150, y: S.y - later * 215 + (1 - s) * (i === 2 ? -400 : 100), z: 190 - later * 260 - (i ? 40 : 0), ry: (1 - s) * -80 + S.ry, rx: -3, o };
        if (x.kind === "countdown") return <P3 g key={i} {...pos}><Slab w={690} h={350} border="rgba(239,68,68,0.75)" glow="rgba(239,68,68,0.35)"><div style={{ textAlign: "center", paddingTop: 30, fontSize: fit(x.text, 600, 46), fontWeight: 900, ...one }}><Mixed text={x.text} latinColor={C.tealBright} /></div><div dir="ltr" style={{ textAlign: "center", fontSize: 124, fontWeight: 1000, lineHeight: 1.25, color: "#FCA5A5", fontVariantNumeric: "tabular-nums" }}>{clock(x.timer || "10:00:00", f - at)}</div><div style={{ margin: "14px 50px 0", height: 14, borderRadius: 7, background: "rgba(255,255,255,0.14)" }}><div style={{ width: `${lerp(f, at, at + 50, 60, 8)}%`, height: 14, borderRadius: 7, background: C.red }} /></div></Slab></P3>;
        if (x.kind === "card") return <P3 g key={i} {...pos}><P3 rz={-7}><Slab w={430} h={270} r={30} face={TEAL} edge="#244E4A" border="#B5EDE5"><div style={{ padding: "30px 34px" }}><div style={{ width: 70, height: 52, borderRadius: 12, background: "#E9D9A6" }} /><div dir="ltr" style={{ fontSize: 36, fontWeight: 800, marginTop: 26, letterSpacing: 5 }}>•••• 4417</div><div style={{ fontSize: fit(x.text, 350, 40), fontWeight: 1000, ...one }}><Mixed text={x.text} /></div></div></Slab></P3></P3>;
        if (x.kind === "lost") { const L = at + 3; return <React.Fragment key={i}>{f < L ? <P3 g x={i ? S.x : 0} y={i ? S.y : 60} z={150} ry={-14}><Slab w={370} h={300} r={28}><div style={{ textAlign: "center", paddingTop: 34 }}><Icon k="form" size={120} c={C.tealBright} /><div style={{ fontSize: fit(x.item, 320, 42), fontWeight: 900, marginTop: 6, ...one }}><Mixed text={x.item} /></div></div></Slab></P3> : <P3 g x={i ? S.x - 250 : -250} y={i ? S.y : 60} z={150} o={o}><Shatter at={L} /></P3>}{f >= L ? <P3 g x={i === 1 ? S.x + 10 : i ? S.x - 20 : 0} y={(i ? S.y : 60) + 10} z={240} s={0.5 + 0.5 * pop(f, L + 3, 10, 260)} rz={-6} o={o}><Stamp text={x.text} color={C.red} size={fit(x.text, 330, 66, 0.6)} /></P3> : null}</React.Fragment>; }
        return <P3 g key={i} {...pos}><Slab w={i ? 440 : 690} h={i ? 220 : 240} r={32} face={x.bad ? RED : undefined} edge={x.bad ? "#360B14" : undefined} border={x.bad ? C.red : C.teal} glow={x.bad ? "rgba(239,68,68,0.35)" : undefined}><div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: fit(x.text, i ? 390 : 610, 60), fontWeight: 1000, ...one }}><Mixed text={x.text} /></div></Slab></P3>;
      })}
    </>
  );
};
const Shatter: React.FC<{ at: number }> = ({ at }) => {
  const f = useCurrentFrame(), t = f - at;
  return <>{Array.from({ length: 20 }, (_, i) => {
    const c = i % 5, r = Math.floor(i / 5), vx = (c - 2) * 9 + (random(`vx${i}`) - 0.5) * 14, vy = -14 - random(`vy${i}`) * 16, vz = (random(`vz${i}`) - 0.3) * 26;
    return <P3 key={i} x={250 - 148 + c * 74 + vx * t} y={-112 + r * 75 + vy * t + 1.9 * t * t} z={vz * t} rx={t * 14 * (random(`a${i}`) - 0.5) * 2} ry={t * 18 * (random(`b${i}`) - 0.5) * 2} rz={t * 9 * (random(`c${i}`) - 0.5)} o={Math.max(0, 1 - t / 34)}>
      <div style={{ position: "absolute", left: -35, top: -36, width: 70, height: 72, background: i % 4 === 0 ? "#7F1D1D" : "linear-gradient(135deg,#34507F,#1B2C4B)", border: "2px solid rgba(248,113,113,0.7)", borderRadius: 8, boxSizing: "border-box", clipPath: i % 2 ? "polygon(0 0,100% 12%,86% 100%,8% 84%)" : "polygon(10% 0,100% 0,100% 90%,0 100%)" }} /></P3>;
  })}</>;
};


/* ---------- site: do it yourself in a browser ---------- */
export const Site: React.FC<SP> = ({ b: B }) => {
  const f = useCurrentFrame(), v = B.v, q = B.q, inn = pop(f, q.site, 16, 110), press = pulse(f, q.click, 9), done = f >= q.done, card = pop(f, q.fill, 14, 130), busy = f >= q.click && !done, bad = done && v.outcome === "bug", ok = done && v.outcome === "fix";
  const row = (i: number) => pop(f, q.site + 8 + i * 5, 16, 150), label = done ? v.done : busy ? v.busy : v.button;
  return (
    <P3 g ry={13 - inn * 4 + Math.sin(f / 34) * 2.5} rx={(1 - inn) * 60 + 4} y={(1 - inn) * 500} o={Math.min(1, inn * 2)}>
      <Slab w={840} h={800} r={36} face="#F4F7F3" edge="#8CA0A8" border={bad ? C.red : "#FFFFFF"} depth={36} glow={bad ? "rgba(239,68,68,0.5)" : undefined}><Bar url={v.url} /></Slab>
      <P3 y={-215} z={30 * row(0)} o={Math.min(1, row(0) * 2)}><Slab w={760} h={170} r={26} depth={14} face="#FFFFFF" edge="#C9D5D4" border="#E3EBE9"><div style={{ color: C.ink, display: "flex", alignItems: "center", gap: 28, padding: "24px 28px", ...one }}><div style={{ width: 122, height: 122, borderRadius: 22, background: "linear-gradient(140deg,#C3E9E1,#8CCFC5)", display: "flex", alignItems: "center", justifyContent: "center" }}><Icon k={v.icon || "product"} size={74} c={C.ink} /></div><div><div style={{ fontSize: fit(v.item, 540, 42), fontWeight: 900, lineHeight: 1.4 }}><Mixed text={v.item} /></div><div style={{ fontSize: fit(v.item_sub, 540, 40), fontWeight: 800, lineHeight: 1.4, color: "#3F7F79" }}><Mixed text={v.item_sub} /></div></div></div></Slab></P3>
      <P3 y={-10} z={20} o={Math.min(1, row(1) * 2)}><Slab w={760} h={170} r={26} depth={12} face="#EAF1EF" edge="#C9D5D4" border={card > 0.5 ? C.teal : "#CBD8D5"}><div style={{ color: "#64748B", fontSize: fit(v.field, 660, 36), fontWeight: 800, padding: "50px 34px", ...one }}>{card > 0.7 ? "" : <Mixed text={v.field} />}</div></Slab></P3>
      {card > 0 ? <P3 x={(1 - card) * -700} y={-10 + (1 - card) * -380} z={60 + (1 - card) * 500} ry={(1 - card) * 160} rz={(1 - card) * -30}><Slab w={700} h={128} r={24} depth={14} face={TEAL} edge="#244E4A" border="#B5EDE5"><div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100%", padding: "0 34px", fontSize: fit(v.fill, 620, 46), fontWeight: 900, ...one }}><Mixed text={v.fill} /></div></Slab></P3> : null}
      <P3 y={235} z={54 - press * 46} o={Math.min(1, row(2) * 2)}><Slab w={760} h={150} r={34} depth={30 - press * 20} face={bad ? "linear-gradient(180deg,#EF4444,#B91C1C)" : ok ? "linear-gradient(180deg,#22C55E,#15803D)" : done ? "linear-gradient(180deg,#5FA8A0,#3F7F79)" : "linear-gradient(180deg,#22375C,#16233B)"} edge={bad ? "#5B0F0F" : ok ? "#0B4A22" : done ? "#24524D" : "#070D18"} border={bad ? "#FCA5A5" : C.teal}>
        <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 24, fontSize: fit(label, 620, 56), fontWeight: 1000, ...one }}>{busy ? <div style={{ width: 60, height: 60, borderRadius: 30, border: "9px solid rgba(255,255,255,0.25)", borderTopColor: "#fff", transform: `rotate(${f * 26}deg)`, boxSizing: "border-box" }} /> : null}<Mixed text={label} /></div>
      </Slab></P3>
      <Pointer z={130} keys={[{ f: q.site + 6, x: 330, y: 400 }, { f: q.click - 3, x: -60, y: 235 }, { f: q.click, x: -60, y: 235, click: true }, { f: q.click + 14, x: 220, y: 320 }]} />
    </P3>
  );
};

/* ---------- phone: something arrived, and something is missing ---------- */
export const Phone: React.FC<SP> = ({ b: B }) => {
  const f = useCurrentFrame(), v = B.v, q = B.q, inn = pop(f, q.phone, 15, 100), n = pop(f, q.notice, 11, 240), miss = f >= q.miss, m = pop(f, q.miss, 9, 260), S = q.shot ?? 1e9, shot = f >= S, fl = q.shot ? pulse(f, S, 9) : 0;
  const scan = interpolate(f, [q.where, q.miss], [-40, 330], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }), take = q.shot ? lerp(f, S + 8, S + 24, 0, 1) : 0, fly = q.shot ? lerp(f, q.fly, q.fly + 16, 0, 1, Easing.in(Easing.cubic)) : 0;
  const Screen = (
    <div style={{ position: "absolute", inset: 0, background: "#EEF3F1", color: C.ink }}>
      <div style={{ textAlign: "center", paddingTop: 210, fontSize: fit(v.app_title, 480, 40), fontWeight: 900, ...one }}><Mixed text={v.app_title} /></div>
      <div style={{ position: "relative", margin: "26px 34px 0", height: 360, borderRadius: 30, background: miss ? "#FDE8E8" : "#fff", border: `5px ${miss ? "dashed" : "solid"} ${miss ? C.red : "#D5E0DD"}`, overflow: "hidden" }}>
        <div style={{ position: "absolute", right: 34, top: 34, fontSize: fit(v.field, 420, 40), fontWeight: 800, color: "#475569", ...one }}><Mixed text={v.field} /></div>
        {!miss ? [0, 1, 2].map((i) => <div key={i} style={{ position: "absolute", right: 34, top: 120 + i * 62, width: [400, 280, 340][i], height: 28, borderRadius: 14, background: "#D5E0DD", opacity: 0.6 + 0.4 * Math.sin(f / 3 + i) }} />) : null}
        {!miss && f >= q.where ? <div style={{ position: "absolute", left: 0, right: 0, top: scan, height: 60, background: "linear-gradient(180deg,transparent,rgba(95,168,160,0.55))", borderBottom: `6px solid ${C.teal}` }} /> : null}
        {miss ? <div style={{ position: "absolute", left: 0, right: 0, top: 128, textAlign: "center", fontSize: fit(v.missing, 440, 92), lineHeight: "130px", fontWeight: 1000, color: C.red, transform: `scale(${0.4 + 0.6 * m})`, ...one }}><Mixed text={v.missing} /></div> : null}
      </div>
    </div>
  );
  return (
    <P3 g ry={(1 - inn) * -110 - 13 + Math.sin(f / 26) * 4 + (shot ? 8 * pop(f, S, 14, 90) : 0)} rx={6} y={60 + (1 - inn) * 400} o={Math.min(1, inn * 2.4)}>
      <Slab w={600} h={900} r={84} face="#0A1120" edge="#26334B" border="#5A6C8C" depth={64} glow={miss ? "rgba(239,68,68,0.45)" : undefined}><div style={{ position: "absolute", inset: 18, borderRadius: 68, overflow: "hidden" }}>{Screen}<div style={{ position: "absolute", left: "50%", top: 20, width: 170, height: 40, marginLeft: -85, borderRadius: 20, background: "#0A1120" }} /></div></Slab>
      {n > 0 && take < 0.02 ? <P3 y={-310 + (1 - n) * -420} z={90 + (1 - n) * 200} rx={(1 - n) * 50}><Slab w={690} h={140} r={36} depth={16} face="#FFFFFF" edge="#B9C8C6" border="#FFFFFF"><div style={{ color: C.ink, display: "flex", alignItems: "center", gap: 26, height: "100%", padding: "0 30px", ...one }}><div style={{ width: 84, height: 84, borderRadius: 24, background: C.ink, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon k="form" size={50} c={C.tealBright} /></div><div><div style={{ fontSize: fit(v.notice, 520, 44), fontWeight: 1000, lineHeight: 1.25 }}><Mixed text={v.notice} /></div><div style={{ fontSize: 28, fontWeight: 700, color: "#64748B" }}><Mixed text={v.notice_sub} /></div></div></div></Slab></P3> : null}
      {f >= S - 5 && take < 0.98 ? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c], i) => <P3 key={i} x={a * (350 - fl * 40)} y={c * (480 - fl * 50)} z={120} rz={i * 90}><div style={{ position: "absolute", left: 0, top: 0, width: 110, height: 110, borderLeft: "14px solid #fff", borderTop: "14px solid #fff", borderTopLeftRadius: 26, transform: "translate(-7px,-7px)" }} /></P3>) : null}
      {f >= S + 3 ? <P3 x={take * -60 - fly * 1500} y={take * 40 + fly * -260} z={70 + take * 260 + fly * 300} rz={take * -9 - fly * 30} ry={fly * 60} s={1 - take * 0.42}><div dir="rtl" style={{ position: "absolute", left: -290, top: -440, width: 580, height: 880, borderRadius: 40, overflow: "hidden", border: "18px solid #fff", boxSizing: "border-box", fontFamily: FONT, boxShadow: "0 40px 80px rgba(0,0,0,0.6)" }}>{Screen}</div></P3> : null}
      {fl > 0 ? <P3 z={240}><div style={{ position: "absolute", left: -900, top: -1200, width: 1800, height: 2400, background: "#fff", opacity: fl * 0.85 }} /></P3> : null}
    </P3>
  );
};

/* ---------- report: the ticket gets filled in, line by line ---------- */
export const Report: React.FC<SP> = ({ b: B }) => {
  const f = useCurrentFrame(), v = B.v, q = B.q, inn = pop(f, q.jira, 13, 130), ex = pop(f, q.expected, 13, 200), ac = pop(f, q.actual, 11, 230), P = q.proof ?? 1e9, im = q.proof ? lerp(f, P - 8, P + 4, 0, 1, Easing.out(Easing.cubic)) : 0, re = f >= q.button, rp = pop(f, q.button, 10, 220), press = pulse(f, q.button, 9), bx = q.proof ? -185 : 0, bAt = q.proof ? P : q.actual + 8;
  const Row: React.FC<{ y: number; s: number; label: string; text: string; bad?: boolean }> = ({ y, s, label, text, bad }) => <P3 x={(1 - s) * 700} y={y} z={34 + (1 - s) * 160} ry={(1 - s) * -60} o={Math.min(1, s * 2)}><Slab w={780} h={112} r={24} depth={14} face={bad ? "linear-gradient(170deg,#6B1A24,#471019)" : "linear-gradient(170deg,#2F5560,#214049)"} edge={bad ? "#2E0A10" : "#10262C"} border={bad ? C.red : C.teal}><div style={{ display: "flex", alignItems: "center", height: "100%", padding: "0 28px", gap: 24, ...one }}><div dir="ltr" style={{ fontSize: 30, fontWeight: 900, color: bad ? "#FCA5A5" : C.tealBright, width: 150, textAlign: "right" }}>{label}</div><div style={{ fontSize: fit(text, 530, 40), fontWeight: 900 }}><Mixed text={text} /></div></div></Slab></P3>;
  return (
    <P3 g ry={(1 - inn) * 80 + 9 - rp * 5 + Math.sin(f / 31) * 2.5} rx={5} y={(1 - inn) * -700} o={Math.min(1, inn * 2.5)}>
      <Slab w={860} h={880} border={re ? C.tealBright : undefined} glow={re ? "rgba(110,196,186,0.45)" : undefined} depth={38}>
        <div style={abs(40, 32, { right: 40, display: "flex", justifyContent: "space-between", alignItems: "center" })}><div style={{ fontSize: 34, fontWeight: 800, color: C.tealBright }}><E>{v.id}</E></div><div style={{ fontSize: 32, fontWeight: 900, padding: "4px 28px", borderRadius: 30, background: re ? C.teal : "rgba(203,213,225,0.16)", color: re ? "#fff" : C.muted }}><E>{re ? v.status_after : v.status_before}</E></div></div>
        <div style={abs(40, 96, { right: 40, fontSize: fit(v.title, 760, 40), fontWeight: 900, ...one })}><Mixed text={v.title} /></div>
        {v.steps.map((s: string, i: number) => { const a = q.steps + i * 7; return <div key={i} style={abs(0, 180 + i * 62, { right: 40, display: "flex", gap: 20, alignItems: "center", fontSize: fit(s, 660, 38), fontWeight: 700, opacity: f >= a ? 1 : 0, transform: `translateX(${(1 - pop(f, a, 14, 220)) * 60}px)`, ...one })}><span style={{ width: 48, height: 48, borderRadius: 14, background: "rgba(110,196,186,0.2)", color: C.tealBright, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 1000, fontSize: 30 }}>{i + 1}</span><span><Mixed text={s} /></span></div>; })}
        {[-56, 70].map((y, i) => <div key={y} style={{ position: "absolute", left: 38, right: 38, top: 440 + y, height: 108, borderRadius: 24, border: "3px dashed rgba(203,213,225,0.22)", boxSizing: "border-box", display: "flex", alignItems: "center", padding: "0 28px", fontSize: 30, fontWeight: 800, color: "rgba(203,213,225,0.4)" }}><E>{i ? "Actual" : "Expected"}</E></div>)}
        <div style={{ position: "absolute", left: 38, right: 38, top: 650, height: 184, borderRadius: 24, border: "3px dashed rgba(203,213,225,0.22)", boxSizing: "border-box" }} />
      </Slab>
      <Row y={0} s={ex} label="Expected" text={v.expected} /><Row y={126} s={ac} label="Actual" text={v.actual} bad />
      {im > 0 ? <P3 x={225 + (1 - im) * 1000} y={308 - (1 - im) * 500} z={60 + (1 - im) * 600} rz={(1 - im) * 60 - 4} ry={(1 - im) * -80}><div dir="rtl" style={{ position: "absolute", left: -160, top: -92, width: 320, height: 184, borderRadius: 22, background: "#FDE8E8", border: "12px solid #fff", boxSizing: "border-box", boxShadow: "0 24px 40px rgba(0,0,0,0.5)", fontFamily: FONT, color: C.red, textAlign: "center" }}><div style={{ fontSize: fit(v.proof_label, 270, 26), fontWeight: 800, color: "#475569", marginTop: 14, ...one }}><Mixed text={v.proof_label} /></div><div style={{ fontSize: fit(v.proof_text, 270, 56), fontWeight: 1000, lineHeight: "76px", ...one }}><Mixed text={v.proof_text} /></div></div></P3> : null}
      <P3 x={bx} y={308} z={60 - press * 50} o={f >= bAt ? 1 : 0} s={0.6 + 0.4 * pop(f, bAt, 13, 200)}><Slab w={400} h={128} r={32} depth={26 - press * 16} face="linear-gradient(180deg,#6EC4BA,#4A8E87)" edge="#22504B" border="#B5EDE5"><div dir="ltr" style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: fit(v.button, 340, 56), fontWeight: 1000, color: "#0E1728", ...one }}>{v.button}</div></Slab></P3>
      <Pointer z={130} keys={[{ f: Math.min(bAt + 4, q.button - 6), x: 330, y: 470 }, { f: q.button - 2, x: bx + 35, y: 316 }, { f: q.button, x: bx + 35, y: 316, click: true }, { f: q.button + 22, x: bx + 245, y: 420 }]} />
      {rp > 0 ? <P3 y={-110} z={260 + (1 - Math.min(1, rp)) * 700} rz={-8}><Stamp text={v.stamp} color={C.tealBright} size={fit(v.stamp, 520, 98, 0.68)} /></P3> : null}
    </P3>
  );
};

/* ---------- proof: the evidence wins ---------- */
export const Proof: React.FC<SP> = ({ b: B }) => {
  const f = useCurrentFrame(), v = B.v, q = B.q, a = pop(f, q.calm, 14, 130), up = pop(f, q.calm + 3, 13, 130), fan = pop(f, q.reply, 12, 130), loud = q.loud ? pop(f, q.loud, 12, 180) : 0, fix = pop(f, q.badge, 10, 220), cards: any[] = v.cards, green = v.badge_fixed === true;
  return (
    <>
      {cards.map((c, i) => <P3 g key={i} x={(i - 1) * 285 * fan} y={-255 + Math.abs(i - 1) * 36 * fan + (1 - up) * 400} z={-60 + (i === 1 ? 90 : i * 4) * (i === 1 ? fan : 1)} rz={(i - 1) * (4 + 5 * fan)} ry={(1 - i) * 16 * fan + Math.sin(f / 22 + i) * 4} o={Math.min(1, up * 2)}><Slab w={270} h={330} r={30} border={c.bad ? "rgba(239,68,68,0.8)" : C.teal}><div style={{ textAlign: "center", paddingTop: 40, fontSize: fit(c.title, 220, 40), fontWeight: 900, color: c.bad ? "#FCA5A5" : C.tealBright, ...one }}><Mixed text={c.title} /></div><div style={{ textAlign: "center", marginTop: 50, fontSize: fit(c.text, 220, 48), fontWeight: 1000, ...one }}><Mixed text={c.text} /></div></Slab></P3>)}
      <P3 g y={150 + (1 - a) * 500} z={90} ry={-8} rx={4} o={Math.min(1, a * 2)}><Slab w={820} h={320} face={PAPER} edge="#8FA3AC" border="#FFFFFF"><div style={{ padding: "30px 36px", color: C.ink }}><div dir="ltr" style={{ display: "flex", alignItems: "center", gap: 20 }}><Avatar t={v.from_tag} c="#4B6EA8" /><div style={{ fontSize: 36, fontWeight: 900 }}>{v.from}</div></div><div style={{ marginTop: 24, background: C.ink, color: "#fff", borderRadius: "30px 8px 30px 30px", padding: "18px 32px", fontSize: fit(v.reply, 660, 50), fontWeight: 900, height: 78, lineHeight: "78px", boxSizing: "content-box", textAlign: "center", ...one }}>{f >= q.reply ? <Mixed text={v.reply} /> : ".".repeat(1 + Math.floor(f / 5) % 3)}</div></div></Slab></P3>
      {loud > 0 ? <P3 g y={385} z={110} s={0.5 + 0.5 * loud}><Slab w={620} h={118} r={59} depth={20} face="linear-gradient(170deg,#3A4B69,#26344F)"><div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}>{Array.from({ length: 21 }, (_, i) => <div key={i} style={{ width: 12, height: Math.max(8, (16 + 60 * Math.abs(Math.sin(f / 2 + i * 1.3))) * (1 - lerp(f, q.loud + 4, Math.max(q.loud + 6, q.badge), 0, 1))), borderRadius: 6, background: "#94A3B8" }} />)}</div></Slab></P3> : null}
      {fix > 0 ? <P3 g x={205} y={8} z={250} rz={-7} s={0.4 + 0.6 * fix}><Slab w={350} h={128} r={64} depth={20} face={green ? "linear-gradient(180deg,#22C55E,#15803D)" : TEAL} edge={green ? "#0B4A22" : "#22504B"} border={green ? "#A7F3C1" : "#B5EDE5"} glow={green ? "rgba(34,197,94,0.5)" : "rgba(110,196,186,0.4)"}><div dir="ltr" style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 18, fontSize: fit(v.badge, 210, 56), fontWeight: 1000, ...one }}>{green ? <Check ok size={62} /> : null}<Mixed text={v.badge} /></div></Slab></P3> : null}
    </>
  );
};

// An empty dashed place that shows where the next thing will land, so the stage is never bare.
const Slot: React.FC<{ x: number; y: number; z: number; ry: number; w: number; h: number; o: number; children: React.ReactNode }> = ({ x, y, z, ry, w, h, o, children }) => (
  <P3 g x={x} y={y} z={z} ry={ry} rx={3} o={o}><div style={{ position: "absolute", left: -w / 2, top: -h / 2, width: w, height: h, boxSizing: "border-box", borderRadius: 34, border: "4px dashed rgba(110,196,186,0.45)", background: "rgba(36,57,94,0.45)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT, fontSize: 84, fontWeight: 1000, color: "rgba(110,196,186,0.55)" }}>{children}</div></P3>
);
/* ---------- steps: two or three things to do, in order ---------- */
export const Steps: React.FC<SP> = ({ b: B }) => {
  const f = useCurrentFrame(), v = B.v, q = B.q, t = pop(f, q.in, 14, 130), n = v.items.length, H = n === 3 ? 175 : 210;
  return (
    <>
      <P3 g y={-325 + (1 - t) * -300} z={60} ry={6} o={Math.min(1, t * 2)}><div dir="rtl" style={{ position: "absolute", left: -450, top: -60, width: 900, textAlign: "center", fontFamily: FONT, fontWeight: 1000, fontSize: fit(v.title, 740, 68), color: "#fff", textShadow: "0 3px 0 #9FB3C8, 0 6px 0 #4C5F78, 0 22px 36px rgba(0,0,0,0.7)", ...one }}><Mixed text={v.title} /></div></P3>
      {v.items.map((x: any, i: number) => { const s = pop(f, q[`x${i}`], 13, 170), on = f >= q[`x${i}`] + 12, y = -150 + i * (H + 40) + (n === 2 ? 40 : 0); return (<React.Fragment key={i}>
        <Slot x={0} y={y} z={i * 25 - 60} ry={i % 2 ? 9 : -9} w={800} h={H - 12} o={Math.min(1, t * 1.5) * (1 - Math.min(1, s))}>{i + 1}</Slot>
        <P3 g x={(1 - s) * (i % 2 ? 900 : -900)} y={y} z={i * 25 + (1 - s) * 300} ry={(i % 2 ? 9 : -9) + (1 - s) * (i % 2 ? 70 : -70) + Math.sin(f / 28 + i) * 2} rx={3} o={Math.min(1, s * 2)}>
          <Slab w={820} h={H} border={x.bad ? C.red : C.teal} face={x.bad ? RED : undefined} edge={x.bad ? "#360B14" : undefined}><div style={{ height: "100%", display: "flex", alignItems: "center", gap: 32, padding: "0 36px", ...one }}><div style={{ width: 96, height: 96, borderRadius: 28, background: "rgba(110,196,186,0.2)", color: C.tealBright, fontSize: 58, fontWeight: 1000, display: "flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</div><div style={{ flex: 1, fontSize: fit(x.text, 520, 54), fontWeight: 900 }}><Mixed text={x.text} /></div><svg width="70" height="70" viewBox="0 0 24 24" style={{ transform: `scale(${on ? pop(f, q[`x${i}`] + 12, 9, 260) : 0})` }}><circle cx="12" cy="12" r="11" fill={x.bad ? C.red : C.tealBright} /><path d={x.bad ? "M8 8 L16 16 M16 8 L8 16" : "M7 12.5 L10.7 16 L17 8.8"} stroke={x.bad ? "#fff" : "#0E1728"} strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg></div></Slab>
        </P3></React.Fragment>); })}
    </>
  );
};

/* ---------- compare: two sides, one verdict ---------- */
export const Compare: React.FC<SP> = ({ b: B }) => {
  const f = useCurrentFrame(), v = B.v, q = B.q, vd = pop(f, q.verdict, 10, 200);
  const Side: React.FC<{ d: any; at: number; dir: number }> = ({ d, at, dir }) => { const s = pop(f, at, 13, 150); return (<>
    <Slot x={dir * 222} y={-90} z={-60} ry={dir * -13} w={395} h={480} o={Math.min(1, pop(f, q.in, 14, 130) * 1.5) * (1 - Math.min(1, s))}>؟</Slot>
    <P3 g x={dir * 222 + (1 - s) * dir * 900} y={-90 - vd * 40} z={(1 - s) * 200} ry={dir * -13 + (1 - s) * dir * 80 + Math.sin(f / 27 + dir) * 2} rx={3} o={Math.min(1, s * 2)}>
      <Slab w={410} h={500} border={d.bad ? C.red : C.teal} glow={d.bad ? "rgba(239,68,68,0.3)" : undefined}><div style={{ margin: "34px 30px 0", padding: "14px 0", borderRadius: 24, textAlign: "center", background: d.bad ? "rgba(239,68,68,0.22)" : "rgba(110,196,186,0.2)", color: d.bad ? "#FCA5A5" : C.tealBright, fontSize: fit(d.title, 310, 48), fontWeight: 1000, ...one }}><Mixed text={d.title} /></div>
        <div style={{ height: 330, padding: "0 28px", display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", fontSize: String(d.text).length > 26 ? 40 : 48, lineHeight: 1.45, fontWeight: 900 }}><span><Mixed text={d.text} /></span></div></Slab>
    </P3></>); };
  return (
    <>
      <Side d={v.right} at={q.right} dir={-1} /><Side d={v.left} at={q.left} dir={1} />
      {vd > 0 ? <P3 g y={290} z={150 + (1 - Math.min(1, vd)) * 700} rz={-2}><Slab w={800} h={150} r={36} depth={24} face={v.verdict_bad ? "linear-gradient(180deg,#EF4444,#B91C1C)" : "linear-gradient(180deg,#7ED2C8,#4F978F)"} edge={v.verdict_bad ? "#5B0F0F" : "#22504B"} border={v.verdict_bad ? "#FCA5A5" : "#C8F4ED"}><div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: fit(v.verdict, 700, 58), fontWeight: 1000, color: v.verdict_bad ? "#fff" : "#0E1728", ...one }}><Mixed text={v.verdict} /></div></Slab></P3> : null}
    </>
  );
};

/* ---------- verdict: one attempt gets judged. Red stamp = rejected, green stamp = accepted ---------- */
export const Verdict: React.FC<SP> = ({ b: B }) => {
  const f = useCurrentFrame(), v = B.v, q = B.q, a = pop(f, q.card, 14, 130), r = pop(f, q.reply, 13, 170), land = q.stamp, st = slam(f, land), hit = pulse(f, land, 10), done = f >= land, ok = v.result === "pass", col = ok ? C.green : C.red;
  return (
    <>
      <P3 g y={-150 + (1 - a) * -600 - hit * 0} z={-hit * 90} ry={-7 + Math.sin(f / 30) * 2.5} rx={5 - hit * 10} o={Math.min(1, a * 2)}>
        <Slab w={850} h={520} depth={36} border={done ? col : undefined} glow={done ? (ok ? "rgba(34,197,94,0.5)" : "rgba(239,68,68,0.55)") : undefined}>
          <div style={abs(40, 32, { right: 40, display: "flex", justifyContent: "space-between", alignItems: "center" })}><div style={{ fontSize: 34, fontWeight: 800, color: C.tealBright }}><E>{v.id}</E></div><div style={{ fontSize: 34, fontWeight: 900, padding: "4px 28px", borderRadius: 30, background: "rgba(203,213,225,0.16)", color: C.text }}>{["", "المحاولة الأولى", "المحاولة التانية", "المحاولة التالتة"][v.attempt]}</div></div>
          <div style={abs(40, 110, { right: 40, fontSize: fit(v.title, 740, 48), fontWeight: 900, lineHeight: 1.35, ...one })}><Mixed text={v.title} /></div>
          {v.lines.map((l: any, i: number) => <div key={i} style={abs(40, 208 + i * 92, { right: 40, height: 76, borderRadius: 20, display: "flex", alignItems: "center", gap: 20, padding: "0 24px", background: l.ok ? "rgba(110,196,186,0.14)" : "rgba(203,213,225,0.07)", border: `3px ${l.ok ? "solid" : "dashed"} ${l.ok ? "rgba(110,196,186,0.45)" : "rgba(203,213,225,0.35)"}`, boxSizing: "border-box", ...one })}>
            <svg width="40" height="40" viewBox="0 0 24 24">{l.ok ? <path d="M5 12.5 L10 17 L19 7.5" stroke={C.tealBright} strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /> : <path d="M6 12 H18" stroke="#94A3B8" strokeWidth="3.4" strokeLinecap="round" />}</svg>
            <span style={{ fontSize: fit(l.text, 600, 38), fontWeight: 800, color: l.ok ? C.text : "#94A3B8" }}><Mixed text={l.text} /></span></div>)}
        </Slab>
        <P3 x={-10} y={20} z={80 + (1 - st) * 900} rz={(ok ? -7 : -10) + (1 - st) * -16} s={1 + hit * 0.05} o={f >= land - 6 ? 1 : 0}><Stamp text={v.stamp} color={col} size={fit(v.stamp, 600, 118, 0.68)} /></P3>
        {!ok ? <Sparks at={land} x={-10} y={20} z={110} /> : null}
      </P3>
      <P3 g x={(1 - r) * 800} y={270} z={120} ry={9 + (1 - r) * -60} rx={3} o={Math.min(1, r * 2)}>
        <Slab w={800} h={210} face={PAPER} edge="#8FA3AC" border="#FFFFFF"><div style={{ display: "flex", alignItems: "center", gap: 26, height: "100%", padding: "0 32px", color: C.ink }} dir="ltr"><Avatar t={v.from_tag} c="#4B6EA8" size={92} /><div style={{ flex: 1 }}><div style={{ fontSize: 30, fontWeight: 900, color: "#475569" }}>{v.from}</div><div dir="rtl" style={{ textAlign: "right", fontSize: fit(v.reply, 560, 50), fontWeight: 1000, lineHeight: 1.5, ...one }}><Mixed text={v.reply} /></div></div></div></Slab>
      </P3>
    </>
  );
};

/* ---------- waitlist: the end card, in the same world ---------- */
export const Waitlist: React.FC<SP & { mark: string; url: string; line: string }> = ({ b: B, mark, url, line }) => {
  const f = useCurrentFrame(), v = B.v, q = B.q, a = pop(f, q.end, 14, 110), b = pop(f, q.list, 12, 170), u = pop(f, q.url, 12, 190), press = pulse(f, q.join, 9);
  return (
    <>
      <P3 g y={-300 + (1 - a) * -600} z={90} ry={(1 - a) * 260 + Math.sin(f / 24) * 16} rx={6}>{Array.from({ length: 8 }, (_, i) => <div key={i} style={{ position: "absolute", left: -125, top: -125, width: 250, height: 250, borderRadius: 56, background: "#2C5753", transform: `translateZ(-${(8 - i) * 6}px)` }} />)}<img src={mark} style={{ position: "absolute", left: -130, top: -130, width: 260, height: 260, transform: "translateZ(1px)" }} /></P3>
      <P3 g y={-90} z={120 + (1 - a) * 300} o={Math.min(1, a * 1.6)}><div dir="rtl" style={{ position: "absolute", width: 900, left: -450, top: -46, textAlign: "center", fontFamily: FONT, fontSize: fit(v.question, 700, 62), fontWeight: 900, color: C.text, textShadow: "0 12px 30px rgba(0,0,0,0.6)", ...one }}><Mixed text={v.question} /></div></P3>
      <P3 g y={130} ry={-7 + Math.sin(f / 30) * 4} rx={(1 - b) * 70 + 4} z={(1 - b) * -500} o={Math.min(1, b * 2)}><Slab w={840} h={250} border={C.tealBright} glow="rgba(110,196,186,0.40)" depth={40}><div style={{ textAlign: "center", paddingTop: 34, fontSize: 84, fontWeight: 1000, lineHeight: 1.25 }}>قايمة الانتظار</div><div style={{ textAlign: "center", fontSize: fit(line, 740, 38), fontWeight: 700, color: C.muted, ...one }}>{line}</div></Slab></P3>
      <P3 g y={355} z={110 - press * 50} rx={4} s={0.6 + 0.4 * u} o={Math.min(1, u * 2)}><Slab w={800} h={124} r={62} depth={28 - press * 16} face="linear-gradient(180deg,#7ED2C8,#4F978F)" edge="#22504B" border="#C8F4ED"><div dir="ltr" style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: fit(url, 700, 46), fontWeight: 1000, color: "#0E1728", ...one }}>{url}</div></Slab></P3>
      <Pointer z={180} keys={[{ f: q.url + 6, x: 380, y: 520 }, { f: q.join - 2, x: 150, y: 372 }, { f: q.join, x: 150, y: 372, click: true }, { f: q.join + 60, x: 175, y: 392 }]} />
    </>
  );
};
