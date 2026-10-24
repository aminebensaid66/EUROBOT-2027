// Home page: the table (interactive zones), the four actions, the match timeline and key numbers.
// All numbers come from rules.js and field.js, nothing is typed in by hand.
import { drawField, ZONE_INFO, TABLE, CASTLES } from '../field.js';
import { MATCH, LIMITS, scoreTeam, byAction } from '../rules.js';

export const meta = { title: 'The table' };

// Maximum points per team, computed by the scorer from the limits.
const MAX_STATE = scoreTeam({
  towers: LIMITS.towerZones,
  walls: LIMITS.wallZones - 1, // one wall zone is taken by the gate
  gate: true,
  grailInCastle: true,
  grailLevel: LIMITS.grailMaxLevel,
  robot: 'full',
  moats: LIMITS.moatsPerCastle,
  pamiAttack: true,
  balls: LIMITS.ballsPerTeam,
});
const MAX = byAction(MAX_STATE);
const MAX_TOTAL = MAX_STATE.total;

const ATTACK_S = MATCH.durationS - MATCH.attackPhaseStartS;
const pct = s => (s / MATCH.durationS) * 100;

const ACTIONS = [
  { id: 'castle', page: 'castle', code: 'E.1', title: 'Build Camelot', color: 'var(--accent)',
    text: 'Stack walls, raise towers and finish the gate in your castle’s zones.' },
  { id: 'grail', page: 'grail', code: 'E.2', title: 'The Grail', color: 'var(--warn)',
    text: 'Lift the Grail into your castle and raise it level by level.' },
  { id: 'return', page: 'return', code: 'E.3', title: 'Return of the King', color: 'var(--accent-2)',
    text: 'Drive the main robot back into your throne room, partly or fully.' },
  { id: 'assault', page: 'assault', code: 'E.4', title: 'Assault', color: 'var(--field-moat)',
    text: `In the last ${ATTACK_S} seconds, send PAMIs to enemy moats and balls into their court.` },
];

const STEPS = [
  { when: '0 s', title: 'Start', cls: '',
    text: 'Robots leave their throne rooms. Castle, Grail and return points are all judged on the table at the end.' },
  { when: `${MATCH.attackPhaseStartS} s`, title: 'Attack phase', cls: 'attack',
    text: 'PAMIs may leave their stables for the enemy moats, and balls may fly into the enemy court. A PAMI out of its stable before this is removed.' },
  { when: `${MATCH.durationS} s`, title: 'Match ends', cls: '',
    text: 'Points are counted as the table stands. A stone or Grail still controlled by a robot scores 0.' },
];

const TICKS = [
  { s: 0, cls: 't0', label: '0 s' },
  { s: MATCH.attackPhaseStartS, cls: 't-mid', label: `${MATCH.attackPhaseStartS} s` },
  { s: MATCH.durationS, cls: 't-end', label: `${MATCH.durationS} s` },
];

const TYPES = Object.keys(ZONE_INFO);
const PER_CASTLE = [
  ['throne', 1], ['wall', CASTLES.yellow.walls.length], ['tower', CASTLES.yellow.towers.length],
  ['moat', CASTLES.yellow.moats.length], ['stable', CASTLES.yellow.stables.length],
];

