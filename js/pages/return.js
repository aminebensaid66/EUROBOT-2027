// E.3 Return of the King: top-view animation and a draggable robot over the throne room.
import { POINTS, scoreTeam } from '../rules.js';
import { el, rotRect, toField, CASTLES } from '../field.js';

export const meta = { title: 'Return of the King' };

const VB = { x: -80, y: 500, w: 1080, h: 1000 };      // simulator: zoomed view of the yellow castle
const VB_ANIM = { x: -80, y: 630, w: 1500, h: 740 };  // animation: wider strip, castle and moat
const THRONE = { x0: 0, x1: 500, y0: 750, y1: 1250 }; // throne room, border line included
const CY = 1000;
const SNAP = 5;
const SIZE = { min: 250, max: 350, def: 300 };
const MAX_RETURN = POINTS.returnFull;

const STATE_TEXT = {
  none: 'Outside the throne room',
  partial: 'Partly in the throne room',
  full: 'Fully in the throne room',
};
const CHIP = { none: 'Outside: 0', partial: 'Partly: 5', full: 'Fully: 10' };

// Robot centre x for each preset, for a given robot size s.
const presetX = {
  none: s => THRONE.x1 + 40 + s / 2,   // whole robot right of the throne room
  partial: s => THRONE.x1 - 0.3 * s + s / 2, // 30 % of the robot inside
  full: () => 250,                      // centred in the room
};

const snap = v => Math.round(v / SNAP) * SNAP;
// The robot stays on the table: x = 0 is the table edge behind the throne room.
const clampCx = (cx, s) => Math.min(Math.max(cx, s / 2), VB.x + VB.w - s / 2);
const clampCy = (cy, s) => Math.min(Math.max(cy, VB.y + s / 2), VB.y + VB.h - s / 2);
const reducedMotion = () => {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
};
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a, b, p) => a + (b - a) * p;

/** Overlap of a square robot (centre cx, cy, side s) with the throne room. */
function overlap(cx, cy, s) {
  const x0 = cx - s / 2, x1 = cx + s / 2, y0 = cy - s / 2, y1 = cy + s / 2;
  const full = x0 >= THRONE.x0 && x1 <= THRONE.x1 && y0 >= THRONE.y0 && y1 <= THRONE.y1;
  const touch = x0 <= THRONE.x1 && x1 >= THRONE.x0 && y0 <= THRONE.y1 && y1 >= THRONE.y0;
  const iw = Math.max(0, Math.min(x1, THRONE.x1) - Math.max(x0, THRONE.x0));
  const ih = Math.max(0, Math.min(y1, THRONE.y1) - Math.max(y0, THRONE.y0));
  const state = full ? 'full' : touch ? 'partial' : 'none';
  return { state, frac: (iw * ih) / (s * s) };
}

