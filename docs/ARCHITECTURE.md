# Architecture

Eurobot 2027 Explained is a static single-page site. There is no build step and no runtime dependency:
plain HTML, CSS and native ES modules, served as-is by any static host.

## Layout

```
index.html            App shell: top bar, navigation, <main id="app">, footer
css/styles.css        Design tokens (colours, fonts, radii) and shared components
assets/               Club logo
js/app.js             Hash router, mobile navigation
js/rules.js           Rules data and scoring engine (single source of truth)
js/field.js           Table geometry (mm) and SVG renderer
js/pages/<id>.js      One module per page
tests/                Unit tests for the scoring engine (node:test)
```

## Pages

Each page is an ES module loaded on demand by the router:

```js
export const meta = { title: 'The Grail' };
export function render(root) { /* build the page inside root */ }
export function destroy() { /* cancel timers, animation frames, listeners */ }
```

`destroy()` runs before the next page renders, so every `setTimeout`, `requestAnimationFrame`,
`IntersectionObserver` and document-level listener a page creates must be released there.
Page-specific CSS lives in one `<style>` element inside the page root, with every selector
prefixed by `.page-<id>`.

| Route | Module | Content |
| --- | --- | --- |
| `#/home` | `home.js` | Interactive table map, the four actions, match timeline |
| `#/castle` | `castle.js` | E.1 Build Camelot: build animation, castle simulator |
| `#/grail` | `grail.js` | E.2 The Grail: lift animation, level simulator |
| `#/return` | `return.js` | E.3 Return of the King: parking simulator |
| `#/assault` | `assault.js` | E.4 Assault: attack-phase animation, PAMI and ball simulator |
| `#/match` | `match.js` | Yellow vs blue match simulator with share links |
| `#/faq` | `faq.js` | Pitfalls, unclear rules, full points table |

## Rules and scoring

`js/rules.js` holds every point value and limit (`POINTS`, `LIMITS`, `STONES_PER`, `MATCH`) and the
scoring function `scoreTeam(state)`, which returns the total, a per-line breakdown and warnings for
out-of-range inputs. Pages never hard-code a number; when the organisers publish a new rules version,
only this file changes. The behaviour is covered by `tests/rules.test.mjs`.

## Field geometry

`js/field.js` describes the 3000 x 2000 mm table in millimetres (yellow castle on the left, blue on the
right) and draws it as SVG. Zones carry `data-zone`, `data-id` and `data-team` attributes so pages can
attach hover, click and hit-testing logic. Positions are measured from the annex plan of the rules and are
approximate until the official CAD files are released.

## Conventions

- Colours only through CSS variables, so the theme stays consistent.
- Animations use CSS transitions or `requestAnimationFrame` and respect `prefers-reduced-motion`.
- Pointer events for dragging, so mouse and touch share one code path.
- Layouts must work from 375 px wide without horizontal scrolling.
