// Build Camelot (action E.1): explainer animation, rules, points table and a castle simulator.
// Every number comes from rules.js and field.js. Listeners, timers and animation frames are
// tracked and removed by destroy().
import { CASTLES, rotRect, el, STONE } from '../field.js';
import { POINTS, LIMITS, STONES_PER, scoreTeam, stonesUsed } from '../rules.js';

export const meta = { title: 'Build Camelot' };

const Z = CASTLES.yellow;
const WALL_IDS = Z.walls.map(w => w.id);
const TOWER_IDS = Z.towers.map(t => t.id);
const GATE_SPOT = Z.walls.find(w => w.gateSpot).id;
const CASTLE_CENTRE = { x: 430, y: 1000 }; // used to push zone labels outwards
const WALL_STATE_NAMES = ['empty', '1 flat stone', '2 flat stones', 'wall (3 flat stones)', 'gate (2 standing + 1 flat)'];

// Maximum for one castle: 4 towers + 4 walls + 1 gate (the gate takes the fifth wall zone).
const MAX_CASTLE = { towers: LIMITS.towerZones, walls: LIMITS.wallZones - 1, gate: true, looseStones: 0 };
const MAX_RESULT = scoreTeam(MAX_CASTLE);
const MAX_STONES = stonesUsed(MAX_CASTLE);

const WALL_PTS = POINTS.wall + STONES_PER.wall * POINTS.stoneInBuildZone;
const TOWER_PTS = POINTS.tower + STONES_PER.tower * POINTS.stoneInBuildZone;
const GATE_PTS = POINTS.gate + STONES_PER.gate * POINTS.stoneInBuildZone;

const CSS = `
.page-castle .anim-card { padding: 14px 14px 12px; }
.page-castle .anim { display: block; width: 100%; max-width: 780px; height: auto; margin: 0 auto; }
.page-castle .a-pad { fill: color-mix(in srgb, var(--muted) 30%, transparent); }
.page-castle .a-pad-name { font: 500 15px var(--font); fill: var(--muted); text-anchor: middle; }
.page-castle .a-sky { fill: var(--surface-2); opacity: .55; }
.page-castle .a-ground { fill: var(--surface-2); }
.page-castle .a-line { stroke: var(--line); stroke-width: 3; }
.page-castle .a-stone { fill: var(--stone); stroke: var(--stone-edge); stroke-width: 2.5; }
.page-castle .a-stone-up { fill: color-mix(in srgb, var(--stone) 82%, #fff); }
.page-castle .a-plus { font: 700 27px var(--font); fill: var(--accent); text-anchor: middle; }
.page-castle .a-name { font: 700 17px var(--font); fill: var(--muted); text-anchor: middle; letter-spacing: .08em; }
.page-castle .anim-bar { display: flex; gap: 12px; align-items: center; justify-content: space-between; flex-wrap: wrap; margin-top: 12px; }
.page-castle .chips { display: flex; flex-wrap: wrap; gap: 8px; }
.page-castle .chip { font-size: .86rem; background: var(--surface-2); padding: 4px 11px; border-radius: 999px; font-weight: 500; }
.page-castle .chip b { color: var(--accent); }

.page-castle .hint { color: var(--muted); font-size: .95rem; max-width: 72ch; }
.page-castle .sim-field { max-width: 440px; width: 100%; margin: 0 auto; }
.page-castle #cs-sim-host svg { display: block; width: 100%; height: auto; touch-action: manipulation; }
.page-castle [data-zone] { cursor: pointer; outline: none; transition: filter .2s; }
.page-castle [data-zone]:hover,
.page-castle [data-zone]:focus-visible { filter: brightness(1.18) drop-shadow(0 0 10px rgba(255,255,255,.75)); }
.page-castle [data-zone].empty { fill-opacity: .22; stroke-dasharray: 16 12; }
.page-castle [data-zone].partial { fill-opacity: .8; }
.page-castle [data-zone].done { fill-opacity: 1; stroke: var(--accent); stroke-width: 10; }
.page-castle [data-zone].warn { fill-opacity: 1; stroke: var(--warn); stroke-width: 12; }
.page-castle [data-zone].f-tower.done { stroke-width: 10; }

.page-castle .stone-flat { fill: var(--stone); stroke: var(--stone-edge); stroke-width: 6; }
.page-castle .stone-stand { fill: color-mix(in srgb, var(--stone) 78%, #fff); stroke: var(--stone-edge); stroke-width: 6; }
.page-castle .stone-cap { fill: rgba(60, 35, 10, .22); }
.page-castle .gate-lintel { fill-opacity: .5; stroke-dasharray: 18 10; }
.page-castle .unscored .stone-flat,
.page-castle .unscored .stone-stand { stroke: var(--warn); stroke-width: 12; }
.page-castle .stone-count { font: 700 46px var(--font); fill: #3d2a12; text-anchor: middle; paint-order: stroke; stroke: rgba(255,255,255,.7); stroke-width: 9px; }
.page-castle .stone-count.warn-text { fill: #6b4a00; }

.page-castle .score-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; }
.page-castle .label { color: var(--muted); font-size: .8rem; text-transform: uppercase; letter-spacing: .08em; font-weight: 600; }
.page-castle .score-big { font-size: clamp(2.6rem, 6vw, 3.4rem); }
.page-castle .used { margin: 14px 0 6px; color: var(--muted); font-size: .95rem; }
.page-castle .used b { color: var(--text); font-variant-numeric: tabular-nums; }
.page-castle .meter { height: 8px; border-radius: 99px; background: var(--surface-2); overflow: hidden; margin-bottom: 16px; }
.page-castle .meter span { display: block; height: 100%; width: 0; border-radius: inherit; background: var(--accent-2); transition: width .45s var(--ease); }
.page-castle .sim-panel .btn-row { margin-bottom: 14px; }
.page-castle .sim-panel .breakdown { margin-top: 4px; }
.page-castle .sim-panel .rule { margin: 10px 0 0; }
.page-castle .table-wrap { overflow-x: auto; }
.page-castle .table-points td:last-child { white-space: nowrap; }
.page-castle .sim-border { fill: var(--neutral); }
.page-castle .sim-edge { font: 600 34px var(--font); fill: #3d3a33; text-anchor: middle; }
`;

