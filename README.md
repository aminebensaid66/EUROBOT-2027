<p align="center">
  <img src="assets/aerobotix-logo.png" alt="INSAT Aerobotix" height="72">
</p>

<h1 align="center">Eurobot 2027 Explained</h1>

<p align="center">
  The Eurobot 2027 <b>Camelot</b> rules, explained with animations and interactive point simulators.<br>
  Made by <b>INSAT Aerobotix</b> for every team preparing the 2027 season.
</p>

<p align="center">
  <a href="../../actions/workflows/ci.yml"><img alt="CI" src="../../actions/workflows/ci.yml/badge.svg"></a>
  <img alt="No build step" src="https://img.shields.io/badge/build-none-2fc7ff">
  <img alt="Vanilla JS" src="https://img.shields.io/badge/vanilla-ES%20modules-7b61ff">
</p>

![Home page](docs/screenshots/home.png)

## Why

The rulebook is dense, written in French, and its scoring has traps (one gate per castle, balls that do not
score per ball, PAMIs removed if they leave their stable early). This site turns each action into a short
animation, a set of "counts / does not count" cards and a simulator where you can try things and watch the
score change.

## Features

- **Interactive table map**: hover or tap any zone (throne room, ramparts, moats, stables, quarries) to see its
  size and how it scores.
- **Build Camelot (E.1)**: animated wall, tower and gate builds, plus a castle simulator where you click zones
  to stack stones.
- **The Grail (E.2)**: side-view lift animation and a level simulator, from the floor to the robot roof.
- **Return of the King (E.3)**: drag your robot over the throne room and see partial or full parking.
- **Assault (E.4)**: 100 s timeline of the attack phase, draggable PAMIs, tap-to-throw balls with real hit
  testing on moats and court.
- **Match simulator**: yellow vs blue with the shared 30-stone pool, strategy presets and shareable links.
- **Pitfalls & FAQ**: the unclear points of the rules, each with the original French text and our reading.
- Responsive from 375 px, keyboard accessible, respects reduced motion.

| Build Camelot | Assault | Match simulator |
| --- | --- | --- |
| ![Castle](docs/screenshots/castle.png) | ![Assault](docs/screenshots/assault.png) | ![Match](docs/screenshots/match.png) |

## Run locally

The site is plain HTML, CSS and ES modules. ES modules need an HTTP server, so open it through one:

```bash
git clone https://github.com/aminebensaid66/EUROBOT-2027.git
cd EUROBOT-2027
npm start            # or: python3 -m http.server 8080
```

Then open http://localhost:8080.

## Tests

The scoring engine is covered by unit tests using the built-in Node test runner (Node 18+):

```bash
npm test
```

## Deployment

Every push to `main` runs the tests and deploys the site to GitHub Pages
(`.github/workflows/pages.yml`). In the repository settings, set **Pages > Source** to **GitHub Actions**.

## Updating the rules

All point values and limits live in [`js/rules.js`](js/rules.js). When the organisers publish a new version
of the rules or answer a FAQ question, change the numbers there and run `npm test`; every page picks up the
change. Field positions live in [`js/field.js`](js/field.js). See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Disclaimer

This is an unofficial guide based on the official Eurobot 2027 rules v1.0 (French). Only the official rules
and the referees' answers on the [Eurobot FAQ](https://www.eurobot.org/faq/) are authoritative. Zone positions
are approximate until the official CAD files are published. The match length comes from the general rules.
