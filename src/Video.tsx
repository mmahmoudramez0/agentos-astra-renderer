import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { C, CAP_H, CAP_TOP, FONT } from "./theme";
import { P3, Space, World, cameraAt, pop, pulse } from "./world";
import { Beat, FilmProps, W, plan, total } from "./timeline";
import { Chat, Compare, Hook, Phone, Proof, Report, Site, Steps, Waitlist } from "./scenes";

export type VideoProps = FilmProps;
export const totalFrames = (p: VideoProps) => (p.beats.length ? total(p) : 100);

const latin = (t: string) => /[A-Za-z]/.test(t), prefix = (t: string) => /ـ$/.test(t);
// Word-by-word captions. In a faceless hook the big headline already is the spoken line; a course clip captions every word.
const Captions: React.FC<{ beats: Beat[]; hook: boolean }> = ({ beats, hook }) => {
  const f = useCurrentFrame();
  const chunks = useMemo(() => {
    const out: W[][] = [];
    for (const b of beats) {
      if (b.type === "hook" && !hook) continue;
      let cur: W[] = [];
      b.w.forEach((w, i) => {
        cur.push(w);
        const n = b.w[i + 1], len = cur.map((x) => x.t).join(" ").length, run = n && latin(w.t) && latin(n.t) && !/[.؟!،,]$/.test(w.t);
        if (!n || /[.؟!]$/.test(w.t) || (/[،,]$/.test(w.t) && cur.length > 1) || (len + n.t.length > 19 && !prefix(w.t) && !(run && len + n.t.length < 28))) { out.push(cur); cur = []; }
      });
    }
    return out;
  }, [beats, hook]);
  const i = chunks.findIndex((c, k) => f >= c[0].s - 1 && f < (chunks[k + 1] ? chunks[k + 1][0].s - 1 : 1e9));
  if (i < 0) return null;
  const c = chunks[i], last = c[c.length - 1].e;
  if (f > last + 9) return null;
  const len = c.map((x) => x.t.replace(/[\u064B-\u0652]/g, "")).join(" ").length;
  const groups: number[][] = [];
  c.forEach((w, k) => { const p = groups[groups.length - 1]; if (p && latin(w.t) && latin(c[p[p.length - 1]].t)) p.push(k); else groups.push([k]); });
  const one = (k: number) => {
    const w = c[k], s0 = w.s - 1, e0 = c[k + 1] ? c[k + 1].s - 1 : last + 3, on = f >= s0 && f < e0 && !prefix(w.t), s = pop(f, s0, 12, 260, 0.6), l = latin(w.t);
    return <span key={k} dir={l ? "ltr" : undefined} style={{ position: "relative", whiteSpace: "nowrap", padding: "0 12px", marginInlineEnd: prefix(w.t) ? -24 : 0, borderRadius: 18, opacity: f >= s0 ? 1 : 0, transform: `translateY(${(1 - s) * 46}px) scale(${0.7 + 0.3 * s}) rotate(${(1 - s) * -5}deg)`, background: on ? C.tealBright : "transparent", color: on ? C.navyDark : l ? C.tealBright : C.text, textShadow: on ? "none" : "0 5px 0 rgba(4,8,18,0.85), 0 10px 30px rgba(0,0,0,0.9)" }}>{w.t.replace(/[،,.]$/, "")}</span>;
  };
  return (
    <div dir="rtl" style={{ position: "absolute", left: 60, width: 880, top: CAP_TOP, height: CAP_H, display: "flex", alignItems: "center", justifyContent: "center", gap: 4, fontFamily: FONT, fontWeight: 1000, fontSize: Math.min(78, Math.floor((840 - c.length * 24) / (len * 0.5))), color: C.text, lineHeight: 1.3 }}>
      {groups.map((g, gi) => (g.length > 1 ? <span key={gi} dir="ltr" style={{ display: "inline-flex" }}>{g.map(one)}</span> : one(g[0])))}
    </div>
  );
};

const SCENE: Record<string, React.FC<{ b: Beat }>> = { hook: Hook, chat: Chat, site: Site, phone: Phone, report: Report, proof: Proof, steps: Steps, compare: Compare };