const CSS = `
.page-return .stage { width: 100%; }
.page-return .anim-card, .page-return .sim-card { padding: 14px; }
.page-return .anim-card .stage { max-width: 780px; margin: 0 auto; }
.page-return .anim-bar { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-top: 12px; }
.page-return .caption { margin: 0; flex: 1 1 200px; font-weight: 600; min-height: 3.1em; display: flex; align-items: center; }
.page-return .chips { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px; }
.page-return .chip { padding: 4px 12px; border-radius: 999px; background: var(--surface-2); color: var(--muted); font-size: .85rem; font-weight: 600; transition: background .3s, color .3s, transform .3s var(--ease); }
.page-return .chip.on { background: var(--text); color: var(--bg); transform: scale(1.06); }
.page-return .hint { color: var(--muted); font-size: .92rem; margin: 0 0 12px; }
.page-return .score-row { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; margin-bottom: 14px; }
.page-return .score-label { color: var(--muted); font-size: .9rem; margin-bottom: 4px; }
.page-return .readout { margin: 12px 0 0; font-weight: 600; font-size: .95rem; min-height: 1.5em; }
.page-return .control output { font-weight: 700; font-variant-numeric: tabular-nums; }
.page-return .control input[type="range"] { margin: 4px 0; }
.page-return .seg { width: fit-content; max-width: 100%; flex-wrap: wrap; }
.page-return .seg button { min-width: 44px; }
.page-return .rule { font-size: .92rem; }
.page-return [hidden] { display: none !important; }
.page-return .btn:focus-visible, .page-return .seg button:focus-visible, .page-return input:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

.page-return svg.top { width: 100%; height: auto; display: block; }
.page-return svg.top .bg { fill: var(--field-green); }
.page-return svg.top .edge { fill: var(--neutral); }
.page-return svg.top .edge-text { font: 600 30px var(--font); fill: #3d3a33; text-anchor: middle; }
.page-return svg.sim { touch-action: none; }
.page-return svg.top .throne-label { font: 700 40px var(--font); fill: #1d1b16; text-anchor: middle; pointer-events: none; }
.page-return svg.top .throne-line { fill: none; stroke: var(--text); stroke-width: 8; opacity: .55; transition: stroke .3s, opacity .3s; }
.page-return svg.top .throne-line.s-partial { stroke: var(--warn); opacity: 1; }
.page-return svg.top .throne-line.s-full { stroke: var(--ok); opacity: 1; }
.page-return svg.top .robot { pointer-events: auto; }
.page-return svg.top .robot-body { stroke: #1d1b16; stroke-width: 8; transition: fill .3s; }
.page-return svg.top .robot.s-none .robot-body { fill: var(--neutral); }
.page-return svg.top .robot.s-partial .robot-body { fill: var(--warn); }
.page-return svg.top .robot.s-full .robot-body { fill: var(--ok); }
.page-return svg.top .robot-front { fill: #1d1b16; opacity: .55; }
.page-return svg.top .robot-pts { font: 700 80px var(--font); fill: #fff; text-anchor: middle; stroke: rgba(0,0,0,.45); stroke-width: 6; paint-order: stroke; pointer-events: none; }
.page-return svg.sim .robot { cursor: grab; }
.page-return svg.sim .robot:focus-visible .robot-body { stroke: var(--accent); stroke-width: 14; }
.page-return svg.sim.dragging .robot { cursor: grabbing; }
.page-return svg.sim .robot.glide { transition: transform .5s var(--ease); }
.page-return svg.sim .throne-line { transition: stroke .3s; }
@media (prefers-reduced-motion: reduce) { .page-return svg.sim .robot.glide { transition: none; } }
`;

const RULES = {
  ok: [
    'At the end of the match, your main robot must be stopped in its throne room.',
    `Partly in the throne room (any part of its vertical projection inside): ${POINTS.returnPartial} points.`,
    `Fully in the throne room (all of its projection inside): ${POINTS.returnFull} points.`,
  ],
  no: [
    'A robot with no part of its vertical projection in the throne room scores 0.',
    'PAMIs are excluded from this action: a PAMI in the throne room earns nothing.',
  ],
  warn: [
    'The throne room is 500 x 500 mm. Its coloured border line and the table edge next to it belong to the zone, so a robot over the line is at least partly in.',
    `A full return scores ${POINTS.returnFull}, not ${POINTS.returnPartial} + ${POINTS.returnFull}.`,
    'The robot size slider is only for testing your design. It is not a rule.',
  ],
};

