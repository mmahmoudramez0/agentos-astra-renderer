import React from "react";
import { interpolate } from "remotion";
import { C, W } from "./theme";
import { Badge, Browser, Card, Check, Cursor, Frame, Mixed, Paper, Rise, at, ease, typed, useScene } from "./ui";

export type Outcome = "bug" | "fix";
export type Visual =
  | { type: "hook"; text: string; emphasis: string }
  | { type: "login"; expected: string; actual: string; outcome: Outcome }
  | { type: "cart"; product: string; price: string; note: string; outcome: Outcome }
  | { type: "load_time"; label_a: string; seconds_a: number; label_b: string; seconds_b: number; threshold: number; verdict: string; outcome: Outcome }
  | { type: "rbac"; action: string; verdict: string; outcome: Outcome }
  | { type: "bug_report"; title: string; steps: string[]; expected: string; actual: string; severity: "Critical" | "High" | "Medium" | "Low" }
  | { type: "steps"; items: string[] }
  | { type: "term"; term: string; explain: string }
  | { type: "challenge"; scenario: string; question: string };

const clamp = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };
const Box: React.FC<{ x: number; y: number; w: number; h: number; children?: React.ReactNode; style?: React.CSSProperties }> = ({ x, y, w, h, children, style }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, height: h, boxSizing: "border-box", ...style }}>{children}</div>
);
const shake = (frame: number, start: number) => (frame >= start && frame < start + 16 ? Math.sin((frame - start) * 1.6) * 14 * (1 - (frame - start) / 16) : 0);
const press = (frame: number, t: number) => interpolate(frame, [t, t + 3, t + 10], [1, 0.93, 1], clamp);
const Headphones: React.FC<{ size: number; color: string }> = ({ size, color }) => (
  <svg width={size} height={size} viewBox="0 0 24 24"><path d="M4 14v-2a8 8 0 0 1 16 0v2" fill="none" stroke={color} strokeWidth="1.9" strokeLinecap="round" /><rect x="3" y="13" width="5" height="8" rx="2.2" fill={color} /><rect x="16" y="13" width="5" height="8" rx="2.2" fill={color} /></svg>
);
const Person: React.FC<{ size: number }> = ({ size }) => (
  <div style={{ width: size, height: size, borderRadius: "50%", background: "#DDE6EE", display: "flex", alignItems: "center", justifyContent: "center", flex: "0 0 auto" }}>
    <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24"><circle cx="12" cy="8" r="4.2" fill={C.ink} /><path d="M3.5 21a8.5 8.5 0 0 1 17 0Z" fill={C.ink} /></svg>
  </div>
);

// 1. Kinetic hook typography (centred, no extra pill, underline right under the headline).
const Hook: React.FC<{ v: Extract<Visual, { type: "hook" }>; d: number }> = ({ v }) => {
  const { frame, fps } = useScene();
  const words = v.text.split(/\s+/).filter(Boolean);
  return (
    <Frame gap={44}>
      <div dir="rtl" style={{ textAlign: "center", fontSize: 104, fontWeight: 900, lineHeight: 1.32, maxWidth: W }}>
        {words.map((w, i) => {
          const s = ease(frame, fps, 3 + i * 4, 13);
          const emph = v.emphasis && w.includes(v.emphasis);
          const latin = /[A-Za-z]/.test(w);
          const glue = w.endsWith("ـ") && i + 1 < words.length && /[A-Za-z]/.test(words[i + 1]);
          return (
            <span key={i} dir={latin ? "ltr" : undefined} style={{
              display: "inline-block", marginLeft: glue ? 0 : 22, opacity: Math.min(1, s * 1.5),
              transform: `perspective(900px) rotateX(${(1 - Math.min(1, s)) * 70}deg) translateY(${(1 - s) * 40}px) scale(${emph ? 1.08 : 1})`,
              color: emph ? C.tealBright : C.text, unicodeBidi: latin ? "isolate" : undefined,
              textShadow: emph ? "0 0 36px rgba(110,196,186,0.45)" : "0 8px 30px rgba(0,0,0,0.35)",
            }}>{w}</span>
          );
        })}
      </div>
      <div style={{ width: 420, height: 10, borderRadius: 5, background: `linear-gradient(90deg, rgba(95,168,160,0) 0%, ${C.tealBright} 50%, rgba(95,168,160,0) 100%)`, transform: `scaleX(${interpolate(frame, [12, 36], [0, 1], clamp)})` }} />
    </Frame>
  );
};

