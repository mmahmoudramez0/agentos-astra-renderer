import React from "react";
import { Easing, interpolate, random, spring, useCurrentFrame } from "remotion";
import { C, FONT } from "./theme";

export const FPS = 30;
export const fr = (t: number) => Math.round(t * FPS);
export const CX = 500;
export const CY = 770;
const cl = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };
export const lerp = (f: number, a: number, b: number, x: number, y: number, e = Easing.inOut(Easing.cubic)) => interpolate(f, [a, b], [x, y], { ...cl, easing: e });
export const pop = (f: number, at: number, damping = 13, stiffness = 170, mass = 0.7) => (f < at ? 0 : spring({ frame: f - at, fps: FPS, config: { damping, stiffness, mass } }));
export const out = (f: number, at: number, d = 8) => interpolate(f, [at, at + d], [1, 0], { ...cl, easing: Easing.in(Easing.cubic) });
export const pulse = (f: number, at: number, d = 12) => (f < at ? 0 : interpolate(f, [at, at + d], [1, 0], { ...cl, easing: Easing.out(Easing.cubic) }));

export type Key = { f: number; x: number; y: number; z: number; rx: number; ry: number; rz?: number; whip?: boolean };
const PROPS = ["x", "y", "z", "rx", "ry", "rz"] as const;
// Camera path. Between two keys the camera first drifts slowly, then travels in the last `travel` frames. It never stops.
export const cameraAt = (f: number, keys: Key[], shakes: { f: number; a: number }[]) => {
  let i = 0;
  while (i < keys.length - 2 && f >= keys[i + 1].f) i++;
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
  const u = interpolate(f, [a.f, b.f], [0, 1], { ...cl, easing: b.whip ? Easing.bezier(0.72, 0, 0.18, 1) : Easing.inOut(Easing.sin) });
  const o: Record<string, number> = {};
  for (const p of PROPS) o[p] = (a[p] || 0) + ((b[p] || 0) - (a[p] || 0)) * u;
  o.x += Math.sin(f / 37) * 9; o.y += Math.cos(f / 29) * 7; o.ry += Math.sin(f / 43) * 1.3; o.rx += Math.cos(f / 51) * 0.8;
  for (const s of shakes) if (f >= s.f && f < s.f + 14) {
    const k = s.a * Math.pow(1 - (f - s.f) / 14, 2);
    o.x += (random(`x${f}`) - 0.5) * 60 * k; o.y += (random(`y${f}`) - 0.5) * 60 * k; o.rz += (random(`r${f}`) - 0.5) * 4 * k; o.z += 60 * k;
  }
  return o as { x: number; y: number; z: number; rx: number; ry: number; rz: number };
};

// Every panel is projected on its own and stacked by its distance to the camera, so two panels can never slice through each other.
type Ctx = { m: DOMMatrix; g: DOMMatrix | null; gz: number; o: number };
const Space3 = React.createContext<Ctx | null>(null);
export const World: React.FC<{ cam: ReturnType<typeof cameraAt>; children: React.ReactNode }> = ({ cam, children }) => (
  <Space3.Provider value={{ m: new DOMMatrix(`rotateZ(${cam.rz}deg) rotateX(${cam.rx}deg) rotateY(${cam.ry}deg) translate3d(${-cam.x}px, ${-cam.y}px, ${cam.z}px)`), g: null, gz: 0, o: 1 }}>{children}</Space3.Provider>
);
export const Leaf: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const c = React.useContext(Space3)!;
  const z = c.g ? Math.round(c.gz) * 1000 + Math.round(c.g.m43) : Math.round(c.m.m43) * 1000;
  if (c.m.m43 > 1350) return null;
  return (
    <div style={{ position: "absolute", inset: 0, perspective: 1500, perspectiveOrigin: `${CX}px ${CY}px`, zIndex: z + 10000000, opacity: c.o < 0.999 ? c.o : undefined, pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: CX, top: CY, width: 0, height: 0, transformStyle: "preserve-3d", transform: c.m.toString() }}>{children}</div>
    </div>
  );
};
// Moves/rotates whatever is inside. `g` marks one physical object: its parts stay stacked by their own height above it.
export const P3: React.FC<{ x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; s?: number; o?: number; g?: boolean; children: React.ReactNode }> = ({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, o = 1, g, children }) => {
  const c = React.useContext(Space3)!;
  if (o <= 0.001) return null;
  const t = new DOMMatrix(`translate3d(${x}px, ${y}px, ${z}px) rotateZ(${rz}deg) rotateX(${rx}deg) rotateY(${ry}deg) scale(${s})`);
  const m = c.m.multiply(t);
  const v: Ctx = { m, g: g ? new DOMMatrix() : c.g ? c.g.multiply(t) : null, gz: g ? m.m43 : c.gz, o: c.o * Math.min(1, o) };
  return <Space3.Provider value={v}>{React.Children.map(children, (k) => (React.isValidElement(k) && typeof k.type === "string" ? <Leaf>{k}</Leaf> : k))}</Space3.Provider>;
};

