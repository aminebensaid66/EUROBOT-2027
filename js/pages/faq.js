// Pitfalls & FAQ page. All numbers come from js/rules.js (and stone sizes from js/field.js).
// Every entry quotes the official rules v1.0 (FR) it is based on; "Our reading" is clearly separated.
import { POINTS, LIMITS, STONES_PER, GRAIL_LEVELS, MATCH, PRESETS, ballPoints, scoreTeam, byAction, RULES_VERSION } from '../rules.js';
import { STONE } from '../field.js';

export const meta = { title: 'Pitfalls & FAQ' };

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const CHIPS = [
  ['all', 'All'],
  ['castle', 'Castle'],
  ['grail', 'Grail'],
  ['assault', 'Assault'],
  ['scoring', 'Scoring'],
];

// Heights in mm, from the stone size (320 x 110 x 110): flat stone = 110 high, standing stone = 320 high.
const FLAT_H = STONE.h;
const STAND_H = STONE.l;
const GATE_H = STAND_H + FLAT_H;
const ATTACK_S = MATCH.durationS - MATCH.attackPhaseStartS;

// Max per action and in total, from the scorer itself (theoretical-max preset: 19 stones, every bonus).
const MAX_RESULT = scoreTeam(PRESETS.find(p => p.id === 'theoretical-max').state);
const MAX = { ...byAction(MAX_RESULT), total: MAX_RESULT.total };
const MAX_STONES = LIMITS.towerZones * STONES_PER.tower + (LIMITS.wallZones - LIMITS.gatesMax) * STONES_PER.wall + LIMITS.gatesMax * STONES_PER.gate;

