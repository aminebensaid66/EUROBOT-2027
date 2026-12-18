// E.2 The Grail: side-view animation, rules, points and a level simulator.
import { POINTS, LIMITS, GRAIL_LEVELS, scoreTeam } from '../rules.js';
import { el } from '../field.js';

export const meta = { title: 'The Grail' };

const MAX_GRAIL = POINTS.grailInCastle + LIMITS.grailMaxLevel * POINTS.grailPerLevel;

// Side view geometry, viewBox 0 0 640 300, 0.5 px per mm (1 cm = 5 px).
const VB_W = 640;
const GROUND = 280;
const STONE_W = 160, STONE_H = 55;        // flat stone 320 x 110 mm
const STANDING_W = 55, STANDING_H = 160;  // standing stone 110 mm wide, 320 mm tall
const PED_X = 200;                        // where the Grail stands (floor, then on stones)
const ROBOT = { x: 312, w: 140, roofY: 110 }; // robot 280 mm wide, roof at 34 cm
const ROBOT_CX = ROBOT.x + ROBOT.w / 2;
const MAST_X = ROBOT.x - 6;               // vertical lift rail on the robot's front
const OUT_X = 580;                        // simulator: a Grail outside the castle
const EDGE_X = 520;                       // simulator: castle limit
const LIMIT_Y = GROUND - 30 * 5;          // 30 cm line
const HOLD = 48;                          // claw bar height above the Grail base (just over the rim)
const UP = 100;                           // carry height (Grail base), clears 3 stones and the roof

const levelY = n => GROUND - STONE_H * n;   // grail base height on n flat stones
const heightCm = y => Math.round((GROUND - y) * 0.2);
const total = n => POINTS.grailInCastle + n * POINTS.grailPerLevel;
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a, b, p) => a + (b - a) * p;
const reducedMotion = () => {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
};

const L = levelY;
const R = ROBOT.roofY;
const lv = n => `Level ${n}: ${GRAIL_LEVELS[n].label.toLowerCase()}, ${total(n)} points.`;
// Animation keyframes. Each frame eases from the previous frame's end state to its own over d ms.
// gx/gb: Grail x and base y. cx/cy: claw x and the base height it holds at. g: grip (1 closed).
// n: flat stones under the Grail. lvl: level shown (-1 while moving).
const K = (d, gx, gb, cx, cy, g, n, lvl, text) => ({ d, gx, gb, cx, cy, g, n, lvl, text });
const PARK = { cx: MAST_X + 28, cy: 196 };  // claw tucked against the robot front
const FRAMES = [
  K(1800, PED_X, L(0), PARK.cx, PARK.cy, 1, 0, 0, lv(0)),
  K(900, PED_X, L(0), PED_X, L(0), 0, 0, -1, 'The robot reaches for the Grail.'),
  K(350, PED_X, L(0), PED_X, L(0), 1, 0, -1, 'Grip.'),
  K(800, PED_X, UP, PED_X, UP, 1, 0, -1, 'The Grail is lifted.'),
  K(700, PED_X, UP, PED_X, UP, 1, 1, -1, 'A flat stone goes underneath.'),
  K(700, PED_X, L(1), PED_X, L(1), 1, 1, -1, 'Lowered onto the stone.'),
  K(350, PED_X, L(1), PED_X, L(1), 0, 1, 1, lv(1)),
  K(1300, PED_X, L(1), PED_X, L(1) - 30, 0, 1, 1, lv(1)),
  K(500, PED_X, L(1), PED_X, L(1), 1, 1, -1, 'Up again.'),
  K(700, PED_X, UP, PED_X, UP, 1, 1, -1, 'Up again.'),
  K(650, PED_X, UP, PED_X, UP, 1, 2, -1, 'A second flat stone.'),
  K(650, PED_X, L(2), PED_X, L(2), 1, 2, -1, 'A second flat stone.'),
  K(350, PED_X, L(2), PED_X, L(2), 0, 2, 2, lv(2)),
  K(1300, PED_X, L(2), PED_X, L(2) - 30, 0, 2, 2, lv(2)),
  K(500, PED_X, L(2), PED_X, L(2), 1, 2, -1, 'And again.'),
  K(600, PED_X, UP, PED_X, UP, 1, 2, -1, 'And again.'),
  K(650, PED_X, UP, PED_X, UP, 1, 3, -1, 'A third flat stone.'),
  K(600, PED_X, L(3), PED_X, L(3), 1, 3, -1, 'A third flat stone.'),
  K(350, PED_X, L(3), PED_X, L(3), 0, 3, 3, lv(3)),
  K(1300, PED_X, L(3), PED_X, L(3) - 30, 0, 3, 3, lv(3)),
  K(500, PED_X, L(3), PED_X, L(3), 1, 3, -1, 'Now onto the robot roof.'),
  K(500, PED_X, UP, PED_X, UP, 1, 3, -1, 'Now onto the robot roof.'),
  K(1000, ROBOT_CX, UP, ROBOT_CX, UP, 1, 3, -1, 'Now onto the robot roof.'),
  K(600, ROBOT_CX, R, ROBOT_CX, R, 1, 3, -1, 'Set down, then released.'),
  K(350, ROBOT_CX, R, ROBOT_CX, R, 0, 3, -1, 'Set down, then released.'),
  K(700, ROBOT_CX, R, PARK.cx, PARK.cy, 1, 3, 4, `Level 4: on the robot roof (> 30 cm), claw released, ${total(4)} points.`),
  K(2400, ROBOT_CX, R, PARK.cx, PARK.cy, 1, 3, 4, `Level 4: on the robot roof (> 30 cm), claw released, ${total(4)} points.`),
  K(800, ROBOT_CX, R, ROBOT_CX, R, 1, 3, -1, 'Reset for the next loop.'),
  K(1000, PED_X, UP, PED_X, UP, 1, 0, -1, 'Reset for the next loop.'),
  K(700, PED_X, L(0), PED_X, L(0), 1, 0, -1, 'Reset for the next loop.'),
  K(400, PED_X, L(0), PED_X, L(0), 0, 0, -1, 'Reset for the next loop.'),
];

