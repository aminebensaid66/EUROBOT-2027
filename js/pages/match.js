// Match simulator: both teams, one shared pool of 30 stones, live totals from rules.js.
// The full state of both teams lives in the URL hash query (#/match?y=...&b=...).
import {
  MATCH, LIMITS, POINTS, GRAIL_LEVELS, PRESETS,
  emptyTeamState, scoreTeam, stonesUsed, byAction, ballPoints,
} from '../rules.js';

export const meta = { title: 'Match simulator' };

const TEAMS = ['yellow', 'blue'];
const OTHER = { yellow: 'blue', blue: 'yellow' };
const TEAM_NAME = { yellow: 'Yellow', blue: 'Blue' };
const ROBOT = ['none', 'partial', 'full'];
const ROBOT_LABEL = { none: 'None', partial: `Partly +${POINTS.returnPartial}`, full: `Fully +${POINTS.returnFull}` };
const PEN_STEP = POINTS.fairPlayPenaltyMin;
const PEN_MAX = PEN_STEP * 4;
const ACTIONS = [
  { id: 'castle', label: 'Castle' },
  { id: 'grail', label: 'Grail' },
  { id: 'return', label: 'Return' },
  { id: 'assault', label: 'Assault' },
];
// URL codes: one letter and a number per field, e.g. t4w4g1 (towers 4, walls 4, gate on).
const CODES = [
  ['t', 'towers'], ['w', 'walls'], ['g', 'gate'], ['l', 'looseStones'],
  ['c', 'grailInCastle'], ['q', 'grailLevel'], ['r', 'robot'], ['m', 'moats'],
  ['a', 'pamiAttack'], ['b', 'balls'], ['p', 'penalties'],
];
const BOOL_FIELDS = new Set(['gate', 'grailInCastle', 'pamiAttack']);
const MAX_TOTAL = scoreTeam(PRESETS.find(p => p.id === 'theoretical-max').state).total;