const ITEMS = [
  {
    tags: ['castle'],
    title: 'Stones stored in the court score nothing',
    ref: 'E.1.b, E.1.c',
    fr: ['Durant le match, il sera possible de stocker jusqu’à 3 pierres dans la cour du château.', '1 point par pierre disposée dans une zone de construction.'],
    rules: [
      `Up to ${LIMITS.courtStorageMax} stones may be stored in the castle court during the match.`,
      `Stones score ${POINTS.stoneInBuildZone} point each only when placed in a build zone (a wall or tower zone of the ramparts).`,
    ],
    reading: `The court is not a build zone, so a stored stone is a buffer worth 0 until it reaches a wall or tower zone. Never keep more than ${LIMITS.courtStorageMax} there.`,
  },
  {
    tags: ['castle'],
    title: 'A second gate only scores its stones',
    ref: 'E.1.b',
    fr: ['Chaque zone ne peut compter qu’une seule construction du type prévu dans la zone et un château ne peut compter qu’une seule porte. Toutes constructions supplémentaire ne rapportera pas les points liées à la construction, les points pour les pierres déposées seront quand même comptabilisés.'],
    rules: [
      'Each zone counts only one construction of the type planned for that zone.',
      `A castle counts only ${LIMITS.gatesMax} gate (+${POINTS.gate}).`,
      `Any extra construction earns no construction points, but its stones still score ${POINTS.stoneInBuildZone} each.`,
    ],
    reading: `A second gate is worth ${STONES_PER.gate * POINTS.stoneInBuildZone} points (its ${STONES_PER.gate} stones), not ${POINTS.gate + STONES_PER.gate}. If a wall zone is still free, the same ${STONES_PER.wall} stones as a wall score ${POINTS.wall + STONES_PER.wall * POINTS.stoneInBuildZone}.`,
  },
  {
    tags: ['castle'],
    title: 'When does a stone count in a zone?',
    ref: 'D.4, E.1.b',
    fr: ['Une pierre est considérée placée dans une zone si tout ou partie de sa projection verticale est dans cette zone, ou sur une pierre déjà valide pour cette zone.', 'Une pierre ne peut pas être comptabilisé pour plusieurs constructions en même temps.'],
    rules: [
      'A stone is in a zone if any part of its vertical projection is in the zone, or if it sits on a stone already valid for that zone.',
      'The line around a rampart zone is part of the zone.',
      'A stone cannot count for several constructions at the same time.',
    ],
    reading: 'The +1 per stone is forgiving: touching the zone is enough. The construction bonus is where precision matters (3 flat stones stacked, or 1 standing stone). A stone overlapping a wall zone and a tower zone helps only one of the two constructions.',
  },
  {
    tags: ['scoring', 'castle'],
    title: `Is ${MAX.total} really the maximum?`,
    ref: 'D.4, E.1.c',
    fr: ['Elles sont au nombre de 30, et sont placées dans les carrières de pierre.', '1 point par pierre disposée dans une zone de construction.'],
    rules: [
      `There are ${LIMITS.stonesTotal} stones in total, in ${LIMITS.quarries} quarries of ${LIMITS.stonesPerQuarry}, shared by both teams.`,
      `Each stone placed in a build zone scores ${POINTS.stoneInBuildZone} point. The rules set no cap.`,
    ],
    reading: `${MAX.total} is a full castle (${MAX_STONES} stones, ${MAX.castle} pts) plus the Grail at level ${LIMITS.grailMaxLevel} (${MAX.grail}), a full return (${MAX.return}) and every assault point (${MAX.assault}). Extra stones in build zones would add ${POINTS.stoneInBuildZone} each, but whether a stone stacked on a finished tower or wall keeps that construction valid is not written. Ask the referees before you plan on it. The match simulator lets you add such stones as "loose stones".`,
  },
  {
    tags: ['grail'],
    title: 'The Grail starts inside the castle',
    ref: 'D.4, E.2.b, E.2.c',
    fr: ['Cour du château : Zones placées sur les cotés la table et entourées par les remparts, elle comprend la salle du trone.', '5 points si le Graal est présent dans le chateau.'],
    rules: [
      'During preparation the Grail is placed fully inside the throne room, not controlled by the robot.',
      'The castle court includes the throne room.',
      `+${POINTS.grailInCastle} if the Grail is in the castle at the end, +${POINTS.grailPerLevel} per level of elevation.`,
    ],
    reading: `A Grail that is never moved is still in the castle, so on our reading it scores ${POINTS.grailInCastle} at level 0. Do not knock it out of the court while you work around the throne room. Each level then adds ${POINTS.grailPerLevel}.`,
  },
  {
    tags: ['grail'],
    title: 'Grail on a gate: no level is listed',
    ref: 'E.2.b',
    fr: ['Le nombre de point dépendra de la hauteur à laquelle le Graal sera en fin de match.'],
    rules: [
      'The robot puts the Grail on a support (stone, construction or robot). Points depend on the height of the Grail at the end of the match.',
      ...GRAIL_LEVELS.filter(l => l.level >= 1).map(l => `Level ${l.level}: ${l.label}.`),
    ],
    reading: `A gate (2 standing stones + 1 flat, about ${GATE_H} mm) is taller than the level 3 supports (${3 * FLAT_H} mm or ${STAND_H} mm), but the rules list no level for it. Level 3 looks like a safe minimum, but nothing in the rules confirms it. Ask the referees if your strategy depends on it.`,
  },
  {
    tags: ['grail'],
    title: `Level ${LIMITS.grailMaxLevel}: Grail resting on a robot roof above ${LIMITS.grailRoofMinCm} cm`,
    ref: 'E.2.b',
    fr: ['Le niveau 4 correspond à une dépose sur le toit du robot (>30cm) mais libre de tout actionneur et moyen de fixation.', 'Un Graal toujours contrôlé par un actionneur à l’issue du match ne sera pas comptabilisé.'],
    rules: [
      `Level ${LIMITS.grailMaxLevel} is a placement on the robot roof (more than ${LIMITS.grailRoofMinCm} cm high), free of any actuator and any means of fixing.`,
      'A Grail still controlled by an actuator at the end of the match scores nothing.',
    ],
    reading: 'The Grail must simply rest on the roof: no gripper holding it, no clip, magnet or screw keeping it in place. Release it before the end, then make sure the robot does not move it again.',
  },
  {
    tags: ['grail'],
    title: 'The Grail must never leave your castle',
    ref: 'E.2.b',
    fr: ['Durant toute la durée du match, le Graal n’a pas le droit de sortir de la cour du château et de ces remparts. Il sera sorti de la table le cas échéant.', 'Il est interdit de déplacer le Graal de l’équipe adverse.'],
    rules: [
      'For the whole match the Grail may not leave the castle court and its ramparts. If it does, it is taken off the table.',
      'Moving the enemy Grail is forbidden.',
      'The Grail may exceed the height limit only in build zones and within the castle. Actuators must respect the height limit at all times.',
    ],
    reading: 'Plan the Grail path so it stays over your own court and ramparts, including while the robot turns. Keep well clear of the enemy Grail.',
  },
  {
    tags: ['assault'],
    title: 'Two PAMIs in one moat count once',
    ref: 'E.4.b, E.4.c',
    fr: ['5 points par douve occupée par l’équipe.'],
    rules: [
      `+${POINTS.moatOccupied} per moat occupied by the team.`,
      'A PAMI is in a moat if any part of its vertical projection is in a moat of the enemy castle at the end of the match.',
    ],
    reading: `Points are per moat, not per PAMI, so two PAMIs in the same moat give ${POINTS.moatOccupied}, not ${POINTS.moatOccupied * 2}. Spread them over the ${LIMITS.moatsPerCastle} enemy moats.`,
  },
  {
    tags: ['assault'],
    title: 'PAMI attack: one coloured actuator, no damage',
    ref: 'E.4.b, E.4.c',
    fr: ['Cette actionneur devra avoir une couleur distincte du reste du PAMI, ne devra pas endommager le PAMI adverse, et seul cet actionneur est autorisé à toucher le PAMI adverse.'],
    rules: [
      'A PAMI attacks an enemy PAMI if one of its actuators touches an enemy PAMI at the end of the match.',
      'That actuator must have a colour distinct from the rest of the PAMI, must not damage the enemy PAMI, and is the only part allowed to touch it.',
      `+${POINTS.pamiAttack} if at least one PAMI attacks an enemy PAMI.`,
    ],
    reading: `One attacking PAMI is enough for the ${POINTS.pamiAttack} points; a second one adds nothing. Paint the actuator a clearly different colour and keep the rest of the PAMI away from the target.`,
  },
  {
    tags: ['castle'],
    title: 'When may you steal enemy stones?',
    ref: 'E.1.b',
    fr: ['Durant le match, il sera possible de voler les pierres du château adverse, seulement si les carrières de pierre sont toutes vides, et sans détruire uniquement le château adverse. Une pénalité minimum de 50 points pour non fair-play sera appliqué le cas échéant.'],
    rules: [
      'Taking stones from the enemy castle is allowed only once all quarries are empty.',
      'It must be done without destroying the enemy castle.',
      `A fair-play penalty of at least ${POINTS.fairPlayPenaltyMin} points applies "where appropriate".`,
    ],
    reading: 'The French wording ("sans détruire uniquement le château adverse") is ambiguous. Our reading: stealing is only possible when every quarry is empty, and breaking enemy constructions earns the penalty. Confirm with the referees before you build a strategy on it.',
  },
  {
    tags: ['scoring'],
    title: 'Anything still held by a robot at the end scores 0',
    ref: 'E.1.b, E.2.b',
    fr: ['Un élément toujours contrôlé par un robot à l’issue du match ne sera pas comptabilisé.'],
    rules: [
      'A game element still controlled by a robot at the end of the match is not counted.',
      'A Grail still controlled by an actuator at the end of the match is not counted.',
    ],
    reading: 'Release every stone and the Grail before the end. A stone still in a gripper at the end is worth nothing, even if it is above a build zone.',
  },
  {
    tags: ['assault'],
    title: 'A PAMI that leaves its stable early is removed',
    ref: 'E.4.b',
    fr: ['Si un PAMI évolue hors de la zone de départ avant la phase d’attaque, il sera retiré de la table et ne sera plus considéré comme étant dans le match.'],
    rules: [
      `The attack phase runs from second ${MATCH.attackPhaseStartS} to the end of the match. Assault actions outside it are not counted.`,
      'A PAMI that moves out of its stable before the attack phase is taken off the table and is out of the match.',
    ],
    reading: `With the ${MATCH.durationS} s match of the general rules, PAMIs have ${ATTACK_S} s to reach the enemy moats. Test the release timing so they cannot leave early, and make them fast enough to arrive in time.`,
  },
  {
    tags: ['assault', 'scoring'],
    title: `Balls: ${ballPoints(POINTS.ballBonusThreshold)} points for ${POINTS.ballBonusThreshold} or more, not per ball`,
    ref: 'E.4.b, E.4.c',
    fr: ['5 points si un boulet est présent dans le chateau adverse.', '15 points supplémentaire si au moins 3 boulets sont présents dans le chateau adverse.'],
    rules: [
      `+${POINTS.ballAtLeastOne} if a ball is in the enemy castle, +${POINTS.ballBonusAtLeastThree} more if at least ${POINTS.ballBonusThreshold} are.`,
      'A ball counts if any part of its vertical projection is in the enemy court at the end of the match.',
      `Each team has ${LIMITS.ballsPerTeam} balls, loaded during preparation into the robot and the PAMIs (max 1 per PAMI).`,
      'Influencing the position or path of enemy balls on purpose is forbidden.',
    ],
    reading: `1 or 2 balls give ${ballPoints(1)}; ${POINTS.ballBonusThreshold} to ${LIMITS.ballsPerTeam} balls give ${ballPoints(POINTS.ballBonusThreshold)}. Extra balls beyond ${POINTS.ballBonusThreshold} are only a safety margin in case some bounce out.`,
  },
];

