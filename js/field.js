// Field geometry and SVG drawing for the Eurobot 2027 table.
// Coordinates in millimetres. SVG viewBox is 0 0 3000 2000:
//   x runs along the 3000 mm length, yellow castle on the left (x = 0), blue on the right.
//   y runs across the 2000 mm width, y = 0 is the back border, y = 2000 is the public side.
// Positions are measured from the annex plan (fig. 8) and the 3D views; they are
// APPROXIMATE until the official CAD is published. Keep all geometry in this file.

export const TABLE = { w: 3000, h: 2000, border: 22 };

export const COLORS = {
  yellow: 'var(--team-yellow)',
  blue: 'var(--team-blue)',
};

const yellowCastle = {
  throne: { x: 0, y: 750, w: 500, h: 500 },
  court: [[0, 500], [500, 500], [860, 850], [860, 1150], [500, 1500], [0, 1500]],
  // Wall zones are 200 x 400 mm rectangles, given by centre, size and rotation (deg).
  walls: [
    { id: 'B1', cx: 200, cy: 1600, w: 400, h: 200, rot: 0 },
    { id: 'B2', cx: 200, cy: 400, w: 400, h: 200, rot: 0 },
    { id: 'D1', cx: 680, cy: 1425, w: 400, h: 200, rot: -44 },
    { id: 'D2', cx: 680, cy: 575, w: 400, h: 200, rot: 44 },
    { id: 'P', cx: 860, cy: 1000, w: 200, h: 400, rot: 0, gateSpot: true },
  ],
  // Tower zones are circles of 200 mm diameter.
  towers: [
    { id: 'T1', cx: 500, cy: 1600, r: 100 },
    { id: 'T2', cx: 500, cy: 400, r: 100 },
    { id: 'T3', cx: 860, cy: 1250, r: 100 },
    { id: 'T4', cx: 860, cy: 750, r: 100 },
  ],
  moats: [
    { id: 'M1', cx: 815, cy: 1560, w: 400, h: 200, rot: -44 },
    { id: 'M2', cx: 1055, cy: 1000, w: 190, h: 400, rot: 0 },
    { id: 'M3', cx: 815, cy: 440, w: 400, h: 200, rot: 44 },
  ],
  // PAMI start areas ("stables"), 200 x 300 mm, in the corners.
  stables: [
    { id: 'S1', x: 0, y: 1700, w: 200, h: 300 },
    { id: 'S2', x: 0, y: 0, w: 200, h: 300 },
  ],
};

function mirrorX(c) {
  const mx = x => TABLE.w - x;
  return {
    throne: { ...c.throne, x: TABLE.w - c.throne.x - c.throne.w },
    court: c.court.map(([x, y]) => [mx(x), y]),
    walls: c.walls.map(z => ({ ...z, cx: mx(z.cx), rot: -z.rot })),
    towers: c.towers.map(z => ({ ...z, cx: mx(z.cx) })),
    moats: c.moats.map(z => ({ ...z, cx: mx(z.cx), rot: -z.rot })),
    stables: c.stables.map(z => ({ ...z, x: TABLE.w - z.x - z.w })),
  };
}

export const CASTLES = { yellow: yellowCastle, blue: mirrorX(yellowCastle) };

// 10 quarries of 3 stones (320 x 110 mm footprint, stacked flat).
export const QUARRIES = [
  { id: 'C1', cx: 750, cy: 110, rot: 0 },
  { id: 'C2', cx: 1200, cy: 110, rot: 0 },
  { id: 'C3', cx: 1800, cy: 110, rot: 0 },
  { id: 'C4', cx: 2250, cy: 110, rot: 0 },
  { id: 'C5', cx: 750, cy: 1890, rot: 0 },
  { id: 'C6', cx: 1200, cy: 1890, rot: 0 },
  { id: 'C7', cx: 1800, cy: 1890, rot: 0 },
  { id: 'C8', cx: 2250, cy: 1890, rot: 0 },
  { id: 'C9', cx: 1500, cy: 620, rot: 90 },
  { id: 'C10', cx: 1500, cy: 1380, rot: 90 },
];

export const STONE = { l: 320, w: 110, h: 110 };

export const ZONE_INFO = {
  throne: { name: 'Throne room', fr: 'Salle du trône', text: 'Robot start and finish area, 500 x 500 mm, in team colour. Ending here scores 5 (partly) or 10 (fully).' },
  court: { name: 'Castle court', fr: 'Cour du château', text: 'The area inside your ramparts, including the throne room. The Grail must stay in the court or on its ramparts. You may store up to 3 stones here during the match. Enemy balls landing here score for them.' },
  wall: { name: 'Wall zone', fr: 'Rempart (mur)', text: '200 x 400 mm rectangle. Holds one wall (3 flat stones, +5) or the gate (2 standing + 1 flat, +20). Each stone in it scores +1.' },
  tower: { name: 'Tower zone', fr: 'Rempart (tour)', text: 'Circle of 200 mm diameter. Holds one tower: 1 standing stone, +5 plus +1 for the stone.' },
  moat: { name: 'Moat', fr: 'Douve', text: 'Target for ENEMY PAMIs during the attack phase: +5 for them per moat occupied at match end.' },
  stable: { name: 'Stable', fr: 'Écurie', text: 'PAMI start area, 200 x 300 mm. A PAMI leaving it before second 85 is removed.' },
  quarry: { name: 'Stone quarry', fr: 'Carrière de pierre', text: '3 stones (320 x 110 x 110 mm cardboard boxes) stacked flat. 10 quarries, 30 stones shared by both teams.' },
};