const CSS = `
.page-match {
  --a-castle: #c27c2c; --a-grail: #7d5ba6; --a-return: #2f7d6b; --a-assault: #5b6b82;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) .page-match { --a-castle: #e3a25a; --a-grail: #b59ad9; --a-return: #63c0a2; --a-assault: #94a8c4; }
}
:root[data-theme="dark"] .page-match { --a-castle: #e3a25a; --a-grail: #b59ad9; --a-return: #63c0a2; --a-assault: #94a8c4; }

.page-match .a-castle { background: var(--a-castle); }
.page-match .a-grail { background: var(--a-grail); }
.page-match .a-return { background: var(--a-return); }
.page-match .a-assault { background: var(--a-assault); }
.page-match .sub { color: var(--muted); font-size: .82rem; line-height: 1.4; }

/* Scoreboard */
.page-match .m-board { padding: 20px; display: grid; gap: 16px; }
.page-match .m-versus { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); gap: 10px; align-items: center; }
.page-match .m-side { display: grid; gap: 4px; padding: 14px 16px; border-radius: 12px; background: var(--surface-2); min-width: 0; }
.page-match .m-side.yellow { box-shadow: inset 5px 0 0 var(--team-yellow); }
.page-match .m-side.blue { box-shadow: inset 5px 0 0 var(--team-blue); }
.page-match .m-side .badge { justify-self: start; }
.page-match .ctl-block .seg { justify-self: start; }
.page-match .m-side .score-big { color: var(--text); font-size: clamp(2.4rem, 9vw, 4rem); justify-self: start; }
.page-match .m-vs { font-family: var(--font-title); color: var(--muted); font-size: 1.1rem; }
.page-match .m-winner { text-align: center; padding: 10px 14px; border-radius: 10px; background: var(--surface-2); font-weight: 700; }
.page-match .m-winner.y { background: var(--team-yellow); color: #1d1b16; }
.page-match .m-winner.b { background: var(--team-blue); color: #fff; }
.page-match .m-bars { display: grid; gap: 8px; }
.page-match .m-bar-row { display: grid; grid-template-columns: 56px minmax(0, 1fr) 40px; align-items: center; gap: 10px; }
.page-match .m-bar-name { font-size: .88rem; font-weight: 600; }
.page-match .m-bar { display: flex; height: 20px; border-radius: 999px; overflow: hidden; background: var(--surface-2); border: 1px solid var(--line); }
.page-match .m-bar span { display: block; height: 100%; transform-origin: left; animation: m-grow .5s var(--ease); }
@keyframes m-grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
.page-match .m-bar-total { text-align: right; font-variant-numeric: tabular-nums; }
.page-match .m-legend { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: .85rem; color: var(--muted); }
.page-match .m-legend span { display: inline-flex; align-items: center; gap: 6px; }
.page-match .m-legend i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; }
.page-match .m-stones { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 14px; }
.page-match .m-stone-row { display: flex; flex-wrap: wrap; gap: 8px 10px; max-width: 100%; }
.page-match .m-quarry { display: inline-flex; gap: 3px; }
.page-match .m-stone-row i { width: 14px; height: 14px; border-radius: 3px; box-shadow: inset 0 0 0 2px var(--line); }
.page-match .m-stone-row i.y { background: var(--team-yellow); box-shadow: inset 0 -3px 0 rgba(0,0,0,.2); }
.page-match .m-stone-row i.b { background: var(--team-blue); box-shadow: inset 0 -3px 0 rgba(0,0,0,.25); }
.page-match .m-stone-count { font-size: .9rem; color: var(--muted); }
.page-match .m-stone-count b { color: var(--text); }

/* Sticky mini scoreboard over the team columns */
.page-match .m-mini { position: sticky; top: 62px; z-index: 5; display: flex; width: fit-content; max-width: 100%; margin-left: auto !important; margin-right: auto !important; align-items: center; justify-content: center; gap: 14px; flex-wrap: wrap; margin: 0 0 12px; padding: 8px 14px; border-radius: 999px; border: 1px solid var(--line); background: color-mix(in srgb, var(--surface) 92%, transparent); backdrop-filter: blur(8px); box-shadow: var(--shadow); font-variant-numeric: tabular-nums; }
.page-match .m-mini .t { display: inline-flex; align-items: center; gap: 8px; font-weight: 700; font-size: 1.15rem; }
.page-match .m-mini .t i { width: 12px; height: 12px; border-radius: 50%; }
.page-match .m-mini .t.yellow i { background: var(--team-yellow); }
.page-match .m-mini .t.blue i { background: var(--team-blue); }
.page-match .m-mini .s { color: var(--muted); font-size: .85rem; }
.page-match .m-mini .s.full { color: var(--no); font-weight: 600; }

/* Toolbar */
.page-match .m-toolbar { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; margin: 16px 0 24px; }
.page-match .m-url { display: flex; align-items: center; gap: 8px; flex: 1 1 260px; min-width: 0; font-size: .85rem; color: var(--muted); }
.page-match .m-url input { flex: 1; min-width: 0; font: inherit; font-size: .85rem; padding: 7px 10px; border-radius: 10px; border: 1px solid var(--line); background: var(--surface); color: var(--text); text-overflow: ellipsis; }

/* Team columns */
.page-match .m-duel { display: grid; gap: 16px; grid-template-columns: minmax(0, 1fr); }
@media (min-width: 860px) { .page-match .m-duel { grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; } }
.page-match .m-team { position: relative; padding-top: 24px; min-width: 0; }
.page-match .m-team::before { content: ''; position: absolute; top: 0; left: 0; right: 0; height: 8px; border-radius: var(--radius) var(--radius) 0 0; background: var(--c); }
.page-match .m-team.yellow { --c: var(--team-yellow); }
.page-match .m-team.blue { --c: var(--team-blue); }
.page-match .m-team-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 8px; }
.page-match .m-team-head h2 { margin: 0; font-size: 1.4rem; }
.page-match .m-presets { display: grid; gap: 8px; padding: 6px 0 2px; }
.page-match .m-presets .btn-row { gap: 6px; }
.page-match .m-group { border-top: 1px dashed var(--line); margin-top: 10px; padding-top: 6px; }
.page-match .m-group > h3 { font-size: 1rem; margin: 8px 0 2px; }
.page-match .ctl-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 8px 0; }
.page-match .ctl-text { flex: 1 1 180px; min-width: 0; }
.page-match .ctl-label { font-weight: 600; font-size: .95rem; }
.page-match .ctl-hint { color: var(--muted); font-size: .84rem; line-height: 1.4; }
.page-match .ctl-block { display: grid; gap: 6px; padding: 8px 0; }
.page-match .seg { flex-wrap: wrap; max-width: 100%; }
.page-match .seg button:disabled, .page-match .stepper button:disabled { opacity: .4; cursor: not-allowed; }
.page-match .stepper button:not(:disabled) { cursor: pointer; }
.page-match .stepper output { min-width: 44px; }
.page-match .switch { position: relative; flex: none; width: 52px; height: 30px; padding: 0; border-radius: 999px; border: 1px solid var(--line); background: var(--surface-2); cursor: pointer; transition: background .2s; }
.page-match .switch::after { content: ''; position: absolute; top: 3px; left: 3px; width: 22px; height: 22px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.3); transition: transform .2s var(--ease); }
.page-match .switch[aria-checked="true"] { background: var(--accent-2); border-color: var(--accent-2); }
.page-match .switch[aria-checked="true"]::after { transform: translateX(22px); }
.page-match .switch:disabled { opacity: .4; cursor: not-allowed; }
.page-match .m-team .breakdown li.m-sum { font-weight: 700; border-bottom: 0; }
.page-match .m-team .rule { margin: 8px 0 0; }

/* Rules and points */
.page-match .m-rules { display: grid; gap: 8px; }
.page-match .m-rules .rule { margin: 0; }
@media (min-width: 760px) { .page-match .m-rules { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.page-match details.card summary { cursor: pointer; font-weight: 600; }
.page-match details.card[open] summary { margin-bottom: 10px; }
.page-match details.card .table-points { margin-top: 4px; }
`;