const TABLE = [
  {
    group: 'Castle (E.1)', max: MAX.castle, rows: [
      ['Stone in a build zone', `${POINTS.stoneInBuildZone} each`, `${MAX_STONES} stones in the max castle`],
      [`Wall (${STONES_PER.wall} flat stones)`, `${POINTS.wall}`, `Up to ${LIMITS.wallZones - LIMITS.gatesMax} walls with a gate`],
      ['Tower (1 standing stone)', `${POINTS.tower}`, `Up to ${LIMITS.towerZones} towers`],
      [`Gate (2 standing + 1 flat)`, `${POINTS.gate}`, `Only one per castle`],
    ],
  },
  {
    group: 'Grail (E.2)', max: MAX.grail, rows: [
      ['Grail in the castle', `${POINTS.grailInCastle}`, 'Counts even at level 0'],
      ['Grail level 1 to 4', `${POINTS.grailPerLevel} per level`, `Level ${LIMITS.grailMaxLevel} = ${LIMITS.grailMaxLevel * POINTS.grailPerLevel}`],
    ],
  },
  {
    group: 'Return of the King (E.3)', max: MAX.return, rows: [
      ['Robot partly in throne room', `${POINTS.returnPartial}`, 'Main robot only, any part of its projection'],
      ['Robot fully in throne room', `${POINTS.returnFull}`, 'All of its projection inside'],
    ],
  },
  {
    group: 'Assault (E.4)', max: MAX.assault, rows: [
      ['Enemy moat occupied', `${POINTS.moatOccupied} each`, `${LIMITS.moatsPerCastle} moats, per moat not per PAMI`],
      ['PAMI attacking an enemy PAMI', `${POINTS.pamiAttack}`, 'Once, at the end of the match'],
      ['At least 1 ball in enemy court', `${POINTS.ballAtLeastOne}`, '1 or 2 balls'],
      [`At least ${POINTS.ballBonusThreshold} balls in enemy court`, `+${POINTS.ballBonusAtLeastThree}`, `${ballPoints(POINTS.ballBonusThreshold)} in total, not per ball`],
    ],
  },
  {
    group: 'Penalty', max: null, rows: [
      ['Fair-play penalty (stealing stones)', `−${POINTS.fairPlayPenaltyMin} minimum`, 'Points removed'],
    ],
  },
];