const RULES = {
  ok: [
    `The Grail is in the castle at the end: ${POINTS.grailInCastle} points, even on the floor (level 0).`,
    `Each level adds ${POINTS.grailPerLevel} points. The level is the Grail's height at the end of the match.`,
    'Level 1: on 1 flat stone. Level 2: on 2 flat stones. Level 3: on 3 flat stones or 1 standing stone.',
    'Level 4: on the robot roof (above 30 cm), free of any actuator and any fixing.',
  ],
  no: [
    'A Grail still controlled by an actuator at the end is not counted at all.',
    'The Grail may never leave the castle court and its ramparts. If it does, it is taken off the table.',
    'Level 4 does not count with a roof at 30 cm or lower, or with an actuator or fixing still holding the Grail.',
  ],
  warn: [
    'During preparation, put the Grail in your throne room, fully inside the zone and not controlled by the robot.',
    'Moving the enemy Grail is forbidden.',
    'The Grail follows the same construction rules as a PAMI, except the minimum size: it must be bigger than a 60 mm cube.',
    'The Grail may go above the height limit only inside build zones and castle limits, and (seniors) without blocking an enemy beacon. Actuators must respect the height limit at all times.',
  ],
};

const CSS = `
.page-grail .stage { width: 100%; }
.page-grail .anim-card .stage { max-width: 780px; margin: 0 auto; }
.page-grail .anim-card, .page-grail .sim-card { padding: 14px; }
.page-grail .anim-bar { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-top: 12px; }
.page-grail .caption { margin: 0; flex: 1 1 200px; font-weight: 600; min-height: 3.1em; display: flex; align-items: center; }
.page-grail .height { color: var(--muted); font-size: .9rem; font-variant-numeric: tabular-nums; white-space: nowrap; min-width: 9ch; text-align: right; }
.page-grail .levels { list-style: none; display: flex; gap: 8px; justify-content: center; margin: 14px 0 0; padding: 0; }
.page-grail .levels li { width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; font-weight: 700; font-size: .85rem; background: var(--surface-2); color: var(--muted); transition: background .35s, color .35s, transform .35s var(--ease); }
.page-grail .levels li.on { background: var(--team-yellow); color: #1d1b16; transform: scale(1.14); }
.page-grail .hint { color: var(--muted); font-size: .92rem; margin: 0 0 12px; }
.page-grail .score-row { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; margin-bottom: 14px; }
.page-grail .score-label { color: var(--muted); font-size: .9rem; margin-bottom: 4px; }
.page-grail .sim-panel .control .seg { width: fit-content; max-width: 100%; flex-wrap: wrap; }
.page-grail .sim-panel .control .seg button { min-width: 44px; }
.page-grail .level-note { margin: 2px 0 0; font-size: .9rem; color: var(--muted); }
.page-grail .toggles { display: grid; gap: 6px; }
.page-grail .rule { font-size: .92rem; }
.page-grail [hidden] { display: none !important; }
.page-grail .btn:focus-visible, .page-grail .seg button:focus-visible, .page-grail .toggle input:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

.page-grail .side { width: 100%; height: auto; display: block; }
.page-grail .side .sky { fill: var(--surface-2); }
.page-grail .side .ground { fill: var(--line); }
.page-grail .side .ruler line { stroke: var(--muted); stroke-width: 2; }
.page-grail .side .ruler text { font: 600 14px var(--font); fill: var(--muted); text-anchor: end; }
.page-grail .side .limit { stroke: var(--accent); stroke-width: 2; stroke-dasharray: 8 6; }
.page-grail .side .limit-text { font: 700 14px var(--font); fill: var(--accent); text-anchor: end; }
.page-grail .side .edge { stroke: var(--muted); stroke-width: 2; stroke-dasharray: 4 5; }
.page-grail .side .edge-text { font: 600 13px var(--font); fill: var(--muted); text-anchor: middle; }
.page-grail .side .stone { fill: var(--stone); stroke: var(--stone-edge); stroke-width: 3; }
.page-grail .side .stone.alt { fill: color-mix(in srgb, var(--stone) 80%, #fff); }
.page-grail .side .robot-body { fill: var(--team-yellow); stroke: #4a3415; stroke-width: 3; }
.page-grail .side .robot-roof { fill: #8a6420; stroke: #4a3415; stroke-width: 2; }
.page-grail .side .robot-roof.is-lit { fill: var(--ok); }
.page-grail .side .robot-wheel { fill: #2b2924; }
.page-grail .side .mast { fill: #6e5530; }
.page-grail .side .arm { fill: #5d5a52; }
.page-grail .side .jaw { fill: #3d3a33; }
.page-grail .side .glow { transform-box: fill-box; transform-origin: center; animation: pg-grail-glow 2.6s ease-in-out infinite; }
@keyframes pg-grail-glow { 0%, 100% { opacity: .7; transform: scale(.94); } 50% { opacity: 1; transform: scale(1.08); } }
.page-grail svg.sim .claw .jaw, .page-grail svg.sim .claw .arm { fill: var(--no); }
.page-grail .side .out-text { font: 700 14px var(--font); fill: var(--no); text-anchor: middle; }
.page-grail .side .is-out .goblet { opacity: .5; }
.page-grail .side .is-out .glow { opacity: .15; animation: none; }
.page-grail svg.sim .stone { transition: opacity .45s var(--ease), transform .45s var(--ease); }
.page-grail svg.sim .robot-roof { transition: fill .4s; }
.page-grail svg.sim .goblet { transition: opacity .4s; }
.page-grail svg.sim .claw { transition: opacity .3s; }
.page-grail svg.sim .out-text { transition: opacity .3s; }
@media (prefers-reduced-motion: reduce) { .page-grail .side .glow { animation: none; } }
`;

