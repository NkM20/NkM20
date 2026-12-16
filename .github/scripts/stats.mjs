// Builds dist/stats.svg from the GitHub GraphQL API.
// Uses STATS_TOKEN (read-only token of the profile owner) so private work is counted.
// Only totals are written: no repository names, no code.
import { mkdirSync, writeFileSync } from 'node:fs';

const token = process.env.STATS_TOKEN;
if (!token) throw new Error('STATS_TOKEN is not set');

const query = `{
  viewer {
    pullRequests { totalCount }
    contributionsCollection { contributionCalendar { totalContributions } }
    repositoriesContributedTo(includeUserRepositories: true, contributionTypes: [COMMIT, PULL_REQUEST]) { totalCount }
    repositories(ownerAffiliations: OWNER, isFork: false) { totalCount }
  }
}`;

const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-stats' },
  body: JSON.stringify({ query }),
});
const json = await res.json();
if (!res.ok || json.errors) throw new Error(JSON.stringify(json.errors || json));
const v = json.data.viewer;

// All commits authored by the owner, private repositories included (needs Contents: read).
const login = process.env.GITHUB_REPOSITORY_OWNER || 'NkM20';
const search = await fetch(`https://api.github.com/search/commits?q=author:${login}&per_page=1`, {
  headers: { Authorization: `bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'profile-stats' },
});
const commits = (await search.json()).total_count;
if (!search.ok || typeof commits !== 'number') throw new Error('Could not count commits');

const rows = [
  ['Commits', commits],
  ['Pull requests', v.pullRequests.totalCount],
  ['Contributions (last year)', v.contributionsCollection.contributionCalendar.totalContributions],
  ['Repositories contributed to', v.repositoriesContributedTo.totalCount],
  ['Own repositories', v.repositories.totalCount],
];

const n = (x) => x.toLocaleString('en-US');
const height = 250; // same height as the languages card
const step = (height - 90) / (rows.length - 1);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="${height}" viewBox="0 0 300 ${height}" role="img" aria-label="GitHub stats">
  <style>
    .t { font: 600 18px 'Segoe UI', Ubuntu, sans-serif; fill: #2F81F7; }
    .l { font: 600 14px 'Segoe UI', Ubuntu, sans-serif; fill: #8B949E; }
    .v { font: 700 14px 'Segoe UI', Ubuntu, sans-serif; fill: #8B949E; }
  </style>
  <text x="20" y="32" class="t">GitHub stats</text>
${rows.map(([label, value], i) => `  <text x="20" y="${Math.round(72 + i * step)}" class="l">${label}</text>
  <text x="280" y="${Math.round(72 + i * step)}" class="v" text-anchor="end">${n(value)}</text>`).join('\n')}
</svg>
`;

mkdirSync('dist', { recursive: true });
writeFileSync('dist/stats.svg', svg);
console.log(rows.map(([l, v]) => `${l}: ${v}`).join('\n'));
