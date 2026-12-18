// Assault (E.4): a looping attack-phase animation and a PAMI / ball simulator.
// Geometry comes from field.js (CASTLES, TABLE, drawField, toField); points and limits from rules.js.
import { TABLE, CASTLES, drawField, el, toField } from '../field.js';
import { MATCH, LIMITS, POINTS, PRESETS, ballPoints, scoreTeam, byAction } from '../rules.js';

export const meta = { title: 'Assault' };

const DURATION = MATCH.durationS;
const ATTACK_START = MATCH.attackPhaseStartS;
const ATTACK_LEN = DURATION - ATTACK_START;
const MAX_ASSAULT = LIMITS.moatsPerCastle * POINTS.moatOccupied + POINTS.pamiAttack + ballPoints(LIMITS.ballsPerTeam);

// Simulator display limit only: the theme rules do not cap the number of PAMIs.
const PAMI_SHOWN_MAX = 4;
const PAMI = 120;                    // indicative PAMI footprint in mm (size is not set by the theme rules)
const HALF = PAMI / 2;
const BALL_R = 45 / 2;               // D.4: foam balls are 45 mm in diameter
const PAMI_HIT_R = 120;              // invisible grab area, so small tokens are easy to drag on touch screens
const BALL_HIT_R = 90;
const LAUNCH = { x: 620, y: 1000 };  // robot launch point, inside the yellow court
const ARM_LEN = 210;

const STABLE = CASTLES.yellow.stables[0];
const ENEMY_MOATS = CASTLES.blue.moats;   // yellow attacks blue
const ENEMY_COURT = CASTLES.blue.court;
// Stable slots: two per yellow stable, centred in each half of the stable. Order: top stable, bottom stable.
const SLOTS = CASTLES.yellow.stables
  .slice().sort((a, b) => a.y - b.y)
  .flatMap(s => [0.25, 0.75].map(f => ({ x: s.x + s.w / 2, y: s.y + s.h * f })));
const BLUE_SPOTS = [{ x: 2640, y: 780 }, { x: 2700, y: 1220 }, { x: 2400, y: 1000 }];

// ---------- small maths ----------

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const clampTo = (p, m) => ({ x: clamp(p.x, m, TABLE.w - m), y: clamp(p.y, m, TABLE.h - m) });
const easeSine = u => 0.5 - 0.5 * Math.cos(Math.PI * clamp(u, 0, 1));
const easeOut = u => 1 - Math.pow(1 - clamp(u, 0, 1), 3);
const lerp = (a, b, u) => a + (b - a) * u;
const deg = (dx, dy) => (Math.atan2(dy, dx) * 180) / Math.PI;
/** Shortest-way angle interpolation in degrees. */
function lerpAngle(a, b, u) {
  const d = ((b - a + 540) % 360) - 180;
  return a + d * u;
}

/**
 * Smooth path through waypoints (Catmull-Rom), parametrised by arc length so a token moving
 * along it at constant u-speed has constant ground speed. Returns s in [0,1] -> { x, y, a }.
 */
function makePath(pts) {
  const P = [pts[0], ...pts, pts[pts.length - 1]];
  const samples = [];
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    for (let k = 0; k < 40; k++) {
      const t = k / 40, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      samples.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  samples.push(pts[pts.length - 1]);
  const len = [0];
  for (let i = 1; i < samples.length; i++) len.push(len[i - 1] + Math.hypot(samples[i][0] - samples[i - 1][0], samples[i][1] - samples[i - 1][1]));
  const total = len[len.length - 1];
  const at = s => {
    const d = clamp(s, 0, 1) * total;
    let i = 1;
    while (i < len.length - 1 && len[i] < d) i++;
    const seg = len[i] - len[i - 1] || 1;
    const u = (d - len[i - 1]) / seg;
    return [lerp(samples[i - 1][0], samples[i][0], u), lerp(samples[i - 1][1], samples[i][1], u)];
  };
  return s => {
    const [x, y] = at(s);
    const [x0, y0] = at(Math.max(0, s - 0.01)), [x1, y1] = at(Math.min(1, s + 0.01));
    return { x, y, a: deg(x1 - x0, y1 - y0) };
  };
}

// ---------- hit testing (official wording: "tout ou partie de sa projection verticale") ----------

/** Corners of a rectangle given by centre, size and rotation in degrees (same convention as SVG rotate()). */
function rectCorners(cx, cy, w, h, rot = 0) {
  const a = (rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]
    .map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
}
function projectRange(pts, nx, ny) {
  let lo = Infinity, hi = -Infinity;
  for (const [x, y] of pts) { const d = x * nx + y * ny; if (d < lo) lo = d; if (d > hi) hi = d; }
  return [lo, hi];
}
/** Separating axis test for two convex polygons: true when they share any area or touch (lines are part of the zone). */
function convexOverlap(A, B) {
  for (const P of [A, B]) {
    for (let i = 0; i < P.length; i++) {
      const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length];
      const nx = -(y2 - y1), ny = x2 - x1;
      const [a0, a1] = projectRange(A, nx, ny);
      const [b0, b1] = projectRange(B, nx, ny);
      if (a1 < b0 || b1 < a0) return false;
    }
  }
  return true;
}
/** Does any part of a PAMI footprint (axis-aligned square at x/y) overlap a rotated moat rectangle? */
function pamiTouchesRect(p, r) {
  return convexOverlap(rectCorners(p.x, p.y, PAMI, PAMI), rectCorners(r.cx, r.cy, r.w, r.h, r.rot));
}
/** Is the whole PAMI inside its stable? The 22 mm table edge next to the stable is part of it (E.4.b). */
function pamiInStable(p) {
  return CASTLES.yellow.stables.some(s => {
    const x0 = s.x === 0 ? -TABLE.border : s.x, x1 = s.x + s.w === TABLE.w ? TABLE.w + TABLE.border : s.x + s.w;
    const y0 = s.y === 0 ? -TABLE.border : s.y, y1 = s.y + s.h === TABLE.h ? TABLE.h + TABLE.border : s.y + s.h;
    return p.x - HALF >= x0 && p.x + HALF <= x1 && p.y - HALF >= y0 && p.y + HALF <= y1;
  });
}
/** Even-odd ray casting. */
function pointInPolygon(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function segmentDistance(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1) : 0;
  return Math.hypot(ax + t * dx - px, ay + t * dy - py);
}
/** A round ball counts if any part of it is over the polygon: centre inside, or within r of an edge. */
function ballTouchesPolygon(x, y, r, poly) {
  if (pointInPolygon(x, y, poly)) return true;
  for (let i = 0; i < poly.length; i++) {
    if (segmentDistance(x, y, poly[i], poly[(i + 1) % poly.length]) <= r) return true;
  }
  return false;
}

// ---------- SVG helpers ----------