const HTML = `
<header class="hero">
  <div class="eyebrow">Action E.2</div>
  <h1>The Grail</h1>
  <p class="lead">Your Grail starts in the throne room. Leave it in the castle and it’s already worth ${POINTS.grailInCastle}. Lift it onto stones or onto your robot and each level adds ${POINTS.grailPerLevel}, up to ${MAX_GRAIL}.</p>
</header>

<section class="section">
  <h2>Raising the Grail</h2>
  <div class="card anim-card">
    <div class="stage" data-stage></div>
    <div class="anim-bar">
      <button type="button" class="btn small" data-play>Pause</button>
      <p class="caption" aria-live="polite" data-caption></p>
      <span class="height" data-height></span>
    </div>
    <ol class="levels" aria-label="Current level">${[0, 1, 2, 3, 4].map(n => `<li data-lvl="${n}">${n}</li>`).join('')}</ol>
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
    <li>Level 4 is ${4 * POINTS.grailPerLevel} points without using a single stone. If your robot ends in the throne room anyway, putting the Grail on its roof is the best deal on this page.</li>
    <li>Not ready to lift it? Don’t touch it. A Grail left where it started still gives ${POINTS.grailInCastle}.</li>
    <li>Open the gripper before the end and check nothing on the roof still holds the Grail. A held Grail scores 0.</li>
    </ul>
  </div>
</section>

<section class="section">
  <h2>Points</h2>
  <div class="card">
    <table class="table-points">
      <thead><tr><th>Element</th><th>Points</th></tr></thead>
      <tbody>
        <tr><td>Grail in the castle</td><td>${POINTS.grailInCastle}</td></tr>
        ${GRAIL_LEVELS.slice(1).map(g => `<tr><td>Level ${g.level}: ${g.label}</td><td>${POINTS.grailPerLevel}</td></tr>`).join('')}
        <tr><td><b>Action done in full</b></td><td><b>${MAX_GRAIL}</b></td></tr>
      </tbody>
    </table>
  </div>
</section>

<section class="section">
  <h2>Simulator</h2>
  <p class="hint">Pick a level, then try the two ways to lose everything: a Grail outside the castle, or still held at the end.</p>
  <div class="split">
    <div class="card sim-card"><div class="stage" data-sim-stage></div></div>
    <div class="card sim-panel">
      <div class="score-row">
        <div class="score-big" data-score>0</div>
        <div><div class="score-label">Grail points</div><span class="pts neutral">out of ${MAX_GRAIL}</span></div>
      </div>
      <div class="control">
        <label>Grail level</label>
        <div class="seg" data-levels role="group" aria-label="Grail level">${[0, 1, 2, 3, 4].map(n => `<button type="button" data-level="${n}" aria-pressed="false">${n}</button>`).join('')}</div>
        <p class="level-note" data-level-note></p>
      </div>
      <div class="control" data-support hidden>
        <label>Level 3 support</label>
        <div class="seg" data-support-seg role="group" aria-label="Level 3 support">
          <button type="button" data-standing="0">3 flat stones</button>
          <button type="button" data-standing="1">1 standing stone</button>
        </div>
      </div>
      <div class="toggles">
        <label class="toggle"><input type="checkbox" data-in checked> Grail in the castle</label>
        <label class="toggle"><input type="checkbox" data-held> Still held by an actuator at the end</label>
      </div>
      <ul class="breakdown" data-breakdown style="margin-top:12px"></ul>
    </div>
  </div>
</section>
`;

