// The one definition of every scene's fields. build.mjs and course_build.mjs both use it.
// `*_on` fields and `on` say WHEN something happens: each is one word copied from that beat's narration.
export const wordsOf = (t) => String(t || "").trim().split(/\s+/).filter(Boolean);
export const norm = (t) => String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/[؟?!.،,:;"“”…]/g, "").trim().toLowerCase();
export const DEMO = ["site", "phone", "report", "steps"];
export const TYPES = ["hook", "chat", ...DEMO, "proof", "compare", "verdict", "waitlist"];

export const validateVisual = (v, L, spoken, need) => {
  const said = spoken.map(norm);
  const T = (o, k, max, label = k) => { const x = o[k]; need(typeof x === "string" && x.trim().length > 0, `${L} ${label} is required`); if (typeof x === "string") need(x.length <= max, `${L} ${label} must be at most ${max} characters (has ${x.length})`); };
  const ON = (o, k, label = k, required = true) => { if (o[k] === undefined && !required) return -1; const i = said.indexOf(norm(o[k])); need(typeof o[k] === "string" && i >= 0, `${L} ${label} must be one word copied from this beat's narration (got "${o[k]}")`); return i; };
  const order = (list, label) => { const l = list.filter((x) => x >= 0); need(l.every((x, i) => i === 0 || x > l[i - 1]), `${L} ${label} must come in this order in the narration`); };
  need(TYPES.includes(v.type), `${L} visual.type must be one of ${TYPES.join(", ")}`);
  if (v.type === "hook") {
    need(["ticket", "phone", "release", "page"].includes(v.object), `${L} object must be ticket, phone, release or page`);
    T(v, "line1_small", 22); T(v, "line1_big", 22); T(v, "line2_small", 20); T(v, "line2_hot", 18);
    order([ON(v, "turn_on"), ON(v, "hit_on")], "turn_on, hit_on");
    T(v, "title", 34); T(v, "after_text", 16);
    if (v.object === "ticket" || v.object === "page") { T(v, "id", 32); T(v, "stamp", 14); }
    if (v.object === "phone") { T(v, "stamp", 24); T(v, "before_text", 24); }
    if (v.object === "release") need(/^\d\d:\d\d(:\d\d)?$/.test(v.timer || ""), `${L} timer must look like 59:59 or 10:00:00`);
    if (v.object !== "phone") { T(v, "before_label", 18); T(v, "before_text", 16); T(v, "after_label", 18); }
  }
  if (v.type === "chat") {
    T(v, "from", 14); T(v, "from_tag", 3); T(v, "text", 28);
    const seq = [ON(v, "text_on")];
    if (v.terminal !== undefined) { need(Array.isArray(v.terminal) && v.terminal.length >= 2 && v.terminal.length <= 4 && v.terminal.every((l) => typeof l === "string" && l.length <= 26 && !/[\u0600-\u06FF]/.test(l)), `${L} terminal must be 2-4 English lines of at most 26 characters`); }
    const ex = v.extras || [];
    need(Array.isArray(ex) && ex.length <= 3, `${L} extras must be a list of at most 3`);
    (Array.isArray(ex) ? ex : []).forEach((x, i) => { const n = `extras[${i}]`; need(["countdown", "card", "lost", "note"].includes(x.kind), `${L} ${n}.kind must be countdown, card, lost or note`); T(x, "text", x.kind === "lost" ? 12 : 22, `${n}.text`); if (x.kind === "lost") T(x, "item", 12, `${n}.item`); if (x.kind === "countdown") need(/^\d\d:\d\d(:\d\d)?$/.test(x.timer || ""), `${L} ${n}.timer must look like 10:00:00`); if (x.kind === "note" && x.bad !== undefined) need(typeof x.bad === "boolean", `${L} ${n}.bad must be true or false`); seq.push(ON(x, "on", `${n}.on`)); });
    if (v.reply) { T(v.reply, "text", 26, "reply.text"); seq.push(ON(v.reply, "on", "reply.on")); }
    order(seq, "text_on, extras, reply");
  }
  if (v.type === "site") {
    T(v, "url", 34); need(!/[\u0600-\u06FF]/.test(v.url || "") && /\.test(\/|$)/.test(v.url || ""), `${L} url must be an invented English address on a .test domain, like staging.shop.test/checkout`);
    need(["product", "user", "form", "page", "lock"].includes(v.icon), `${L} icon must be product, user, form, page or lock`);
    T(v, "item", 24); T(v, "item_sub", 24); T(v, "field", 24); T(v, "fill", 24); T(v, "button", 18); T(v, "busy", 12); T(v, "done", 20);
    need(["neutral", "bug", "fix"].includes(v.outcome), `${L} outcome must be neutral, bug or fix`);
    ON(v, "fill_on"); order([ON(v, "click_on"), ON(v, "done_on")], "click_on, done_on");
  }
  if (v.type === "phone") { T(v, "notice", 24); T(v, "notice_sub", 24); T(v, "app_title", 18); T(v, "field", 18); T(v, "missing", 12); order([ON(v, "notice_on"), ON(v, "missing_on"), ON(v, "shot_on", "shot_on", false)], "notice_on, missing_on, shot_on"); }
  if (v.type === "report") {
    T(v, "id", 10); T(v, "title", 34); T(v, "status_before", 12); T(v, "status_after", 12); T(v, "button", 10); T(v, "stamp", 12);
    need(Array.isArray(v.steps) && v.steps.length >= 2 && v.steps.length <= 3, `${L} steps must have 2-3 lines`);
    (v.steps || []).forEach((s, i) => { need(typeof s === "string" && s.length > 0 && s.length <= 28, `${L} step ${i + 1} must be 1-28 characters`); });
    T(v, "expected", 24); T(v, "actual", 24);
    const seq = [ON(v, "steps_on"), ON(v, "expected_on"), ON(v, "actual_on")];
    if (v.proof_text !== undefined) { T(v, "proof_text", 10); T(v, "proof_label", 14); seq.push(ON(v, "proof_on")); }
    seq.push(ON(v, "button_on")); order(seq, "steps_on, expected_on, actual_on, proof_on, button_on");
  }
  if (v.type === "proof") {
    need(Array.isArray(v.cards) && v.cards.length === 3, `${L} cards must have exactly 3 entries`);
    (v.cards || []).forEach((c, i) => { T(c, "title", 12, `cards[${i}].title`); T(c, "text", 12, `cards[${i}].text`); });
    T(v, "from", 14); T(v, "from_tag", 3); T(v, "reply", 26); T(v, "badge", 9);
    need(typeof v.badge_fixed === "boolean", `${L} badge_fixed must be true (the bug is fixed, green) or false`);
    order([ON(v, "reply_on"), ON(v, "loud_on", "loud_on", false), ON(v, "badge_on")], "reply_on, loud_on, badge_on");
  }
  if (v.type === "steps") { T(v, "title", 24); need(Array.isArray(v.items) && v.items.length >= 2 && v.items.length <= 3, `${L} items must have 2-3 entries`); order((v.items || []).map((x, i) => { T(x, "text", 24, `items[${i}].text`); return ON(x, "on", `items[${i}].on`); }), "items"); }
  if (v.type === "compare") { for (const k of ["right", "left"]) { need(v[k] && typeof v[k] === "object", `${L} ${k} is required`); T(v[k] || {}, "title", 14, `${k}.title`); T(v[k] || {}, "text", 42, `${k}.text`); } T(v, "verdict", 26); order([ON(v.left || {}, "on", "left.on"), ON(v.right || {}, "on", "right.on"), ON(v, "verdict_on")], "left.on, right.on, verdict_on"); }
  if (v.type === "verdict") {
    need([1, 2, 3].includes(v.attempt), `${L} attempt must be 1, 2 or 3`); need(["fail", "pass"].includes(v.result), `${L} result must be fail or pass`);
    T(v, "id", 10); T(v, "title", 32); T(v, "stamp", 12); need(/^[A-Z ]+$/.test(v.stamp || ""), `${L} stamp must be English capitals, like REJECTED or ACCEPTED`);
    T(v, "from", 14); T(v, "from_tag", 3); T(v, "reply", 28);
    need(Array.isArray(v.lines) && v.lines.length === 3, `${L} lines must have exactly 3 entries (what this attempt contains, ok true, or lacks, ok false)`);
    (v.lines || []).forEach((l, i) => { T(l, "text", 24, `lines[${i}].text`); need(typeof l.ok === "boolean", `${L} lines[${i}].ok must be true or false`); });
    if (v.result === "pass") need((v.lines || []).every((l) => l.ok), `${L} an accepted attempt has every line ok`); else need((v.lines || []).some((l) => !l.ok), `${L} a rejected attempt must show what is missing (ok false)`);
    order([ON(v, "reply_on"), ON(v, "stamp_on")], "reply_on, stamp_on");
  }
  if (v.type === "waitlist") { T(v, "question", 26); ON(v, "list_on"); }
};

// Rules shared by every video, checked over the list of beats.
export const validateScenes = (beats, need, { demoMin }) => {
  need(beats[0] && beats[0].visual && beats[0].visual.type === "hook", "beat 1 must be a hook scene");
  need(beats.filter((b) => b.visual && b.visual.type === "hook").length === 1, "only beat 1 may be a hook scene");
  need(beats.filter((b) => b.visual && DEMO.includes(b.visual.type)).length >= demoMin, `use at least ${demoMin} of the demo scenes ${DEMO.join(", ")}`);
  for (let i = 1; i < beats.length; i++) if (beats[i].visual && beats[i - 1].visual && beats[i].visual.type === beats[i - 1].visual.type) need(false, `beats ${i} and ${i + 1} use the same scene type`);
};

// Format "escalation": hook, attempt 1 rejected, attempt 2 rejected, the solution accepted, takeaway, waitlist.
export const PHASES = ["hook", "attempt1", "attempt2", "solution", "takeaway", "cta"];
export const validateEscalation = (beats, need) => {
  beats.forEach((b, i) => need(PHASES.includes(b.phase), `beat ${i + 1}: phase must be one of ${PHASES.join(", ")}`));
  const idx = beats.map((b) => PHASES.indexOf(b.phase));
  need(idx.every((x, i) => i === 0 || (x >= idx[i - 1] && x - idx[i - 1] <= 1)), "phases must run hook, attempt1, attempt2, solution, takeaway, cta, with none missing");
  for (const p of ["hook", "takeaway", "cta"]) need(beats.filter((b) => b.phase === p).length === 1, `phase ${p} must be exactly 1 beat`);
  [["attempt1", 1, "fail"], ["attempt2", 2, "fail"], ["solution", 3, "pass"]].forEach(([p, n, r]) => {
    const g = beats.filter((b) => b.phase === p), last = g[g.length - 1];
    need(g.length >= 2, `phase ${p} needs the action first and then its verdict (at least 2 beats)`);
    need(g.filter((b) => b.visual?.type === "verdict").length === 1 && last?.visual?.type === "verdict" && last.visual.attempt === n && last.visual.result === r, `phase ${p} must end with its only verdict scene: attempt ${n}, result ${r}`);
  });
  const ids = new Set(beats.filter((b) => b.visual?.type === "verdict").map((b) => b.visual.id)); need(ids.size <= 1, "the three verdicts must be about the same ticket id");
  const ok = beats.filter((b) => b.visual?.type === "verdict").map((b) => (b.visual.lines || []).filter((l) => l.ok).length); need(ok.length === 3 && ok[1] > ok[0], "attempt 2 must be better than attempt 1 (more lines ok)");
};
