import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT, SHADOW_DARK, SHADOW_LIGHT, STAGE_H, STAGE_TOP, W, X0 } from "./theme";

const LATIN_RUN = /([A-Za-z0-9][A-Za-z0-9.'@:/%$-]*(?:\s+[A-Za-z0-9][A-Za-z0-9.'@:/%$-]*)*)/;

// "الـ Bug" → keep the prefix tight against the English word.
export const tighten = (text: string) => text.replace(/ـ\s+(?=[A-Za-z])/g, "ـ\u2009");

// Arabic text with every English run isolated left-to-right so "Bug Report" never flips.
export const Mixed: React.FC<{ text: string; latinColor?: string }> = ({ text, latinColor }) => (
  <span>
    {tighten(text).split(LATIN_RUN).map((part, i) =>
      i % 2 === 1 ? (
        <span key={i} dir="ltr" style={{ unicodeBidi: "isolate", color: latinColor }}>{part}</span>
      ) : (
        <React.Fragment key={i}>{part}</React.Fragment>
      ),
    )}
  </span>
);

export const ease = (frame: number, fps: number, delay = 0, damping = 200) =>
  spring({ frame: frame - delay, fps, config: { damping } });

export const at = (duration: number, fraction: number) => Math.round(duration * fraction);

export const typed = (text: string, frame: number, start: number, end: number) => {
  const n = Math.round(interpolate(frame, [start, end], [0, text.length], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  return text.slice(0, n);
};

export const useScene = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return { frame, fps };
};

// 3D entrance: tilts in from below and settles flat with a slight overshoot, then breathes gently.
export const Rise: React.FC<{ delay?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ delay = 0, children, style }) => {
  const { frame, fps } = useScene();
  const s = spring({ frame: frame - delay, fps, config: { damping: 16, mass: 0.9, stiffness: 110 } });
  const idle = Math.sin((frame - delay) / 40);
  return (
    <div style={{
      transform: `perspective(1200px) rotateX(${(1 - s) * 18 + idle * 0.8}deg) rotateY(${(1 - s) * -10}deg) translateY(${(1 - s) * 80 + idle * 2}px) scale(${0.93 + 0.07 * Math.min(1, s)})`,
      opacity: Math.min(1, Math.max(0, s * 1.6)), transformOrigin: "50% 100%", ...style,
    }}>{children}</div>
  );
};

export const Card: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{
    background: "linear-gradient(180deg, #24395E 0%, #1A2A47 100%)", border: "2px solid rgba(110,196,186,0.24)",
    borderRadius: 32, boxSizing: "border-box", boxShadow: SHADOW_DARK, ...style,
  }}>{children}</div>
);

export const Paper: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{ background: C.paper, color: C.ink, borderRadius: 32, boxSizing: "border-box", boxShadow: SHADOW_LIGHT, ...style }}>{children}</div>
);

// Small "LOGIN / TEST" label above a scene.
export const Kicker: React.FC<{ text: string }> = ({ text }) => {
  const { frame, fps } = useScene();
  const s = ease(frame, fps);
  const parts = text.split("/").map((p) => p.trim());
  return (
    <div dir="ltr" style={{ fontFamily: FONT, fontSize: 30, fontWeight: 800, letterSpacing: 4, color: C.tealBright, opacity: s, transform: `translateY(${(1 - s) * -16}px)` }}>
      {parts.map((p, i) => <React.Fragment key={i}>{i > 0 ? <span style={{ color: "rgba(203,213,225,0.45)", margin: "0 16px" }}>/</span> : null}{p}</React.Fragment>)}
    </div>
  );
};

// Scene frame: the kicker and content are centred as one block between the header and the captions.
// With h, the content box is position:relative (children use absolute coordinates inside it, cursor too).
export const Frame: React.FC<{ kicker?: string; h?: number; zoom?: number; origin?: string; gap?: number; children: React.ReactNode }> = ({ kicker, h, zoom = 1, origin = "50% 50%", gap = 26, children }) => (
  <div dir="rtl" style={{ position: "absolute", left: X0, top: STAGE_TOP, width: W, height: STAGE_H, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 34, fontFamily: FONT, color: C.text }}>
    {kicker ? <Kicker text={kicker} /> : null}
    <div style={h
      ? { position: "relative", width: W, height: h, transform: `scale(${zoom})`, transformOrigin: origin }
      : { width: W, display: "flex", flexDirection: "column", alignItems: "center", gap, transform: `scale(${zoom})`, transformOrigin: origin }}>
      {children}
    </div>
  </div>
);

