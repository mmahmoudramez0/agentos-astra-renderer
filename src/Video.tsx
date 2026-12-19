import React, { useEffect, useState } from "react";
import {
  AbsoluteFill, Audio, Img, Sequence, cancelRender, continueRender, delayRender,
  spring, staticFile, useCurrentFrame, useVideoConfig,
} from "remotion";

export type Visual =
  | { type: "title"; text: string }
  | { type: "bug"; text: string }
  | { type: "fix"; text: string }
  | { type: "steps"; items: string[] }
  | { type: "term"; term: string; explain: string };
export type Word = { text: string; startFrame: number; endFrame: number };
export type Beat = { visual: Visual; durationInFrames: number; audio: string; words: Word[] };
export type VideoProps = {
  beats: Beat[];
  endCard: { durationInFrames: number; line1: string; line2: string };
  aiLabel: string;
};

export const totalFrames = (p: VideoProps): number =>
  p.beats.reduce((s, b) => s + b.durationInFrames, 0) + p.endCard.durationInFrames;

const C = {
  navy: "#16233B", navyDark: "#0E1728", card: "#1D2D4A", teal: "#5FA8A0", tealBright: "#6EC4BA",
  red: "#EF4444", green: "#22C55E", text: "#F8FAFC", muted: "#CBD5E1", border: "rgba(95,168,160,0.28)",
};
// Locked safe zones: x 60-940, y 220-1560. Bands: stage 220-1260, captions 1260-1480, bar 1504-1544.
const X0 = 60;
const W = 880;
const STAGE_TOP = 220;
const STAGE_H = 1040;
const CAP_TOP = 1260;
const CAP_H = 220;
const BAR_TOP = 1504;
const BAR_H = 40;
const FONT = "Cairo";

const LATIN_RUN = /([A-Za-z][A-Za-z0-9.'-]*(?:\s+[A-Za-z][A-Za-z0-9.'-]*)*)/;

const Mixed: React.FC<{ text: string; color?: string }> = ({ text, color }) => (
  <>
    {text.split(LATIN_RUN).map((part, i) =>
      i % 2 === 1 ? (
        <span key={i} dir="ltr" style={{ unicodeBidi: "isolate", color }}>{part}</span>
      ) : (
        <React.Fragment key={i}>{part}</React.Fragment>
      ),
    )}
  </>
);

const useCairo = () => {
  const [handle] = useState(() => delayRender("Loading Cairo font"));
  useEffect(() => {
    const font = new FontFace(FONT, `url('${staticFile("fonts/Cairo.ttf")}') format('truetype')`, { weight: "200 1000" });
    font.load()
      .then(() => { document.fonts.add(font); continueRender(handle); })
      .catch((err) => cancelRender(err));
  }, [handle]);
};

const enter = (frame: number, fps: number, delay = 0) =>
  spring({ frame: frame - delay, fps, config: { damping: 200 } });