function renderTable() {
  const body = TABLE.map(g => {
    const head = `<tr class="grp"><th>${esc(g.group)}</th><th class="grp-max">${g.max != null ? `Max ${g.max}` : ''}</th></tr>`;
    const rows = g.rows.map(([label, pts, note]) =>
      `<tr><td>${esc(label)}<span class="sub">${esc(note)}</span></td><td class="pts-cell">${esc(pts)}</td></tr>`
    ).join('');
    return head + rows;
  }).join('');
  return `
    <table class="table-points faq-points">
      <thead><tr><th>What counts</th><th class="pts-head">Points</th></tr></thead>
      <tbody>${body}</tbody>
      <tfoot><tr><td>Maximum per team</td><td class="pts-cell">${MAX.total}</td></tr></tfoot>
    </table>`;
}

function renderItem(item, i) {
  const id = `faq-${i + 1}`;
  const search = [item.title, ...item.rules, item.reading, ...item.fr].join(' ').toLowerCase();
  return `
    <div class="faq-item" data-tags="${item.tags.join(' ')}" data-search="${esc(search)}">
      <h3 class="faq-h">
        <button class="faq-q" type="button" aria-expanded="false" aria-controls="${id}-panel" id="${id}-btn">
          <span class="faq-num">${i + 1}</span>
          <span class="faq-title">${esc(item.title)}</span>
          <span class="faq-tags">${item.tags.map(t => `<span class="badge">${esc(t)}</span>`).join('')}</span>
          <span class="faq-chev" aria-hidden="true"></span>
        </button>
      </h3>
      <div class="faq-panel" id="${id}-panel" role="region" aria-labelledby="${id}-btn">
        <div class="faq-inner">
          <div class="faq-body">
            <h4 class="faq-h4">What the rules say</h4>
            ${item.rules.map(r => `<p class="rule info">${esc(r)}</p>`).join('')}
            <blockquote class="faq-fr" lang="fr"><span class="faq-ref">Official text, ${esc(item.ref)}</span>${item.fr.map(q => `<span class="faq-q-fr">« ${esc(q)} »</span>`).join('')}</blockquote>
            <h4 class="faq-h4">Our reading</h4>
            <p class="faq-reading">${esc(item.reading)}</p>
          </div>
        </div>
      </div>
    </div>`;
}

