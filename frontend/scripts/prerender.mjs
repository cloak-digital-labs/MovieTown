import fs from 'node:fs/promises';
import path from 'node:path';

const SITE = 'https://movietown.info';
const DIST = path.resolve(process.cwd(), 'dist');

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function setOrReplace(html, pattern, replacement) {
  if (pattern.test(html)) return html.replace(pattern, replacement);
  return html;
}

function injectHead(html, meta) {
  let out = html;
  out = out.replace(/<title>[\s\S]*?<\/title>/i, `<title>${esc(meta.title)}</title>`);
  out = setOrReplace(out, /<meta\s+name="description"[^>]*>/i, `<meta name="description" content="${esc(meta.description)}" />`);
  out = setOrReplace(out, /<meta\s+name="robots"[^>]*>/i, `<meta name="robots" content="${esc(meta.robots || 'index,follow,max-image-preview:large')}" />`);
  out = setOrReplace(out, /<link\s+rel="canonical"[^>]*>/i, `<link rel="canonical" href="${esc(meta.canonical)}" />`);
  out = setOrReplace(out, /<meta\s+property="og:title"[^>]*>/i, `<meta property="og:title" content="${esc(meta.title)}" />`);
  out = setOrReplace(out, /<meta\s+property="og:description"[^>]*>/i, `<meta property="og:description" content="${esc(meta.description)}" />`);
  out = setOrReplace(out, /<meta\s+property="og:type"[^>]*>/i, `<meta property="og:type" content="${esc(meta.ogType || 'website')}" />`);
  out = setOrReplace(out, /<meta\s+property="og:url"[^>]*>/i, `<meta property="og:url" content="${esc(meta.canonical)}" />`);
  out = setOrReplace(out, /<meta\s+property="og:image"[^>]*>/i, `<meta property="og:image" content="${esc(meta.image || `${SITE}/favicon.svg`)}" />`);
  out = setOrReplace(out, /<meta\s+name="twitter:card"[^>]*>/i, `<meta name="twitter:card" content="${esc(meta.twitterCard || 'summary_large_image')}" />`);
  out = setOrReplace(out, /<meta\s+name="twitter:title"[^>]*>/i, `<meta name="twitter:title" content="${esc(meta.title)}" />`);
  out = setOrReplace(out, /<meta\s+name="twitter:description"[^>]*>/i, `<meta name="twitter:description" content="${esc(meta.description)}" />`);
  out = setOrReplace(out, /<meta\s+name="twitter:image"[^>]*>/i, `<meta name="twitter:image" content="${esc(meta.image || `${SITE}/favicon.svg`)}" />`);

  if (meta.jsonLd) {
    const jsonLdTag = `<script type="application/ld+json" data-seo-jsonld="prerender">${JSON.stringify(meta.jsonLd).replace(/</g, '\\u003c')}</script>`;
    if (/<script\s+type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/i.test(out)) {
      out = out.replace(/<script\s+type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/i, jsonLdTag);
    } else {
      out = out.replace('</head>', `  ${jsonLdTag}\n  </head>`);
    }
  }
  return out;
}

const routes = [
  {
    route: '/',
    out: 'index.html',
    title: 'MovieTown — Movies & TV Discovery',
    description: 'Discover trending movies and TV series, browse genres and OTT collections, and build your watchlist on MovieTown.',
    canonical: `${SITE}/`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebSite',
          name: 'MovieTown',
          url: SITE,
          description: 'Discover trending movies and TV series, browse genres and OTT collections, and build your watchlist.',
          potentialAction: {
            '@type': 'SearchAction',
            target: `${SITE}/search?q={search_term_string}`,
            'query-input': 'required name=search_term_string',
          },
        },
        { '@type': 'Organization', name: 'MovieTown', url: SITE, logo: `${SITE}/favicon.svg` },
      ],
    },
  },
  {
    route: '/movies',
    out: 'movies/index.html',
    title: 'Movies | MovieTown',
    description: 'Browse popular, trending, top rated and upcoming movies on MovieTown with genre, language and provider filters.',
    canonical: `${SITE}/movies`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'CollectionPage', name: 'Movies', url: `${SITE}/movies`, description: 'Browse movies on MovieTown.' },
        { '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: 'Movies', item: `${SITE}/movies` },
        ] },
      ],
    },
  },
  {
    route: '/tv',
    out: 'tv/index.html',
    title: 'TV Series | MovieTown',
    description: 'Browse popular, trending and top rated TV series on MovieTown with genre, language and provider filters.',
    canonical: `${SITE}/tv`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'CollectionPage', name: 'TV Series', url: `${SITE}/tv`, description: 'Browse TV series on MovieTown.' },
        { '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: 'TV Series', item: `${SITE}/tv` },
        ] },
      ],
    },
  },
  {
    route: '/trending',
    out: 'trending/index.html',
    title: 'Trending Movies | MovieTown',
    description: 'Discover trending, new release and popular movies on MovieTown.',
    canonical: `${SITE}/trending`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'CollectionPage', name: 'Trending Movies', url: `${SITE}/trending`, description: 'Discover trending movies on MovieTown.' },
        { '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: 'Trending', item: `${SITE}/trending` },
        ] },
      ],
    },
  },
  {
    route: '/genres',
    out: 'genres/index.html',
    title: 'Genres | MovieTown',
    description: 'Browse movies and TV series by genre, language and OTT provider on MovieTown.',
    canonical: `${SITE}/genres`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'CollectionPage', name: 'Genres', url: `${SITE}/genres`, description: 'Browse genres and categories on MovieTown.' },
        { '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: 'Genres', item: `${SITE}/genres` },
        ] },
      ],
    },
  },
  { route: '/genre/bollywood-movies', out: 'genre/bollywood-movies/index.html', title: 'Bollywood Movies | MovieTown', description: 'Popular Hindi-language Bollywood movies to discover on MovieTown.', canonical: `${SITE}/genre/bollywood-movies` },
  { route: '/genre/hollywood', out: 'genre/hollywood/index.html', title: 'Hollywood Movies | MovieTown', description: 'Popular English-language Hollywood movies to discover on MovieTown.', canonical: `${SITE}/genre/hollywood` },
  { route: '/genre/punjabi', out: 'genre/punjabi/index.html', title: 'Punjabi Movies | MovieTown', description: 'Popular Punjabi-language movies to discover on MovieTown.', canonical: `${SITE}/genre/punjabi` },
  { route: '/genre/south-indian', out: 'genre/south-indian/index.html', title: 'South Indian Movies | MovieTown', description: 'Popular Telugu, Tamil, Malayalam and Kannada South Indian movies to discover on MovieTown.', canonical: `${SITE}/genre/south-indian` },
].map((r) => ({
  ...r,
  jsonLd: r.jsonLd || {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'CollectionPage', name: r.title.replace(' | MovieTown', ''), url: r.canonical, description: r.description },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
        { '@type': 'ListItem', position: 2, name: 'Genres', item: `${SITE}/genres` },
        { '@type': 'ListItem', position: 3, name: r.title.replace(' | MovieTown', ''), item: r.canonical },
      ] },
    ],
  },
}));

async function main() {
  const template = await fs.readFile(path.join(DIST, 'index.html'), 'utf8');
  for (const route of routes) {
    const html = injectHead(template, route);
    const outPath = path.join(DIST, route.out);
    await fs.mkdir(path.dirname(outPath), { recursive: true });
    await fs.writeFile(outPath, html, 'utf8');
    console.log(`Prerendered ${route.route} -> ${path.relative(DIST, outPath)}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