const HTML = `
<header class="hero">
  <div class="eyebrow">Action E.3</div>
  <h1>Return of the King</h1>
  <p class="lead">When the match ends, your main robot should be parked in its throne room: ${POINTS.returnPartial} points if part of it is in, ${MAX_RETURN} if all of it is.</p>
</header>

<section class="section">
  <h2>Driving home</h2>
  <div class="card anim-card">
    <div class="stage" data-stage></div>
    <div class="anim-bar">
      <button type="button" class="btn small" data-play>Pause</button>
      <p class="caption" aria-live="polite" data-caption></p>
    </div>
    <div class="chips" aria-hidden="true">
      <span class="chip" data-chip="none">${CHIP.none} points</span>
      <span class="chip" data-chip="partial">${CHIP.partial} points</span>
      <span class="chip" data-chip="full">${CHIP.full} points</span>
    </div>
  </div>
</section>

<section class="section">
  <h2>Rules</h2>
  <div class="grid grid-3">
    <div class="card"><h3>Counts</h3>${RULES.ok.map(t => `<div class="rule ok">${t}</div>`).join('')}</div>
    <div class="card"><h3>Does not count</h3>${RULES.no.map(t => `<div class="rule no">${t}</div>`).join('')}</div>
    <div class="card"><h3>Watch out</h3>${RULES.warn.map(t => `<div class="rule warn">${t}</div>`).join('')}</div>
  </div>
</section>

<section class="section">
  <h2>Our advice</h2>
  <div class="card advice">
    <ul>
    <li>These are the easiest ${MAX_RETURN} points of the match. Keep a time margin at the end so the robot comes home even if an action failed.</li>
    <li>Your robot started fully inside the throne room, so it fits. Coming back is about positioning, not size.</li>
    </ul>
  </div>
</section>

<section class="section">
  <h2>Points</h2>
  <div class="card">
    <table class="table-points">
      <thead><tr><th>Robot position at the end</th><th>Points</th></tr></thead>
      <tbody>
        <tr><td>Outside the throne room</td><td>0</td></tr>
        <tr><td>Partly in the throne room</td><td>${POINTS.returnPartial}</td></tr>
        <tr><td>Fully in the throne room</td><td>${POINTS.returnFull}</td></tr>
        <tr><td><b>Action done in full</b></td><td><b>${MAX_RETURN}</b></td></tr>
      </tbody>
    </table>
  </div>
</section>

<section class="section">
  <h2>Simulator</h2>
  <p class="hint">Drag the robot over the throne room and watch the score. Arrow keys work too.</p>
  <div class="split">
    <div class="card sim-card">
      <div class="stage" data-sim-stage></div>
      <p class="readout" data-readout aria-live="polite"></p>
    </div>
    <div class="card sim-panel">
      <div class="score-row">
        <div class="score-big" data-score>0</div>
        <div><div class="score-label">Return points</div><span class="pts neutral">out of ${MAX_RETURN}</span></div>
      </div>
      <div class="control">
        <label for="return-size">Robot size: <output data-size-out>${SIZE.def} mm</output></label>
        <input id="return-size" type="range" min="${SIZE.min}" max="${SIZE.max}" step="10" value="${SIZE.def}" data-size>
      </div>
      <div class="control">
        <label>Quick positions</label>
        <div class="seg" role="group" aria-label="Quick positions">
          <button type="button" data-preset="none">Outside</button>
          <button type="button" data-preset="partial">Partly in</button>
          <button type="button" data-preset="full">Fully in</button>
        </div>
      </div>
      <ul class="breakdown" data-breakdown></ul>
    </div>
  </div>
</section>
`;

let ctx = null;

function on(target, type, fn) {
  target.addEventListener(type, fn);
  ctx.off.push(() => target.removeEventListener(type, fn));
}