let ctx = null;

function on(target, type, fn) {
  target.addEventListener(type, fn);
  ctx.off.push(() => target.removeEventListener(type, fn));
}

function text(x, y, str, cls) {
  const t = el('text', { x, y, class: cls });
  t.textContent = str;
  return t;
}

/** Claw: a horizontal arm from the robot's mast to two jaws around the Grail can. */
function buildClaw() {
  const arm = el('rect', { class: 'arm', x: 0, y: -3, width: 10, height: 6, rx: 3 });
  const carriage = el('rect', { class: 'jaw', x: MAST_X - 7, y: -8, width: 14, height: 16, rx: 3 });
  const jawL = el('rect', { class: 'jaw', x: -4, y: -4, width: 7, height: 28, rx: 3 });
  const jawR = el('rect', { class: 'jaw', x: -3, y: -4, width: 7, height: 28, rx: 3 });
  const g = el('g', { class: 'claw' }, [arm, carriage, jawL, jawR]);
  return { g, arm, carriage, jawL, jawR };
}

/** Place the claw: x = Grail centre, base = Grail base y it holds at, grip 0 (open) .. 1 (closed). */
function placeClaw(C, x, base, grip) {
  const y = base - HOLD;                       // arm height
  const open = 19 + (1 - grip) * 9;            // jaw distance from the centre
  const x0 = Math.min(MAST_X, x - open - 4), x1 = Math.max(MAST_X, x + open + 4);
  C.arm.setAttribute('x', x0.toFixed(2));
  C.arm.setAttribute('width', Math.max(4, x1 - x0).toFixed(2));
  C.arm.setAttribute('y', (y - 3).toFixed(2));
  C.carriage.setAttribute('y', (y - 8).toFixed(2));
  C.jawL.setAttribute('x', (x - open - 4).toFixed(2));
  C.jawR.setAttribute('x', (x + open - 3).toFixed(2));
  C.jawL.setAttribute('y', (y - 4).toFixed(2));
  C.jawR.setAttribute('y', (y - 4).toFixed(2));
}

