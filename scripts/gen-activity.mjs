import fs from 'node:fs';

const USER = process.env.GH_USER || 'dinhtuandev';
const OUT = 'assets/activity.svg';
const TOKEN = process.env.GITHUB_TOKEN;

const headers = { 'User-Agent': 'activity-panel', Accept: 'application/vnd.github+json' };
if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;

const api = async (path, auth = true) => {
  const h = { ...headers };
  if (!auth) delete h.Authorization;
  const res = await fetch(`https://api.github.com/${path}`, { headers: h });
  if (res.status === 401 && auth) return api(path, false);
  if (!res.ok) throw new Error(`${path} -> ${res.status} ${res.statusText}`);
  return res.json();
};

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const clip = (s, n) => {
  if (s.length <= n) return s;
  const cut = s.slice(0, n - 1);
  const space = cut.lastIndexOf(' ');
  return (space > n * 0.6 ? cut.slice(0, space) : cut).trimEnd() + '…';
};

const CH = 8.15;
const LANGS = 10;
const BAR_W = 240;

const [user, repos] = await Promise.all([
  api(`users/${USER}`),
  api(`users/${USER}/repos?per_page=100&sort=pushed&type=owner`),
]);

const own = repos.filter((r) => !r.fork);
const stars = own.reduce((n, r) => n + r.stargazers_count, 0);
const forks = own.reduce((n, r) => n + r.forks_count, 0);

const counts = new Map();
for (const r of own) if (r.language) counts.set(r.language, (counts.get(r.language) || 0) + 1);
const total = [...counts.values()].reduce((a, b) => a + b, 0) || 1;
const langs = [...counts.entries()]
  .sort((a, b) => b[1] - a[1])
  .slice(0, LANGS)
  .map(([name, n]) => ({ name, pct: Math.round((n / total) * 100), n }));

const recent = [...own]
  .filter((r) => r.pushed_at)
  .sort((a, b) => b.pushed_at.localeCompare(a.pushed_at))
  .slice(0, 3)
  .map((r) => ({ date: r.pushed_at.slice(0, 10), name: r.name, desc: clip(r.description || r.language || 'no description', 38) }));

const lastPush = recent[0]?.date || '—';
const COLORS = ['#F89820', '#3178C6', '#A97BFF', '#F7DF1E', '#00ADD8', '#E5484D'];

let y = 74;
const body = [];
const line = (text, cls = 'out', x = 24) => body.push(`    <text class="chrome ${cls}" x="${x}" y="${y}">${esc(text)}</text>`);
const cmd = (text) => {
  body.push(`    <text class="chrome prompt" x="24" y="${y}">❯</text>`);
  body.push(`    <text class="chrome cmd" x="48" y="${y}">${esc(text)}</text>`);
};

cmd(`gh stats --user ${USER}`);
y += 26;
line(`repos ${user.public_repos} · stars ${stars} · forks ${forks} · last push ${lastPush}`);
y += 40;

cmd(`gh langs --user ${USER} --chart`);
y += 30;
const maxPct = Math.max(...langs.map((l) => l.pct), 1);
const labelW = Math.max(...langs.map((l) => l.name.length), 10);
langs.forEach((l, i) => {
  const labelX = 24;
  const barX = 24 + labelW * CH + 14;
  const w = Math.max(6, Math.round((l.pct / maxPct) * BAR_W));
  body.push(`    <text class="chrome str" x="${labelX}" y="${y}">${esc(l.name)}</text>`);
  body.push(`    <rect x="${barX}" y="${y - 9}" width="${BAR_W}" height="9" rx="2" fill="#21262d"/>`);
  body.push(`    <rect x="${barX}" y="${y - 9}" width="${w}" height="9" rx="2" fill="${COLORS[i % COLORS.length]}"/>`);
  body.push(`    <text class="chrome out" x="${barX + BAR_W + 12}" y="${y}">${l.pct}%</text>`);
  y += 24;
});

y += 16;
cmd(`gh pushes --user ${USER} --recent 3`);
y += 30;
for (const r of recent) {
  body.push(`    <text class="chrome dim" x="24" y="${y}">${esc(r.date)}</text>`);
  body.push(`    <text class="chrome str" x="${24 + 11 * CH}" y="${y}">${esc(clip(r.name, 18))}</text>`);
  body.push(`    <text class="chrome out" x="${24 + 31 * CH}" y="${y}">${esc(r.desc)}</text>`);
  y += 24;
}

y += 40;

body.push(`    <text class="chrome prompt" x="24" y="${y}">❯</text>`);
body.push(`    <rect class="caret" x="48" y="${y - 13}" width="9" height="17"/>`);

const height = y + 46;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="${height}" viewBox="0 0 900 ${height}" role="img" aria-label="Activity terminal for ${USER}: ${user.public_repos} public repositories, ${stars} stars, most used language ${langs[0]?.name || 'n/a'}">
  <defs>
    <clipPath id="window"><rect x="0" y="0" width="900" height="${height}" rx="12"/></clipPath>
    <style>
      .chrome { font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace; font-size: 13.5px; }
      .cmd    { fill: #e6edf3; }
      .prompt { fill: #3fb950; font-weight: 600; }
      .out    { fill: #c9d1d9; }
      .dim    { fill: #7d8590; }
      .str    { fill: #a5d6ff; }
      .caret  { fill: #58a6ff; animation: blink 0.9s step-end infinite; }
      @keyframes blink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }
      @media (prefers-reduced-motion: reduce) { .caret { animation: none; } }
    </style>
  </defs>

  <g clip-path="url(#window)">
    <rect width="900" height="${height}" fill="#0d1117"/>
    <rect width="900" height="36" fill="#161b22"/>
    <rect y="35" width="900" height="1" fill="#21262d"/>

    <circle cx="22" cy="18" r="6" fill="#ff5f56"/>
    <circle cx="42" cy="18" r="6" fill="#ffbd2e"/>
    <circle cx="62" cy="18" r="6" fill="#27c93f"/>

    <text class="chrome dim" x="450" y="23" text-anchor="middle" font-size="12">${USER}@github — zsh — 120×40</text>
    <text class="chrome dim" x="878" y="23" text-anchor="end" font-size="11">⌘</text>

${body.join('\n')}
  </g>
</svg>
`;

fs.mkdirSync('assets', { recursive: true });
fs.writeFileSync(OUT, svg);
console.log(`wrote ${OUT} (${height}px, ${langs.length} languages, ${recent.length} pushes)`);




