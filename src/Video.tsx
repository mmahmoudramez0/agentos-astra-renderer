import React, { useEffect, useState } from "react";
import {
  AbsoluteFill, Audio, Img, Sequence, cancelRender, continueRender, delayRender,
  interpolate, staticFile, useCurrentFrame, useVideoConfig,
} from "remotion";
import { BAR_H, BAR_TOP, C, CAP_H, CAP_TOP, DIVIDER_TOP, FONT, HEADER_TOP, W, X0 } from "./theme";
import { SceneView, Visual } from "./scenes";
import { Mixed, ease } from "./ui";

export type Word = { text: string; startFrame: number; endFrame: number };
export type Beat = { visual: Visual; durationInFrames: number; audio: string; words: Word[] };
export type VideoProps = {
  beats: Beat[];
  endCard: { durationInFrames: number; line1: string; line2: string };
  aiLabel: string; // "صوت AI" for faceless; "" for course clips (real voice)
  audio?: string; // course clips: one continuous track for all beats (beats then have audio "")
  headerLabel?: string; // course clips: "من الكورس" shown where the AI chip sits
};

export const totalFrames = (p: VideoProps): number =>
  p.beats.reduce((s, b) => s + b.durationInFrames, 0) + p.endCard.durationInFrames;

const useCairo = () => {
  const [handle] = useState(() => delayRender("Loading Cairo font"));
  useEffect(() => {
    const font = new FontFace(FONT, `url('${staticFile("fonts/Cairo.ttf")}') format('truetype')`, { weight: "200 1000" });
    font.load().then(() => { document.fonts.add(font); continueRender(handle); }).catch((err) => cancelRender(err));
  }, [handle]);
};