const STYLE = `
<style>
.page-faq .faq-lead-note { margin-top: 8px; }
.page-faq .faq-search { display: grid; gap: 12px; margin-bottom: 14px; }
.page-faq .faq-search-row { position: relative; }
.page-faq .faq-input { width: 100%; font: inherit; font-size: 16px; padding: 12px 14px 12px 42px; border-radius: 12px; border: 1px solid var(--line); background: var(--surface); color: var(--text); box-shadow: var(--shadow); }
.page-faq .faq-input::placeholder { color: var(--muted); }
.page-faq .faq-input:focus { outline: 3px solid color-mix(in srgb, var(--accent) 40%, transparent); outline-offset: 0; border-color: var(--accent); }
.page-faq .faq-search-row::before { content: ''; position: absolute; left: 16px; top: 15px; width: 12px; height: 12px; border: 2px solid var(--muted); border-radius: 50%; pointer-events: none; }
.page-faq .faq-search-row::after { content: ''; position: absolute; left: 27px; top: 26px; width: 6px; height: 2px; background: var(--muted); transform: rotate(45deg); pointer-events: none; }
.page-faq .faq-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.page-faq .faq-chip { border: 1px solid var(--line); background: var(--surface); color: var(--muted); border-radius: 999px; padding: 6px 13px; cursor: pointer; font: inherit; font-weight: 500; font-size: .9rem; transition: background .2s, color .2s; }
.page-faq .faq-chip:hover { color: var(--text); background: var(--surface-2); }
.page-faq .faq-chip[aria-pressed="true"] { background: var(--text); color: var(--bg); border-color: var(--text); }
.page-faq .faq-chip:focus-visible, .page-faq .faq-q:focus-visible, .page-faq .faq-input:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
.page-faq .faq-count { color: var(--muted); font-size: .9rem; margin: 0 0 12px; }
.page-faq .faq-empty { color: var(--muted); padding: 18px; text-align: center; border: 1px dashed var(--line); border-radius: var(--radius); }
.page-faq .faq-list { display: grid; gap: 10px; }
.page-faq .faq-item { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); box-shadow: var(--shadow); overflow: hidden; transition: border-color .3s var(--ease); }
.page-faq .faq-item.open { border-color: color-mix(in srgb, var(--accent) 50%, var(--line)); }
.page-faq .faq-item[hidden] { display: none; }
.page-faq .faq-h { margin: 0; font-family: var(--font); font-size: inherit; letter-spacing: normal; line-height: inherit; }
.page-faq .faq-q { display: flex; width: 100%; align-items: center; gap: 12px; padding: 14px 16px; background: none; border: 0; color: var(--text); text-align: left; cursor: pointer; font: inherit; font-weight: 600; }
.page-faq .faq-q:hover .faq-title { color: var(--accent); }
.page-faq .faq-num { flex: none; width: 28px; height: 28px; border-radius: 50%; background: var(--surface-2); display: grid; place-items: center; font-size: .85rem; font-weight: 700; color: var(--accent); font-variant-numeric: tabular-nums; }
.page-faq .faq-title { flex: 1; min-width: 0; font-size: 1rem; line-height: 1.35; overflow-wrap: anywhere; transition: color .2s; }
.page-faq .faq-tags { display: flex; gap: 6px; flex: none; flex-wrap: wrap; justify-content: flex-end; max-width: 40%; }
.page-faq .faq-tags .badge { text-transform: capitalize; }
.page-faq .faq-chev { flex: none; width: 28px; height: 28px; display: grid; place-items: center; color: var(--muted); transition: transform .32s var(--ease); }
.page-faq .faq-chev::before { content: ''; width: 9px; height: 9px; border-right: 2px solid currentColor; border-bottom: 2px solid currentColor; transform: translateY(-3px) rotate(45deg); }
.page-faq .faq-item.open .faq-chev { transform: rotate(180deg); }
.page-faq .faq-panel { display: grid; grid-template-rows: 0fr; transition: grid-template-rows .32s var(--ease); }
.page-faq .faq-item.open .faq-panel { grid-template-rows: 1fr; }
.page-faq .faq-inner { min-height: 0; overflow: hidden; visibility: hidden; transition: visibility 0s linear .32s; }
.page-faq .faq-item.open .faq-inner { visibility: visible; transition-delay: 0s; }
.page-faq .faq-body { padding: 0 16px 16px 56px; opacity: 0; transform: translateY(-6px); transition: opacity .2s, transform .32s var(--ease); }
.page-faq .faq-item.open .faq-body { opacity: 1; transform: none; transition-delay: .06s; }
.page-faq .faq-h4 { font-family: var(--font); font-size: .75rem; text-transform: uppercase; letter-spacing: .09em; color: var(--muted); margin: 14px 0 8px; font-weight: 700; }
.page-faq .faq-body .rule { margin-bottom: 6px; }
.page-faq .faq-reading { margin: 0; padding: 10px 12px; border-left: 3px solid var(--accent-2); background: var(--surface-2); border-radius: 10px; font-size: .95rem; }
.page-faq .faq-fr { margin: 8px 0 0; padding: 8px 12px; border-radius: 10px; border: 1px dashed var(--line); font-size: .86rem; color: var(--muted); font-style: italic; display: grid; gap: 4px; }
.page-faq .faq-ref { font-style: normal; font-weight: 600; font-size: .72rem; text-transform: uppercase; letter-spacing: .08em; }
.page-faq .faq-list-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin: 0 0 12px; }
.page-faq .faq-list-head .faq-count { margin: 0; }
.page-faq .faq-note { color: var(--muted); font-size: .88rem; margin: 12px 0 0; }
.page-faq .card h3 { margin-bottom: .6em; }
.page-faq .faq-points-wrap { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); padding: 6px 16px; box-shadow: var(--shadow); }
.page-faq .faq-points { table-layout: fixed; }
.page-faq .faq-points th, .page-faq .faq-points td { vertical-align: top; overflow-wrap: anywhere; }
.page-faq .faq-points thead th.pts-head { width: 32%; text-align: right; }
.page-faq .faq-points tr.grp th { background: var(--surface-2); color: var(--text); text-transform: none; letter-spacing: 0; font-size: .9rem; font-weight: 700; padding: 10px; }
.page-faq .faq-points tr.grp th.grp-max { text-align: right; color: var(--accent); }
.page-faq .faq-points .sub { display: block; color: var(--muted); font-size: .84rem; font-weight: 400; margin-top: 2px; }
.page-faq .faq-points td.pts-cell { text-align: right; font-weight: 700; white-space: nowrap; }
.page-faq .faq-points tfoot td { font-weight: 700; border-bottom: 0; padding-top: 12px; }
.page-faq .faq-points tfoot td.pts-cell { color: var(--accent); }
.page-faq .faq-links { display: flex; flex-wrap: wrap; gap: 8px; }
.page-faq .faq-links .btn { max-width: 100%; }
@media (max-width: 560px) {
  .page-faq .faq-tags { display: none; }
  .page-faq .faq-body { padding-left: 16px; }
  .page-faq .faq-q { padding: 14px 12px; gap: 10px; }
  .page-faq .faq-points-wrap { padding: 4px 10px; }
  .page-faq .faq-points thead th.pts-head { width: 36%; }
}
@media (prefers-reduced-motion: reduce) {
  .page-faq .faq-panel, .page-faq .faq-inner, .page-faq .faq-body, .page-faq .faq-chev, .page-faq .faq-item { transition: none !important; }
}
</style>`;