let root = null;
let board = null;
let teamsEl = null;
let urlInput = null;
let miniEl = null;
let onClickRef = null;
let st = null;      // { yellow, blue }: normalised team states
let prev = null;    // totals at the previous paint, to bump the score when it changes
let toastEl = null;
let toastTimer = null;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Clamp and sanitise one team's input. scoreTeam does the limits; we add the rest. */
function normalize(input) {
  const s = scoreTeam(input).state;
  s.gate = !!s.gate;
  s.grailInCastle = !!s.grailInCastle;
  s.pamiAttack = !!s.pamiAttack;
  s.looseStones = clamp(s.looseStones | 0, 0, LIMITS.stonesTotal);
  s.penalties = clamp(Math.round((s.penalties | 0) / PEN_STEP) * PEN_STEP, 0, PEN_MAX);
  if (!ROBOT.includes(s.robot)) s.robot = 'none';
  if (!s.grailInCastle) s.grailLevel = 0;
  return s;
}

function encode(s) {
  return CODES.map(([code, f]) => {
    let v;
    if (f === 'robot') v = ROBOT.indexOf(s.robot);
    else if (f === 'penalties') v = s.penalties / PEN_STEP;
    else if (BOOL_FIELDS.has(f)) v = s[f] ? 1 : 0;
    else v = s[f];
    return code + v;
  }).join('');
}

function decode(str) {
  const raw = emptyTeamState();
  for (const m of String(str || '').matchAll(/([a-z])(\d{1,4})/g)) {
    const hit = CODES.find(([c]) => c === m[1]);
    if (!hit) continue;
    const field = hit[1];
    const n = Number(m[2]);
    if (field === 'robot') raw.robot = ROBOT[n] ?? 'none';
    else if (field === 'penalties') raw.penalties = n * PEN_STEP;
    else if (BOOL_FIELDS.has(field)) raw[field] = n === 1;
    else raw[field] = n;
  }
  return normalize(raw);
}