/** Build the side-view SVG. mode: 'anim' (lift animation) or 'sim' (simulator). */
function buildSide(prefix, mode) {
  const defs = el('defs', {}, [
    el('radialGradient', { id: `${prefix}-glow` }, [
      el('stop', { offset: '0%', 'stop-color': '#ffd9a8', 'stop-opacity': '.9' }),
      el('stop', { offset: '55%', 'stop-color': '#ff8a1c', 'stop-opacity': '.32' }),
      el('stop', { offset: '100%', 'stop-color': '#ff8a1c', 'stop-opacity': '0' }),
    ]),
    // Orange soda can (Orangina style): orange body, silver rims, light label band.
    el('linearGradient', { id: `${prefix}-can`, x1: 0, y1: 0, x2: 1, y2: 0 }, [
      el('stop', { offset: '0%', 'stop-color': '#c84f00' }),
      el('stop', { offset: '30%', 'stop-color': '#ff8a1c' }),
      el('stop', { offset: '48%', 'stop-color': '#ffc27a' }),
      el('stop', { offset: '70%', 'stop-color': '#ff7a00' }),
      el('stop', { offset: '100%', 'stop-color': '#b04400' }),
    ]),
    el('linearGradient', { id: `${prefix}-alu`, x1: 0, y1: 0, x2: 1, y2: 0 }, [
      el('stop', { offset: '0%', 'stop-color': '#8c939c' }),
      el('stop', { offset: '45%', 'stop-color': '#f4f6f8' }),
      el('stop', { offset: '100%', 'stop-color': '#7d848d' }),
    ]),
  ]);
  const top = 30;
  const sky = el('rect', { class: 'sky', x: 0, y: top, width: VB_W, height: 300 - top, rx: 14 });
  const ground = el('rect', { class: 'ground', x: 0, y: GROUND, width: VB_W, height: 20 });

  const ruler = el('g', { class: 'ruler' });
  ruler.append(el('line', { x1: 50, y1: GROUND, x2: 50, y2: GROUND - 200 }));
  for (let cm = 0; cm <= 40; cm += 10) {
    const y = GROUND - cm * 5;
    ruler.append(el('line', { x1: 44, y1: y, x2: 50, y2: y }));
    ruler.append(text(40, y + 5, `${cm} cm`));
  }
  const limit = el('line', { class: 'limit', x1: 52, y1: LIMIT_Y, x2: VB_W - 8, y2: LIMIT_Y });
  const limitText = text(VB_W - 10, LIMIT_Y - 7, 'Level 4: roof > 30 cm', 'limit-text');

  const flat = [0, 1, 2].map(k => el('rect', { class: `stone${k % 2 ? ' alt' : ''}`, x: PED_X - STONE_W / 2, y: levelY(k + 1), width: STONE_W, height: STONE_H, rx: 4 }));
  const standing = el('rect', { class: 'stone alt', x: PED_X - STANDING_W / 2, y: GROUND - STANDING_H, width: STANDING_W, height: STANDING_H, rx: 4, opacity: 0 });

  const roofPlate = el('rect', { class: 'robot-roof', x: ROBOT.x - 4, y: ROBOT.roofY, width: ROBOT.w + 8, height: 10, rx: 4 });
  const robot = el('g', { class: 'robot' }, [
    el('rect', { class: 'mast', x: MAST_X - 3, y: 44, width: 6, height: GROUND - 58, rx: 3 }),
    el('rect', { class: 'robot-body', x: ROBOT.x, y: ROBOT.roofY + 10, width: ROBOT.w, height: GROUND - ROBOT.roofY - 24, rx: 10 }),
    roofPlate,
    el('circle', { class: 'robot-wheel', cx: ROBOT.x + 26, cy: GROUND - 14, r: 14 }),
    el('circle', { class: 'robot-wheel', cx: ROBOT.x + ROBOT.w - 26, cy: GROUND - 14, r: 14 }),
  ]);

  const grail = el('g', { class: 'grail' }, [
    el('circle', { class: 'glow', cx: 0, cy: -22, r: 42, fill: `url(#${prefix}-glow)` }),
    // can body 30 x 46, base at y = 0
    el('path', { class: 'goblet', d: 'M-13,-46 H13 L15,-42 V-4 L13,0 H-13 L-15,-4 V-42 Z', fill: `url(#${prefix}-can)` }),
    el('rect', { class: 'goblet', x: -13, y: -48, width: 26, height: 4, rx: 2, fill: `url(#${prefix}-alu)` }),
    el('rect', { class: 'goblet', x: -13, y: -2, width: 26, height: 3, rx: 1.5, fill: `url(#${prefix}-alu)` }),
    el('rect', { class: 'goblet', x: -3, y: -50.5, width: 9, height: 3, rx: 1.5, fill: '#c9ced4' }),
    el('rect', { class: 'goblet', x: -15, y: -31, width: 30, height: 14, fill: '#fff4e6', opacity: '.92' }),
    el('circle', { class: 'goblet', cx: 0, cy: -24, r: 5.5, fill: '#ff8a1c', stroke: '#ffd08a', 'stroke-width': 1.4 }),
    el('path', { class: 'goblet', d: 'M0,-29.5 V-18.5 M-4.8,-26.8 L4.8,-21.2 M-4.8,-21.2 L4.8,-26.8', stroke: '#ffd08a', 'stroke-width': 0.9 }),
    el('circle', { class: 'goblet', cx: -8, cy: -38, r: 1.6, fill: '#ffe2bf', opacity: '.8' }),
    el('circle', { class: 'goblet', cx: -5, cy: -34.5, r: 1.1, fill: '#ffe2bf', opacity: '.7' }),
    el('circle', { class: 'goblet', cx: 8, cy: -11, r: 1.4, fill: '#ffe2bf', opacity: '.7' }),
    el('circle', { class: 'goblet', cx: 5.5, cy: -8, r: 1, fill: '#ffe2bf', opacity: '.6' }),
  ]);
  const claw = buildClaw();

  const kids = [defs, sky, ground, ruler, limit, limitText];
  let outText = null;
  if (mode === 'sim') {
    kids.push(el('line', { class: 'edge', x1: EDGE_X, y1: 150, x2: EDGE_X, y2: GROUND }));
    kids.push(text(EDGE_X, 144, 'castle limit', 'edge-text'));
    outText = text(OUT_X, GROUND - 58, 'removed', 'out-text');
    kids.push(outText);
  }
  kids.push(...flat, standing, robot, grail, claw.g);

  const svg = el('svg', {
    viewBox: `-14 ${top} ${VB_W + 14} ${300 - top}`, class: `side ${mode}`, role: 'img',
    'aria-label': mode === 'anim'
      ? 'Side view: a robot lifts the Grail and places it level by level, up to its own roof'
      : 'Side view of the castle with the Grail at the chosen level',
  });
  svg.append(...kids);
  return { svg, grail, claw, flat, standing, roofPlate, outText };
}