/** Top view of the yellow throne room with the castle walls and towers. */
function buildScene(mode) {
  const Y = CASTLES.yellow;
  const V = mode === 'anim' ? VB_ANIM : VB;
  const bg = el('rect', { class: 'bg', x: 0, y: V.y, width: V.x + V.w, height: V.h });
  const edge = el('rect', { class: 'edge', x: V.x, y: V.y, width: -V.x, height: V.h });
  const edgeText = el('text', { class: 'edge-text', x: V.x / 2, y: V.y + V.h / 2, transform: `rotate(-90 ${V.x / 2} ${V.y + V.h / 2})` });
  edgeText.textContent = 'TABLE EDGE';
  const moats = Y.moats.map(m => rotRect(m, { class: 'f-moat' }));
  const court = el('polygon', { class: 'f-court team-yellow', points: Y.court.map(p => p.join(',')).join(' ') });
  const throne = el('rect', { class: 'f-throne team-yellow', x: THRONE.x0, y: THRONE.y0, width: THRONE.x1 - THRONE.x0, height: THRONE.y1 - THRONE.y0 });
  const outline = el('rect', { class: 'throne-line s-none', x: THRONE.x0, y: THRONE.y0, width: THRONE.x1 - THRONE.x0, height: THRONE.y1 - THRONE.y0 });
  const label = el('text', { class: 'throne-label', x: 250, y: 808 });
  label.textContent = 'THRONE ROOM';
  const walls = Y.walls.map(w => rotRect(w, { class: 'f-wall' }));
  const towers = Y.towers.map(t => el('circle', { class: 'f-tower', cx: t.cx, cy: t.cy, r: t.r }));

  const robot = el('g', { class: 'robot s-none' }, [
    el('rect', { class: 'robot-body', x: 0, y: 0, width: SIZE.def, height: SIZE.def, rx: 20 }),
    el('polygon', { class: 'robot-front', points: '0,0 0,0 0,0' }),  // arrow: driving direction
    el('text', { class: 'robot-pts', x: SIZE.def / 2, y: SIZE.def / 2 + 28 }),
  ]);
  const svg = el('svg', {
    viewBox: `${V.x} ${V.y} ${V.w} ${V.h}`,
    class: `top ${mode}`,
    role: 'img',
    'aria-label': 'Top view of the yellow castle throne room and the robot',
  });
  svg.append(bg, edge, edgeText, court, ...moats, throne, outline, label, ...walls, ...towers, robot);
  return { svg, robot, outline, bodyRect: robot.querySelector('.robot-body'), front: robot.querySelector('.robot-front'), pts: robot.querySelector('.robot-pts') };
}

/** Place and style the robot for centre (cx, cy), side s. Returns the state. */
function paintRobot(R, cx, cy, s, lastRef) {
  const { state } = overlap(cx, cy, s);
  const pts = scoreTeam({ robot: state }).total;
  if (lastRef.size !== s) {
    lastRef.size = s;
    R.bodyRect.setAttribute('width', s);
    R.bodyRect.setAttribute('height', s);
    R.bodyRect.setAttribute('rx', Math.round(s * 0.07));
    R.front.setAttribute('points', `40,${s / 2 - 26} 40,${s / 2 + 26} 14,${s / 2}`);
    R.pts.setAttribute('x', s / 2);
    R.pts.setAttribute('y', s / 2 + 28);
    R.pts.style.fontSize = `${Math.round(s * 0.27)}px`;
  }
  R.robot.style.transform = `translate(${(cx - s / 2).toFixed(2)}px, ${(cy - s / 2).toFixed(2)}px)`;
  if (lastRef.state !== state) {
    lastRef.state = state;
    R.robot.setAttribute('class', `robot s-${state}`);
    R.outline.setAttribute('class', `throne-line s-${state}`);
    R.pts.textContent = String(pts);
  }
  return { state, pts };
}

// ---------- Animation ----------

// Robot centre x in the animation (size 300 mm). Each frame eases from the previous frame's position.
const ANIM = [
  { d: 1700, cx: 1230, label: 'Near the end of the match, the robot heads home.' },
  { d: 1400, cx: 1230, label: `Stopped outside the throne room: 0 points.` },
  { d: 1500, cx: 590, label: 'Driving in through the gate...' },
  { d: 1700, cx: 590, label: `Stopped partly in (part of it over the room): ${POINTS.returnPartial} points.` },
  { d: 1300, cx: 250, label: 'Parking...' },
  { d: 2600, cx: 250, label: `Stopped fully in (all of it inside): ${POINTS.returnFull} points.` },
  { d: 1600, cx: 1650, label: 'Next loop.' },
];
const ANIM_TOTAL = ANIM.reduce((s, f) => s + f.d, 0);

function locate(t) {
  let acc = 0;
  for (let i = 0; i < ANIM.length; i++) {
    const d = ANIM[i].d;
    if (t < acc + d) return { i, p: ease((t - acc) / d) };
    acc += d;
  }
  return { i: ANIM.length - 1, p: 1 };
}