function readUrl() {
  const query = new URLSearchParams(location.hash.split('?')[1] || '');
  return { yellow: decode(query.get('y')), blue: decode(query.get('b')) };
}

/** Write the state into the URL without a hashchange (so the router does not re-render). */
function syncUrl() {
  const target = `${location.pathname}${location.search}#/match?y=${encode(st.yellow)}&b=${encode(st.blue)}`;
  try { history.replaceState(history.state, '', target); } catch { /* sandboxed frame: keep the old URL */ }
  if (urlInput) urlInput.value = location.href;
}

function toast(msg) {
  clearTimeout(toastTimer);
  toastEl?.remove();
  toastEl = document.createElement('div');
  toastEl.className = 'toast';
  toastEl.setAttribute('role', 'status');
  toastEl.textContent = msg;
  document.body.appendChild(toastEl);
  toastTimer = setTimeout(dismissToast, 2600);
}

function dismissToast() {
  toastEl?.remove();
  toastEl = null;
  toastTimer = null;
}

/** Stones used by both teams if `team` became `next`. */
function stonesWith(team, next) {
  return stonesUsed(next) + stonesUsed(st[OTHER[team]]);
}

function candidate(team, patch) {
  return normalize({ ...st[team], ...patch });
}

function fits(team, patch) {
  return stonesWith(team, candidate(team, patch)) <= LIMITS.stonesTotal;
}

/** Apply a change to one team. Returns false (and says why) when the shared stones would overflow. */
function update(team, patch) {
  const next = candidate(team, patch);
  if (stonesWith(team, next) > LIMITS.stonesTotal) {
    toast(`Only ${LIMITS.stonesTotal} stones exist for both teams. Free some on the other side first.`);
    return false;
  }
  st = { ...st, [team]: next };
  return true;
}

function maxFor(team, key) {
  const s = st[team];
  switch (key) {
    case 'towers': return LIMITS.towerZones;
    case 'walls': return LIMITS.wallZones - (s.gate ? 1 : 0);
    case 'moats': return LIMITS.moatsPerCastle;
    case 'balls': return LIMITS.ballsPerTeam;
    case 'looseStones': return LIMITS.stonesTotal;
    case 'penalties': return PEN_MAX;
    default: return 0;
  }
}

const stepSize = key => (key === 'penalties' ? PEN_STEP : 1);

function step(team, key, dir) {
  const cur = st[team][key];
  const next = clamp(cur + dir * stepSize(key), 0, maxFor(team, key));
  if (next !== cur && update(team, { [key]: next })) paint();
}

function setField(team, key, value) {
  if (st[team][key] === value) return;
  if (update(team, { [key]: value })) paint();
}

function toggle(team, key) {
  const on = st[team][key];
  // Leaving the castle drops the Grail level, so it cannot score on its own.
  const patch = key === 'grailInCastle' && on ? { grailInCastle: false, grailLevel: 0 } : { [key]: !on };
  if (update(team, patch)) paint();
}

function loadPreset(team, id) {
  const p = PRESETS.find(x => x.id === id);
  if (p && update(team, { ...emptyTeamState(), ...p.state })) paint();
}

function reset() {
  st = { yellow: emptyTeamState(), blue: emptyTeamState() };
  paint();
}

async function share() {
  const r = root;
  try {
    await navigator.clipboard.writeText(location.href);
    if (root === r) toast('Link copied. Anyone who opens it sees this match.');
  } catch {
    if (root !== r) return;
    urlInput?.focus();
    urlInput?.select();
    toast('Copy blocked. The link is selected, copy it by hand.');
  }
}

function onClick(e) {
  const btn = e.target.closest?.('button[data-act]');
  if (!btn || btn.disabled || !root?.contains(btn)) return;
  const { act, team, key, val, dir } = btn.dataset;
  if (act === 'step') step(team, key, Number(dir));
  else if (act === 'set') setField(team, key, /^\d+$/.test(val) ? Number(val) : val);
  else if (act === 'toggle') toggle(team, key);
  else if (act === 'preset') loadPreset(team, val);
  else if (act === 'reset') reset();
  else if (act === 'share') share();
}