const CSS = `
.page-home [hidden] { display: none !important; }
.page-home .hero-pills { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
.page-home .hero .lead { margin: 0; }

/* Hero */
.page-home .home-hero { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 28px; align-items: center; margin-bottom: 28px; }
@media (max-width: 860px) { .page-home .home-hero { grid-template-columns: 1fr; gap: 18px; } }
.page-home .home-hero .hero { margin: 0; }
.page-home .home-hero h1 { font-size: clamp(2rem, 5vw, 3.2rem); }
.page-home .hero-cta { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 10px; }
.page-home .hero-cta .btn { padding: 10px 18px; text-decoration: none; }
.page-home .src-note { color: var(--muted); font-size: .82rem; margin: 6px 0 0; }
.page-home .split-card { display: grid; gap: 14px; padding: 20px; background: linear-gradient(160deg, color-mix(in srgb, var(--accent) 10%, var(--surface)), var(--surface) 60%); }
.page-home .split-top { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.page-home .split-top .k { color: var(--muted); font-size: .85rem; font-weight: 600; text-transform: uppercase; letter-spacing: .08em; }
.page-home .split-top .score-big { font-size: clamp(2.6rem, 7vw, 3.4rem); }
.page-home .split-bar { display: flex; height: 16px; border-radius: 999px; overflow: hidden; gap: 2px; background: var(--surface-2); }
.page-home .split-bar span { background: var(--c); transform-origin: left; animation: home-grow .8s var(--ease) both; }
.page-home .split-bar span:nth-child(2) { animation-delay: .08s; } .page-home .split-bar span:nth-child(3) { animation-delay: .16s; } .page-home .split-bar span:nth-child(4) { animation-delay: .24s; }
@keyframes home-grow { from { transform: scaleX(0); } to { transform: none; } }
.page-home .split-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
.page-home .split-list a { display: grid; grid-template-columns: 12px 1fr auto; align-items: center; gap: 10px; padding: 7px 8px; margin: 0 -8px; border-radius: 8px; color: var(--text); text-decoration: none; font-size: .95rem; transition: background .2s; }
.page-home .split-list a:hover { background: var(--surface-2); }
.page-home .split-list i { width: 12px; height: 12px; border-radius: 3px; background: var(--c); }
.page-home .split-list b { font-variant-numeric: tabular-nums; }
.page-home .split-foot { color: var(--muted); font-size: .82rem; margin: 0; }

/* Legend and field */
.page-home .legend { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
.page-home .chip { display: inline-flex; align-items: center; gap: 8px; padding: 5px 12px 5px 8px; border: 1px solid var(--line); border-radius: 999px; background: var(--surface); color: var(--text); font: inherit; font-size: .88rem; cursor: pointer; transition: background .2s, border-color .2s, color .2s; }
.page-home .chip:hover, .page-home .chip.on { border-color: var(--text); }
.page-home .chip[aria-pressed="true"] { background: var(--text); color: var(--bg); border-color: var(--text); }
.page-home .sw { width: 16px; height: 16px; border-radius: 4px; flex: none; display: inline-block; }
.page-home .sw-throne { background: linear-gradient(90deg, var(--team-yellow) 50%, var(--team-blue) 50%); }
.page-home .sw-court { background: linear-gradient(90deg, var(--team-yellow), var(--team-blue)); opacity: .45; }
.page-home .sw-wall { background: var(--neutral); border: 2px solid var(--muted); }
.page-home .sw-tower { background: var(--neutral); border: 2px solid var(--muted); border-radius: 50%; }
.page-home .sw-moat { background: var(--field-moat); }
.page-home .sw-stable { background: var(--team-yellow); opacity: .7; outline: 2px dashed var(--muted); outline-offset: -2px; }
.page-home .sw-quarry { background: var(--stone); border: 1px solid var(--stone-edge); }
.page-home .field-labels { display: flex; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
.page-home .field-hint { color: var(--muted); font-size: .88rem; margin: 10px 4px 0; }
.page-home .field-wrap { padding: 8px; }

/* Zone info panel */
.page-home .info { min-height: 230px; }
@media (max-width: 860px) { .page-home .info { min-height: 0; } }
@media (min-width: 861px) { .page-home .info { position: sticky; top: 84px; } }
.page-home .info h3 { font-size: 1.5rem; margin: 0 0 2px; }
.page-home .info .fr { font-style: italic; color: var(--muted); margin: 0 0 12px; }
.page-home .info .count { margin: 14px 0 0; font-weight: 600; font-size: .9rem; }
.page-home .info .pin-hint { color: var(--muted); font-size: .85rem; margin: 4px 0 0; }
.page-home .info .info-empty { color: var(--muted); margin: 0; }
.page-home .info .info-empty strong { color: var(--text); }
.page-home .info .per-castle { list-style: none; margin: 14px 0 0; padding: 0; display: grid; gap: 4px; }
.page-home .info .per-castle button { width: 100%; display: flex; align-items: center; gap: 10px; padding: 6px 8px; border: 0; border-radius: 8px; background: none; color: var(--text); cursor: pointer; text-align: left; font-size: .93rem; }
.page-home .info .per-castle button:hover, .page-home .info .per-castle button:focus-visible { background: var(--surface-2); }
.page-home .info .per-castle b { margin-left: auto; font-variant-numeric: tabular-nums; }
.page-home .info .per-castle-h { margin: 16px 0 0; font-size: .78rem; text-transform: uppercase; letter-spacing: .08em; color: var(--muted); font-weight: 700; }

/* Action cards */
.page-home .page-home-actions { grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); }
.page-home .action { display: flex; flex-direction: column; gap: 8px; color: var(--text); text-decoration: none; border-top: 4px solid var(--c); transition: transform .2s var(--ease), box-shadow .2s var(--ease); }
.page-home a.action:hover { transform: translateY(-3px); box-shadow: 0 2px 4px rgba(0,0,0,.06), 0 14px 32px rgba(0,0,0,.1); }
.page-home .action .code { font-size: .76rem; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--muted); display: inline-flex; align-items: center; gap: 6px; }
.page-home .action .code i { width: 9px; height: 9px; border-radius: 50%; background: var(--c); display: inline-block; }
.page-home .action h3 { font-size: 1.3rem; margin: 0; }
.page-home .action p { color: var(--muted); margin: 0; flex: 1; }
.page-home .action .foot { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-top: 6px; font-size: .9rem; font-weight: 600; }
.page-home .action .foot span:last-child { color: var(--accent); }

/* Timeline */
.page-home .tl-card { padding: 18px; }
.page-home .tl-bar { position: relative; height: 46px; border-radius: 12px; overflow: hidden; border: 1px solid var(--line); background: var(--surface-2); }
.page-home .tl-seg { position: absolute; top: 0; bottom: 0; display: flex; align-items: center; padding: 0 12px; font-weight: 600; font-size: .88rem; white-space: nowrap; overflow: hidden; }
.page-home .tl-main { left: 0; background: color-mix(in srgb, var(--accent-2) 22%, var(--surface)); color: var(--text); }
.page-home .tl-attack { justify-content: center; padding: 0 4px; background: var(--accent); color: #fff; transition: filter .2s; }
.page-home .tl-attack:hover { filter: brightness(1.12); }
.page-home .tl-ticks { position: relative; height: 1.7em; margin-top: 6px; color: var(--muted); font-size: .85rem; font-variant-numeric: tabular-nums; }
.page-home .tl-ticks span { position: absolute; top: 0; white-space: nowrap; transform: translateX(-50%); }
.page-home .tl-ticks .t0 { transform: none; }
.page-home .tl-ticks .t-mid { transform: translateX(calc(-100% - 2px)); }
.page-home .tl-ticks .t-end { transform: translateX(-100%); }
.page-home .steps { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; list-style: none; margin: 16px 0 0; padding: 0; }
.page-home .step { margin: 0; }
.page-home .step .badge { background: var(--surface-2); color: var(--text); font-variant-numeric: tabular-nums; }
.page-home .step.attack { border-color: var(--accent); }
.page-home .step.attack .badge { background: var(--accent); color: #fff; }
.page-home .step h3 { margin: 8px 0 4px; font-size: 1.05rem; }
.page-home .step p { margin: 0; color: var(--muted); font-size: .93rem; }

/* Key numbers */
.page-home .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; }
.page-home .stat { padding: 16px; }
.page-home .stat .n { display: block; font-family: var(--font-title); font-size: clamp(1.3rem, 3vw, 1.7rem); color: var(--accent); line-height: 1.2; font-variant-numeric: tabular-nums; }
.page-home .stat .l { display: block; color: var(--muted); font-size: .88rem; margin-top: 4px; }

@media (max-width: 480px) {
  .page-home .field-labels .badge { font-size: .72rem; }
  .page-home .tl-seg { font-size: .8rem; padding: 0 8px; }
  .page-home .stats .stat:last-child:nth-child(odd) { grid-column: 1 / -1; }
}
`;

