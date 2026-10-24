import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  POINTS, LIMITS, PRESETS, emptyTeamState, scoreTeam, stonesUsed, byAction, ballPoints,
} from '../js/rules.js';

const full = { towers: 4, walls: 4, gate: true };

test('an empty team scores 0', () => {
  assert.equal(scoreTeam(emptyTeamState()).total, 0);
});

test('a full castle uses 19 stones and scores 79', () => {
  assert.equal(stonesUsed(full), 19);
  const r = scoreTeam(full);
  assert.equal(r.total, 79);
  assert.equal(byAction(r).castle, 79);
});

test('each construction adds its bonus on top of 1 point per stone', () => {
  assert.equal(scoreTeam({ towers: 1 }).total, POINTS.stoneInBuildZone + POINTS.tower);
  assert.equal(scoreTeam({ walls: 1 }).total, 3 * POINTS.stoneInBuildZone + POINTS.wall);
  assert.equal(scoreTeam({ gate: true }).total, 3 * POINTS.stoneInBuildZone + POINTS.gate);
});

test('extra stones in build zones still score 1 point each', () => {
  assert.equal(scoreTeam({ ...full, looseStones: 3 }).total, 82);
});

test('the Grail scores 5 in the castle plus 5 per level', () => {
  for (let level = 0; level <= LIMITS.grailMaxLevel; level++) {
    assert.equal(scoreTeam({ grailInCastle: true, grailLevel: level }).total, 5 + 5 * level);
  }
});

test('a Grail outside the castle scores nothing and warns', () => {
  const r = scoreTeam({ grailInCastle: false, grailLevel: 3 });
  assert.equal(r.total, 0);
  assert.equal(r.warnings.length, 1);
});

test('return of the king: none 0, partial 5, full 10', () => {
  assert.equal(scoreTeam({ robot: 'none' }).total, 0);
  assert.equal(scoreTeam({ robot: 'partial' }).total, POINTS.returnPartial);
  assert.equal(scoreTeam({ robot: 'full' }).total, POINTS.returnFull);
});

test('balls: 1 or 2 give 5, 3 or more give 20 in total', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 10].map(ballPoints), [0, 5, 5, 20, 20, 20]);
  assert.equal(scoreTeam({ balls: 10 }).total, 20);
});

test('a full assault scores 40', () => {
  assert.equal(scoreTeam({ moats: 3, pamiAttack: true, balls: 3 }).total, 40);
});

test('inputs out of range are clamped and reported', () => {
  const r = scoreTeam({ towers: 9, moats: 7 });
  assert.equal(r.state.towers, LIMITS.towerZones);
  assert.equal(r.state.moats, LIMITS.moatsPerCastle);
  assert.ok(r.warnings.length >= 2);
});

test('a gate takes one of the wall zones', () => {
  assert.equal(scoreTeam({ walls: 5, gate: true }).state.walls, LIMITS.wallZones - 1);
});

test('penalties are subtracted', () => {
  assert.equal(scoreTeam({ towers: 1, penalties: 50 }).total, 6 - 50);
});

test('presets score as documented', () => {
  const totals = Object.fromEntries(PRESETS.map(p => [p.id, scoreTeam(p.state).total]));
  assert.deepEqual(totals, {
    'max-castle': 89,
    'castle-grail': 114,
    'theoretical-max': 154,
    'towers-only': 34,
    'assault-only': 50,
  });
});

test('every preset fits in the shared stone pool', () => {
  for (const p of PRESETS) assert.ok(stonesUsed({ ...emptyTeamState(), ...p.state }) <= LIMITS.stonesTotal);
});
