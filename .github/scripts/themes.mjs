// Makes images that follow light/dark mode by themselves, so the README needs
// one <img> each (GitHub no longer hides #gh-dark-mode-only images, and a
// <picture> cannot sit inside a link).
//  - dist/snake.svg: adds the dark colors of snake-dark.svg as a media query.
//  - dist/tech-<row>.svg: skillicons light + dark in one file.
import { readFileSync, writeFileSync } from 'node:fs';

const DARK = '@media (prefers-color-scheme: dark)';

// Snake
const light = readFileSync('dist/snake.svg', 'utf8');
const dark = readFileSync('dist/snake-dark.svg', 'utf8');
const vars = dark.match(/:root\s*\{([^}]*)\}/);
if (!vars) throw new Error('No color variables in snake-dark.svg');
writeFileSync('dist/snake.svg', light.replace('</style>', `${DARK}{:root{${vars[1]}}}</style>`));

// Tech stack rows
const ROWS = {
  languages: 'ts,js,py,java,kotlin,dart,c',
  frontend: 'react,nextjs,flutter,androidstudio',
  backend: 'nodejs,express,fastapi,supabase,firebase,postgres,mysql,mongodb,pytorch',
  tools: 'docker,aws,linux,arch,git,githubactions,figma',
};

const prefixIds = (svg, p) =>
  svg
    .replace(/\bid="([^"]+)"/g, `id="${p}$1"`)
    .replace(/url\(#([^)]+)\)/g, `url(#${p}$1)`)
    .replace(/href="#([^"]+)"/g, `href="#${p}$1"`);

for (const [name, icons] of Object.entries(ROWS)) {
  const get = async (theme) => {
    const res = await fetch(`https://skillicons.dev/icons?i=${icons}&perline=12&theme=${theme}`);
    if (!res.ok) throw new Error(`skillicons ${name} ${theme}: ${res.status}`);
    return res.text();
  };
  const [l, d] = await Promise.all([get('light'), get('dark')]);
  const open = l.match(/<svg[^>]*>/)[0];
  const inner = (svg, p) => prefixIds(svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, ''), p);
  const out = `${open}<style>.d{display:none}${DARK}{.l{display:none}.d{display:inline}}</style>` +
    `<g class="l">${inner(l, 'l-')}</g><g class="d">${inner(d, 'd-')}</g></svg>\n`;
  writeFileSync(`dist/tech-${name}.svg`, out);
}
console.log('Theme-aware images written');