function buttonKey(b) {
  const d = b.dataset;
  return [d.act, d.team, d.key, d.val, d.dir].join('|');
}

/** Keep keyboard focus on the same control after a repaint. */
function focusedKey() {
  const a = document.activeElement;
  return a && root?.contains(a) && a.dataset.act ? buttonKey(a) : null;
}

function restoreFocus(key) {
  if (!key) return;
  for (const b of root.querySelectorAll('button[data-act]')) {
    if (!b.disabled && buttonKey(b) === key) { b.focus({ preventScroll: true }); return; }
  }
}

// ---------- Markup ----------

function sideHTML(team, R) {
  const bump = prev && prev[team] !== R.total ? ' bump' : '';
  const a = byAction(R);
  const pen = a.penalty ? ` · Penalty ${a.penalty}` : '';
  return `
    <div class="m-side ${team}">
      <span class="badge ${team}">${TEAM_NAME[team]}</span>
      <div class="score-big${bump}">${R.total}</div>
      <div class="sub">Castle ${a.castle} · Grail ${a.grail} · Return ${a.return} · Assault ${a.assault}${pen}</div>
    </div>`;
}

function barHTML(team, R, scale) {
  const a = byAction(R);
  const segs = ACTIONS.filter(x => a[x.id] > 0)
    .map(x => `<span class="a-${x.id}" style="width:${(a[x.id] / scale) * 100}%" title="${x.label} ${a[x.id]}"></span>`)
    .join('');
  return `
    <div class="m-bar-row">
      <span class="m-bar-name">${TEAM_NAME[team]}</span>
      <div class="m-bar" role="img" aria-label="${TEAM_NAME[team]}: ${R.total} points">${segs}</div>
      <b class="m-bar-total">${R.total}</b>
    </div>`;
}

function boardHTML(Y, B) {
  const yt = Y.total;
  const bt = B.total;
  let winner = 'Set the scores below to see the lead.';
  let cls = '';
  if (yt !== bt) {
    cls = yt > bt ? 'y' : 'b';
    winner = yt > bt ? `Yellow leads by ${yt - bt} points` : `Blue leads by ${bt - yt} points`;
  } else if (yt !== 0) {
    winner = 'Level on points';
  }
  const scale = Math.max(MAX_TOTAL, yt, bt, 1);
  const yUsed = stonesUsed(st.yellow);
  const bUsed = stonesUsed(st.blue);
  let stones = '';
  for (let q = 0; q < LIMITS.quarries; q++) {
    let g = '';
    for (let k = 0; k < LIMITS.stonesPerQuarry; k++) {
      const i = q * LIMITS.stonesPerQuarry + k;
      g += `<i class="${i < yUsed ? 'y' : i < yUsed + bUsed ? 'b' : ''}"></i>`;
    }
    stones += `<span class="m-quarry">${g}</span>`;
  }
  return `
    <div class="card m-board">
      <div class="m-versus">
        ${sideHTML('yellow', Y)}
        <div class="m-vs">vs</div>
        ${sideHTML('blue', B)}
      </div>
      <div class="m-winner ${cls}" role="status">${winner}</div>
      <div class="m-bars">${barHTML('yellow', Y, scale)}${barHTML('blue', B, scale)}</div>
      <div class="m-legend">${ACTIONS.map(a => `<span><i class="a-${a.id}"></i>${a.label}</span>`).join('')}</div>
      <div class="m-stones">
        <div class="m-stone-row" role="img" aria-label="${yUsed + bUsed} of ${LIMITS.stonesTotal} stones used">${stones}</div>
        <div class="m-stone-count"><b>${yUsed + bUsed}</b> / ${LIMITS.stonesTotal} stones used · yellow ${yUsed}, blue ${bUsed}</div>
      </div>
    </div>`;
}