const NS = 'http://www.w3.org/2000/svg';

/** Create an SVG element with attributes. */
export function el(tag, attrs = {}, children = []) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v);
  for (const c of children) n.appendChild(c);
  return n;
}

/** Rectangle given by centre, size and rotation. */
export function rotRect(z, attrs = {}) {
  return el('rect', {
    x: z.cx - z.w / 2, y: z.cy - z.h / 2, width: z.w, height: z.h,
    transform: z.rot ? `rotate(${z.rot} ${z.cx} ${z.cy})` : null, ...attrs,
  });
}

/**
 * Draw the full table. Returns { svg, layers } where layers.zones / layers.items / layers.overlay
 * are <g> groups pages can add to. Every zone element gets data-zone (type) and data-id,
 * data-team so pages can attach hover and click handlers.
 * opts: { labels: true, quarries: true, only: 'yellow' | 'blue' | null, className }
 */
export function drawField(opts = {}) {
  const { labels = true, quarries = true, className = '' } = opts;
  const svg = el('svg', { viewBox: `-30 -30 ${TABLE.w + 60} ${TABLE.h + 60}`, class: `field ${className}`, role: 'img', 'aria-label': 'Eurobot 2027 playing field, top view' });
  const zones = el('g', { class: 'layer-zones' });
  const items = el('g', { class: 'layer-items' });
  const overlay = el('g', { class: 'layer-overlay' });

  svg.appendChild(el('rect', { x: -22, y: -22, width: TABLE.w + 44, height: TABLE.h + 44, rx: 8, class: 'f-border' }));
  svg.appendChild(el('rect', { x: 0, y: 0, width: TABLE.w, height: TABLE.h, class: 'f-ground' }));
  // central bridge
  svg.appendChild(el('rect', { x: 1300, y: 850, width: 400, height: 300, class: 'f-bridge' }));

  for (const team of ['yellow', 'blue']) {
    const c = CASTLES[team];
    const g = el('g', { class: `castle castle-${team}`, 'data-team': team });
    g.appendChild(el('polygon', { points: c.court.map(p => p.join(',')).join(' '), class: `f-court team-${team}`, 'data-zone': 'court', 'data-id': 'court', 'data-team': team }));
    g.appendChild(el('rect', { x: c.throne.x, y: c.throne.y, width: c.throne.w, height: c.throne.h, class: `f-throne team-${team}`, 'data-zone': 'throne', 'data-id': 'throne', 'data-team': team }));
    for (const m of c.moats) g.appendChild(rotRect(m, { class: 'f-moat', 'data-zone': 'moat', 'data-id': m.id, 'data-team': team }));
    for (const w of c.walls) g.appendChild(rotRect(w, { class: 'f-wall', 'data-zone': 'wall', 'data-id': w.id, 'data-team': team }));
    for (const t of c.towers) g.appendChild(el('circle', { cx: t.cx, cy: t.cy, r: t.r, class: 'f-tower', 'data-zone': 'tower', 'data-id': t.id, 'data-team': team }));
    for (const s of c.stables) g.appendChild(el('rect', { x: s.x, y: s.y, width: s.w, height: s.h, class: `f-stable team-${team}`, 'data-zone': 'stable', 'data-id': s.id, 'data-team': team }));
    if (labels) {
      for (const z of [...c.walls, ...c.towers]) {
        const t = el('text', { x: z.cx, y: z.cy + 22, class: 'f-label' }); t.textContent = z.id; g.appendChild(t);
      }
    }
    zones.appendChild(g);
  }

  if (quarries) {
    for (const q of QUARRIES) {
      const qg = el('g', { class: 'f-quarry', 'data-zone': 'quarry', 'data-id': q.id, transform: `rotate(${q.rot} ${q.cx} ${q.cy})` });
      qg.appendChild(el('rect', { x: q.cx - STONE.l / 2, y: q.cy - STONE.w / 2, width: STONE.l, height: STONE.w, class: 'f-stone', rx: 6 }));
      if (labels) { const t = el('text', { x: q.cx, y: q.cy + 20, class: 'f-label f-label-dark' }); t.textContent = q.id; qg.appendChild(t); }
      zones.appendChild(qg);
    }
  }

  svg.append(zones, items, overlay);
  return { svg, layers: { zones, items, overlay } };
}

/** Convert a pointer event to field millimetres. */
export function toField(svg, evt) {
  const pt = svg.createSVGPoint();
  pt.x = evt.clientX; pt.y = evt.clientY;
  return pt.matrixTransform(svg.getScreenCTM().inverse());
}