// A solid slab with real thickness: edge layers behind the face, and a soft shadow plane further back.
export const Slab: React.FC<{ w: number; h: number; r?: number; face?: string; edge?: string; border?: string; depth?: number; glow?: string; children?: React.ReactNode; clip?: boolean }> = ({ w, h, r = 34, face = "linear-gradient(165deg, #2A4169 0%, #1B2C4B 55%, #16253F 100%)", edge = "#0B1426", border = "rgba(140,205,197,0.34)", depth = 30, glow, children, clip = true }) => {
  const box: React.CSSProperties = { position: "absolute", left: -w / 2, top: -h / 2, width: w, height: h, borderRadius: r, boxSizing: "border-box" };
  const n = 6;
  return (
    <Leaf>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} style={{ ...box, transform: `translateZ(-${(depth * (n - i)) / n}px)`, background: edge, border: `2px solid ${i === 0 ? "rgba(110,196,186,0.22)" : "rgba(80,120,150,0.20)"}`, boxShadow: i === 0 ? `0 50px 90px 10px rgba(2,6,16,0.7)${glow ? `, 0 0 130px 34px ${glow}` : ""}` : undefined }} />
      ))}
      <div dir="rtl" style={{ ...box, transform: "translateZ(0.5px)", background: face, border: `2px solid ${border}`, overflow: clip ? "hidden" : "visible", fontFamily: FONT, color: C.text, boxShadow: "inset 0 2px 0 rgba(255,255,255,0.16)" }}>{children}</div>
    </Leaf>
  );
};

export const Space: React.FC<{ cam: { x: number; y: number; z: number; rx: number; ry: number }; mood: number }> = ({ cam, mood }) => {
  const f = useCurrentFrame();
  return (
    <>
      {/* floor grid */}
      <P3 x={Math.round(cam.x / 200) * 200} y={900} z={-300} rx={90}>
        <div style={{ position: "absolute", left: -2600, top: -2200, width: 5200, height: 4400, backgroundImage: "linear-gradient(rgba(110,196,186,0.30) 3px, transparent 3px), linear-gradient(90deg, rgba(110,196,186,0.30) 3px, transparent 3px)", backgroundSize: "200px 200px", maskImage: "radial-gradient(ellipse 46% 46% at 50% 50%, black 0%, transparent 100%)", WebkitMaskImage: "radial-gradient(ellipse 46% 46% at 50% 50%, black 0%, transparent 100%)" }} />
      </P3>
      {/* distant blurred UI, for depth */}
      {Array.from({ length: 34 }, (_, i) => {
        const x = -700 + i * -400 + random(`gx${i}`) * 260, y = -760 + random(`gy${i}`) * 1500, z = -700 - random(`gz${i}`) * 1000;
        if (Math.abs(x - cam.x) > 1900) return null;
        const w = 260 + random(`gw${i}`) * 200;
        return (
          <P3 key={i} x={x} y={y + Math.sin(f / 40 + i) * 26} z={z} ry={-24 + random(`gr${i}`) * 48} rx={-8 + random(`gq${i}`) * 16}>
            <div style={{ position: "absolute", left: -w / 2, top: -110, width: w, height: 220, borderRadius: 24, background: "rgba(44,68,110,0.55)", border: "2px solid rgba(110,196,186,0.35)", filter: "blur(5px)", padding: 26, boxSizing: "border-box" }}>
              {[0.8, 0.55, 0.9, 0.4].map((k, j) => <div key={j} style={{ width: `${k * 100}%`, height: 16, borderRadius: 8, marginBottom: 20, background: j === 0 ? (i % 4 === 0 ? "rgba(239,68,68,0.55)" : "rgba(110,196,186,0.55)") : "rgba(203,213,225,0.22)" }} />)}
            </div>
          </P3>
        );
      })}
      {/* near dust */}
      {Array.from({ length: 100 }, (_, i) => {
        const x = 700 - random(`px${i}`) * 13500, y = -800 + ((random(`py${i}`) * 1700 - f * (0.8 + random(`ps${i}`) * 1.6)) % 1700 + 1700) % 1700, z = -500 + random(`pz${i}`) * 1000;
        if (Math.abs(x - cam.x) > 1200) return null;
        const d = 5 + random(`pd${i}`) * 9;
        return <P3 key={i} x={x} y={y} z={z}><div style={{ position: "absolute", left: 0, top: 0, width: d, height: d, borderRadius: "50%", background: mood > 0.5 ? "#F87171" : "#9BE0D7", opacity: 0.55, filter: z > 200 ? "blur(3px)" : undefined }} /></P3>;
      })}
    </>
  );
};