// Navy gradient, slow ambient glow, faint dot grid that fades at the edges, and a soft vignette.
const Background: React.FC = () => {
  const f = useCurrentFrame();
  const gx = 540 + Math.sin(f / 70) * 90;
  const gy = 780 + Math.cos(f / 90) * 110;
  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${C.navyDark} 0%, ${C.navy} 55%, ${C.navyDark} 100%)` }}>
      <div style={{ position: "absolute", left: gx - 620, top: gy - 620, width: 1240, height: 1240, borderRadius: "50%", background: "radial-gradient(circle, rgba(110,196,186,0.13) 0%, rgba(110,196,186,0.05) 38%, rgba(110,196,186,0) 70%)" }} />
      <AbsoluteFill style={{
        backgroundImage: "radial-gradient(rgba(203,213,225,0.13) 1.7px, transparent 2px)", backgroundSize: "38px 38px", backgroundPosition: `${(f * 0.15) % 38}px 0px`,
        WebkitMaskImage: "radial-gradient(ellipse 62% 48% at 50% 46%, #000 25%, transparent 85%)", maskImage: "radial-gradient(ellipse 62% 48% at 50% 46%, #000 25%, transparent 85%)",
      }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 80% 70% at 50% 45%, rgba(0,0,0,0) 55%, rgba(5,10,20,0.55) 100%)" }} />
    </AbsoluteFill>
  );
};

// Brand on the right, "صوت AI" inline on the left, full-width divider that fills with overall progress (right to left).
const Header: React.FC<{ aiLabel: string; headerLabel?: string; total: number }> = ({ aiLabel, headerLabel, total }) => {
  const frame = useCurrentFrame();
  const p = Math.min(1, frame / total);
  return (
    <>
      <div dir="ltr" style={{ position: "absolute", left: X0, top: HEADER_TOP, width: W, height: 56, display: "flex", alignItems: "center", justifyContent: "space-between", fontFamily: FONT }}>
        <div dir="rtl" style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 26, fontWeight: 700, color: C.muted }}>
          <div style={{ width: 10, height: 10, borderRadius: "50%", background: C.tealBright, boxShadow: "0 0 10px rgba(110,196,186,0.8)" }} />
          <Mixed text={aiLabel || headerLabel || ""} />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ fontSize: 28, fontWeight: 800, color: C.text, letterSpacing: 1.5 }}>RAMEZ <span style={{ color: C.tealBright, margin: "0 6px" }}>/</span> QA ACADEMY</div>
          <Img src={staticFile("brand/mark.svg")} style={{ width: 52, height: 52, borderRadius: 12, boxShadow: "0 6px 16px rgba(0,0,0,0.35)" }} />
        </div>
      </div>
      <div style={{ position: "absolute", left: X0, top: DIVIDER_TOP, width: W, height: 3, borderRadius: 2, background: "rgba(203,213,225,0.14)" }}>
        <div style={{ position: "absolute", right: 0, top: 0, height: 3, width: W * p, borderRadius: 2, background: C.tealBright, boxShadow: "0 0 10px rgba(110,196,186,0.6)" }} />
      </div>
    </>
  );
};

type Chunk = { words: Word[]; from: number; to: number };
const toChunks = (words: Word[]): Chunk[] => {
  const groups: Word[][] = [];
  // Chunks of 3 words; a chunk never ends on "الـ"/"والـ", which always stays with the English word after it.
  for (let i = 0; i < words.length;) {
    let n = Math.min(3, words.length - i);
    while (i + n < words.length && words[i + n - 1].text.endsWith("ـ")) n++;
    groups.push(words.slice(i, i + n));
    i += n;
  }
  return groups.map((g, i) => ({ words: g, from: g[0].startFrame, to: i + 1 < groups.length ? groups[i + 1][0].startFrame : Number.MAX_SAFE_INTEGER }));
};

// One caption chunk at a time (hard cuts). The active word lifts slightly in teal with a soft glow and underline.
// "الـ" sits tight against the English word that follows it.
const Captions: React.FC<{ words: Word[] }> = ({ words }) => {
  const frame = useCurrentFrame();
  const chunk = toChunks(words).find((c) => frame >= c.from && frame < c.to);
  if (!chunk) return null;
  const paint = (w: Word, key: React.Key) => {
    const active = frame >= w.startFrame && frame < w.endFrame;
    const k = active ? interpolate(frame, [w.startFrame, w.startFrame + 4], [0, 1], { extrapolateRight: "clamp" }) : 0;
    return (
      <span key={key} style={{
        display: "inline-block", color: active ? C.tealBright : C.text, transform: `translateY(${-4 * k}px) scale(${1 + 0.05 * k})`,
        textShadow: active ? "0 0 26px rgba(110,196,186,0.55)" : "0 4px 18px rgba(0,0,0,0.45)",
        backgroundImage: active ? "linear-gradient(transparent 86%, rgba(110,196,186,0.55) 86%, rgba(110,196,186,0.55) 94%, transparent 94%)" : "none",
      }}>{w.text}</span>
    );
  };
  const items: { latin: boolean; words: Word[]; glue: boolean }[] = [];
  chunk.words.forEach((w) => {
    const latin = /[A-Za-z]/.test(w.text);
    const last = items[items.length - 1];
    if (latin && last && last.latin) last.words.push(w);
    else items.push({ latin, words: [w], glue: Boolean(latin && last && !last.latin && last.words[last.words.length - 1].text.endsWith("ـ")) });
  });
  const nodes: React.ReactNode[] = [];
  items.forEach((it, i) => {
    if (i > 0) nodes.push(it.glue ? <span key={`g${i}`} style={{ display: "inline-block", width: 6 }} /> : " ");
    if (it.latin) {
      const inner: React.ReactNode[] = [];
      it.words.forEach((w, j) => { if (j > 0) inner.push(" "); inner.push(paint(w, j)); });
      nodes.push(<span key={`r${i}`} dir="ltr" style={{ unicodeBidi: "isolate" }}>{inner}</span>);
    } else nodes.push(paint(it.words[0], `r${i}`));
  });
  const chars = chunk.words.map((w) => w.text).join(" ").length;
  const size = chars > 22 ? 54 : 62;
  return (
    <div dir="rtl" style={{ position: "absolute", left: X0 + 16, top: CAP_TOP, width: W - 32, height: CAP_H, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", fontFamily: FONT, fontWeight: 800, fontSize: size, lineHeight: 1.4, color: C.text, wordSpacing: 4 }}>
      <div dir="rtl" style={{ unicodeBidi: "isolate" }}>{nodes}</div>
    </div>
  );
};

// Small centred segments, one per scene, filled right to left. Hidden on the end card.
const Progress: React.FC<{ lengths: number[] }> = ({ lengths }) => {
  const frame = useCurrentFrame();
  const gap = 10, segW = 52;
  const total = lengths.length * segW + (lengths.length - 1) * gap;
  const left0 = X0 + (W - total) / 2;
  let start = 0;
  return (
    <>
      {lengths.map((len, i) => {
        const p = Math.max(0, Math.min(1, (frame - start) / len));
        const left = left0 + total - (i + 1) * segW - i * gap;
        start += len;
        return (
          <div key={i} style={{ position: "absolute", left, top: BAR_TOP, width: segW, height: BAR_H, borderRadius: BAR_H / 2, background: "rgba(203,213,225,0.16)", overflow: "hidden" }}>
            <div style={{ position: "absolute", right: 0, top: 0, height: BAR_H, width: segW * p, background: C.tealBright }} />
          </div>
        );
      })}
    </>
  );
};

const EndCard: React.FC<{ line1: string; line2: string }> = ({ line1, line2 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = ease(frame, fps, 0, 14);
  const pill = ease(frame, fps, 10, 14);
  const pulse = 0.5 + 0.5 * Math.sin(frame / 7);
  return (
    <div dir="rtl" style={{ position: "absolute", left: X0, top: 220, width: W, height: 1340, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 44, fontFamily: FONT, color: C.text, textAlign: "center" }}>
      <div style={{ position: "relative", transform: `perspective(1200px) rotateX(${(1 - s) * 25}deg) scale(${0.8 + 0.2 * Math.min(1, s)})`, opacity: Math.min(1, s * 1.5) }}>
        <div style={{ position: "absolute", left: -90, top: -90, width: 440, height: 440, borderRadius: "50%", background: "radial-gradient(circle, rgba(110,196,186,0.35) 0%, rgba(110,196,186,0) 65%)" }} />
        <Img src={staticFile("brand/mark.svg")} style={{ position: "relative", width: 260, height: 260, borderRadius: 56, boxShadow: "0 30px 60px rgba(0,0,0,0.5)" }} />
      </div>
      <div dir="ltr" style={{ fontSize: 44, fontWeight: 900, letterSpacing: 5, opacity: s }}>RAMEZ <span style={{ color: C.tealBright }}>/ QA ACADEMY</span></div>
      <div style={{ fontSize: line1.length > 22 ? 70 : 76, fontWeight: 900, lineHeight: 1.3, whiteSpace: line1.length > 22 ? "normal" : "nowrap", maxWidth: 820, opacity: s, textShadow: "0 10px 40px rgba(0,0,0,0.45)" }}><Mixed text={line1} /></div>
      <div dir="ltr" style={{
        padding: "22px 46px", borderRadius: 999, background: "rgba(110,196,186,0.14)", border: `3px solid ${C.tealBright}`,
        fontSize: 44, fontWeight: 800, color: C.tealBright, opacity: pill, transform: `scale(${(0.85 + 0.15 * Math.min(1, pill)) * (1 + 0.02 * pulse)})`,
        boxShadow: `0 0 ${28 + 26 * pulse}px rgba(110,196,186,${0.35 + 0.2 * pulse}), inset 0 1px 0 rgba(255,255,255,0.15)`,
      }}>{line2}</div>
    </div>
  );
};

export const Video: React.FC<VideoProps> = (props) => {
  useCairo();
  let cursor = 0;
  const seqs = props.beats.map((b, i) => {
    const from = cursor;
    cursor += b.durationInFrames;
    return (
      <Sequence key={i} from={from} durationInFrames={b.durationInFrames}>
        <SceneView v={b.visual} d={b.durationInFrames} />
        <Captions words={b.words} />
        {b.audio ? <Audio src={staticFile(b.audio)} /> : null}
      </Sequence>
    );
  });
  const endFrom = cursor;
  return (
    <AbsoluteFill>
      <Background />
      {props.audio ? <Sequence from={0} durationInFrames={endFrom}><Audio src={staticFile(props.audio)} /></Sequence> : null}
      {seqs}
      <Sequence from={0} durationInFrames={endFrom}>
        <Header aiLabel={props.aiLabel} headerLabel={props.headerLabel} total={endFrom} />
        <Progress lengths={props.beats.map((b) => b.durationInFrames)} />
      </Sequence>
      <Sequence from={endFrom} durationInFrames={props.endCard.durationInFrames}>
        <EndCard line1={props.endCard.line1} line2={props.endCard.line2} />
      </Sequence>
    </AbsoluteFill>
  );
};