let ac = null;

export function render(root) {
  destroy();
  ac = new AbortController();
  const { signal } = ac;

  root.innerHTML = `${STYLE}
    <div class="hero">
      <span class="eyebrow">Read this before you build</span>
      <h1>Pitfalls &amp; FAQ</h1>
      <p class="lead">The mistakes that cost teams points, and the rules that are easy to misread. Each entry shows what the rules say and how we read it.</p>
    </div>
    <p class="story">Many a fine castle has fallen to one misread line in the rulebook.</p>

    <div class="card faq-lead-note">
      <div class="rule warn">Our readings are not official rulings. Only the official rules v1.0 and the referees' FAQ are authoritative. When in doubt, ask the referees.</div>
    </div>

    <section class="section" aria-labelledby="faq-list-title">
      <h2 id="faq-list-title">Common mistakes and unclear points</h2>
      <div class="faq-search">
        <div class="faq-search-row">
          <input class="faq-input" type="search" placeholder="Search: stone, gate, moat, balls..." aria-label="Search pitfalls" autocomplete="off" spellcheck="false">
        </div>
        <div class="faq-chips" role="group" aria-label="Filter by action">
          ${CHIPS.map(([id, label], i) => `<button class="faq-chip" type="button" data-filter="${id}" aria-pressed="${i === 0}">${label}</button>`).join('')}
        </div>
      </div>
      <div class="faq-list-head">
        <p class="faq-count" aria-live="polite"></p>
        <button class="btn small faq-all" type="button" aria-pressed="false">Open all</button>
      </div>
      <div class="faq-list">${ITEMS.map(renderItem).join('')}</div>
      <p class="faq-empty" hidden>No entry matches. Try a shorter word, or check the full points table below.</p>
    </section>

    <section class="section" aria-labelledby="faq-not-title">
      <h2 id="faq-not-title">Not covered on this page</h2>
      <div class="card">
        <p>The Camelot rules (v1.0) only describe the table, the game elements and the four actions. They point to the separate general rules (Réglementation générale) for the rest:</p>
        <p class="rule info">Match length. This site uses ${MATCH.durationS} s, which is not stated in the Camelot document: check the general rules.</p>
        <p class="rule info">Robot size and the height limit (the Camelot rules refer to it without giving values).</p>
        <p class="rule info">PAMI construction rules (the Grail must follow them, but must be bigger than a 60 mm cube).</p>
        <p class="rule info">Homologation, match procedure and general penalties.</p>
      </div>
    </section>

    <section class="section" aria-labelledby="faq-table-title">
      <h2 id="faq-table-title">Full points table</h2>
      <div class="faq-points-wrap">${renderTable()}</div>
      <p class="faq-note">Maximum per team: ${MAX.total}, with the ${MAX_STONES} stones of a full castle. See entry 4 about extra stones.</p>
    </section>

    <section class="section" aria-labelledby="faq-links-title">
      <h2 id="faq-links-title">Go to the source</h2>
      <div class="card">
        <div class="faq-links">
          <a class="btn" href="https://www.eurobot.org/" target="_blank" rel="noopener">Official site</a>
          <a class="btn" href="https://www.eurobot.org/faq/" target="_blank" rel="noopener">Official FAQ</a>
          <a class="btn primary" href="mailto:referee@planete-sciences.org">Ask the referees</a>
        </div>
        <p class="faq-note">Rules version: ${esc(RULES_VERSION)}. Referee contact: referee@planete-sciences.org.</p>
      </div>
    </section>`;

  const items = [...root.querySelectorAll('.faq-item')];
  const input = root.querySelector('.faq-input');
  const chips = [...root.querySelectorAll('.faq-chip')];
  const count = root.querySelector('.faq-count');
  const empty = root.querySelector('.faq-empty');
  const list = root.querySelector('.faq-list');
  let filter = 'all';

  function applyFilter() {
    const words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const it of items) {
      const tagOk = filter === 'all' || it.dataset.tags.split(' ').includes(filter);
      const textOk = words.every(w => it.dataset.search.includes(w));
      it.hidden = !(tagOk && textOk);
      if (!it.hidden) shown++;
    }
    count.textContent = shown === items.length ? `Showing all ${items.length} entries` : `Showing ${shown} of ${items.length} entries`;
    empty.hidden = shown > 0;
  }

  input.addEventListener('input', applyFilter, { signal });
  for (const chip of chips) {
    chip.addEventListener('click', () => {
      filter = chip.dataset.filter;
      for (const c of chips) c.setAttribute('aria-pressed', String(c === chip));
      applyFilter();
    }, { signal });
  }
  const allBtn = root.querySelector('.faq-all');
  function syncAll() {
    const allOpen = items.every(it => it.classList.contains('open'));
    allBtn.textContent = allOpen ? 'Close all' : 'Open all';
    allBtn.setAttribute('aria-pressed', String(allOpen));
  }
  allBtn.addEventListener('click', () => {
    const open = !items.every(it => it.classList.contains('open'));
    for (const it of items) {
      it.classList.toggle('open', open);
      it.querySelector('.faq-q').setAttribute('aria-expanded', String(open));
    }
    syncAll();
  }, { signal });
  list.addEventListener('click', e => {
    const btn = e.target.closest('.faq-q');
    if (!btn) return;
    const open = btn.closest('.faq-item').classList.toggle('open');
    btn.setAttribute('aria-expanded', String(open));
    syncAll();
  }, { signal });

  applyFilter();
}

export function destroy() {
  if (ac) ac.abort();
  ac = null;
}