function template() {
  return `
<style>${CSS}</style>

<div class="hero">
  <span class="eyebrow">Action E.1</span>
  <h1>Build Camelot</h1>
  <p class="lead">Take stones from the quarries and stack them on your ramparts. Every stone in a build zone is worth ${POINTS.stoneInBuildZone} point, and each finished wall, tower or gate adds a bonus. A complete castle is ${MAX_STONES} stones and ${MAX_RESULT.total} points.</p>
</div>

<section class="section">
  <h2>Watch it build</h2>
  <div class="card anim-card">
    <div id="cs-anim-host"></div>
    <div class="anim-bar">
      <div class="chips">
        <span class="chip">Wall <b>+${WALL_PTS}</b> = ${POINTS.wall} + ${STONES_PER.wall} stones</span>
        <span class="chip">Tower <b>+${TOWER_PTS}</b> = ${POINTS.tower} + ${STONES_PER.tower} stone</span>
        <span class="chip">Gate <b>+${GATE_PTS}</b> = ${POINTS.gate} + ${STONES_PER.gate} stones</span>
      </div>
      <button class="btn small" id="cs-play" type="button" aria-pressed="true">Pause</button>
    </div>
  </div>
</section>

<section class="section">
  <h2>The rules</h2>
  <div class="grid grid-3">
    <div class="card">
      <h3>✓ Counts</h3>
      <div class="rule ok">A stone counts if any part of its vertical projection is in the zone, or if it sits on a stone already valid for that zone.</div>
      <div class="rule ok">Wall: 3 flat stones stacked in a wall zone, +${POINTS.wall}.</div>
      <div class="rule ok">Tower: 1 standing stone in a tower zone, +${POINTS.tower}.</div>
      <div class="rule ok">Gate: 2 standing stones with 1 flat stone on top, in a wall zone, +${POINTS.gate}.</div>
      <div class="rule ok">Each stone in a build zone scores +${POINTS.stoneInBuildZone}, whether or not it is part of a complete construction.</div>
      <div class="rule ok">Stones may stick out above the height limit, but only inside the build zones and the castle limits.</div>
    </div>
    <div class="card">
      <h3>✕ Does not count</h3>
      <div class="rule no">Stones still controlled by a robot at the end of the match.</div>
      <div class="rule no">A stone cannot count for two constructions at the same time.</div>
      <div class="rule no">A tower outside a circular tower zone, or a wall or gate outside a rectangular wall zone, is not that construction.</div>
      <div class="rule no">Stones in the court but outside the build zones earn nothing (only stones in a build zone score). You may store up to ${LIMITS.courtStorageMax} stones in the court during the match.</div>
    </div>
    <div class="card">
      <h3>! Watch out</h3>
      <div class="rule warn">Only ONE gate per castle. A second gate is not scored as a gate, but its stones still score +${POINTS.stoneInBuildZone} each.</div>
      <div class="rule warn">Each zone counts only one construction of its type. Extra constructions earn only their +${POINTS.stoneInBuildZone} per stone.</div>
      <div class="rule warn">Your actuators must respect the height limit at all times, even while stacking.</div>
      <div class="rule warn">You may take stones from the enemy castle only once every quarry is empty, and without destroying their castle. Otherwise: non fair-play penalty of at least ${POINTS.fairPlayPenaltyMin} points.</div>
    </div>
  </div>
</section>

<section class="section">
  <h2>Our advice</h2>
  <div class="card advice">
    <ul>
    <li>Count points per stone. The gate gives ${POINTS.gate + 3} for 3 stones, a tower ${POINTS.tower + 1} for 1, a wall only ${POINTS.wall + 3} for 3. Towers and the gate pay best; walls come last.</li>
    <li>There are ${LIMITS.stonesTotal} stones for both teams and a full castle needs ${MAX_STONES}. Both teams can’t finish, so plan which quarries you take first.</li>
    <li>Standing a 320 mm box on its end is the hard move for towers and the gate. Build and test that mechanism first.</li>
    </ul>
  </div>
</section>

<section class="section">
  <h2>Points</h2>
  <div class="card table-wrap">
    <table class="table-points">
      <thead><tr><th>Element</th><th>Points</th></tr></thead>
      <tbody>
        <tr><td>Each stone in a build zone</td><td>+${POINTS.stoneInBuildZone}</td></tr>
        <tr><td>Wall (3 flat stones)</td><td>+${POINTS.wall}</td></tr>
        <tr><td>Tower (1 standing stone)</td><td>+${POINTS.tower}</td></tr>
        <tr><td>Gate (2 standing + 1 flat, one per castle)</td><td>+${POINTS.gate}</td></tr>
        <tr><td>Non fair-play stealing (penalty, at least)</td><td>−${POINTS.fairPlayPenaltyMin}</td></tr>
        <tr><td><b>Full castle: ${MAX_CASTLE.towers} towers, ${MAX_CASTLE.walls} walls, 1 gate (${MAX_STONES} stones)</b></td><td>${MAX_RESULT.total}</td></tr>
      </tbody>
    </table>
  </div>
</section>

<section class="section">
  <h2>Build your castle</h2>
  <p class="hint">Click a wall zone to add stones (1 flat, 2 flat, wall, gate, then empty again). Click a tower zone to place or remove a tower.</p>
  <div class="split">
    <div class="field-wrap sim-field"><div id="cs-sim-host"></div></div>
    <div class="card sim-panel">
      <div class="score-head">
        <div>
          <div class="label">Castle score</div>
          <div id="cs-score" class="score-big" aria-live="polite">0</div>
        </div>
      </div>
      <p class="used">Stones used: <b id="cs-used">0</b> / ${LIMITS.stonesTotal} <span>(a full castle uses ${MAX_STONES})</span></p>
      <div class="meter" aria-hidden="true"><span id="cs-meter"></span></div>
      <div class="btn-row">
        <button class="btn" id="cs-reset" type="button">Reset</button>
        <button class="btn primary" id="cs-max" type="button">Build a full castle (${MAX_RESULT.total})</button>
      </div>
      <ul class="breakdown" id="cs-breakdown"></ul>
      <div id="cs-warn"></div>
    </div>
  </div>
</section>
`;
}