function stepper(team, key, label, hint, fmt = v => v) {
  const value = st[team][key];
  const size = stepSize(key);
  const canMinus = value > 0;
  const canPlus = value + size <= maxFor(team, key) && fits(team, { [key]: value + size });
  const data = `data-team="${team}" data-key="${key}"`;
  return `
    <div class="ctl-row">
      <div class="ctl-text"><div class="ctl-label">${label}</div><div class="ctl-hint">${hint}</div></div>
      <div class="stepper">
        <button type="button" data-act="step" ${data} data-dir="-1" aria-label="Decrease ${label}" ${canMinus ? '' : 'disabled'}>−</button>
        <output>${fmt(value)}</output>
        <button type="button" data-act="step" ${data} data-dir="1" aria-label="Increase ${label}" ${canPlus ? '' : 'disabled'}>+</button>
      </div>
    </div>`;
}

function toggleRow(team, key, label, hint) {
  const on = st[team][key];
  const can = on || fits(team, { [key]: true });
  return `
    <div class="ctl-row">
      <div class="ctl-text"><div class="ctl-label">${label}</div><div class="ctl-hint">${hint}</div></div>
      <button type="button" class="switch" role="switch" aria-checked="${on}" aria-label="${label}"
        data-act="toggle" data-team="${team}" data-key="${key}" ${can ? '' : 'disabled'}></button>
    </div>`;
}

function presetBtn(team, p) {
  const ok = fits(team, { ...emptyTeamState(), ...p.state });
  const total = scoreTeam(p.state).total;
  return `<button type="button" class="btn small" data-act="preset" data-team="${team}" data-val="${p.id}"
    title="${ok ? (p.note || p.name) : `Needs ${stonesUsed({ ...emptyTeamState(), ...p.state })} stones: not enough left of the shared ${LIMITS.stonesTotal}`}" ${ok ? '' : 'disabled'}>${p.name} · ${total}</button>`;
}

function teamHTML(team, R) {
  const s = st[team];
  const used = stonesUsed(s);
  const levels = GRAIL_LEVELS.map(g => `
    <button type="button" data-act="set" data-team="${team}" data-key="grailLevel" data-val="${g.level}"
      class="${g.level === s.grailLevel ? 'on' : ''}" aria-pressed="${g.level === s.grailLevel}"
      aria-label="Grail level ${g.level}: ${g.label}" ${s.grailInCastle ? '' : 'disabled'}>${g.level}</button>`).join('');
  const robots = ROBOT.map(r => `
    <button type="button" data-act="set" data-team="${team}" data-key="robot" data-val="${r}"
      class="${s.robot === r ? 'on' : ''}" aria-pressed="${s.robot === r}">${ROBOT_LABEL[r]}</button>`).join('');
  const rows = R.breakdown.map(x => `
    <li><span>${x.label}</span><span class="v">${x.points < 0 ? '−' + Math.abs(x.points) : '+' + x.points}</span></li>`).join('');
  const warnings = R.warnings.map(w => `<div class="rule warn">${w}</div>`).join('');
  const level = GRAIL_LEVELS[s.grailLevel];
  const levelHint = s.grailInCastle
    ? `Level ${level.level}: ${level.label}. Scores +${s.grailLevel * POINTS.grailPerLevel}.`
    : 'Turn on "Grail in castle" to score levels.';

  return `
    <article class="card m-team ${team}" aria-label="${TEAM_NAME[team]} team">
      <header class="m-team-head">
        <h2>${TEAM_NAME[team]} team</h2>
        <span class="badge ${team}">${used} stones</span>
      </header>
      <div class="m-presets">
        <span class="ctl-label">Load a preset</span>
        <div class="btn-row">${PRESETS.map(p => presetBtn(team, p)).join('')}</div>
      </div>

      <div class="m-group">
        <h3>Castle</h3>
        ${stepper(team, 'towers', 'Towers', `Up to ${LIMITS.towerZones}. +${POINTS.tower} each, 1 standing stone.`)}
        ${stepper(team, 'walls', 'Walls', `+${POINTS.wall} each, 3 flat stones.${s.gate ? ' One wall zone holds the gate.' : ''}`)}
        ${toggleRow(team, 'gate', 'Gate', `+${POINTS.gate}, 2 standing + 1 flat. Uses one wall zone.`)}
        ${stepper(team, 'looseStones', 'Extra stones in build zones', `+${POINTS.stoneInBuildZone} each: stones in a wall or tower zone that are not part of a counted construction.`)}
      </div>

      <div class="m-group">
        <h3>Grail and return</h3>
        ${toggleRow(team, 'grailInCastle', 'Grail in castle', `+${POINTS.grailInCastle}`)}
        <div class="ctl-block">
          <div class="ctl-label">Grail level</div>
          <div class="seg" role="group" aria-label="Grail level">${levels}</div>
          <div class="ctl-hint">${levelHint}</div>
        </div>
        <div class="ctl-block">
          <div class="ctl-label">Robot in throne room</div>
          <div class="seg" role="group" aria-label="Robot in throne room">${robots}</div>
          <div class="ctl-hint">Partly counts any part of the robot's projection. Fully needs all of it inside.</div>
        </div>
      </div>

      <div class="m-group">
        <h3>Assault</h3>
        ${stepper(team, 'moats', 'Enemy moats occupied', `+${POINTS.moatOccupied} each, up to ${LIMITS.moatsPerCastle}.`)}
        ${toggleRow(team, 'pamiAttack', 'PAMI attack', `+${POINTS.pamiAttack} if a PAMI attacks an enemy PAMI at the end.`)}
        ${stepper(team, 'balls', 'Balls in enemy court', `${ballPoints(s.balls)} pts now. +${POINTS.ballAtLeastOne} for 1 ball, +${POINTS.ballBonusAtLeastThree} more for ${POINTS.ballBonusThreshold}.`)}
      </div>

      <div class="m-group">
        <h3>Penalties</h3>
        ${stepper(team, 'penalties', 'Fair-play penalty', `Removes ${PEN_STEP} points per step.`, v => (v ? `−${v}` : '0'))}
      </div>

      <div class="m-group">
        <h3>Breakdown</h3>
        ${warnings}
        <ul class="breakdown">
          ${rows || '<li><span>No points yet</span><span class="v">0</span></li>'}
          <li class="m-sum"><span>Total</span><span class="v">${R.total}</span></li>
        </ul>
      </div>
    </article>`;
}