// ---------- Animation ----------

function locate(t) {
  let acc = 0;
  for (let i = 0; i < FRAMES.length; i++) {
    const d = FRAMES[i].d;
    if (t < acc + d) return { i, p: ease((t - acc) / d) };
    acc += d;
  }
  return { i: FRAMES.length - 1, p: 1 };
}

// Stone k slides in from the left when the count grows, fades out when it shrinks.
function stoneFx(k, from, to, p) {
  const lo = Math.min(from, to), hi = Math.max(from, to);
  if (k < lo) return [1, 0];
  if (k >= hi) return [0, 0];
  if (to > from) return [Math.min(1, p * 2), (1 - p) * -170];
  return [1 - p, 0];
}

function drawAnim() {
  const A = ctx.anim;
  const { i, p } = locate(A.t);
  const cur = FRAMES[i];
  const prev = FRAMES[(i - 1 + FRAMES.length) % FRAMES.length];
  const gx = lerp(prev.gx, cur.gx, p);
  const gb = lerp(prev.gb, cur.gb, p);

  A.grail.setAttribute('transform', `translate(${gx.toFixed(2)} ${gb.toFixed(2)})`);
  placeClaw(A.claw, lerp(prev.cx, cur.cx, p), lerp(prev.cy, cur.cy, p), lerp(prev.g, cur.g, p));

  A.flat.forEach((r, k) => {
    const [op, dx] = stoneFx(k, prev.n, cur.n, p);
    r.setAttribute('opacity', op.toFixed(3));
    r.setAttribute('transform', dx ? `translate(${dx.toFixed(1)} 0)` : '');
  });
  const onRoof = cur.lvl === 4;
  A.roofPlate.classList.toggle('is-lit', onRoof);

  if (cur.lvl !== A.lvl) {
    A.lvl = cur.lvl;
    A.pips.forEach((li, k) => li.classList.toggle('on', k === cur.lvl));
  }
  if (cur.text !== A.text) { A.text = cur.text; A.caption.textContent = cur.text; }
  const h = `Height ${heightCm(gb)} cm`;
  if (h !== A.h) { A.h = h; A.height.textContent = h; }
}