function svgText(attrs, text) {
  const n = el('text', attrs);
  n.textContent = text;
  return n;
}
/** PAMI token: outer <g> is translated, .tok-rot is rotated to the heading, the label stays upright. */
function makePami(label, id, team = 'yellow') {
  return el('g', {
    class: `tok tok-pami tok-${team}`, 'data-token': id, tabindex: id ? 0 : null, role: id ? 'button' : null,
    'aria-label': id ? `PAMI ${label}. Drag it, or focus it and use the arrow keys.` : null,
  }, [
    id ? el('circle', { r: PAMI_HIT_R, class: 'hit' }) : el('g'),
    el('circle', { r: HALF + 34, class: 'tok-ring' }),
    el('g', { class: 'tok-rot' }, [
      el('rect', { x: -HALF, y: -HALF, width: PAMI, height: PAMI, rx: 20, class: 'tok-body' }),
      el('rect', { x: HALF - 22, y: -HALF + 22, width: 14, height: PAMI - 44, rx: 7, class: 'tok-nose' }),
    ]),
    svgText({ y: 20, class: 'tok-label' }, label),
  ]);
}
function makeBall(id) {
  return el('g', {
    class: 'ball', 'data-token': id, tabindex: id ? 0 : null, role: id ? 'button' : null,
    'aria-label': id ? 'Foam ball. Drag it, or focus it and use the arrow keys.' : null,
  }, [
    id ? el('circle', { r: BALL_HIT_R, class: 'hit' }) : el('g'),
    el('circle', { r: BALL_R + 26, class: 'ball-halo' }),
    el('circle', { r: BALL_R, class: 'ball-shadow' }),
    el('circle', { r: BALL_R, class: 'ball-body' }),
  ]);
}
function moveTo(g, x, y) { g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`); }
function setHeading(g, a) { g.querySelector('.tok-rot').setAttribute('transform', `rotate(${a.toFixed(1)})`); }
/** Lift the ball body above its ground shadow (top view: height drawn as an upward offset). */
function setLift(g, lift, scale) {
  g.querySelector('.ball-body').setAttribute('transform', `translate(0 ${(-lift).toFixed(1)}) scale(${scale.toFixed(3)})`);
}
function drawLauncher(items) {
  const g = el('g', { class: 'launcher' });
  g.appendChild(el('rect', { x: LAUNCH.x - 130, y: LAUNCH.y - 130, width: 260, height: 260, rx: 46, class: 'robot' }));
  const arm = el('g', {}, [
    el('line', { x1: 0, y1: 0, x2: ARM_LEN, y2: 0, class: 'arm' }),
    el('circle', { cx: ARM_LEN, cy: 0, r: 34, class: 'cup' }),
  ]);
  g.append(arm, el('circle', { cx: LAUNCH.x, cy: LAUNCH.y, r: 62, class: 'hub' }));
  items.appendChild(g);
  return {
    set(angle, recoil = 0) { arm.setAttribute('transform', `translate(${LAUNCH.x} ${LAUNCH.y}) rotate(${angle.toFixed(1)}) scale(${(1 - recoil * 0.25).toFixed(3)} 1)`); },
  };
}
/** Pill label with a background, readable on any part of the field. */
function makeTag(cls = '') {
  const t = svgText({ class: 'tag-text', y: 22 }, '');
  const r = el('rect', { class: 'tag-bg', rx: 44, height: 92, y: -46 });
  const g = el('g', { class: `tag ${cls}`, opacity: 0 }, [r, t]);
  return {
    g,
    text(s) {
      if (t.textContent === s) return;
      t.textContent = s;
      const w = s.length * 35 + 70;
      r.setAttribute('x', -w / 2); r.setAttribute('width', w);
    },
  };
}
function bump(node) {
  node.classList.remove('bump');
  void node.offsetWidth; // restart the CSS animation
  node.classList.add('bump');
}

// ---------- lifecycle ----------

const life = { raf: new Set(), timers: new Set(), off: [], io: null };
function frame(fn) {
  const id = requestAnimationFrame(now => { life.raf.delete(id); fn(now); });
  life.raf.add(id);
  return id;
}
function on(target, type, fn, opts) {
  target.addEventListener(type, fn, opts);
  life.off.push(() => target.removeEventListener(type, fn, opts));
}
function toast(root, msg) {
  root.querySelector('.toast')?.remove();
  const node = document.createElement('div');
  node.className = 'toast';
  node.setAttribute('role', 'status');
  node.textContent = msg;
  root.appendChild(node);
  const id = setTimeout(() => { node.remove(); life.timers.delete(id); }, 2600);
  life.timers.add(id);
}

export function destroy() {
  for (const id of life.raf) cancelAnimationFrame(id);
  life.raf.clear();
  for (const id of life.timers) clearTimeout(id);
  life.timers.clear();
  for (const off of life.off.splice(0)) off();
  life.io?.disconnect();
  life.io = null;
}

// ---------- page ----------

const CSS = `
.page-assault .anim-card, .page-assault .sim-panel { padding: 16px; }
.page-assault .stage { max-width: 780px; margin: 0 auto; }
.page-assault .anim-controls { display: grid; gap: 10px; margin-top: 14px; max-width: 780px; margin-inline: auto; }
.page-assault .anim-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.page-assault .phase { margin-left: auto; display: inline-flex; align-items: center; gap: 8px; font-size: .9rem; font-weight: 600; color: var(--muted); transition: color .3s; }
.page-assault .phase-dot { width: 9px; height: 9px; border-radius: 50%; background: var(--muted); transition: background .3s, box-shadow .3s; flex: none; }
.page-assault .phase.attack { color: var(--accent); }
.page-assault .phase.attack .phase-dot { background: var(--accent); box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent) 25%, transparent); }
.page-assault .scrub-wrap { position: relative; padding-top: 4px; }
.page-assault .timeline { position: relative; height: 10px; border-radius: 999px; background: var(--surface-2); overflow: hidden; border: 1px solid var(--line); }
.page-assault .timeline-attack { position: absolute; top: 0; bottom: 0; right: 0; background: color-mix(in srgb, var(--accent) 30%, transparent); }
.page-assault .timeline-fill { position: absolute; top: 0; bottom: 0; left: 0; width: 0; background: var(--accent); }
.page-assault .scrub-wrap input { position: absolute; inset: -6px 0 auto; height: 22px; margin: 0; opacity: 0; cursor: pointer; }
.page-assault .ticks { position: relative; height: 1.3em; font-size: .78rem; color: var(--muted); font-variant-numeric: tabular-nums; }
.page-assault .ticks span { position: absolute; top: 0; transform: translateX(-50%); white-space: nowrap; }
.page-assault .ticks .first { transform: none; }
.page-assault .ticks .last { transform: translateX(-100%); }
.page-assault .ticks .mid { color: var(--accent); font-weight: 600; transform: translateX(-100%); padding-right: 4px; }
.page-assault .readout { justify-content: space-between; font-weight: 500; }
.page-assault .readout b { font-variant-numeric: tabular-nums; }
.page-assault .score-mini { font-size: 2.2rem; display: inline-block; vertical-align: middle; margin-left: 6px; min-width: 1.4em; }