// ---------- shared listener and timer bookkeeping ----------
let teardown = [];
let animRaf = 0;
let tweenRaf = 0;

function listen(target, type, fn) {
  target.addEventListener(type, fn);
  teardown.push(() => target.removeEventListener(type, fn));
}

export function destroy() {
  cancelAnimationFrame(animRaf);
  cancelAnimationFrame(tweenRaf);
  animRaf = 0;
  tweenRaf = 0;
  for (const off of teardown) off();
  teardown = [];
}

export function render(root) {
  destroy();
  root.classList.add('page-castle');
  root.innerHTML = template();
  const reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  buildAnimation(root.querySelector('#cs-anim-host'), root.querySelector('#cs-play'), reduced);
  buildSimulator(root);
}

// ---------- helpers ----------
const clamp01 = v => Math.min(1, Math.max(0, v));
const prog = (t, start, dur) => clamp01((t - start) / dur);
const easeOutCubic = t => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function txt(x, y, content, cls) {
  const node = el('text', { x, y, class: cls });
  node.textContent = content;
  return node;
}

// ---------- explainer animation ----------
// Side view, scaled from mm by U. A wall (3 flat stones are lowered onto each other), a tower
// (one stone tips upright) and a gate (two pillars, then the lintel), each with a "+N" label.
// Grey pads under each build show the zone footprint (wall zone 400 mm, tower zone 200 mm).
function buildAnimation(host, playBtn, reduced) {
  const U = 0.3;
  const L = STONE.l * U;   // stone length in side view (96)
  const T = STONE.w * U;   // stone thickness in side view (33)
  const GY = 236;          // ground line
  const LOOP = 11;         // seconds
  const FADE_AT = 10.2;
  const DROP = 70;         // px each stone is lowered from
  const S = { wall: 118, tower: 300, gate: 482 };
  const VB_Y = 52;

  const svg = el('svg', {
    viewBox: `0 ${VB_Y} 600 ${290 - VB_Y}`, class: 'anim', role: 'img',
    'aria-label': `Animation: a wall of 3 flat stones (+${WALL_PTS}), a tower of 1 standing stone (+${TOWER_PTS}) and a gate of 2 standing stones with a lintel (+${GATE_PTS}) are built in turn.`,
  });
  svg.appendChild(el('rect', { x: 6, y: VB_Y + 4, width: 588, height: 280 - VB_Y, rx: 16, class: 'a-sky' }));
  svg.appendChild(el('rect', { x: 6, y: GY, width: 588, height: 48, class: 'a-ground' }));
  svg.appendChild(el('line', { x1: 6, y1: GY, x2: 594, y2: GY, class: 'a-line' }));
  // zone footprints on the ground
  const pad = (cx, wmm, name) => {
    const w = wmm * U;
    svg.appendChild(el('rect', { x: cx - w / 2, y: GY, width: w, height: 7, rx: 2, class: 'a-pad' }));
    svg.appendChild(txt(cx, GY + 24, name, 'a-pad-name'));
  };
  pad(S.wall, 400, 'wall zone');
  pad(S.tower, 200, 'tower zone');
  pad(S.gate, 400, 'wall zone');

  const scenes = el('g');
  svg.appendChild(scenes);

  // Wall
  const wallStones = [0, 1, 2].map(i => el('rect', {
    x: S.wall - L / 2, y: GY - T * (i + 1), width: L, height: T, rx: 4,
    class: i % 2 ? 'a-stone a-stone-up' : 'a-stone',
  }));
  const wallLabel = txt(S.wall, GY - 3 * T - 16, `+${WALL_PTS}`, 'a-plus');

  // Tower: pivots on its bottom-right corner, from lying flat to standing upright
  const towerG = el('g', {}, [el('rect', { x: -T, y: -L, width: T, height: L, rx: 4, class: 'a-stone a-stone-up' })]);
  const towerLabel = txt(S.tower, GY - L - 16, `+${TOWER_PTS}`, 'a-plus');

  // Gate: two standing pillars, then the flat lintel
  const gx = S.gate - L / 2;
  const pillarL = el('rect', { x: gx, y: GY - L, width: T, height: L, rx: 4, class: 'a-stone' });
  const pillarR = el('rect', { x: gx + L - T, y: GY - L, width: T, height: L, rx: 4, class: 'a-stone' });
  const lintel = el('rect', { x: gx, y: GY - L - T, width: L, height: T, rx: 4, class: 'a-stone a-stone-up' });
  const gateLabel = txt(S.gate, GY - L - T - 16, `+${GATE_PTS}`, 'a-plus');

  scenes.append(...wallStones, wallLabel, towerG, towerLabel, pillarL, pillarR, lintel, gateLabel);
  svg.appendChild(txt(S.wall, GY + 44, 'WALL', 'a-name'));
  svg.appendChild(txt(S.tower, GY + 44, 'TOWER', 'a-name'));
  svg.appendChild(txt(S.gate, GY + 44, 'GATE', 'a-name'));
  host.appendChild(svg);

  // Lowered smoothly into place.
  const drop = (node, p) => {
    const e = easeOutCubic(p);
    node.setAttribute('transform', `translate(0 ${((1 - e) * -DROP).toFixed(2)})`);
    node.setAttribute('opacity', Math.min(1, p * 4).toFixed(3));
  };
  // "+N" pops in, then stays until the whole scene fades.
  const labelAt = (node, base, start, t) => {
    const p = prog(t, start, 0.5);
    node.setAttribute('y', (base + 8 * (1 - easeOutCubic(p))).toFixed(2));
    node.setAttribute('opacity', p.toFixed(3));
  };

  function draw(t) {
    wallStones.forEach((node, i) => drop(node, prog(t, 0.3 + i * 0.6, 0.6)));
    labelAt(wallLabel, GY - 3 * T - 16, 2.0, t);

    const tipP = prog(t, 3.3, 1.1);
    const e = easeInOutCubic(tipP);
    const angle = 90 * (1 - e);
    const px = (S.tower - L / 2) * (1 - e) + (S.tower + T / 2) * e;
    towerG.setAttribute('transform', `translate(${px.toFixed(2)} ${GY}) rotate(${angle.toFixed(2)})`);
    towerG.setAttribute('opacity', easeOutCubic(prog(t, 2.8, 0.4)).toFixed(3));
    labelAt(towerLabel, GY - L - 16, 4.5, t);

    drop(pillarL, prog(t, 5.3, 0.6));
    drop(pillarR, prog(t, 5.9, 0.6));
    drop(lintel, prog(t, 6.6, 0.65));
    labelAt(gateLabel, GY - L - T - 16, 7.4, t);

    scenes.setAttribute('opacity', (1 - easeInOutCubic(prog(t, FADE_AT, LOOP - FADE_AT))).toFixed(3));
  }

  let t = reduced ? 9 : 0;   // reduced motion starts paused on the finished build
  let playing = !reduced;
  let visible = true;
  let last = 0;

  function tick(now) {
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    t += dt;
    if (t >= LOOP) t -= LOOP;
    draw(t);
    animRaf = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(animRaf);
    animRaf = 0;
    last = 0;
    draw(t);
    if (playing && visible) animRaf = requestAnimationFrame(tick);
    playBtn.textContent = playing ? 'Pause' : 'Play';
    playBtn.setAttribute('aria-pressed', String(playing));
  }

  listen(playBtn, 'click', () => { playing = !playing; sync(); });

  // Only animate while the figure is on screen.
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    io.observe(svg);
    teardown.push(() => io.disconnect());
  }
  sync();
}