function template() {
  return `
<style>${CSS}</style>

<div class="home-hero">
  <div class="hero">
    <span class="eyebrow">Eurobot 2027 · rules explained</span>
    <h1>Eurobot 2027: Camelot</h1>
    <p class="lead">Build the castle, raise the Grail, come home, attack. Four actions, ${MATCH.durationS} s matches*, every point explained with animations and simulators.</p>
    <div class="hero-pills">
      <span class="pts">Up to ${MAX_TOTAL} pts per team</span>
      <span class="badge">${MATCH.durationS} s match*</span>
      <span class="badge">${TABLE.w} × ${TABLE.h} mm table</span>
    </div>
    <div class="hero-cta">
      <a class="btn primary" href="#/castle">Start with the castle →</a>
      <a class="btn" href="#/match">Simulate a match</a>
    </div>
    <p class="src-note">* The match length comes from the general rules (Réglementation générale), not from the Camelot rules document.</p>
  </div>
  <div class="card split-card" aria-label="Maximum points per team by action">
    <div class="split-top"><span class="k">Max per team</span><span class="score-big">${MAX_TOTAL}</span></div>
    <div class="split-bar" aria-hidden="true">${ACTIONS.map(a => `<span style="--c:${a.color};flex:${MAX[a.id]}"></span>`).join('')}</div>
    <ul class="split-list">
      ${ACTIONS.map(a => `<li><a href="#/${a.page}" style="--c:${a.color}"><i></i><span>${a.code} · ${a.title}</span><b>${MAX[a.id]}</b></a></li>`).join('')}
    </ul>
    <p class="split-foot">Counted with the ${LIMITS.towerZones} towers, ${LIMITS.wallZones - LIMITS.gatesMax} walls and 1 gate of a full castle.</p>
  </div>
</div>
<p class="story">Four quests, one table and one hundred seconds to prove whose realm is the true one.</p>

<section class="section">
  <h2>The table</h2>
  <div class="split">
    <div>
      <div class="legend" role="group" aria-label="Zone types">
        ${TYPES.map(t => `<button type="button" class="chip" data-type="${t}" aria-pressed="false"><i class="sw sw-${t}"></i>${ZONE_INFO[t].name}</button>`).join('')}
      </div>
      <div class="field-labels"><span class="badge yellow">Yellow castle</span><span class="badge blue">Blue castle</span></div>
      <div class="field-wrap" data-slot="field"></div>
      <p class="field-hint">Hover or tap a zone to light up every zone of that type on both castles. Click a chip or a zone to keep it selected.</p>
    </div>
    <aside class="card info" aria-live="polite">
      <div class="info-empty" data-ref="empty">
        <p><strong>Hover or tap a zone.</strong> You will see what it is and how it scores here.</p>
        <p class="per-castle-h">Each castle has</p>
        <ul class="per-castle">
          ${PER_CASTLE.map(([t, n]) => `<li><button type="button" data-type="${t}"><i class="sw sw-${t}"></i>${ZONE_INFO[t].name}<b>${n}</b></button></li>`).join('')}
          <li><button type="button" data-type="court"><i class="sw sw-court"></i>${ZONE_INFO.court.name}<b>1</b></button></li>
        </ul>
        <p class="per-castle-h">Shared</p>
        <ul class="per-castle">
          <li><button type="button" data-type="quarry"><i class="sw sw-quarry"></i>${ZONE_INFO.quarry.name}<b>${LIMITS.quarries}</b></button></li>
        </ul>
      </div>
      <div data-ref="body" hidden>
        <h3 data-ref="name"></h3>
        <p class="fr" data-ref="fr"></p>
        <p data-ref="text"></p>
        <p class="count" data-ref="count"></p>
        <p class="pin-hint" data-ref="pin"></p>
      </div>
    </aside>
  </div>
</section>

<section class="section">
  <h2>The 4 actions</h2>
  <div class="grid page-home-actions">
    ${ACTIONS.map(a => `
    <a class="card action" href="#/${a.page}" style="--c:${a.color}">
      <span class="code"><i></i>Action ${a.code}</span>
      <h3>${a.title}</h3>
      <p>${a.text}</p>
      <div class="foot"><span class="pts">Max ${MAX[a.id]} pts</span><span>Open page →</span></div>
    </a>`).join('')}
  </div>
</section>

<section class="section">
  <h2>Match at a glance</h2>
  <p class="src-note" style="margin:-4px 0 12px">The attack phase from second ${MATCH.attackPhaseStartS} is in the Camelot rules (E.4). The ${MATCH.durationS} s match length is from the general rules.</p>
  <div class="card tl-card">
    <div class="tl" role="img" aria-label="Match timeline: 0 to ${MATCH.attackPhaseStartS} seconds main match, ${MATCH.attackPhaseStartS} to ${MATCH.durationS} seconds attack phase.">
      <div class="tl-bar">
        <div class="tl-seg tl-main" style="width:${pct(MATCH.attackPhaseStartS)}%">Main match 0–${MATCH.attackPhaseStartS} s</div>
        <div class="tl-seg tl-attack" style="left:${pct(MATCH.attackPhaseStartS)}%;width:${100 - pct(MATCH.attackPhaseStartS)}%">${ATTACK_S} s</div>
      </div>
      <div class="tl-ticks">
        ${TICKS.map(t => `<span class="${t.cls}" style="left:${pct(t.s)}%">${t.label}</span>`).join('')}
      </div>
    </div>
    <ol class="steps">
      ${STEPS.map(s => `
      <li class="card step ${s.cls}">
        <span class="badge">${s.when}</span>
        <h3>${s.title}</h3>
        <p>${s.text}</p>
      </li>`).join('')}
    </ol>
  </div>
</section>

<section class="section">
  <h2>Key numbers</h2>
  <div class="stats">
    <div class="card stat"><b class="n">${TABLE.w} × ${TABLE.h}</b><span class="l">mm table</span></div>
    <div class="card stat"><b class="n">${LIMITS.stonesTotal}</b><span class="l">stones, shared by both teams</span></div>
    <div class="card stat"><b class="n">${LIMITS.quarries}</b><span class="l">quarries of ${LIMITS.stonesPerQuarry} stones</span></div>
    <div class="card stat"><b class="n">${LIMITS.ballsPerTeam}</b><span class="l">balls per team</span></div>
    <div class="card stat"><b class="n">${MAX_TOTAL}</b><span class="l">max points per team, full castle</span></div>
  </div>
</section>
`;
}

