// Builds dist/languages.svg: share of code by language across all of the owner's
// own repositories (private ones included, forks excluded). Only language names
// and percentages are written.
import { mkdirSync, writeFileSync } from 'node:fs';

const token = process.env.STATS_TOKEN;
if (!token) throw new Error('STATS_TOKEN is not set');
const SHOW = Infinity;
// Repositories that are mostly third-party code (a full WordPress install).
const EXCLUDE = new Set(['CIEB3-Website']);

const totals = new Map();
let cursor = null;
do {
  const query = `query($cursor: String) {
    viewer {
      repositories(first: 100, after: $cursor, ownerAffiliations: OWNER, isFork: false) {
        pageInfo { hasNextPage endCursor }
        nodes { name languages(first: 20) { edges { size node { name color } } } }
      }
    }
  }`;
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-stats' },
    body: JSON.stringify({ query, variables: { cursor } }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(JSON.stringify(json.errors || json));
  const page = json.data.viewer.repositories;
  for (const repo of page.nodes) {
    if (EXCLUDE.has(repo.name)) continue;
    for (const { size, node } of repo.languages.edges) {
      const t = totals.get(node.name) || { size: 0, color: node.color || '#8B949E' };
      t.size += size;
      totals.set(node.name, t);
    }
  }
  cursor = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
} while (cursor);

const all = [...totals.values()].reduce((s, t) => s + t.size, 0);
const langs = [...totals.entries()]
  .map(([name, t]) => ({ name, color: t.color, pct: (t.size * 100) / all }))
  .sort((a, b) => b.pct - a.pct)
  .slice(0, SHOW);
const shown = langs.reduce((s, l) => s + l.pct, 0);

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const COLS = 3, COL_W = 150;
const width = 40 + COLS * COL_W, barWidth = width - 40;
let x = 20;
const bar = langs.map((l) => {
  const w = (l.pct / shown) * barWidth;
  const rect = `<rect x="${x.toFixed(2)}" y="48" width="${w.toFixed(2)}" height="8" fill="${l.color}"/>`;
  x += w;
  return rect;
}).join('');
const legend = langs.map((l, i) => {
  const cx = 20 + (i % COLS) * COL_W, cy = 82 + Math.floor(i / COLS) * 24;
  return `<circle cx="${cx + 5}" cy="${cy - 4}" r="5" fill="${l.color}"/>` +
    `<text x="${cx + 16}" y="${cy}" class="l">${esc(l.name)} ${l.pct < 0.1 ? "&lt;0.1" : l.pct.toFixed(1)}%</text>`;
}).join('\n  ');
const height = Math.max(250, 82 + Math.ceil(langs.length / COLS) * 24);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Most used languages">
  <style>
    .t { font: 600 18px 'Segoe UI', Ubuntu, sans-serif; fill: #2F81F7; }
    .l { font: 400 12px 'Segoe UI', Ubuntu, sans-serif; fill: #8B949E; }
  </style>
  <defs><clipPath id="r"><rect x="20" y="48" width="${barWidth}" height="8" rx="4"/></clipPath></defs>
  <text x="20" y="32" class="t">Most used languages</text>
  <g clip-path="url(#r)">${bar}</g>
  ${legend}
</svg>
`;

mkdirSync('dist', { recursive: true });
writeFileSync('dist/languages.svg', svg);
console.log(langs.map((l) => `${l.name}: ${l.pct.toFixed(2)}%`).join('\n'));
