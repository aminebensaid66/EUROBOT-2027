// Eurobot 2027 scoring rules (official rules v1.0, FR). Single source of truth:
// every page reads point values and limits from here, never hard-codes them.

export const RULES_VERSION = 'Official rules v1.0 (FR), 17 Oct 2026';

export const MATCH = {
  durationS: 100,        // from the general rules, confirm in the "Réglementation générale"
  attackPhaseStartS: 85, // E.4: attack phase runs from second 85 to the end
};

export const LIMITS = {
  stonesTotal: 30,       // shared by both teams, 10 quarries x 3 stones
  quarries: 10,
  stonesPerQuarry: 3,
  towerZones: 4,         // per castle (T1..T4), read from the plan
  wallZones: 5,          // per castle (B1, B2, D1, D2, P), read from the plan
  gatesMax: 1,           // one gate per castle
  moatsPerCastle: 3,     // read from the plan
  ballsPerTeam: 10,
  courtStorageMax: 3,    // stones that may be stored in the court during the match
  grailMaxLevel: 4,
  grailRoofMinCm: 30,    // level 4: robot roof higher than 30 cm
};

export const STONES_PER = { wall: 3, tower: 1, gate: 3 };

export const POINTS = {
  stoneInBuildZone: 1,
  wall: 5,
  tower: 5,
  gate: 20,
  grailInCastle: 5,
  grailPerLevel: 5,
  returnPartial: 5,
  returnFull: 10,
  moatOccupied: 5,
  pamiAttack: 5,
  ballAtLeastOne: 5,
  ballBonusAtLeastThree: 15,
  ballBonusThreshold: 3,
  fairPlayPenaltyMin: 50,
};

export const GRAIL_LEVELS = [
  { level: 0, label: 'On the floor of the castle', support: 'none' },
  { level: 1, label: '1 flat stone', support: '1 horizontal stone' },
  { level: 2, label: '2 flat stones', support: '2 horizontal stones' },
  { level: 3, label: '3 flat stones or 1 standing stone', support: 'a wall or a tower' },
  { level: 4, label: 'On the robot roof (> 30 cm)', support: 'robot roof, free of any actuator or fixing' },
];

/** Default empty state for one team. */
export function emptyTeamState() {
  return {
    towers: 0,          // complete towers in tower zones
    walls: 0,           // complete walls in wall zones
    gate: false,        // complete gate in a wall zone
    looseStones: 0,     // extra stones in build zones that are not part of a construction
    grailInCastle: false,
    grailLevel: 0,      // 0..4, only counts if grailInCastle
    robot: 'none',      // 'none' | 'partial' | 'full'
    moats: 0,           // enemy moats occupied by at least one PAMI (0..3)
    pamiAttack: false,  // at least one PAMI attacking an enemy PAMI at match end
    balls: 0,           // own balls inside the enemy court at match end
    penalties: 0,       // points removed (fair play etc.)
  };
}

export function stonesUsed(s) {
  return (s.towers || 0) * STONES_PER.tower + (s.walls || 0) * STONES_PER.wall
    + (s.gate ? STONES_PER.gate : 0) + (s.looseStones || 0);
}

/**
 * Score one team. Returns { total, breakdown: [{action, label, points}], warnings: [] }.
 * Points are counted in the team's favour; invalid inputs are clamped and reported.
 */
export function scoreTeam(input) {
  const s = { ...emptyTeamState(), ...input };
  const warnings = [];
  const clamp = (v, lo, hi, name) => {
    const c = Math.max(lo, Math.min(hi, v | 0));
    if (c !== v) warnings.push(`${name} limited to ${lo}..${hi}`);
    return c;
  };
  s.towers = clamp(s.towers, 0, LIMITS.towerZones, 'Towers');
  s.walls = clamp(s.walls, 0, LIMITS.wallZones - (s.gate ? 1 : 0), 'Walls');
  s.moats = clamp(s.moats, 0, LIMITS.moatsPerCastle, 'Moats');
  s.balls = clamp(s.balls, 0, LIMITS.ballsPerTeam, 'Balls');
  s.grailLevel = clamp(s.grailLevel, 0, LIMITS.grailMaxLevel, 'Grail level');

  const b = [];
  const add = (action, label, points) => { if (points) b.push({ action, label, points }); };
  const n = (k, one, many) => `${k} ${k === 1 ? one : many}`;

  const constructionStones = stonesUsed({ ...s, looseStones: 0 });
  add('castle', n(constructionStones + s.looseStones, 'stone', 'stones') + ' in build zones', (constructionStones + s.looseStones) * POINTS.stoneInBuildZone);
  add('castle', n(s.walls, 'wall', 'walls'), s.walls * POINTS.wall);
  add('castle', n(s.towers, 'tower', 'towers'), s.towers * POINTS.tower);
  add('castle', 'Gate', s.gate ? POINTS.gate : 0);

  if (s.grailInCastle) {
    add('grail', 'Grail in the castle', POINTS.grailInCastle);
    add('grail', `Grail level ${s.grailLevel}`, s.grailLevel * POINTS.grailPerLevel);
  } else if (s.grailLevel > 0) {
    warnings.push('Grail level ignored: the Grail is not in the castle');
  }

  if (s.robot === 'partial') add('return', 'Robot partially in throne room', POINTS.returnPartial);
  if (s.robot === 'full') add('return', 'Robot fully in throne room', POINTS.returnFull);

  add('assault', n(s.moats, 'enemy moat', 'enemy moats') + ' occupied', s.moats * POINTS.moatOccupied);
  add('assault', 'PAMI attacking an enemy PAMI', s.pamiAttack ? POINTS.pamiAttack : 0);
  add('assault', 'At least 1 ball in enemy court', s.balls >= 1 ? POINTS.ballAtLeastOne : 0);
  add('assault', `At least ${POINTS.ballBonusThreshold} balls in enemy court`, s.balls >= POINTS.ballBonusThreshold ? POINTS.ballBonusAtLeastThree : 0);

  if (s.penalties) add('penalty', 'Penalties', -Math.abs(s.penalties));

  const total = b.reduce((t, x) => t + x.points, 0);
  return { total, breakdown: b, warnings, state: s };
}

/** Sum of points per action, handy for bars: { castle, grail, return, assault, penalty }. */
export function byAction(result) {
  const out = { castle: 0, grail: 0, return: 0, assault: 0, penalty: 0 };
  for (const x of result.breakdown) out[x.action] += x.points;
  return out;
}

/** Points for the ball action alone, 0 / 5 / 20. */
export function ballPoints(n) {
  return (n >= 1 ? POINTS.ballAtLeastOne : 0) + (n >= POINTS.ballBonusThreshold ? POINTS.ballBonusAtLeastThree : 0);
}

export const PRESETS = [
  { id: 'max-castle', name: 'Full castle + return', note: 'Two-trip build plan', state: { towers: 4, walls: 4, gate: true, robot: 'full' } },
  { id: 'castle-grail', name: 'Castle + Grail on robot', state: { towers: 4, walls: 4, gate: true, robot: 'full', grailInCastle: true, grailLevel: 4 } },
  { id: 'theoretical-max', name: 'Every action in full', state: { towers: 4, walls: 4, gate: true, robot: 'full', grailInCastle: true, grailLevel: 4, moats: 3, pamiAttack: true, balls: 3 } },
  { id: 'towers-only', name: 'Simple: towers only', state: { towers: 4, robot: 'full' } },
  { id: 'assault-only', name: 'Assault only', state: { moats: 3, pamiAttack: true, balls: 3, robot: 'full' } },
];