export const Video: React.FC<VideoProps> = (props) => {
  const f = useCurrentFrame();
  const [handle] = useState(() => delayRender("Loading Cairo font"));
  useEffect(() => { const x = new FontFace(FONT, `url('${staticFile("fonts/Cairo.ttf")}') format('truetype')`, { weight: "200 1000" }); x.load().then(() => { document.fonts.add(x); continueRender(handle); }).catch((e) => cancelRender(e)); }, [handle]);
  const p = useMemo(() => plan(props), [props]);
  const cam = cameraAt(f, p.keys, p.shakes), v0 = Math.min(70, Math.abs(cameraAt(f, p.keys, []).x - cameraAt(f - 1, p.keys, []).x) * 0.13), blur = v0 > 5 ? v0 : 0;
  // red light while the problem is on screen, green-teal light once it is handled
  let red = 0;
  for (const b of p.beats) {
    if (f < b.a || f >= b.z) continue;
    const { q, v } = b;
    if (b.type === "hook") red = Math.max(0.35, pulse(f, q.stamp, 18), pulse(f, q.hit, 18));
    if (b.type === "chat") { red = q.x0 && f >= q.x0 ? 0.35 : 0; (v.extras || []).forEach((x: any, i: number) => { if (x.kind === "lost") red = Math.max(red, pulse(f, q[`x${i}`] + 3, 18)); }); }
    if (b.type === "phone") red = f >= q.miss ? Math.max(0.35, pulse(f, q.miss, 18)) : 0;
    if (b.type === "site" && v.outcome === "bug") red = f >= q.done ? Math.max(0.35, pulse(f, q.done, 18)) : 0;
  }
  const good = f >= p.calmFrom;
  return (
    <AbsoluteFill style={{ background: "#0A1222", overflow: "hidden" }}>
      {props.audio ? <Audio src={staticFile(props.audio)} /> : null}
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 85% 55% at 46% 42%, ${good ? "#24565A" : "#213A66"} 0%, #101C34 55%, #080E1B 100%)` }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 80% 50% at 46% 40%, rgba(239,68,68,0.50) 0%, rgba(239,68,68,0) 100%)", opacity: red }} />
      <svg width="0" height="0" style={{ position: "absolute" }}><filter id="whip" x="-10%" width="120%" y="0" height="100%"><feGaussianBlur stdDeviation={`${blur} 0`} /></filter></svg>
      <AbsoluteFill style={{ isolation: "isolate", filter: blur ? "url(#whip)" : undefined }}>
        <World cam={cam}>
          <Space cam={cam} mood={red} />
          {p.beats.map((b) => {
            if (f < b.a - 9 || f >= b.z + 8) return null;
            const S = SCENE[b.type];
            return <P3 key={b.i} x={b.x} y={b.y}>{b.type === "waitlist" ? <Waitlist b={b} mark={staticFile("brand/mark.svg")} url={props.endCard.line2} line={props.endCard.line1} /> : <S b={b} />}</P3>;
          })}
        </World>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(8,14,27,0.96) 0%, rgba(8,14,27,0.85) 14%, rgba(8,14,27,0) 19%, rgba(8,14,27,0) 61%, rgba(8,14,27,0.82) 68%, rgba(8,14,27,0.95) 100%)" }} />
      <AbsoluteFill style={{ boxShadow: "inset 0 0 220px rgba(0,0,0,0.65)" }} />
      <div dir="ltr" style={{ position: "absolute", left: 60, top: 232, width: 880, height: 56, display: "flex", alignItems: "center", justifyContent: "space-between", fontFamily: FONT }}>
        <div dir="rtl" style={{ fontSize: 26, fontWeight: 700, color: C.muted }}>{props.aiLabel ? <>صوت <span dir="ltr">AI</span></> : props.headerLabel}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 28, fontWeight: 800, color: C.text, letterSpacing: 1.5 }}>RAMEZ / QA ACADEMY<img src={staticFile("brand/mark.svg")} style={{ width: 48, height: 48 }} /></div>
      </div>
      <Captions beats={p.beats} hook={!props.aiLabel} />
      <div style={{ position: "absolute", left: 60, top: 1486, width: 880, height: 8, borderRadius: 4, background: "rgba(203,213,225,0.16)" }}><div style={{ position: "absolute", right: 0, height: 8, borderRadius: 4, width: `${(100 * f) / p.T}%`, background: C.tealBright }} /></div>
    </AbsoluteFill>
  );
};