// Event listeners and state, all removed by destroy().
let cleanups = [];
let hover = null;   // zone type under the pointer or focus, or null
let pinned = null;  // zone type selected by click or tap, or null

function listen(target, type, fn) {
  target.addEventListener(type, fn);
  cleanups.push(() => target.removeEventListener(type, fn));
}

export function destroy() {
  for (const off of cleanups) off();
  cleanups = [];
  hover = null;
  pinned = null;
}

export function render(root) {
  destroy();
  root.innerHTML = template();

  const svg = drawField({ className: 'interactive' }).svg;
  root.querySelector('[data-slot="field"]').appendChild(svg);

  const chips = [...root.querySelectorAll('.chip')];
  const zoneEls = [...svg.querySelectorAll('[data-zone]')];
  const ref = name => root.querySelector(`[data-ref="${name}"]`);
  const ui = {
    empty: ref('empty'), body: ref('body'), name: ref('name'), fr: ref('fr'),
    text: ref('text'), count: ref('count'), pin: ref('pin'),
  };

  const counts = {};
  for (const z of zoneEls) counts[z.dataset.zone] = (counts[z.dataset.zone] || 0) + 1;

  function refresh() {
    const active = hover ?? pinned;
    for (const z of zoneEls) {
      const on = active !== null && z.dataset.zone === active;
      z.classList.toggle('hl', on);
      z.classList.toggle('dim', active !== null && !on);
    }
    for (const c of chips) {
      const t = c.dataset.type;
      c.classList.toggle('on', t === active);
      c.setAttribute('aria-pressed', String(t === pinned));
    }
    const info = active ? ZONE_INFO[active] : null;
    ui.empty.hidden = !!info;
    ui.body.hidden = !info;
    if (info) {
      ui.name.textContent = info.name;
      ui.fr.textContent = info.fr;
      ui.text.textContent = info.text;
      ui.count.textContent = `${counts[active] || 0} on the table`;
      ui.pin.textContent = pinned
        ? 'Selected. Click it again or an empty part of the table to clear.'
        : 'Click or tap to keep it selected.';
    }
  }

  const zoneOf = e => e.target.closest?.('[data-zone]')?.dataset.zone ?? null;

  listen(svg, 'pointerover', e => {
    const t = zoneOf(e);
    if (t !== hover) { hover = t; refresh(); }
  });
  listen(svg, 'pointerleave', () => {
    if (hover !== null) { hover = null; refresh(); }
  });
  listen(svg, 'click', e => {
    const t = zoneOf(e);
    pinned = t && t !== pinned ? t : null;
    refresh();
  });

  for (const b of root.querySelectorAll('.per-castle button')) {
    listen(b, 'click', () => { pinned = b.dataset.type; refresh(); });
  }

  for (const c of chips) {
    const t = c.dataset.type;
    listen(c, 'pointerenter', () => { hover = t; refresh(); });
    listen(c, 'pointerleave', () => { hover = null; refresh(); });
    listen(c, 'click', () => { pinned = pinned === t ? null : t; refresh(); });
  }

  refresh();
}