function tickAnim(ts) {
  const A = ctx.anim;
  A.raf = 0;
  const dt = A.last == null ? 0 : Math.min(ts - A.last, 64);
  A.last = ts;
  A.t = (A.t + dt) % A.total;
  drawAnim();
  if (A.playing && A.visible) A.raf = requestAnimationFrame(tickAnim);
}

function syncAnim() {
  const A = ctx.anim;
  A.last = null;
  A.btn.textContent = A.playing ? 'Pause' : 'Play';
  A.btn.setAttribute('aria-pressed', String(A.playing));
  if (A.playing && A.visible) { if (!A.raf) A.raf = requestAnimationFrame(tickAnim); }
  else if (A.raf) { cancelAnimationFrame(A.raf); A.raf = 0; }
}

function setupAnim(root) {
  const side = buildSide('ga', 'anim');
  root.querySelector('[data-stage]').append(side.svg);
  const btn = root.querySelector('[data-play]');
  const playing = !reducedMotion();
  const keyIdx = FRAMES.findIndex(f => f.lvl === 4);
  const endKey = FRAMES.slice(0, keyIdx + 2).reduce((s, f) => s + f.d, 0);
  ctx.anim = {
    ...side,
    btn,
    caption: root.querySelector('[data-caption]'),
    height: root.querySelector('[data-height]'),
    pips: [...root.querySelector('.levels').children],
    total: FRAMES.reduce((s, f) => s + f.d, 0),
    t: playing ? 0 : endKey - 1,   // reduced motion: start on the finished level 4 frame
    raf: 0, last: null, playing, visible: true, lvl: undefined, text: '', h: '',
  };
  on(btn, 'click', () => { ctx.anim.playing = !ctx.anim.playing; syncAnim(); });
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(([e]) => { if (!ctx) return; ctx.anim.visible = e.isIntersecting; syncAnim(); });
    io.observe(side.svg);
    ctx.off.push(() => io.disconnect());
  }
  drawAnim();
  syncAnim();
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

/** Glide the simulator Grail (and the claw holding it) to (gx, gb). */
function moveGrail(gx, gb) {
  const S = ctx.sim;
  cancelAnimationFrame(S.raf);
  const from = { ...S.pos };
  const t0 = performance.now();
  const dur = reducedMotion() || S.pos.first ? 0 : 600;
  const step = now => {
    const p = dur ? Math.min(1, (now - t0) / dur) : 1;
    const e = ease(p);
    const x = lerp(from.x, gx, e), y = lerp(from.y, gb, e);
    S.pos = { x, y };
    S.grail.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
    placeClaw(S.claw, x, y, 1);
    S.raf = p < 1 ? requestAnimationFrame(step) : 0;
  };
  if (dur) S.raf = requestAnimationFrame(step); else step(t0);
}