export const Check: React.FC<{ ok: boolean; size?: number }> = ({ ok, size = 56 }) => {
  const c = ok ? C.green : C.red;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{ flex: "0 0 auto" }}>
      <circle cx="50" cy="50" r="46" fill={c} />
      {ok
        ? <path d="M29 52 L44 66 L72 37" stroke="#FFFFFF" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        : <path d="M35 35 L65 65 M65 35 L35 65" stroke="#FFFFFF" strokeWidth="10" strokeLinecap="round" />}
    </svg>
  );
};

export const Badge: React.FC<{ ok: boolean; text: string; scale?: number }> = ({ ok, text, scale = 1 }) => (
  <div dir="rtl" style={{
    display: "inline-flex", alignItems: "center", gap: 14, padding: "12px 28px 12px 18px", borderRadius: 999,
    background: ok ? "rgba(34,197,94,0.14)" : "rgba(239,68,68,0.14)", border: `2px solid ${ok ? C.green : C.red}`,
    boxShadow: `0 10px 30px rgba(0,0,0,0.35), 0 0 24px ${ok ? "rgba(34,197,94,0.18)" : "rgba(239,68,68,0.18)"}`,
    color: C.text, fontWeight: 800, fontSize: 38, transform: `scale(${scale})`,
  }}>
    <Check ok={ok} size={44} />
    <span><Mixed text={text} /></span>
  </div>
);

export type CursorKey = { f: number; x: number; y: number; click?: boolean };

// Animated mouse pointer; coordinates are relative to the Frame content box. The tip sits exactly on (x, y).
export const Cursor: React.FC<{ keys: CursorKey[] }> = ({ keys }) => {
  const frame = useCurrentFrame();
  if (keys.length === 0 || frame < keys[0].f) return null;
  const fs = keys.map((k) => k.f);
  const opt = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };
  const x = interpolate(frame, fs, keys.map((k) => k.x), opt);
  const y = interpolate(frame, fs, keys.map((k) => k.y), opt);
  const click = keys.find((k) => k.click && frame >= k.f && frame < k.f + 16);
  const r = click ? interpolate(frame - click.f, [0, 16], [8, 64]) : 0;
  const o = click ? interpolate(frame - click.f, [0, 16], [0.8, 0]) : 0;
  const press = click && frame - click.f < 5 ? 0.86 : 1;
  const appear = interpolate(frame, [keys[0].f, keys[0].f + 6], [0, 1], opt);
  return (
    <>
      {click ? <div style={{ position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: "50%", border: `5px solid ${C.tealBright}`, opacity: o, zIndex: 9 }} /> : null}
      <svg width="60" height="60" viewBox="0 0 32 32" style={{ position: "absolute", left: x - 9, top: y - 5, opacity: appear, transform: `scale(${press})`, transformOrigin: "9px 5px", filter: "drop-shadow(0 6px 8px rgba(0,0,0,0.45))", zIndex: 10 }}>
        <path d="M9 5 L9 27 L14.5 21.5 L18 29.5 L21.6 28 L18.2 20 L25.5 20 Z" fill="#FFFFFF" stroke={C.navyDark} strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    </>
  );
};

export const Browser: React.FC<{ url: string; children: React.ReactNode; height: number }> = ({ url, children, height }) => (
  <div style={{ width: W, height, borderRadius: 30, overflow: "hidden", background: C.paper, boxShadow: SHADOW_LIGHT }}>
    <div dir="ltr" style={{ height: 76, background: "#E6ECEA", borderBottom: "1px solid rgba(14,23,40,0.08)", display: "flex", alignItems: "center", gap: 14, padding: "0 26px" }}>
      {["#94A3B8", "#B6C2CF", "#CBD5E1"].map((c) => <div key={c} style={{ width: 18, height: 18, borderRadius: "50%", background: c }} />)}
      <div style={{ flex: 1, marginLeft: 18, height: 44, borderRadius: 22, background: "#FFFFFF", color: "#64748B", fontSize: 26, display: "flex", alignItems: "center", padding: "0 22px", fontFamily: FONT, boxShadow: "inset 0 1px 2px rgba(14,23,40,0.12)" }}>{url}</div>
    </div>
    <div dir="rtl" style={{ position: "relative", height: height - 76, color: C.ink, fontFamily: FONT }}>{children}</div>
  </div>
);