const Background: React.FC = () => {
  const f = useCurrentFrame();
  const x = 540 + Math.sin(f / 45) * 220;
  const y = 740 + Math.cos(f / 60) * 260;
  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${C.navyDark} 0%, ${C.navy} 100%)` }}>
      <div style={{
        position: "absolute", left: x - 380, top: y - 380, width: 760, height: 760, borderRadius: "50%",
        background: "radial-gradient(circle, rgba(110,196,186,0.16) 0%, rgba(110,196,186,0) 70%)",
      }} />
    </AbsoluteFill>
  );
};

const Header: React.FC<{ aiLabel: string }> = ({ aiLabel }) => (
  <>
    <Img src={staticFile("brand/mark.svg")} style={{ position: "absolute", left: X0 + W - 72, top: STAGE_TOP + 16, width: 72, height: 72 }} />
    <div dir="rtl" style={{
      position: "absolute", left: X0, top: STAGE_TOP + 30, padding: "6px 18px", borderRadius: 999,
      border: `2px solid ${C.border}`, color: C.muted, fontFamily: FONT, fontWeight: 700, fontSize: 30,
    }}><Mixed text={aiLabel} /></div>
  </>
);

const Stage: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div dir="rtl" style={{
    position: "absolute", left: X0, top: STAGE_TOP + 120, width: W, height: STAGE_H - 140,
    display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
    fontFamily: FONT, color: C.text, textAlign: "center",
  }}>{children}</div>
);

const Icon: React.FC<{ kind: "bug" | "fix"; scale: number }> = ({ kind, scale }) => {
  const color = kind === "bug" ? C.red : C.green;
  return (
    <svg width={190} height={190} viewBox="0 0 100 100" style={{ transform: `scale(${scale})` }}>
      <circle cx="50" cy="50" r="46" fill={color} fillOpacity={0.15} stroke={color} strokeWidth="5" />
      {kind === "bug"
        ? <path d="M33 33 L67 67 M67 33 L33 67" stroke={color} strokeWidth="9" strokeLinecap="round" />
        : <path d="M28 52 L44 67 L72 36" stroke={color} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" fill="none" />}
    </svg>
  );
};

const VisualView: React.FC<{ v: Visual; duration: number }> = ({ v, duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = enter(frame, fps);
  const pulse = 1 + 0.05 * Math.max(0, Math.sin((frame / fps) * Math.PI * 0.8));
  if (v.type === "title") {
    return (
      <Stage>
        <div style={{ fontSize: 92, fontWeight: 900, lineHeight: 1.35, opacity: s, transform: `translateY(${(1 - s) * 60}px) scale(${pulse})` }}>
          <Mixed text={v.text} color={C.tealBright} />
        </div>
      </Stage>
    );
  }
  if (v.type === "bug" || v.type === "fix") {
    const pop = enter(frame, fps, 8);
    return (
      <Stage>
        <div style={{
          width: W, padding: "56px 48px", borderRadius: 36, background: C.card, border: `3px solid ${C.border}`,
          display: "flex", flexDirection: "column", alignItems: "center", gap: 36,
          opacity: s, transform: `translateX(${(1 - s) * 140}px)`,
        }}>
          <Icon kind={v.type} scale={pop * pulse} />
          <div style={{ fontSize: 66, fontWeight: 800, lineHeight: 1.4 }}><Mixed text={v.text} /></div>
        </div>
      </Stage>
    );
  }
  if (v.type === "steps") {
    const n = v.items.length;
    const gap = Math.max(18, Math.floor(duration / (n + 1)));
    return (
      <Stage>
        <div style={{ width: W, display: "flex", flexDirection: "column", gap: 34 }}>
          {v.items.map((item, i) => {
            const k = enter(frame, fps, i * gap);
            return (
              <div key={i} style={{
                display: "flex", alignItems: "center", gap: 28, padding: "28px 32px", borderRadius: 28,
                background: C.card, border: `3px solid ${C.border}`, opacity: k, transform: `translateX(${(1 - k) * 120}px)`,
              }}>
                <div style={{
                  flex: "0 0 auto", width: 84, height: 84, borderRadius: "50%", background: C.teal, color: C.navyDark,
                  fontSize: 48, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center",
                }}>{i + 1}</div>
                <div style={{ fontSize: 56, fontWeight: 800, lineHeight: 1.35, textAlign: "right" }}><Mixed text={item} /></div>
              </div>
            );
          })}
        </div>
      </Stage>
    );
  }
  const k2 = enter(frame, fps, 20);
  return (
    <Stage>
      <div dir="ltr" style={{ fontSize: 124, fontWeight: 900, color: C.tealBright, opacity: s, transform: `scale(${(0.8 + 0.2 * s) * pulse})` }}>
        {v.term}
      </div>
      <div style={{ marginTop: 40, fontSize: 60, fontWeight: 700, color: C.muted, lineHeight: 1.45, opacity: k2 }}>
        <Mixed text={v.explain} />
      </div>
    </Stage>
  );
};

type Chunk = { words: Word[]; from: number; to: number };
const toChunks = (words: Word[]): Chunk[] => {
  const groups: Word[][] = [];
  for (let i = 0; i < words.length; i += 3) groups.push(words.slice(i, i + 3));
  return groups.map((g, i) => ({
    words: g,
    from: g[0].startFrame,
    to: i + 1 < groups.length ? groups[i + 1][0].startFrame : Number.MAX_SAFE_INTEGER,
  }));
};

const Captions: React.FC<{ words: Word[] }> = ({ words }) => {
  const frame = useCurrentFrame();
  const chunk = toChunks(words).find((c) => frame >= c.from && frame < c.to);
  if (!chunk) return null;
  // Group consecutive English words into one left-to-right island so "Bug Report" never flips.
  const runs: { latin: boolean; words: Word[] }[] = [];
  for (const w of chunk.words) {
    const latin = /[A-Za-z]/.test(w.text);
    const last = runs[runs.length - 1];
    if (latin && last && last.latin) last.words.push(w);
    else runs.push({ latin, words: [w] });
  }
  const paint = (w: Word, key: number) => (
    <span key={key} style={{ color: frame >= w.startFrame && frame < w.endFrame ? C.tealBright : C.text }}>{w.text}</span>
  );
  const nodes: React.ReactNode[] = [];
  runs.forEach((r, i) => {
    if (i > 0) nodes.push(" ");
    if (r.latin) {
      const inner: React.ReactNode[] = [];
      r.words.forEach((w, j) => { if (j > 0) inner.push(" "); inner.push(paint(w, j)); });
      nodes.push(<span key={`r${i}`} dir="ltr" style={{ unicodeBidi: "isolate" }}>{inner}</span>);
    } else {
      nodes.push(<React.Fragment key={`r${i}`}>{paint(r.words[0], 0)}</React.Fragment>);
    }
  });
  return (
    <div dir="rtl" style={{
      position: "absolute", left: X0, top: CAP_TOP, width: W, height: CAP_H,
      display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center",
      fontFamily: FONT, fontWeight: 800, fontSize: 64, lineHeight: 1.3, color: C.text,
    }}>
      <div>{nodes}</div>
    </div>
  );
};

const Progress: React.FC<{ total: number }> = ({ total }) => {
  const frame = useCurrentFrame();
  const p = Math.min(1, frame / Math.max(1, total - 1));
  return (
    <div style={{ position: "absolute", left: X0, top: BAR_TOP, width: W, height: BAR_H, borderRadius: 20, background: C.card }}>
      <div style={{ position: "absolute", right: 0, top: 0, height: BAR_H, width: W * p, borderRadius: 20, background: C.teal }} />
    </div>
  );
};

const EndCard: React.FC<{ line1: string; line2: string }> = ({ line1, line2 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = enter(frame, fps);
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <div dir="rtl" style={{
        position: "absolute", left: X0, top: STAGE_TOP, width: W, height: STAGE_H,
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 44,
        fontFamily: FONT, color: C.text, textAlign: "center", opacity: s,
      }}>
        <Img src={staticFile("brand/mark.svg")} style={{ width: 200, height: 200 }} />
        <div style={{ fontSize: 84, fontWeight: 900, lineHeight: 1.3 }}><Mixed text={line1} /></div>
        <div dir="ltr" style={{ fontSize: 44, fontWeight: 700, color: C.tealBright }}>{line2}</div>
      </div>
    </AbsoluteFill>
  );
};

export const Video: React.FC<VideoProps> = (props) => {
  useCairo();
  const total = totalFrames(props);
  let cursor = 0;
  const beatSeqs = props.beats.map((b, i) => {
    const from = cursor;
    cursor += b.durationInFrames;
    return (
      <Sequence key={i} from={from} durationInFrames={b.durationInFrames}>
        <VisualView v={b.visual} duration={b.durationInFrames} />
        <Captions words={b.words} />
        <Audio src={staticFile(b.audio)} />
      </Sequence>
    );
  });
  const endFrom = cursor;
  return (
    <AbsoluteFill>
      <Background />
      <Sequence from={0} durationInFrames={endFrom}>
        <Header aiLabel={props.aiLabel} />
      </Sequence>
      {beatSeqs}
      <Sequence from={endFrom} durationInFrames={props.endCard.durationInFrames}>
        <EndCard line1={props.endCard.line1} line2={props.endCard.line2} />
      </Sequence>
      <Progress total={total} />
    </AbsoluteFill>
  );
};