function paintSim() {
  const S = ctx.sim;
  const lvl = S.level;
  const counted = S.inCastle && !S.held;
  const res = scoreTeam({ grailInCastle: counted, grailLevel: lvl });

  // Grail position
  let gx = OUT_X, gb = GROUND;
  const standingMode = lvl === 3 && S.standingMode;
  if (S.inCastle) {
    if (lvl === 4) { gx = ROBOT_CX; gb = ROBOT.roofY; }
    else if (standingMode) { gx = PED_X; gb = GROUND - STANDING_H; }
    else { gx = PED_X; gb = levelY(lvl); }
  }
  moveGrail(gx, gb);
  S.grail.classList.toggle('is-out', !S.inCastle);
  S.outText.style.opacity = S.inCastle ? '0' : '1';
  S.claw.g.style.opacity = S.held ? '1' : '0';

  // Stones under the Grail (they stay in the castle when the Grail leaves it)
  const flatN = lvl >= 1 && lvl <= 3 && !standingMode ? lvl : 0;
  S.flat.forEach((r, k) => {
    r.style.opacity = k < flatN ? '1' : '0';
    r.style.transform = k < flatN ? '' : 'translate(-40px, 0)';
  });
  S.standing.style.opacity = standingMode ? '1' : '0';
  S.roofPlate.classList.toggle('is-lit', counted && lvl === 4);

  // Controls
  S.levelBtns.forEach(b => {
    const on = Number(b.dataset.level) === lvl;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  });
  S.standBtns.forEach(b => {
    const on = (b.dataset.standing === '1') === S.standingMode;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  });
  S.supportCtrl.hidden = lvl !== 3;
  const g = GRAIL_LEVELS[lvl];
  S.note.textContent = !S.inCastle
    ? 'Outside the castle: the Grail is taken off the table and scores 0.'
    : S.held
      ? 'Still held by an actuator at the end: the Grail is not counted.'
      : `${g.label}. Support: ${g.support}.`;

  // Score and breakdown (labels from the rules, values from scoreTeam)
  const rows = [];
  if (!S.inCastle) rows.push(['Grail outside the castle', 0]);
  else if (S.held) rows.push(['Grail still held by an actuator', 0]);
  else {
    rows.push(['Grail in the castle', POINTS.grailInCastle]);
    if (lvl === 0) rows.push(['Level 0: on the floor', 0]);
    for (let k = 1; k <= lvl; k++) rows.push([`Level ${k}`, POINTS.grailPerLevel]);
  }
  setScore(S.score, res.total);
  S.breakdown.innerHTML = rows.map(([label, v]) => `<li><span>${label}</span><span class="v">${v > 0 ? '+' + v : v}</span></li>`).join('')
    + `<li><span><b>Total</b></span><span class="v">${res.total}</span></li>`;
}

function setupSim(root) {
  const side = buildSide('gs', 'sim');
  root.querySelector('[data-sim-stage]').append(side.svg);
  ctx.sim = {
    ...side,
    level: 0, inCastle: true, held: false, standingMode: false, raf: 0, pos: { x: PED_X, y: GROUND, first: true },
    levelBtns: [...root.querySelectorAll('[data-level]')],
    standBtns: [...root.querySelectorAll('[data-standing]')],
    supportCtrl: root.querySelector('[data-support]'),
    note: root.querySelector('[data-level-note]'),
    score: root.querySelector('[data-score]'),
    breakdown: root.querySelector('[data-breakdown]'),
  };
  const S = ctx.sim;
  on(root.querySelector('[data-levels]'), 'click', e => {
    const b = e.target.closest('[data-level]');
    if (!b) return;
    S.level = Number(b.dataset.level);
    paintSim();
  });
  on(root.querySelector('[data-support-seg]'), 'click', e => {
    const b = e.target.closest('[data-standing]');
    if (!b) return;
    S.standingMode = b.dataset.standing === '1';
    paintSim();
  });
  on(root.querySelector('[data-in]'), 'change', e => { S.inCastle = e.target.checked; paintSim(); });
  on(root.querySelector('[data-held]'), 'change', e => { S.held = e.target.checked; paintSim(); });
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
  if (ctx.sim) cancelAnimationFrame(ctx.sim.raf);
  for (const off of ctx.off) off();
  ctx = null;
}
