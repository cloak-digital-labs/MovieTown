import fs from 'node:fs/promises';
import path from 'node:path';

const SITE = 'https://movietown.info';
const API = process.env.SITEMAP_API_BASE || 'https://api.movietown.info/api';

const STATIC_ROUTES = [
  { loc: '/', changefreq: 'daily', priority: '1.0' },
  { loc: '/trending', changefreq: 'daily', priority: '0.9' },
  { loc: '/movies', changefreq: 'daily', priority: '0.9' },
  { loc: '/tv', changefreq: 'daily', priority: '0.9' },
  { loc: '/genres', changefreq: 'weekly', priority: '0.8' },
  { loc: '/genre/bollywood-movies', changefreq: 'weekly', priority: '0.8' },
  { loc: '/genre/hollywood', changefreq: 'weekly', priority: '0.8' },
  { loc: '/genre/punjabi', changefreq: 'weekly', priority: '0.8' },
  { loc: '/genre/south-indian', changefreq: 'weekly', priority: '0.8' },
];

function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function collectTitleUrls() {
  const urls = new Map();
  const endpoints = [
    '/catalog/list?type=movie&category=trending&page=1',
    '/catalog/list?type=movie&category=popular&page=1',
    '/catalog/list?type=movie&category=top_rated&page=1',
    '/catalog/list?type=movie&category=now_playing&page=1',
    '/catalog/list?type=movie&category=upcoming&page=1',
    '/catalog/list?type=tv&category=trending&page=1',
    '/catalog/list?type=tv&category=popular&page=1',
    '/catalog/list?type=tv&category=top_rated&page=1',
    '/catalog/list?type=tv&category=on_the_air&page=1',
    '/catalog/discover?type=movie&language=hi&sort=popular&page=1',
    '/catalog/discover?type=movie&language=en&sort=popular&page=1',
    '/catalog/discover?type=movie&language=pa&sort=popular&page=1',
    '/catalog/discover?type=movie&language=te&sort=popular&page=1',
    '/catalog/discover?type=movie&language=ta&sort=popular&page=1',
    '/catalog/discover?type=movie&language=ml&sort=popular&page=1',
    '/catalog/discover?type=movie&language=kn&sort=popular&page=1',
    '/catalog/discover?type=movie&provider=netflix&page=1',
    '/catalog/discover?type=movie&provider=prime&page=1',
    '/catalog/discover?type=movie&provider=hotstar&page=1',
    '/catalog/discover?type=movie&provider=zee5&page=1',
  ];
  for (const type of ['movie', 'tv']) {
    for (const category of ['trending', 'popular', 'top_rated']) {
      for (const page of [2, 3]) endpoints.push(`/catalog/list?type=${type}&category=${category}&page=${page}`);
    }
  }

  const results = await Promise.allSettled(endpoints.map((p) => fetchJson(`${API}${p}`)));
  for (const result of results) {
    if (result.status !== 'fulfilled') continue;
    const items = Array.isArray(result.value?.items) ? result.value.items : [];
    for (const item of items) {
      const mediaType = item?.mediaType === 'tv' ? 'tv' : (item?.mediaType === 'movie' ? 'movie' : null);
      const id = Number(item?.id);
      if (!mediaType || !Number.isInteger(id) || id <= 0) continue;
      const loc = `/title/${mediaType}/${id}`;
      if (!urls.has(loc)) urls.set(loc, { loc, changefreq: 'weekly', priority: mediaType === 'movie' ? '0.7' : '0.6' });
    }
  }
  return [...urls.values()];
}

async function main() {
  const outPath = path.resolve(process.cwd(), process.argv[2] || 'dist/sitemap.xml');
  let dynamic = [];
  try {
    dynamic = await collectTitleUrls();
    console.log(`Sitemap: collected ${dynamic.length} dynamic title URLs`);
  } catch (error) {
    console.warn(`Sitemap: dynamic collection failed, using static routes only (${error?.message || error})`);
  }

  const today = new Date().toISOString().slice(0, 10);
  const all = [...STATIC_ROUTES, ...dynamic];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    all.map((entry) => `  <url>\n    <loc>${esc(`${SITE}${entry.loc}`)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${entry.changefreq}</changefreq>\n    <priority>${entry.priority}</priority>\n  </url>`).join('\n') +
    `\n</urlset>\n`;

  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.writeFile(outPath, xml, 'utf8');
  console.log(`Sitemap: wrote ${all.length} URLs to ${outPath}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