// ---------- simulator ----------
const frameRot = z => (z.rot || 0) + (z.w >= z.h ? 0 : 90); // long axis of the zone becomes local x

function buildSimulator(root) {
  const host = root.querySelector('#cs-sim-host');
  const state = {
    walls: Object.fromEntries(WALL_IDS.map(id => [id, 0])),   // 0 empty, 1-2 flat, 3 wall, 4 gate
    towers: Object.fromEntries(TOWER_IDS.map(id => [id, 0])), // 0 empty, 1 tower
  };

  const zonesG = el('g', { class: 'sim-zones' });
  const itemsG = el('g', { class: 'sim-items', 'pointer-events': 'none' });
  const idsG = el('g', { class: 'sim-ids', 'pointer-events': 'none' });
  const zoneEls = new Map();

  const addZone = (node, type, z) => {
    node.setAttribute('data-zone', type);
    node.setAttribute('data-id', z.id);
    node.setAttribute('tabindex', '0');
    node.setAttribute('role', 'button');
    zonesG.appendChild(node);
    zoneEls.set(z.id, node);
  };

  zonesG.appendChild(el('polygon', { points: Z.court.map(p => p.join(',')).join(' '), class: 'f-court team-yellow' }));
  zonesG.appendChild(el('rect', { x: Z.throne.x, y: Z.throne.y, width: Z.throne.w, height: Z.throne.h, class: 'f-throne team-yellow' }));
  for (const w of Z.walls) addZone(rotRect(w, { class: 'f-wall' }), 'wall', w);
  for (const t of Z.towers) addZone(el('circle', { cx: t.cx, cy: t.cy, r: t.r, class: 'f-tower' }), 'tower', t);

  // Zone ids sit just outside each zone, pushed away from the castle centre.
  for (const z of [...Z.walls, ...Z.towers]) {
    const dx = z.cx - CASTLE_CENTRE.x, dy = z.cy - CASTLE_CENTRE.y;
    const len = Math.hypot(dx, dy) || 1;
    const ext = z.r ? 150 : 135;
    idsG.appendChild(txt(z.cx + (dx / len) * ext, z.cy + (dy / len) * ext + 20, z.id, 'f-label'));
  }

  const svgEl = el('svg', {
    viewBox: '-70 200 1120 1600', role: 'group', 'aria-label': 'Yellow castle, top view. Click zones to build.',
  }, [
    el('rect', { x: -70, y: 200, width: 1120, height: 1600, rx: 28, class: 'sim-border' }),
    el('rect', { x: 0, y: 200, width: 1050, height: 1600, class: 'f-ground' }),
    zonesG, itemsG, idsG,
  ]);
  host.appendChild(svgEl);

  const scoredGateId = () => WALL_IDS.find(id => state.walls[id] === 4) ?? null;

  function flatStack(z, n) {
    const g = el('g', { transform: `rotate(${frameRot(z)} ${z.cx} ${z.cy})` });
    for (let i = 0; i < n; i++) {
      g.appendChild(el('rect', {
        x: z.cx - STONE.l / 2 + i * 6, y: z.cy - STONE.w / 2 - i * 6,
        width: STONE.l, height: STONE.w, rx: 8, class: 'stone-flat',
      }));
    }
    return g;
  }

  function gateStones(z) {
    const g = el('g', { transform: `rotate(${frameRot(z)} ${z.cx} ${z.cy})` });
    const off = 105; // standing stones sit under both ends of the lintel
    // Top view: the lintel (dashed, see-through) rests on two standing stones (solid squares).
    g.append(
      el('rect', { x: z.cx - off - 55, y: z.cy - 55, width: 110, height: 110, rx: 12, class: 'stone-stand' }),
      el('rect', { x: z.cx + off - 55, y: z.cy - 55, width: 110, height: 110, rx: 12, class: 'stone-stand' }),
      el('circle', { cx: z.cx - off, cy: z.cy, r: 22, class: 'stone-cap' }),
      el('circle', { cx: z.cx + off, cy: z.cy, r: 22, class: 'stone-cap' }),
      el('rect', { x: z.cx - STONE.l / 2, y: z.cy - 55, width: STONE.l, height: 110, rx: 8, class: 'stone-flat gate-lintel' }),
    );
    return g;
  }

  function standing(z) {
    return el('g', {}, [
      el('rect', { x: z.cx - 55, y: z.cy - 55, width: 110, height: 110, rx: 14, class: 'stone-stand' }),
      el('circle', { cx: z.cx, cy: z.cy, r: 26, class: 'stone-cap' }),
    ]);
  }

  function drawItems() {
    const shapes = [];
    const labels = [];
    const scored = scoredGateId();
    for (const w of Z.walls) {
      const s = state.walls[w.id];
      if (!s) continue;
      if (s === 4) {
        const extra = w.id !== scored;
        const node = gateStones(w);
        if (extra) node.setAttribute('class', 'unscored');
        shapes.push(node);
        labels.push(txt(w.cx, w.cy + 16, extra ? '2nd' : 'GATE', `stone-count${extra ? ' warn-text' : ''}`));
      } else {
        shapes.push(flatStack(w, s));
        if (s >= 2) labels.push(txt(w.cx, w.cy + 16, `×${s}`, 'stone-count'));
      }
    }
    for (const t of Z.towers) if (state.towers[t.id]) shapes.push(standing(t));
    itemsG.replaceChildren(...shapes, ...labels);
  }

  function updateZones() {
    const scored = scoredGateId();
    for (const w of Z.walls) {
      const s = state.walls[w.id];
      const extra = s === 4 && w.id !== scored;
      const node = zoneEls.get(w.id);
      node.setAttribute('class', `f-wall ${s >= 3 ? 'done' : s ? 'partial' : 'empty'}${extra ? ' warn' : ''}`);
      node.setAttribute('aria-label', `Wall zone ${w.id}: ${WALL_STATE_NAMES[s]}. Click to change.`);
    }
    for (const t of Z.towers) {
      const on = state.towers[t.id];
      const node = zoneEls.get(t.id);
      node.setAttribute('class', `f-tower ${on ? 'done' : 'empty'}`);
      node.setAttribute('aria-label', `Tower zone ${t.id}: ${on ? 'tower' : 'empty'}. Click to change.`);
    }
  }

  function computeTeam() {
    let towers = 0, walls = 0, gates = 0, loose = 0;
    for (const id of TOWER_IDS) if (state.towers[id]) towers++;
    for (const id of WALL_IDS) {
      const s = state.walls[id];
      if (s === 1 || s === 2) loose += s;
      else if (s === 3) walls++;
      else if (s === 4) gates++;
    }
    // Only one gate scores; any further gate is just stones, +1 each.
    if (gates > 1) loose += (gates - 1) * STONES_PER.gate;
    const input = { towers, walls, gate: gates >= 1, looseStones: loose };
    const res = scoreTeam(input);
    if (gates > 1) {
      res.warnings.push(`A second gate is not scored as a gate. Its ${STONES_PER.gate} stones still score +${POINTS.stoneInBuildZone} each.`);
    }
    return { ...res, used: stonesUsed(input) };
  }

  // Score readout
  const scoreEl = root.querySelector('#cs-score');
  const usedEl = root.querySelector('#cs-used');
  const meterEl = root.querySelector('#cs-meter');
  const breakdownEl = root.querySelector('#cs-breakdown');
  const warnEl = root.querySelector('#cs-warn');
  let shown = 0;
  let lastTotal = 0;

  function tweenTo(target) {
    cancelAnimationFrame(tweenRaf);
    const from = shown;
    const t0 = performance.now();
    const step = now => {
      const p = clamp01((now - t0) / 450);
      shown = Math.round(from + (target - from) * easeOutCubic(p));
      scoreEl.textContent = shown;
      tweenRaf = p < 1 ? requestAnimationFrame(step) : 0;
    };
    tweenRaf = requestAnimationFrame(step);
  }

  function update() {
    const res = computeTeam();
    drawItems();
    updateZones();

    if (res.total !== lastTotal) {
      tweenTo(res.total);
      scoreEl.classList.remove('bump');
      void scoreEl.offsetWidth; // restart the bump animation
      scoreEl.classList.add('bump');
      lastTotal = res.total;
    }
    usedEl.textContent = res.used;
    meterEl.style.width = `${Math.min(100, (res.used / LIMITS.stonesTotal) * 100)}%`;
    breakdownEl.innerHTML = res.breakdown.length
      ? res.breakdown.map(b => `<li><span>${b.label}</span><span class="v">+${b.points}</span></li>`).join('')
      : '<li><span>Nothing built yet</span><span class="v">0</span></li>';
    warnEl.innerHTML = res.warnings.map(w => `<div class="rule warn">${w}</div>`).join('');
  }

  function cycle(type, id) {
    if (type === 'wall') state.walls[id] = (state.walls[id] + 1) % 5;
    else state.towers[id] = state.towers[id] ? 0 : 1;
    update();
  }

  listen(svgEl, 'click', e => {
    const zone = e.target.closest?.('[data-zone]');
    if (zone) cycle(zone.dataset.zone, zone.dataset.id);
  });
  listen(svgEl, 'keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const zone = e.target.closest?.('[data-zone]');
    if (!zone) return;
    e.preventDefault();
    cycle(zone.dataset.zone, zone.dataset.id);
  });

  listen(root.querySelector('#cs-reset'), 'click', () => {
    for (const id of WALL_IDS) state.walls[id] = 0;
    for (const id of TOWER_IDS) state.towers[id] = 0;
    update();
  });
  listen(root.querySelector('#cs-max'), 'click', () => {
    for (const id of WALL_IDS) state.walls[id] = id === GATE_SPOT ? 4 : 3;
    for (const id of TOWER_IDS) state.towers[id] = 1;
    update();
  });

  update();
}