.page-assault .sim-hint, .page-assault .sim-note { color: var(--muted); max-width: 70ch; }
.page-assault .sim-note { font-size: .82rem; margin-top: 10px; }
.page-assault .score-panel { display: flex; align-items: center; gap: 14px; margin-bottom: 10px; }
.page-assault .score-note { color: var(--muted); font-size: .9rem; line-height: 1.3; max-width: 18ch; }
.page-assault .sim-panel .rule { font-size: .9rem; }
.page-assault .counter { font-weight: 700; font-variant-numeric: tabular-nums; color: var(--text); }
.page-assault .pips { display: flex; gap: 8px; }
.page-assault .pips span { flex: 1; height: 12px; border-radius: 6px; background: var(--surface-2); border: 1px solid var(--line); transition: background .3s, border-color .3s; }
.page-assault .pips span.on { background: var(--team-blue); border-color: var(--team-blue); }
.page-assault .sim-actions { margin-top: 14px; }
.page-assault .sim-panel .breakdown { margin-bottom: 16px; }
.page-assault .control .toggle { font-weight: 500; align-items: flex-start; }
.page-assault .control .toggle input { margin-top: 5px; }

/* Field: only tokens block touch scrolling, the rest of the field still scrolls the page. */
.page-assault .sim-field { touch-action: pan-x pan-y pinch-zoom; cursor: crosshair; }
.page-assault .sim-field [data-zone] { pointer-events: none; }
.page-assault .tok, .page-assault .ball { outline: none; }
.page-assault .tok[data-token], .page-assault .ball[data-token] { cursor: grab; touch-action: none; }
.page-assault .dragging { cursor: grabbing; }
.page-assault .hit { fill: transparent; }
.page-assault .tok-body { stroke-width: 8; transition: stroke .2s; }
.page-assault .tok-yellow .tok-body { fill: var(--team-yellow); stroke: #4a3a0c; }
.page-assault .tok-blue .tok-body { fill: var(--team-blue); stroke: #06263b; }
.page-assault .tok-nose { fill: rgba(0,0,0,.35); }
.page-assault .tok-label { font: 700 60px var(--font); fill: #1d1b16; text-anchor: middle; pointer-events: none; }
.page-assault .tok-blue .tok-label { fill: #fff; }
.page-assault .tok-ring { fill: none; stroke: #ff3d7f; stroke-width: 12; stroke-dasharray: 30 22; opacity: 0; transition: opacity .3s; }
.page-assault .tok.attacking .tok-ring { opacity: 1; }
.page-assault .tok.in-moat .tok-body { stroke: #fff; stroke-width: 14; }
.page-assault .tok.removed { opacity: .45; }
.page-assault .tok.removed .tok-body { stroke: var(--no); stroke-dasharray: 20 14; stroke-width: 12; }
.page-assault .tok:focus-visible .tok-body, .page-assault .dragging .tok-body { stroke: var(--accent); stroke-width: 16; }
.page-assault .ball-body { fill: #fffdf6; stroke: #7a6838; stroke-width: 7; }
.page-assault .ball-shadow { fill: #000; opacity: .3; }
.page-assault .ball-halo { fill: none; stroke: #fff; stroke-width: 10; opacity: 0; transition: opacity .25s; }
.page-assault .ball.ok .ball-halo { opacity: .95; stroke: #7dffb0; }
.page-assault .ball.out .ball-halo { opacity: .8; stroke: #ff8a7a; stroke-dasharray: 14 10; }
.page-assault .ball.flying .ball-halo { opacity: 0; }
.page-assault .ball:focus-visible .ball-halo { opacity: 1; stroke: var(--accent); }
.page-assault .robot { fill: var(--team-yellow); stroke: #4a3a0c; stroke-width: 10; }
.page-assault .arm { stroke: #4a3a0c; stroke-width: 26; stroke-linecap: round; }
.page-assault .cup { fill: #fff3c4; stroke: #4a3a0c; stroke-width: 8; }
.page-assault .hub { fill: #fff3c4; stroke: #4a3a0c; stroke-width: 8; }
.page-assault .launcher { pointer-events: none; }
.page-assault .actuator { stroke: #ff3d7f; stroke-width: 22; stroke-linecap: round; }
.page-assault .splash { fill: none; stroke: #fff; stroke-width: 10; }
.page-assault .tag-bg { fill: rgba(20,18,14,.86); stroke: rgba(255,255,255,.85); stroke-width: 5; }
.page-assault .tag-text { font: 700 58px var(--font); fill: #fff; text-anchor: middle; }
.page-assault .tag.gold .tag-bg { fill: #f7b500; stroke: #4a3a0c; }
.page-assault .tag.gold .tag-text { fill: #1d1b16; }
.page-assault .tag.muted .tag-bg { fill: rgba(60,56,48,.9); }
.page-assault .veil { fill: #0d0c09; }
.page-assault .veil-text { font: 600 92px var(--font); fill: #fff; text-anchor: middle; }
.page-assault .veil-sub { font: 500 66px var(--font); fill: #e9e3d4; text-anchor: middle; }
.page-assault .banner-text { font: 700 120px var(--font-title); fill: #fff; text-anchor: middle; letter-spacing: 6px; paint-order: stroke; stroke: rgba(0,0,0,.55); stroke-width: 14px; }
.page-assault .tok, .page-assault .ball, .page-assault .tag, .page-assault [data-zone] { transition: none; }
.page-assault .sim-field .f-moat.hl { filter: none; fill-opacity: .95; stroke: #fff; stroke-width: 16; }
.page-assault .stage .f-moat.hl { filter: none; fill-opacity: .95; stroke: #fff; stroke-width: 16; }
`;

function template() {
  const attackPct = (ATTACK_START / DURATION) * 100;
  const ok = [
    `<b>Moats.</b> A PAMI occupies an enemy moat if any part of its vertical projection is in that moat at the end of the match (the moat's line is part of it). ${POINTS.moatOccupied} points per moat occupied. Two PAMIs in the same moat still score that moat once.`,
    `<b>PAMI attack.</b> A PAMI attacks if one of its actuators touches an enemy PAMI at the end of the match: ${POINTS.pamiAttack} points, once, however many PAMIs attack.`,
    `<b>Balls.</b> A ball counts if any part of its vertical projection is in the enemy castle court at the end (the throne room is part of the court). 1 or 2 balls: ${ballPoints(1)} points. ${POINTS.ballBonusThreshold} or more: ${POINTS.ballAtLeastOne} + ${POINTS.ballBonusAtLeastThree} = ${ballPoints(POINTS.ballBonusThreshold)} points, and extra balls add nothing.`,
  ];
  const no = [
    `Assault actions done outside the attack phase. It runs from second ${ATTACK_START} to the end of the match.`,
    `A PAMI that moves out of its stable before second ${ATTACK_START}: it is removed from the table and no longer counts as being in the match.`,
    'Your own moats and your own court. Only the enemy castle scores for you.',
  ];
  const watch = [
    { cls: 'warn', text: 'The attacking actuator must have a colour distinct from the rest of the PAMI, must not damage the enemy PAMI, and it is the only part allowed to touch it.' },
    { cls: 'warn', text: 'Never influence the position or trajectory of enemy balls on purpose.' },
    { cls: 'info', text: 'During preparation the balls are loaded in the robot and in the PAMIs, with at most 1 ball per PAMI. Both the robot and the PAMIs may throw.' },
    { cls: 'info', text: 'Balls have no height limit while in flight.' },
    { cls: 'info', text: `During preparation, PAMIs must be fully inside their stable (${STABLE.w} x ${STABLE.h} mm). Its coloured lines and the ${TABLE.border} mm of table edge next to it are part of the stable.` },
    { cls: 'info', text: `Balls are light, compressible foam, 45 mm in diameter, ${LIMITS.ballsPerTeam} per team.` },
  ];
  const rows = [
    ['Each enemy moat occupied (a moat counts once)', `${POINTS.moatOccupied} each, ${LIMITS.moatsPerCastle * POINTS.moatOccupied} for all ${LIMITS.moatsPerCastle}`],
    ['At least one PAMI attacking an enemy PAMI', `${POINTS.pamiAttack}`],
    ['At least 1 ball in the enemy court', `${POINTS.ballAtLeastOne}`],
    [`At least ${POINTS.ballBonusThreshold} balls in the enemy court (bonus)`, `+${POINTS.ballBonusAtLeastThree}`],
  ];
  return `
  <div class="hero">
    <div class="eyebrow">Action E.4</div>
    <h1>Assault</h1>
    <p class="lead">From second ${ATTACK_START}, your PAMIs go for the enemy moats and your balls for their courtyard. That’s ${MAX_ASSAULT} points if everything lands.</p>
  </div>

  <section class="section">
    <h2>Watch the attack</h2>
    <div class="card anim-card">
      <div class="stage" data-host="anim"></div>
      <div class="anim-controls">
        <div class="anim-row">
          <button class="btn primary" type="button" data-anim="play" aria-pressed="false">Play</button>
          <button class="btn" type="button" data-anim="skip">Jump to ${ATTACK_START} s</button>
          <span class="phase" data-phase><span class="phase-dot"></span><span data-phase-text></span></span>
        </div>
        <div class="scrub-wrap">
          <div class="timeline" aria-hidden="true">
            <div class="timeline-attack" style="left:${attackPct}%"></div>
            <div class="timeline-fill" data-fill></div>
          </div>
          <input type="range" min="0" max="${DURATION}" step="0.1" value="0" data-scrub aria-label="Match time in seconds">
        </div>
        <div class="ticks">
          <span class="first" style="left:0">0 s</span>
          <span class="mid" style="left:${attackPct}%">${ATTACK_START} s</span>
          <span class="last" style="left:100%">${DURATION} s</span>
        </div>
        <div class="anim-row readout">
          <span>Match time <b data-time>0.0 s</b></span>
          <span>Yellow assault score <span class="score-big score-mini" data-example>0</span></span>
        </div>
      </div>
    </div>
  </section>

  <section class="section">
    <h2>Rules</h2>
    <div class="grid grid-3">
      <div class="card"><h3>Counts</h3>${ok.map(t => `<div class="rule ok"><span>${t}</span></div>`).join('')}</div>
      <div class="card"><h3>Does not count</h3>${no.map(t => `<div class="rule no"><span>${t}</span></div>`).join('')}</div>
      <div class="card"><h3>Watch out</h3>${watch.map(r => `<div class="rule ${r.cls}"><span>${r.text}</span></div>`).join('')}</div>
    </div>
  </section>

  <section class="section">
    <h2>Our advice</h2>
    <div class="card advice">
      <ul>
      <li>${POINTS.ballBonusThreshold} balls in their courtyard is all you need. The rest score nothing, so throw one or two extra for safety and keep it at that.</li>
      <li>Send your PAMIs to ${LIMITS.moatsPerCastle} different moats. Two in the same moat count once.</li>
      <li>Make the PAMI start timer foolproof. One that leaves its stable before second ${ATTACK_START} is taken off the table.</li>
      </ul>
    </div>
  </section>

  <section class="section">
    <h2>Points</h2>
    <div class="card">
      <table class="table-points">
        <thead><tr><th>Scoring (at the end of the match)</th><th>Points</th></tr></thead>
        <tbody>
          ${rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}
          <tr><td><b>Action done in full</b> (${LIMITS.moatsPerCastle} moats + attack + ${POINTS.ballBonusThreshold} balls)</td><td><b>${MAX_ASSAULT}</b></td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <section class="section">
    <h2>Simulator</h2>
    <p class="sim-hint">Yellow attacks blue. <b>Drag</b> the yellow PAMIs onto the blue moats. <b>Tap</b> anywhere on the field to throw a ball from the robot, and drag a landed ball to move it. Only the blue moats and the blue court score.</p>
    <div class="split">
      <div class="field-wrap" data-host="sim"></div>
      <div class="card sim-panel">
        <div class="score-panel">
          <div class="score-big" data-score>0</div>
          <div class="score-note">assault points, out of ${MAX_ASSAULT} for this action</div>
        </div>
        <div data-warn></div>
        <ul class="breakdown" data-breakdown></ul>

        <div class="control">
          <label for="pa-clock">Match clock: <span data-clock-out></span></label>
          <input id="pa-clock" type="range" min="0" max="${DURATION}" step="1" value="${DURATION}" data-clock>
        </div>

        <div class="control">
          <label>Enemy moats occupied <span class="counter" data-moats></span></label>
          <div class="pips" data-pips>${'<span></span>'.repeat(LIMITS.moatsPerCastle)}</div>
        </div>

        <div class="control">
          <label>Yellow PAMIs <span class="counter" data-pami-count></span></label>
          <div class="btn-row">
            <button class="btn small" type="button" data-sim="add">Add PAMI</button>
            <button class="btn small" type="button" data-sim="remove">Remove PAMI</button>
            <button class="btn small" type="button" data-sim="stables">Back to stables</button>
          </div>
        </div>

        <div class="control">
          <label class="toggle"><input type="checkbox" data-attack> <span>A yellow PAMI's actuator touches a blue PAMI at the end (blue PAMIs are not drawn)</span></label>
        </div>

        <div class="control">
          <label>Balls thrown <span class="counter" data-ball-count></span> &middot; in the blue court <span class="counter" data-ball-in></span></label>
          <div class="btn-row">
            <button class="btn small" type="button" data-sim="undo">Undo last ball</button>
            <button class="btn small" type="button" data-sim="clear">Clear balls</button>
          </div>
        </div>

        <div class="btn-row sim-actions">
          <button class="btn primary" type="button" data-sim="preset">Load a full assault (${MAX_ASSAULT})</button>
          <button class="btn" type="button" data-sim="reset">Reset</button>
        </div>
      </div>
    </div>
    <p class="sim-note">Balls are drawn at their real 45 mm; PAMIs as ${PAMI} mm squares. The rules don’t limit the number of PAMIs, the simulator just stops at ${PAMI_SHOWN_MAX}.</p>
  </section>`;
}

export function render(root) {
  destroy();
  root.innerHTML = `<style>${CSS}</style>${template()}`;
  setupAnimation(root);
  setupSimulator(root);
}

// ---------- animation ----------

// Scripted attack (match seconds). Paths avoid each other in time; the robot throws 4 balls.
const moat = id => ENEMY_MOATS.find(m => m.id === id);
const SCENE = {
  pamis: [
    { label: 'A1', team: 'yellow', depart: 85.0, arrive: 91.2, moat: 'M1',
      path: [[SLOTS[2].x, SLOTS[2].y], [420, 1775], [1300, 1785], [1900, 1730], [moat('M1').cx, moat('M1').cy]] },
    { label: 'A2', team: 'yellow', depart: 86.2, arrive: 92.4, moat: 'M2',
      path: [[SLOTS[3].x, SLOTS[3].y], [380, 1880], [900, 1800], [1450, 1560], [1800, 1230], [moat('M2').cx, moat('M2').cy]] },
    { label: 'A3', team: 'yellow', depart: 85.4, arrive: 91.8, moat: 'M3',
      path: [[SLOTS[1].x, SLOTS[1].y], [420, 215], [1300, 190], [1900, 250], [moat('M3').cx, moat('M3').cy]] },
    { label: 'B', team: 'blue', depart: 85.2, arrive: 91.0,
      path: [[2900, 225], [2640, 235], [2300, 330], [1600, 410], [1100, 430], [CASTLES.yellow.moats[2].cx + 40, CASTLES.yellow.moats[2].cy - 10]] },
    { label: 'A4', team: 'yellow', depart: 89.6, arrive: 93.4, attacker: true,
      path: [[SLOTS[0].x, SLOTS[0].y], [260, 130], [480, 195], [650, 225]] },
  ],
  attackAt: 94.0,          // actuator touches the blue PAMI
  balls: [
    { at: 86.4, to: { x: 2640, y: 780 } },
    { at: 87.9, to: { x: 2700, y: 1230 } },
    { at: 89.4, to: { x: 2400, y: 1000 } },
    { at: 90.9, to: { x: 2860, y: 640 } },
  ],
  flight: 1.1,
};
SCENE.pamis.forEach(p => { p.at = makePath(p.path); p.a1 = p.at(1).a; });
const BLUE = SCENE.pamis.find(p => p.team === 'blue');
const ATTACKER = SCENE.pamis.find(p => p.attacker);

// Playback speed in match seconds per real second: hurry through 0-85 s, slow down for the attack.
const SPEED_PRE = ATTACK_START / 3.2;
const SPEED_ATTACK = 1.5;
const HOLD_S = 2.8;        // real seconds on the final frame before looping

function pamiPose(p, t) {
  const rest = p.team === 'blue' ? 180 : 0;   // parked facing the opposite castle
  if (t <= p.depart) return { ...p.at(0), a: rest };
  if (t >= p.arrive) return { ...p.at(1), a: p.a1 };
  const u = (t - p.depart) / (p.arrive - p.depart);
  const pose = p.at(easeSine(u));
  return { ...pose, a: lerpAngle(rest, pose.a, easeSine(u / 0.15)) };
}
function ballPose(b, t) {
  const u = clamp((t - b.at) / SCENE.flight, 0, 1);
  const dist = Math.hypot(b.to.x - LAUNCH.x, b.to.y - LAUNCH.y);
  return {
    x: lerp(LAUNCH.x, b.to.x, u),
    y: lerp(LAUNCH.y, b.to.y, u),
    lift: 4 * u * (1 - u) * dist * 0.2,          // parabolic height, drawn as an upward offset
    scale: 1 + 2.2 * 4 * u * (1 - u),            // closer to the viewer at the top of the arc
  };
}
/** Robot arm angle at time t: it turns smoothly to the next target before each throw. */
function armPose(t) {
  const angles = SCENE.balls.map(b => deg(b.to.x - LAUNCH.x, b.to.y - LAUNCH.y));
  let a = 0, recoil = 0;
  for (let k = 0; k < SCENE.balls.length; k++) {
    const b = SCENE.balls[k], prev = k ? angles[k - 1] : 0;
    if (t >= b.at - 0.8) a = lerpAngle(prev, angles[k], easeSine((t - (b.at - 0.8)) / 0.6));
    const since = t - b.at;
    if (since >= 0 && since < 0.45) recoil = Math.sin((since / 0.45) * Math.PI);
  }
  return { a, recoil };
}

function setupAnimation(root) {
  const host = root.querySelector('[data-host="anim"]');
  const { svg, layers } = drawField({ labels: false, quarries: false });
  host.appendChild(svg);
  const { items, overlay } = layers;
  svg.querySelectorAll('[data-zone="moat"][data-team="yellow"]').forEach(n => n.classList.add('dim'));

  const launcher = drawLauncher(items);
  const actuator = el('line', { class: 'actuator', opacity: 0 });
  items.appendChild(actuator);
  const pamiNodes = SCENE.pamis.map(p => { const g = makePami(p.label, null, p.team); items.appendChild(g); return g; });
  const splashNodes = SCENE.balls.map(b => { const c = el('circle', { cx: b.to.x, cy: b.to.y, r: BALL_R, class: 'splash', opacity: 0 }); items.appendChild(c); return c; });
  const ballNodes = SCENE.balls.map(() => { const g = makeBall(null); items.appendChild(g); return g; });
  const moatNodes = new Map(SCENE.pamis.filter(p => p.moat).map(p => [p.moat, svg.querySelector(`[data-zone="moat"][data-team="blue"][data-id="${p.moat}"]`)]));

  // Pre-attack veil and the "attack phase" banner.
  const veil = el('g', { opacity: 1 }, [
    el('rect', { x: 0, y: 760, width: TABLE.w, height: 480, class: 'veil', opacity: 0.72 }),
    svgText({ x: TABLE.w / 2, y: 975, class: 'veil-text' }, `0 to ${ATTACK_START} s: building, Grail, return home`),
    svgText({ x: TABLE.w / 2, y: 1090, class: 'veil-sub' }, 'PAMIs wait in their stables. Attacks do not count yet.'),
  ]);
  const banner = svgText({ x: TABLE.w / 2, y: 1040, class: 'banner-text', opacity: 0 }, 'ATTACK!');
  overlay.append(veil, banner);

  // Floating score labels, all driven by match time so scrubbing shows them too.
  const tags = [];
  const addTag = (t, x, y, text, cls) => {
    const tag = makeTag(cls); tag.text(text); overlay.appendChild(tag.g);
    const half = (text.length * 35 + 70) / 2 + 20;
    tags.push({ t, x, y, half, tag });
  };
  // On narrow screens the field is small: enlarge labels so they stay readable.
  let tagK = 1;
  const measure = () => { tagK = clamp(620 / (svg.clientWidth || 620), 1, 1.9); };
  measure();
  on(window, 'resize', () => { measure(); draw(t); });
  // Label spots chosen so labels that are visible at the same time never overlap.
  const MOAT_TAG = { M1: [1800, 1730], M2: [1640, 1270], M3: [1800, 300] };
  SCENE.pamis.filter(p => p.moat).forEach(p => addTag(p.arrive, ...MOAT_TAG[p.moat], `+${POINTS.moatOccupied} moat`, 'gold'));
  addTag(SCENE.attackAt, ATTACKER.path.at(-1)[0] + 120, ATTACKER.path.at(-1)[1] + 420, `+${POINTS.pamiAttack} attack`, 'gold');
  const BALL_TAG_DY = [-150, 150, -120, -150];
  SCENE.balls.forEach((b, k) => {
    const n = k + 1, gain = ballPoints(n) - ballPoints(n - 1);
    const text = n === 1 ? `+${gain} first ball` : gain ? `+${gain} bonus: ${n} balls` : `${n} balls: +0`;
    addTag(b.at + SCENE.flight, b.to.x, b.to.y + BALL_TAG_DY[k], text, gain ? 'gold' : 'muted');
  });

  const scrub = root.querySelector('[data-scrub]');
  const playBtn = root.querySelector('[data-anim="play"]');
  const skipBtn = root.querySelector('[data-anim="skip"]');
  const timeEl = root.querySelector('[data-time]');
  const fillEl = root.querySelector('[data-fill]');
  const phaseEl = root.querySelector('[data-phase]');
  const phaseText = root.querySelector('[data-phase-text]');
  const exEl = root.querySelector('[data-example]');

  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let t = reduced ? DURATION : 0, hold = 0, playing = !reduced, onScreen = true, last = 0, loop = 0, lastEx = null;

  function draw(tt) {
    scrub.value = tt;
    timeEl.textContent = `${tt.toFixed(1)} s`;
    fillEl.style.width = `${(tt / DURATION) * 100}%`;
    const attack = tt >= ATTACK_START;
    phaseEl.classList.toggle('attack', attack);
    phaseText.textContent = attack ? 'Attack phase: what is in place at 100 s scores' : 'Before 85 s: attacks do not count';

    veil.setAttribute('opacity', (1 - clamp((tt - (ATTACK_START - 1.2)) / 1.2, 0, 1)).toFixed(3));
    const bu = (tt - ATTACK_START) / 1.6;
    banner.setAttribute('opacity', (bu < 0 || bu > 1 ? 0 : Math.sin(Math.PI * bu)).toFixed(3));

    SCENE.pamis.forEach((p, i) => {
      const pose = pamiPose(p, tt);
      moveTo(pamiNodes[i], pose.x, pose.y);
      setHeading(pamiNodes[i], pose.a);
      if (p.moat) {
        const inMoat = tt >= p.arrive;
        pamiNodes[i].classList.toggle('in-moat', inMoat);
        moatNodes.get(p.moat)?.classList.toggle('hl', inMoat);
      }
    });

    // Attacker: actuator (distinct colour) extends to touch the blue PAMI.
    const a = pamiPose(ATTACKER, tt), b = pamiPose(BLUE, tt);
    const ext = easeOut((tt - (SCENE.attackAt - 0.6)) / 0.6);
    if (ext > 0) {
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
      const reach = Math.max(0, d - 2 * HALF + 6);
      const sx = a.x + (dx / d) * (HALF - 4), sy = a.y + (dy / d) * (HALF - 4);
      actuator.setAttribute('x1', sx.toFixed(1)); actuator.setAttribute('y1', sy.toFixed(1));
      actuator.setAttribute('x2', (sx + (dx / d) * reach * ext).toFixed(1)); actuator.setAttribute('y2', (sy + (dy / d) * reach * ext).toFixed(1));
    }
    actuator.setAttribute('opacity', ext > 0 ? 1 : 0);
    pamiNodes[SCENE.pamis.indexOf(ATTACKER)].classList.toggle('attacking', tt >= SCENE.attackAt);

    let landed = 0;
    SCENE.balls.forEach((bl, k) => {
      const g = ballNodes[k], splash = splashNodes[k];
      const landAt = bl.at + SCENE.flight;
      g.style.visibility = tt < bl.at ? 'hidden' : 'visible';
      if (tt < bl.at) { splash.setAttribute('opacity', 0); return; }
      const pose = ballPose(bl, tt);
      moveTo(g, pose.x, pose.y);
      setLift(g, pose.lift, pose.scale);
      const done = tt >= landAt;
      g.classList.toggle('flying', !done);
      g.classList.toggle('ok', done);
      if (done) landed++;
      const since = tt - landAt;
      splash.setAttribute('r', (BALL_R + Math.max(0, since) * 300).toFixed(1));
      splash.setAttribute('opacity', since >= 0 && since < 0.7 ? ((1 - since / 0.7) * 0.9).toFixed(2) : 0);
    });
    const arm = armPose(tt);
    launcher.set(arm.a, arm.recoil);

    for (const { t: te, x: x0, y: y0, half, tag } of tags) {
      const x = clamp(x0, half * tagK, TABLE.w - half * tagK), y = clamp(y0, 60 * tagK, TABLE.h - 60 * tagK);
      const since = tt - te;
      const op = since < 0 ? 0 : since < 0.25 ? since / 0.25 : since < 1.9 ? 1 : since < 2.3 ? 1 - (since - 1.9) / 0.4 : 0;
      const rise = easeOut(since / 0.6) * 60;
      tag.g.setAttribute('opacity', op.toFixed(3));
      tag.g.setAttribute('transform', `translate(${x.toFixed(1)} ${(y - rise).toFixed(1)}) scale(${tagK.toFixed(3)})`);
    }

    // Score of this scripted attack if the match ended now.
    const arrived = SCENE.pamis.filter(p => p.moat && tt >= p.arrive).length;
    const ex = tt < ATTACK_START ? 0 : byAction(scoreTeam({ moats: arrived, pamiAttack: tt >= SCENE.attackAt, balls: landed })).assault;
    exEl.textContent = ex;
    if (lastEx !== null && ex !== lastEx) bump(exEl);
    lastEx = ex;
  }

  function schedule() {
    if (!loop && playing && onScreen) {
      last = performance.now();
      loop = frame(tick);
    }
  }
  function tick(now) {
    loop = 0;
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (playing) {
      if (t >= DURATION) {
        hold += dt;
        if (hold >= HOLD_S) { t = 0; hold = 0; }
      } else {
        t = Math.min(DURATION, t + dt * (t < ATTACK_START - 1.5 ? SPEED_PRE : SPEED_ATTACK));
      }
    }
    draw(t);
    schedule();
  }
  function setPlaying(p) {
    playing = p;
    playBtn.textContent = playing ? 'Pause' : 'Play';
    playBtn.setAttribute('aria-pressed', String(playing));
    if (playing && t >= DURATION) { t = 0; hold = 0; }
    schedule();
  }

  on(playBtn, 'click', () => setPlaying(!playing));
  on(skipBtn, 'click', () => { t = ATTACK_START - 0.5; hold = 0; draw(t); if (!reduced) setPlaying(true); });
  on(scrub, 'input', () => { setPlaying(false); t = +scrub.value; hold = 0; draw(t); });

  if ('IntersectionObserver' in window) {
    life.io = new IntersectionObserver(entries => {
      onScreen = entries[0].isIntersecting;
      schedule();
    }, { threshold: 0.05 });
    life.io.observe(host);
  }

  draw(t);
  setPlaying(playing);
}

// ---------- simulator ----------

function setupSimulator(root) {
  const host = root.querySelector('[data-host="sim"]');
  const { svg, layers } = drawField({ className: 'sim-field', labels: false });
  host.appendChild(svg);
  svg.setAttribute('aria-label', 'Assault simulator field. Tap to throw a ball; drag PAMIs and balls.');
  const items = layers.items;
  svg.querySelectorAll('[data-zone="moat"][data-team="yellow"]').forEach(n => n.classList.add('dim'));
  const launcher = drawLauncher(items);
  const enemyEls = new Map(ENEMY_MOATS.map(m => [m.id, svg.querySelector(`[data-zone="moat"][data-team="blue"][data-id="${m.id}"]`)]));

  const q = s => root.querySelector(s);
  const ui = {
    score: q('[data-score]'), warn: q('[data-warn]'), breakdown: q('[data-breakdown]'),
    clock: q('[data-clock]'), clockOut: q('[data-clock-out]'), moats: q('[data-moats]'),
    pips: [...root.querySelectorAll('[data-pips] span')], pamiCount: q('[data-pami-count]'),
    attack: q('[data-attack]'), ballCount: q('[data-ball-count]'), ballIn: q('[data-ball-in]'),
  };

  // Model: PAMIs and balls are tokens with a position in mm.
  const S = { clock: DURATION, attack: false, pamis: [], balls: [], seq: 1 };
  const els = new Map();   // token id -> <g>
  let drag = null;         // { item, node, pid, dx, dy, moved }
  let suppressClick = false;
  let lastScore = null, lastWarn = '', lastRows = '';
  const arm = { cur: 0, target: 0, recoil: 0, raf: 0 };

  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const nextId = prefix => `${prefix}${S.seq++}`;
  const find = id => S.pamis.find(p => p.id === id) || S.balls.find(b => b.id === id);
  const margin = item => (item.kind === 'pami' ? HALF : BALL_R);

  function aim(p, recoil = false) {
    arm.target = deg(p.x - LAUNCH.x, p.y - LAUNCH.y);
    if (recoil) arm.recoil = 1;
    if (reduced) { arm.cur = arm.target; arm.recoil = 0; launcher.set(arm.cur); return; }
    if (!arm.raf) arm.raf = frame(armStep);
  }
  function armStep() {
    arm.raf = 0;
    arm.cur = lerpAngle(arm.cur, arm.target, 0.25);
    arm.recoil = Math.max(0, arm.recoil - 0.12);
    launcher.set(arm.cur, Math.sin(arm.recoil * Math.PI) * 0.8);
    if (Math.abs(((arm.target - arm.cur + 540) % 360) - 180) > 0.2 || arm.recoil > 0) arm.raf = frame(armStep);
  }

  function placeToken(item, node) {
    moveTo(node, item.x, item.y);
    if (item.kind === 'ball') {
      node.classList.toggle('flying', !!item.flying);
      setLift(node, item.lift || 0, item.scale || 1);
    }
  }

  function syncTokens() {
    const all = [...S.pamis, ...S.balls];
    const ids = new Set(all.map(i => i.id));
    for (const [id, node] of els) if (!ids.has(id)) { node.remove(); els.delete(id); }
    for (const item of all) {
      let node = els.get(item.id);
      if (!node) {
        node = item.kind === 'pami' ? makePami(item.label, item.id) : makeBall(item.id);
        if (item.kind === 'pami') setHeading(node, 0);
        els.set(item.id, node);
        items.appendChild(node);
      }
      placeToken(item, node);
    }
  }

  function evaluate() {
    const before = S.clock < ATTACK_START;
    const pamiMoats = new Map(S.pamis.map(p => [p, ENEMY_MOATS.filter(m => pamiTouchesRect(p, m)).map(m => m.id)]));
    const occupied = new Set([...pamiMoats.values()].flat());
    const outOfStable = S.pamis.filter(p => !pamiInStable(p));
    const settled = S.balls.filter(b => !b.flying);
    const landed = settled.filter(b => ballTouchesPolygon(b.x, b.y, BALL_R, ENEMY_COURT));
    const attackOn = S.attack && S.pamis.length > 0;
    const res = scoreTeam(before ? {} : { moats: occupied.size, pamiAttack: attackOn, balls: landed.length });
    return { before, pamiMoats, occupied, outOfStable, settled, landed, attackOn, res, total: byAction(res).assault };
  }

  function warnings(ev) {
    const w = [];
    if (ev.before) {
      w.push(['warn', `The clock is before ${ATTACK_START} s: the attack phase has not started, so nothing counts.`]);
      if (ev.outOfStable.length) w.push(['no', `${ev.outOfStable.length} PAMI(s) out of the stable before ${ATTACK_START} s: they would be removed from the table.`]);
      return w;
    }
    if (S.attack && !S.pamis.length) w.push(['warn', 'A PAMI attack needs at least one yellow PAMI.']);
    const shared = ENEMY_MOATS.filter(m => [...ev.pamiMoats.values()].filter(ids => ids.includes(m.id)).length > 1);
    if (shared.length) w.push(['info', `Moat ${shared.map(m => m.id).join(', ')} holds more than one PAMI: it still scores once.`]);
    const outside = ev.settled.length - ev.landed.length;
    if (outside > 0) w.push(['info', `${outside} ball(s) outside the blue court: they score nothing.`]);
    if (ev.landed.length > POINTS.ballBonusThreshold) w.push(['info', `Balls beyond ${POINTS.ballBonusThreshold} add no points.`]);
    return w;
  }

  function refresh() {
    const ev = evaluate();
    for (const [id, node] of enemyEls) node?.classList.toggle('hl', !ev.before && ev.occupied.has(id));
    ui.pips.forEach((pip, i) => pip.classList.toggle('on', !ev.before && i < ev.occupied.size));
    ui.moats.textContent = `${ev.before ? 0 : ev.occupied.size} / ${LIMITS.moatsPerCastle}`;
    ui.pamiCount.textContent = `${S.pamis.length} (simulator shows up to ${PAMI_SHOWN_MAX})`;
    ui.ballCount.textContent = `${S.balls.length} / ${LIMITS.ballsPerTeam}`;
    ui.ballIn.textContent = `${ev.landed.length}`;
    ui.clockOut.textContent = S.clock === DURATION ? `${S.clock} s (end of match)` : `${S.clock} s${S.clock < ATTACK_START ? ' (before the attack phase)' : ' (attack phase)'}`;
    ui.clock.value = S.clock;
    ui.attack.checked = S.attack;
    S.pamis.forEach((p, i) => {
      const node = els.get(p.id);
      // One PAMI is enough for the attack points; mark the first one as the attacker.
      node?.classList.toggle('attacking', !ev.before && ev.attackOn && i === 0);
      node?.classList.toggle('in-moat', !ev.before && ev.pamiMoats.get(p).length > 0);
      node?.classList.toggle('removed', ev.before && ev.outOfStable.includes(p));
    });
    for (const b of S.balls) {
      const node = els.get(b.id);
      node?.classList.toggle('ok', ev.landed.includes(b));
      node?.classList.toggle('out', !b.flying && !ev.landed.includes(b));
    }

    if (lastScore !== null && ev.total !== lastScore) bump(ui.score);
    ui.score.textContent = ev.total;
    lastScore = ev.total;

    const rows = ev.res.breakdown.filter(r => r.action === 'assault');
    const rowsHtml = ev.before || !rows.length
      ? '<li><span>Nothing scores yet</span><span class="v">0</span></li>'
      : rows.map(r => `<li><span>${r.label}</span><span class="v">+${r.points}</span></li>`).join('');
    if (rowsHtml !== lastRows) { ui.breakdown.innerHTML = rowsHtml; lastRows = rowsHtml; }
    const warnHtml = warnings(ev).map(([cls, msg]) => `<div class="rule ${cls}"><span>${msg}</span></div>`).join('');
    if (warnHtml !== lastWarn) { ui.warn.innerHTML = warnHtml; lastWarn = warnHtml; }
  }

  function throwBall(p) {
    if (S.balls.length >= LIMITS.ballsPerTeam) {
      toast(root, `All ${LIMITS.ballsPerTeam} balls are used. Undo or clear to throw again.`);
      return;
    }
    const to = clampTo(p, BALL_R);
    const ball = { kind: 'ball', id: nextId('B'), x: LAUNCH.x, y: LAUNCH.y, lift: 0, scale: 1, flying: true };
    S.balls.push(ball);
    aim(to, true);
    syncTokens();
    refresh();
    const dist = Math.hypot(to.x - LAUNCH.x, to.y - LAUNCH.y);
    const dur = 450 + dist * 0.28;
    const t0 = performance.now();
    const step = now => {
      if (!S.balls.includes(ball)) return; // undone or cleared mid-flight
      const u = reduced ? 1 : Math.min(1, (now - t0) / dur);
      ball.x = lerp(LAUNCH.x, to.x, u);
      ball.y = lerp(LAUNCH.y, to.y, u);
      ball.lift = 4 * u * (1 - u) * dist * 0.2;
      ball.scale = 1 + 2.2 * 4 * u * (1 - u);
      if (u < 1) frame(step);
      else { ball.flying = false; ball.lift = 0; ball.scale = 1; }
      const node = els.get(ball.id);
      if (node) placeToken(ball, node);
      if (!ball.flying) refresh();
    };
    if (reduced) step(t0); else frame(step);
  }

  const pami = (s, i) => ({ kind: 'pami', id: nextId('P'), label: `A${i + 1}`, x: s.x, y: s.y });

  function reset() {
    S.attack = false;
    S.clock = DURATION;
    S.balls = [];
    S.pamis = SLOTS.slice(0, 2).map(pami);
    syncTokens();
    aim({ x: LAUNCH.x + 100, y: LAUNCH.y });
    refresh();
  }

  function loadPreset() {
    const st = PRESETS.find(p => p.id === 'assault-only').state;
    S.attack = !!st.pamiAttack;
    S.clock = DURATION;
    S.pamis = ENEMY_MOATS.slice(0, st.moats).map((m, i) => pami({ x: m.cx, y: m.cy }, i));
    S.balls = BLUE_SPOTS.slice(0, st.balls).map(p => ({ kind: 'ball', id: nextId('B'), x: p.x, y: p.y, lift: 0, scale: 1, flying: false }));
    syncTokens();
    aim(BLUE_SPOTS[st.balls - 1] || LAUNCH);
    refresh();
  }

  // Pointer handling on the SVG (delegated): tokens drag, taps on the empty field throw a ball.
  on(svg, 'pointerdown', e => {
    suppressClick = false;
    const node = e.target.closest?.('[data-token]');
    if (!node || drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const item = find(node.dataset.token);
    if (!item || item.flying) return;
    e.preventDefault();
    const p = toField(svg, e);
    drag = { item, node, pid: e.pointerId, dx: p.x - item.x, dy: p.y - item.y, moved: false };
    try { node.setPointerCapture(e.pointerId); } catch (_) { /* capture is optional */ }
    node.classList.add('dragging');
    items.appendChild(node); // bring to front
  });
  on(svg, 'pointermove', e => {
    if (!drag || e.pointerId !== drag.pid) return;
    const p = toField(svg, e);
    const q2 = clampTo({ x: p.x - drag.dx, y: p.y - drag.dy }, margin(drag.item));
    if (Math.abs(q2.x - drag.item.x) + Math.abs(q2.y - drag.item.y) > 0.5) drag.moved = true;
    drag.item.x = q2.x;
    drag.item.y = q2.y;
    placeToken(drag.item, drag.node);
    refresh();
  });
  const endDrag = e => {
    if (!drag || e.pointerId !== drag.pid) return;
    drag.node.classList.remove('dragging');
    try { drag.node.releasePointerCapture(e.pointerId); } catch (_) { /* already released */ }
    suppressClick = drag.moved;
    drag = null;
    refresh();
  };
  // touch-action is not honoured on SVG children in every browser, so stop the page from
  // panning when a touch starts on a token; touches elsewhere on the field still scroll the page.
  const stopPan = e => { if (drag || e.target.closest?.('[data-token]')) e.preventDefault(); };
  on(svg, 'touchstart', stopPan, { passive: false });
  on(svg, 'touchmove', stopPan, { passive: false });
  on(svg, 'pointerup', endDrag);
  on(svg, 'pointercancel', endDrag);
  on(svg, 'click', e => {
    if (suppressClick) { suppressClick = false; return; }
    if (e.target.closest?.('[data-token]')) return;
    throwBall(toField(svg, e));
  });
  on(svg, 'keydown', e => {
    const node = e.target.closest?.('[data-token]');
    if (!node) return;
    const item = find(node.dataset.token);
    if (!item || item.flying) return;
    const stepMm = e.shiftKey ? 100 : 20;
    const d = { ArrowLeft: [-stepMm, 0], ArrowRight: [stepMm, 0], ArrowUp: [0, -stepMm], ArrowDown: [0, stepMm] }[e.key];
    if (!d) return;
    e.preventDefault();
    const q2 = clampTo({ x: item.x + d[0], y: item.y + d[1] }, margin(item));
    item.x = q2.x;
    item.y = q2.y;
    placeToken(item, node);
    refresh();
  });

  on(ui.clock, 'input', () => { S.clock = +ui.clock.value; refresh(); });
  on(ui.attack, 'change', () => { S.attack = ui.attack.checked; refresh(); });

  const btn = name => root.querySelector(`[data-sim="${name}"]`);
  on(btn('add'), 'click', () => {
    if (S.pamis.length >= PAMI_SHOWN_MAX) {
      toast(root, `This simulator shows up to ${PAMI_SHOWN_MAX} PAMIs (a display limit, not a rule).`);
      return;
    }
    const free = SLOTS.find(s => !S.pamis.some(p => Math.hypot(p.x - s.x, p.y - s.y) < PAMI)) || SLOTS[S.pamis.length % SLOTS.length];
    S.pamis.push(pami(free, S.pamis.length));
    syncTokens();
    refresh();
  });
  on(btn('remove'), 'click', () => {
    if (!S.pamis.length) return;
    S.pamis.pop();
    syncTokens();
    refresh();
  });
  on(btn('stables'), 'click', () => {
    S.pamis.forEach((p, i) => { const s = SLOTS[i % SLOTS.length]; p.x = s.x; p.y = s.y; });
    syncTokens();
    refresh();
  });
  on(btn('undo'), 'click', () => {
    if (!S.balls.length) return;
    S.balls.pop();
    syncTokens();
    refresh();
  });
  on(btn('clear'), 'click', () => { S.balls = []; syncTokens(); refresh(); });
  on(btn('preset'), 'click', loadPreset);
  on(btn('reset'), 'click', reset);

  reset();
}