function staticHTML() {
  const pointRows = [
    ['Castle', 'Stone in a build zone (each)', POINTS.stoneInBuildZone],
    ['Castle', 'Wall, 3 flat stones', POINTS.wall],
    ['Castle', 'Tower, 1 standing stone', POINTS.tower],
    ['Castle', 'Gate, 2 standing + 1 flat', POINTS.gate],
    ['Grail', 'Grail in the castle', POINTS.grailInCastle],
    ['Grail', `Each Grail level (1 to ${LIMITS.grailMaxLevel})`, POINTS.grailPerLevel],
    ['Return', 'Robot partly in throne room', POINTS.returnPartial],
    ['Return', 'Robot fully in throne room', POINTS.returnFull],
    ['Assault', 'Each enemy moat occupied', POINTS.moatOccupied],
    ['Assault', 'PAMI attacking an enemy PAMI', POINTS.pamiAttack],
    ['Assault', 'At least 1 ball in enemy court', POINTS.ballAtLeastOne],
    ['Assault', `At least ${POINTS.ballBonusThreshold} balls (bonus)`, POINTS.ballBonusAtLeastThree],
    ['Penalty', 'Fair-play penalty (minimum)', -PEN_STEP],
  ];
  const table = pointRows.map(([a, item, p]) => `
    <tr><td>${a}</td><td>${item}</td><td>${p < 0 ? '−' + Math.abs(p) : '+' + p}</td></tr>`).join('');

  return `
    <div class="hero">
      <div class="eyebrow">Full match</div>
      <h1>Match simulator</h1>
      <p class="lead">Set what each team has on the table at the end of a ${MATCH.durationS} s match (match length from the general rules). With a full castle, one team can reach ${MAX_TOTAL} points.</p>
    </div>
    <p class="story">The horn sounds. Two kingdoms build, raise the Grail and bring their robots home. In the last ${MATCH.durationS - MATCH.attackPhaseStartS} seconds, they attack.</p>

    <section data-slot="board"></section>

    <div class="m-toolbar">
      <div class="btn-row">
        <button type="button" class="btn" data-act="reset">Reset both teams</button>
        <button type="button" class="btn primary" data-act="share">Copy share link</button>
      </div>
      <label class="m-url"><span>Link</span><input type="text" readonly data-slot="url" aria-label="Share link"></label>
    </div>

    <div class="m-duel-wrap">
      <div class="m-mini" data-slot="mini" aria-hidden="true"></div>
      <div class="m-duel" data-slot="teams"></div>
    </div>

    <section class="section">
      <h2>Rules to remember</h2>
      <div class="m-rules">
        <div class="rule ok">A stone in a build zone scores 1 point. A complete wall (+${POINTS.wall}), tower (+${POINTS.tower}) or gate (+${POINTS.gate}) adds its own bonus.</div>
        <div class="rule ok">A Grail in the castle scores ${POINTS.grailInCastle}, plus ${POINTS.grailPerLevel} per level (1 to ${LIMITS.grailMaxLevel}). It must not be controlled by an actuator at the end.</div>
        <div class="rule no">Stones or a Grail still controlled by a robot at the end do not count.</div>
        <div class="rule no">Stones stored in the court (max ${LIMITS.courtStorageMax}) score nothing: only build zones score.</div>
        <div class="rule warn">Both teams share ${LIMITS.stonesTotal} stones. The simulator refuses any build beyond that.</div>
        <div class="rule warn">One gate per castle. A second gate only scores its stones, at 1 point each.</div>
        <div class="rule info">Moats and balls are checked at the end of the match. Attack actions only count from second ${MATCH.attackPhaseStartS} to the end.</div>
      </div>
    </section>

    <section class="section">
      <h2>Point values</h2>
      <details class="card">
        <summary>Show the full table</summary>
        <table class="table-points">
          <thead><tr><th>Action</th><th>Item</th><th>Points</th></tr></thead>
          <tbody>${table}</tbody>
        </table>
      </details>
    </section>`;
}

