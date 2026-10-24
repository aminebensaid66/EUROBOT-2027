// App shell: hash router. Each page is an ES module in js/pages/<id>.js exporting
//   export const meta = { title: '...' }
//   export function render(root)   // root is an empty <section>; build the page inside it
//   export function destroy()      // optional: stop timers / animation frames
import { RULES_VERSION } from './rules.js';

export const PAGES = [
  { id: 'home', label: 'The table' },
  { id: 'castle', label: 'Build Camelot' },
  { id: 'grail', label: 'The Grail' },
  { id: 'return', label: 'Return of the King' },
  { id: 'assault', label: 'Assault' },
  { id: 'match', label: 'Match simulator' },
  { id: 'faq', label: 'Pitfalls & FAQ' },
];

const main = document.getElementById('app');
const nav = document.getElementById('nav');
let current = null;

function buildNav() {
  nav.innerHTML = PAGES.map(p => `<a href="#/${p.id}" data-id="${p.id}">${p.label}</a>`).join('');
  document.getElementById('rules-version').textContent = RULES_VERSION;
}

async function route() {
  const id = (location.hash.replace(/^#\/?/, '') || 'home').split('?')[0];
  const page = PAGES.find(p => p.id === id) || PAGES[0];
  for (const a of nav.querySelectorAll('a')) a.classList.toggle('active', a.dataset.id === page.id);
  if (current?.destroy) { try { current.destroy(); } catch (e) { console.error(e); } }
  main.innerHTML = '';
  const root = document.createElement('section');
  root.className = `page page-${page.id}`;
  main.appendChild(root);
  try {
    current = await import(`./pages/${page.id}.js`);
    current.render(root);
    document.title = `${current.meta?.title || page.label} · Eurobot 2027 Explained`;
  } catch (e) {
    console.error(e);
    root.innerHTML = `<div class="card"><h2>${page.label}</h2><p>This page failed to load.</p></div>`;
  }
  window.scrollTo(0, 0);
  document.body.classList.remove('nav-open');
}

document.getElementById('nav-toggle').addEventListener('click', () => document.body.classList.toggle('nav-open'));
buildNav();
window.addEventListener('hashchange', route);
route();