function drawAnim() {
  const A = ctx.anim;
  const { i, p } = locate(A.t);
  const cur = ANIM[i];
  const prevCx = i === 0 ? ANIM[ANIM.length - 1].cx : ANIM[i - 1].cx;
  const cx = lerp(prevCx, cur.cx, p);
  const { state } = paintRobot(A, cx, CY, 300, A.last);
  if (state !== A.chipState) {
    A.chipState = state;
    A.chips.forEach(c => c.classList.toggle('on', c.dataset.chip === state));
  }
  if (cur.label !== A.caption.textContent) A.caption.textContent = cur.label;
}

function tickAnim(ts) {
  const A = ctx.anim;
  A.raf = 0;
  const dt = A.last0 == null ? 0 : Math.min(ts - A.last0, 64);
  A.last0 = ts;
  A.t = (A.t + dt) % ANIM_TOTAL;
  drawAnim();
  if (A.playing && A.visible) A.raf = requestAnimationFrame(tickAnim);
}

function setAnimPlaying(on) {
  const A = ctx.anim;
  A.playing = on;
  A.last0 = null;
  A.btn.textContent = on ? 'Pause' : 'Play';
  A.btn.setAttribute('aria-pressed', String(on));
  if (on && A.visible && !A.raf) A.raf = requestAnimationFrame(tickAnim);
  if ((!on || !A.visible) && A.raf) { cancelAnimationFrame(A.raf); A.raf = 0; }
}

function setupAnim(root) {
  const scene = buildScene('anim');
  root.querySelector('[data-stage]').append(scene.svg);
  const btn = root.querySelector('[data-play]');
  const playing = !reducedMotion();
  // Reduced motion: start on the fully-in frame.
  const fullStart = ANIM.slice(0, 6).reduce((s, f) => s + f.d, 0) - 1;
  ctx.anim = {
    robot: scene.robot, outline: scene.outline, bodyRect: scene.bodyRect, front: scene.front, pts: scene.pts,
    btn,
    caption: root.querySelector('[data-caption]'),
    chips: [...root.querySelectorAll('[data-chip]')],
    t: playing ? 0 : fullStart,
    raf: 0, last0: null, playing, visible: true, chipState: undefined,
    last: { size: 0, state: undefined },   // paintRobot's size / state cache
  };
  on(btn, 'click', () => setAnimPlaying(!ctx.anim.playing));
  btn.textContent = playing ? 'Pause' : 'Play';
  btn.setAttribute('aria-pressed', String(playing));
  // Only animate while the figure is on screen.
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(([e]) => { if (!ctx) return; ctx.anim.visible = e.isIntersecting; setAnimPlaying(ctx.anim.playing); });
    io.observe(scene.svg);
    ctx.off.push(() => io.disconnect());
  }
  drawAnim();
  if (playing) ctx.anim.raf = requestAnimationFrame(tickAnim);
}

// ---------- Simulator ----------

function setScore(node, value) {
  const v = String(value);
  if (node.textContent === v) return;
  node.textContent = v;
  node.classList.remove('bump');
  void node.offsetWidth;
  node.classList.add('bump');
}

function paintSim() {
  const S = ctx.sim;
  const { state, frac } = overlap(S.cx, S.cy, S.size);
  const res = scoreTeam({ robot: state });
  paintRobot(S, S.cx, S.cy, S.size, S.last);
  S.sizeOut.textContent = `${S.size} mm`;
  S.presets.forEach(b => b.classList.toggle('on', b.dataset.preset === state));

  const pct = Math.round(frac * 100);
  S.readout.textContent = state === 'none' && frac === 0
    ? `${STATE_TEXT.none}: 0 % inside. 0 points.`
    : state === 'partial' && frac === 0
      ? `${STATE_TEXT.partial}: touching the border line counts. ${res.total} points.`
      : `${STATE_TEXT[state]}: ${pct} % inside. ${res.total} points.`;

  const rows = res.breakdown.length
    ? res.breakdown.map(b => [b.label, b.points])
    : [['Robot outside the throne room', 0]];
  S.breakdown.innerHTML = rows.map(([label, v]) => `<li><span>${label}</span><span class="v">${v > 0 ? '+' + v : v}</span></li>`).join('');
  setScore(S.score, res.total);
}