// ---------- Painting ----------

function paint() {
  if (!root) return;
  const focus = focusedKey();
  const Y = scoreTeam(st.yellow);
  const B = scoreTeam(st.blue);
  board.innerHTML = boardHTML(Y, B);
  teamsEl.innerHTML = teamHTML('yellow', Y) + teamHTML('blue', B);
  const used = stonesUsed(st.yellow) + stonesUsed(st.blue);
  miniEl.innerHTML = `<span class="t yellow"><i></i>${Y.total}</span><span class="s">vs</span><span class="t blue">${B.total}<i></i></span>`
    + `<span class="s${used >= LIMITS.stonesTotal ? ' full' : ''}">${used} / ${LIMITS.stonesTotal} stones</span>`;
  syncUrl();
  restoreFocus(focus);
  prev = { yellow: Y.total, blue: B.total };
}

export function render(rootEl) {
  destroy();
  root = rootEl;
  st = readUrl();
  let notice = null;
  if (stonesUsed(st.yellow) + stonesUsed(st.blue) > LIMITS.stonesTotal) {
    st.blue = emptyTeamState();
    notice = `The shared link used more than ${LIMITS.stonesTotal} stones, so blue was reset.`;
  }
  root.innerHTML = `<style>${CSS}</style>${staticHTML()}`;
  board = root.querySelector('[data-slot="board"]');
  teamsEl = root.querySelector('[data-slot="teams"]');
  urlInput = root.querySelector('[data-slot="url"]');
  miniEl = root.querySelector('[data-slot="mini"]');
  onClickRef = onClick;
  root.addEventListener('click', onClickRef);
  paint();
  if (notice) toast(notice);
}

export function destroy() {
  clearTimeout(toastTimer);
  dismissToast();
  if (root && onClickRef) root.removeEventListener('click', onClickRef);
  root = null;
  board = null;
  teamsEl = null;
  urlInput = null;
  miniEl = null;
  onClickRef = null;
  st = null;
  prev = null;
}