// 2. Login form: typing, click, expected vs actual. Content box 880 x 820.
const Login: React.FC<{ v: Extract<Visual, { type: "login" }>; d: number }> = ({ v, d }) => {
  const { frame } = useScene();
  const bug = v.outcome === "bug";
  const tEmail = at(d, 0.1), tPw = at(d, 0.38), tClick = at(d, 0.6), tResult = at(d, 0.66);
  const zoom = interpolate(frame, [tResult, tResult + 20], [1, 1.03], clamp);
  const field = (y: number, label: string, value: string, active: boolean, red: boolean) => (
    <>
      <Box x={60} y={y - 42} w={700} h={38} style={{ fontSize: 27, fontWeight: 700, color: "#475569", textAlign: "right" }}>{label}</Box>
      <Box x={60} y={y} w={700} h={72} style={{ borderRadius: 16, background: "#FFFFFF", border: `3px solid ${red ? C.red : active ? C.teal : "#D5DEE6"}`, boxShadow: active ? "0 0 0 6px rgba(95,168,160,0.18)" : "inset 0 1px 2px rgba(14,23,40,0.08)", display: "flex", alignItems: "center", padding: "0 24px", fontSize: 32, color: C.ink, direction: "ltr" }}>{value}</Box>
    </>
  );
  const pwRed = !bug && frame >= tResult;
  return (
    <Frame kicker="LOGIN / TEST" h={820} zoom={zoom} origin="50% 100%">
      <Rise>
        <Browser url="app.example.com/login" height={590}>
          <Box x={60} y={20} w={700} h={60} style={{ fontSize: 42, fontWeight: 900, textAlign: "right" }}>تسجيل الدخول</Box>
          {field(136, "البريد الإلكتروني", typed("user@example.com", frame, tEmail + 4, at(d, 0.32)), frame >= tEmail && frame < tPw, false)}
          {field(266, "كلمة المرور", "•".repeat(Math.round(interpolate(frame, [tPw + 4, at(d, 0.55)], [0, 8], clamp))), frame >= tPw && frame < tClick, pwRed)}
          <Box x={60} y={376} w={700} h={80} style={{ borderRadius: 18, background: C.ink, color: C.paper, fontSize: 36, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 8px 18px rgba(14,23,40,0.25)", transform: `scale(${press(frame, tClick)})` }}>دخول</Box>
        </Browser>
      </Rise>
      <Box x={0} y={616} w={W} h={204}>
        <Rise delay={tResult}>
          <Card style={{ width: W, height: 204, padding: "20px 36px", display: "flex", flexDirection: "column", justifyContent: "space-around", border: `2px solid ${bug ? "rgba(239,68,68,0.55)" : "rgba(34,197,94,0.55)"}` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 36, fontWeight: 800 }}>
              <Check ok size={46} /><span dir="ltr" style={{ color: C.muted, fontSize: 27, minWidth: 136, textAlign: "left" }}>Expected</span><span><Mixed text={v.expected} /></span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 36, fontWeight: 800, transform: `translateX(${bug ? shake(frame, tResult + 10) : 0}px)` }}>
              <Check ok={!bug} size={46} /><span dir="ltr" style={{ color: C.muted, fontSize: 27, minWidth: 136, textAlign: "left" }}>Actual</span><span style={{ color: bug ? "#FCA5A5" : C.text }}><Mixed text={v.actual} /></span>
            </div>
          </Card>
        </Rise>
      </Box>
      <Cursor keys={[
        { f: at(d, 0.04), x: 700, y: 780 }, { f: tEmail, x: 410, y: 248, click: true },
        { f: at(d, 0.34), x: 416, y: 256 }, { f: tPw, x: 410, y: 378, click: true },
        { f: at(d, 0.56), x: 416, y: 386 }, { f: tClick, x: 410, y: 492, click: true }, { f: tClick + 8, x: 410, y: 492 }, { f: at(d, 0.85), x: 640, y: 560 },
      ]} />
    </Frame>
  );
};