function setupSim(root) {
  const scene = buildScene('sim');
  root.querySelector('[data-sim-stage]').append(scene.svg);
  const S = ctx.sim = {
    svg: scene.svg, robot: scene.robot, outline: scene.outline, bodyRect: scene.bodyRect,
    front: scene.front, pts: scene.pts,
    size: SIZE.def, cx: presetX.none(SIZE.def), cy: CY,
    drag: null, glideTimer: 0, last: { size: 0, state: undefined },
    sizeOut: root.querySelector('[data-size-out]'),
    sizeIn: root.querySelector('[data-size]'),
    presets: [...root.querySelectorAll('[data-preset]')],
    readout: root.querySelector('[data-readout]'),
    score: root.querySelector('[data-score]'),
    breakdown: root.querySelector('[data-breakdown]'),
  };

  const glideTo = (cx, cy) => {
    S.robot.classList.add('glide');
    clearTimeout(S.glideTimer);
    S.glideTimer = setTimeout(() => S.robot.classList.remove('glide'), 550);
    S.cx = clampCx(cx, S.size);
    S.cy = clampCy(cy, S.size);
    paintSim();
  };

  on(root.querySelector('.seg'), 'click', e => {
    const b = e.target.closest('[data-preset]');
    if (!b) return;
    const s = S.size;
    glideTo(presetX[b.dataset.preset](s), CY);
  });

  on(S.sizeIn, 'input', e => {
    S.size = Number(e.target.value);
    S.cx = clampCx(S.cx, S.size);
    S.cy = clampCy(S.cy, S.size);
    S.last.size = 0;
    paintSim();
  });

  on(S.robot, 'pointerdown', e => {
    if (e.button !== undefined && e.button !== 0) return;
    const p = toField(S.svg, e);
    if (!p) return;
    e.preventDefault();
    S.robot.classList.remove('glide');
    clearTimeout(S.glideTimer);
    S.drag = { id: e.pointerId, dx: p.x - S.cx, dy: p.y - S.cy };
    S.svg.classList.add('dragging');
    try { S.svg.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  });

  on(S.svg, 'pointermove', e => {
    if (!S.drag || e.pointerId !== S.drag.id) return;
    const p = toField(S.svg, e);
    if (!p) return;
    S.cx = clampCx(snap(p.x - S.drag.dx), S.size);
    S.cy = clampCy(snap(p.y - S.drag.dy), S.size);
    paintSim();
  });

  const endDrag = e => {
    if (!S.drag || e.pointerId !== S.drag.id) return;
    S.drag = null;
    S.svg.classList.remove('dragging');
    try { S.svg.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
  };
  on(S.svg, 'pointerup', endDrag);
  on(S.svg, 'pointercancel', endDrag);

  on(S.robot, 'keydown', e => {
    const step = e.shiftKey ? 50 : 10;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const m = moves[e.key];
    if (!m) return;
    e.preventDefault();
    S.robot.classList.remove('glide');
    S.cx = clampCx(S.cx + m[0], S.size);
    S.cy = clampCy(S.cy + m[1], S.size);
    paintSim();
  });
  S.robot.setAttribute('tabindex', '0');
  S.robot.setAttribute('role', 'button');
  S.robot.setAttribute('aria-roledescription', 'draggable robot');
  S.robot.setAttribute('aria-label', 'Robot in the throne room. Drag it, or use the arrow keys.');

  paintSim();
}

// ---------- Page ----------

export function render(root) {
  destroy();
  ctx = { off: [], anim: null, sim: null };
  root.innerHTML = `<style>${CSS}</style>${HTML}`;
  setupAnim(root);
  setupSim(root);
}

export function destroy() {
  if (!ctx) return;
  if (ctx.anim) cancelAnimationFrame(ctx.anim.raf);
  if (ctx.sim) clearTimeout(ctx.sim.glideTimer);
  for (const off of ctx.off) off();
  ctx = null;
}