// 3. Product card: the cursor clicks the centre of "أضف للسلة", an item flies to the cart, the badge goes 0 → 1.
// Content box 880 x 800. Button centre = (440, 616).
const Cart: React.FC<{ v: Extract<Visual, { type: "cart" }>; d: number }> = ({ v, d }) => {
  const { frame, fps } = useScene();
  const bug = v.outcome === "bug";
  const tClick = at(d, 0.4), tCount = tClick + 14;
  const count = !bug && frame >= tCount ? 1 : 0;
  const pop = frame >= tCount ? 1 + 0.4 * Math.max(0, Math.sin(Math.min(1, (frame - tCount) / 10) * Math.PI)) : 1;
  const fly = interpolate(frame, [tClick + 2, tCount], [0, 1], clamp);
  const flyOn = frame > tClick + 2 && frame < tCount;
  const fx = 440 + (78 - 440) * fly, fy = 616 + (52 - 616) * fly - Math.sin(fly * Math.PI) * 120;
  return (
    <Frame kicker="E-COMMERCE / FUNCTIONAL" h={800} zoom={interpolate(frame, [tCount, tCount + 18], [1, 1.03], clamp)} origin="50% 0%">
      <Rise>
        <Card style={{ width: W, height: 104, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 34px" }}>
          <div style={{ fontSize: 36, fontWeight: 900 }}>متجر تجريبي</div>
          <div dir="ltr" style={{ position: "relative", width: 70, height: 64, transform: `translateX(${bug ? shake(frame, tCount) : 0}px)` }}>
            <svg width="70" height="64" viewBox="0 0 24 22"><path d="M1 1h3l2.6 12.4a2 2 0 0 0 2 1.6h9.2a2 2 0 0 0 2-1.5L22 6H5" fill="none" stroke={C.text} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><circle cx="9" cy="20" r="1.6" fill={C.text} /><circle cx="18" cy="20" r="1.6" fill={C.text} /></svg>
            <div style={{ position: "absolute", top: -16, right: -20, width: 46, height: 46, borderRadius: "50%", background: count ? C.green : bug && frame >= tCount ? C.red : C.tealBright, color: C.navyDark, fontSize: 28, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${pop})`, boxShadow: "0 4px 10px rgba(0,0,0,0.35)" }}>{count}</div>
          </div>
        </Card>
      </Rise>
      <Box x={140} y={136} w={600} h={548}>
        <Rise delay={5}>
          <Paper style={{ width: 600, height: 548, position: "relative" }}>
            <Box x={30} y={30} w={540} h={250} style={{ borderRadius: 22, background: `linear-gradient(160deg, ${C.mint} 0%, #A9DDD2 100%)`, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "inset 0 -10px 30px rgba(14,23,40,0.10)" }}>
              <Headphones size={190} color={C.ink} />
            </Box>
            <Box x={30} y={298} w={540} h={60} style={{ textAlign: "center", fontSize: 42, fontWeight: 900 }}><Mixed text={v.product} /></Box>
            <Box x={30} y={360} w={540} h={56} style={{ textAlign: "center", fontSize: 36, fontWeight: 800, color: C.teal }}><Mixed text={v.price} /></Box>
            <Box x={30} y={438} w={540} h={84} style={{ borderRadius: 20, background: C.ink, color: C.paper, fontSize: 38, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 10px 20px rgba(14,23,40,0.28)", transform: `scale(${press(frame, tClick)})` }}>أضف للسلة</Box>
          </Paper>
        </Rise>
      </Box>
      {flyOn ? <Box x={fx - 18} y={fy - 18} w={36} h={36} style={{ borderRadius: "50%", background: C.tealBright, boxShadow: "0 0 24px rgba(110,196,186,0.8)", zIndex: 8 }} /> : null}
      <Box x={0} y={714} w={W} h={86} style={{ display: "flex", justifyContent: "center", opacity: ease(frame, fps, tCount + 8) }}>
        <Badge ok={!bug} text={v.note} scale={0.9 + 0.1 * ease(frame, fps, tCount + 8)} />
      </Box>
      <Cursor keys={[{ f: at(d, 0.12), x: 720, y: 790 }, { f: tClick - 4, x: 440, y: 616 }, { f: tClick, x: 440, y: 616, click: true }, { f: tClick + 10, x: 440, y: 616 }, { f: at(d, 0.8), x: 780, y: 560 }]} />
    </Frame>
  );
};

// 4. Load-time comparison on light rows.
const LoadTime: React.FC<{ v: Extract<Visual, { type: "load_time" }>; d: number }> = ({ v, d }) => {
  const { frame, fps } = useScene();
  const max = Math.max(v.seconds_a, v.seconds_b, v.threshold) * 1.1;
  const t0 = at(d, 0.12), t1 = at(d, 0.7);
  const row = (label: string, secs: number, delay: number) => {
    const done = Math.min(1, secs / max);
    const p = interpolate(frame, [t0 + delay, t0 + delay + (t1 - t0) * done], [0, done], clamp);
    const slow = secs > v.threshold;
    const finished = p >= done - 0.001 && frame > t0 + delay;
    return (
      <Rise delay={delay}>
        <Paper style={{ width: 800, padding: "28px 36px 34px", display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 38, fontWeight: 900 }}><Mixed text={label} /></span>
            <span dir="ltr" style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 44, fontWeight: 900, color: finished ? (slow ? C.red : "#15803D") : C.ink }}>
              {(p * max).toFixed(1)} s{finished ? <Check ok={!slow} size={40} /> : null}
            </span>
          </div>
          <div style={{ position: "relative", height: 30, borderRadius: 15, background: C.track, overflow: "hidden" }}>
            <div style={{ position: "absolute", right: 0, top: 0, height: 30, width: `${(p / 1) * 100}%`, borderRadius: 15, background: slow ? C.red : C.green }} />
            <div style={{ position: "absolute", right: `${(v.threshold / max) * 100}%`, top: 0, width: 4, height: 30, background: C.ink, opacity: 0.45 }} />
          </div>
        </Paper>
      </Rise>
    );
  };
  return (
    <Frame kicker="PERFORMANCE / LOAD TIME" gap={30}>
      {row(v.label_a, v.seconds_a, 0)}
      {row(v.label_b, v.seconds_b, 6)}
      <div style={{ fontSize: 30, fontWeight: 700, color: C.muted, opacity: ease(frame, fps, 14) }}>الحد المقبول <span dir="ltr" style={{ color: C.text }}>{v.threshold} s</span></div>
      <div style={{ opacity: ease(frame, fps, at(d, 0.76)), transform: `scale(${0.9 + 0.1 * ease(frame, fps, at(d, 0.76))})` }}><Badge ok={v.outcome === "fix"} text={v.verdict} /></div>
    </Frame>
  );
};

// 5. Role-based access: Admin vs Guest. Content box 880 x 740. Action buttons centred at (640, 178) and (640, 508).
const Rbac: React.FC<{ v: Extract<Visual, { type: "rbac" }>; d: number }> = ({ v, d }) => {
  const { frame, fps } = useScene();
  const bug = v.outcome === "bug";
  const tA = at(d, 0.25), tG = at(d, 0.55);
  const card = (y: number, role: string, roleAr: string, clickAt: number, allowed: boolean, isBug: boolean, delay: number) => {
    const shown = frame >= clickAt + 6;
    return (
      <Box x={0} y={y} w={W} h={300}>
        <Rise delay={delay}>
          <Paper style={{ width: W, height: 300, position: "relative", border: `3px solid ${shown && isBug ? C.red : "transparent"}` }}>
            <Box x={36} y={30} w={808} h={90} style={{ display: "flex", alignItems: "center", gap: 20 }}>
              <Person size={84} />
              <div>
                <div dir="ltr" style={{ fontSize: 36, fontWeight: 900, textAlign: "right" }}>{role}</div>
                <div style={{ fontSize: 28, fontWeight: 700, color: "#64748B" }}>{roleAr}</div>
              </div>
            </Box>
            <Box x={440} y={132} w={400} h={92} style={{ borderRadius: 18, background: "#E8EEF3", color: C.ink, border: "2px solid #CBD5E1", boxShadow: "0 4px 10px rgba(14,23,40,0.10)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 36, fontWeight: 800, transform: `scale(${press(frame, clickAt)})` }}><Mixed text={v.action} /></Box>
            <Box x={36} y={132} w={380} h={92} style={{ display: "flex", alignItems: "center", gap: 14, opacity: shown ? 1 : 0, transform: `scale(${0.8 + 0.2 * ease(frame, fps, clickAt + 6)})` }}>
              {allowed
                ? <><Check ok={!isBug} size={56} /><span style={{ fontSize: 40, fontWeight: 900, color: isBug ? C.red : "#15803D" }}>مسموح</span></>
                : <><svg width="52" height="52" viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="11" rx="2.4" fill={C.ink} /><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke={C.ink} strokeWidth="2.4" /></svg><span style={{ fontSize: 40, fontWeight: 900 }}>محظور</span></>}
            </Box>
          </Paper>
        </Rise>
      </Box>
    );
  };
  return (
    <Frame kicker="SECURITY / ACCESS" h={740}>
      {card(0, "Admin", "مدير النظام", tA, true, false, 0)}
      {card(330, "Guest", "زائر", tG, bug, bug, 6)}
      <Box x={0} y={660} w={W} h={80} style={{ display: "flex", justifyContent: "center", opacity: ease(frame, fps, at(d, 0.72)) }}>
        <Badge ok={!bug} text={v.verdict} scale={0.9 + 0.1 * ease(frame, fps, at(d, 0.72))} />
      </Box>
      <Cursor keys={[{ f: at(d, 0.08), x: 760, y: 720 }, { f: tA - 4, x: 640, y: 178 }, { f: tA, x: 640, y: 178, click: true }, { f: tA + 8, x: 640, y: 178 }, { f: tG - 4, x: 640, y: 508 }, { f: tG, x: 640, y: 508, click: true }, { f: tG + 8, x: 640, y: 508 }, { f: at(d, 0.88), x: 760, y: 620 }]} />
    </Frame>
  );
};

// 6. Bug Report builder: the card is exactly as tall as its content.
const SEV: Record<string, string> = { Critical: C.red, High: "#F97316", Medium: "#F59E0B", Low: C.teal };
const BugReport: React.FC<{ v: Extract<Visual, { type: "bug_report" }>; d: number }> = ({ v, d }) => {
  const { frame, fps } = useScene();
  const label = (text: string) => <div dir="ltr" style={{ color: C.tealBright, fontSize: 24, fontWeight: 800, letterSpacing: 2, textAlign: "right", marginBottom: 0 }}>{text.toUpperCase()}</div>;
  const tSteps = at(d, 0.28), tExp = at(d, 0.58), tAct = at(d, 0.66), tSev = at(d, 0.76);
  const divider = <div style={{ height: 2, background: "rgba(203,213,225,0.10)" }} />;
  return (
    <Frame>
      <Rise>
        <Card style={{ width: W, padding: "26px 40px 28px", display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div dir="ltr" style={{ fontSize: 46, fontWeight: 900 }}>Bug Report</div>
            <div dir="ltr" style={{ fontSize: 26, color: C.muted, padding: "6px 18px", borderRadius: 999, border: "2px solid rgba(203,213,225,0.2)" }}>#QA-101</div>
          </div>
          {divider}
          <div>{label("Title")}<div style={{ fontSize: 38, fontWeight: 900, minHeight: 54 }}><Mixed text={typed(v.title, frame, at(d, 0.08), at(d, 0.24))} /></div></div>
          <div>{label("Steps")}
            {v.steps.map((s, i) => {
              const k = ease(frame, fps, tSteps + i * Math.round((tExp - tSteps) / (v.steps.length + 0.5)));
              return <div key={i} style={{ display: "flex", gap: 14, alignItems: "center", fontSize: 33, fontWeight: 700, opacity: k, transform: `translateX(${(1 - k) * 50}px)`, marginTop: 2 }}><span dir="ltr" style={{ color: C.tealBright, fontWeight: 900, minWidth: 34 }}>{i + 1}.</span><Mixed text={s} /></div>;
            })}
          </div>
          {divider}
          <div style={{ opacity: ease(frame, fps, tExp) }}>{label("Expected")}<div style={{ fontSize: 34, fontWeight: 800, display: "flex", gap: 12, alignItems: "center" }}><Check ok size={38} /><Mixed text={v.expected} /></div></div>
          <div style={{ opacity: ease(frame, fps, tAct), transform: `translateX(${shake(frame, tAct + 4)}px)` }}>{label("Actual")}<div style={{ fontSize: 34, fontWeight: 800, display: "flex", gap: 12, alignItems: "center", color: "#FCA5A5" }}><Check ok={false} size={38} /><Mixed text={v.actual} /></div></div>
          {divider}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", opacity: ease(frame, fps, tSev) }}>
            <div dir="ltr" style={{ color: C.tealBright, fontSize: 26, fontWeight: 800, letterSpacing: 2 }}>SEVERITY</div>
            <div dir="ltr" style={{ padding: "6px 28px", borderRadius: 999, background: SEV[v.severity], color: "#FFFFFF", fontSize: 32, fontWeight: 900, transform: `scale(${0.7 + 0.3 * ease(frame, fps, tSev, 10)})`, boxShadow: `0 0 ${26 * ease(frame, fps, tSev)}px ${SEV[v.severity]}` }}>{v.severity}</div>
          </div>
        </Card>
      </Rise>
    </Frame>
  );
};

// 7. Numbered checklist.
const Steps: React.FC<{ v: Extract<Visual, { type: "steps" }>; d: number }> = ({ v, d }) => {
  const { frame } = useScene();
  const gap = Math.max(18, Math.floor(d / (v.items.length + 1)));
  return (
    <Frame kicker="QA / STEPS" gap={26}>
      {v.items.map((item, i) => (
        <Rise key={i} delay={i * gap}>
          <Card style={{ width: 800, display: "flex", alignItems: "center", gap: 28, padding: "28px 34px" }}>
            <div dir="ltr" style={{ fontSize: 40, fontWeight: 900, color: C.tealBright, minWidth: 56 }}>{String(i + 1).padStart(2, "0")}</div>
            <div style={{ width: 2, height: 56, background: "rgba(203,213,225,0.18)" }} />
            <div style={{ fontSize: 46, fontWeight: 800, lineHeight: 1.35, flex: 1 }}><Mixed text={item} /></div>
            {frame >= i * gap + 12 ? <Check ok size={48} /> : <div style={{ width: 48 }} />}
          </Card>
        </Rise>
      ))}
    </Frame>
  );
};

// 8. English term spotlight.
const Term: React.FC<{ v: Extract<Visual, { type: "term" }>; d: number }> = ({ v }) => {
  const { frame, fps } = useScene();
  return (
    <Frame kicker="QA / TERM">
      <Rise>
        <Card style={{ width: 800, padding: "56px 50px", display: "flex", flexDirection: "column", alignItems: "center", gap: 34 }}>
          <div dir="ltr" style={{ fontSize: 110, fontWeight: 900, color: C.tealBright, textShadow: "0 0 40px rgba(110,196,186,0.4)" }}>{v.term}</div>
          <div style={{ width: 420 * ease(frame, fps, 8), height: 6, borderRadius: 3, background: C.teal }} />
          <div style={{ fontSize: 50, fontWeight: 800, color: C.muted, textAlign: "center", lineHeight: 1.45, opacity: ease(frame, fps, 16) }}><Mixed text={v.explain} /></div>
        </Card>
      </Rise>
    </Frame>
  );
};

// 9. QA challenge (drives comments).
const Challenge: React.FC<{ v: Extract<Visual, { type: "challenge" }>; d: number }> = ({ v }) => {
  const { frame, fps } = useScene();
  const glow = 0.25 + 0.25 * Math.max(0, Math.sin(frame / 9));
  return (
    <Frame kicker="QA / CHALLENGE">
      <Rise>
        <Card style={{ width: W, padding: "40px 44px 44px", display: "flex", flexDirection: "column", alignItems: "center", gap: 30, border: `3px solid ${C.teal}`, boxShadow: `inset 0 1px 0 rgba(255,255,255,0.1), 0 36px 72px rgba(4,10,22,0.55), 0 0 50px rgba(110,196,186,${glow})` }}>
          <Paper style={{ width: "100%", padding: "30px 34px", fontSize: 46, fontWeight: 800, textAlign: "center", lineHeight: 1.5 }}><Mixed text={v.scenario} /></Paper>
          <div style={{ fontSize: 64, fontWeight: 900, textAlign: "center", lineHeight: 1.4, opacity: ease(frame, fps, 14) }}><Mixed text={v.question} latinColor={C.tealBright} /></div>
          <div style={{ padding: "14px 36px", borderRadius: 999, background: "rgba(110,196,186,0.12)", border: `2px solid ${C.tealBright}`, fontSize: 36, fontWeight: 800, color: C.tealBright, opacity: ease(frame, fps, 26), transform: `scale(${1 + 0.035 * Math.sin(frame / 8)})` }}>اكتب جوابك في التعليقات</div>
        </Card>
      </Rise>
    </Frame>
  );
};

export const SceneView: React.FC<{ v: Visual; d: number }> = ({ v, d }) => {
  switch (v.type) {
    case "hook": return <Hook v={v} d={d} />;
    case "login": return <Login v={v} d={d} />;
    case "cart": return <Cart v={v} d={d} />;
    case "load_time": return <LoadTime v={v} d={d} />;
    case "rbac": return <Rbac v={v} d={d} />;
    case "bug_report": return <BugReport v={v} d={d} />;
    case "steps": return <Steps v={v} d={d} />;
    case "term": return <Term v={v} d={d} />;
    case "challenge": return <Challenge v={v} d={d} />;
  }
};
