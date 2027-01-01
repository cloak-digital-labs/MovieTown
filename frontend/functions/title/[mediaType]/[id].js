const SITE = 'https://movietown.info';
const API = 'https://api.movietown.info/api';

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function truncate(text, max = 220) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trim()}…`;
}

function imageUrl(path) {
  if (!path || typeof path !== 'string' || !/^\/[A-Za-z0-9._-]+$/.test(path)) return `${SITE}/og-image.png`;
  return `https://image.tmdb.org/t/p/w780${path}`;
}

function setOrReplace(html, pattern, replacement) {
  if (pattern.test(html)) return html.replace(pattern, replacement);
  return html;
}

function injectHead(html, meta) {
  let out = html;
  out = out.replace(/<title>[\s\S]*?<\/title>/i, `<title>${esc(meta.title)}</title>`);
  out = setOrReplace(out, /<meta\s+name="description"[^>]*>/i, `<meta name="description" content="${esc(meta.description)}" />`);
  out = setOrReplace(out, /<meta\s+name="robots"[^>]*>/i, `<meta name="robots" content="${esc(meta.robots)}" />`);
  out = setOrReplace(out, /<link\s+rel="canonical"[^>]*>/i, `<link rel="canonical" href="${esc(meta.canonical)}" />`);
  out = setOrReplace(out, /<meta\s+property="og:title"[^>]*>/i, `<meta property="og:title" content="${esc(meta.title)}" />`);
  out = setOrReplace(out, /<meta\s+property="og:description"[^>]*>/i, `<meta property="og:description" content="${esc(meta.description)}" />`);
  out = setOrReplace(out, /<meta\s+property="og:type"[^>]*>/i, `<meta property="og:type" content="${esc(meta.ogType)}" />`);
  out = setOrReplace(out, /<meta\s+property="og:url"[^>]*>/i, `<meta property="og:url" content="${esc(meta.canonical)}" />`);
  out = setOrReplace(out, /<meta\s+property="og:image"[^>]*>/i, `<meta property="og:image" content="${esc(meta.image)}" />`);
  out = setOrReplace(out, /<meta\s+name="twitter:card"[^>]*>/i, `<meta name="twitter:card" content="${esc(meta.twitterCard)}" />`);
  out = setOrReplace(out, /<meta\s+name="twitter:title"[^>]*>/i, `<meta name="twitter:title" content="${esc(meta.title)}" />`);
  out = setOrReplace(out, /<meta\s+name="twitter:description"[^>]*>/i, `<meta name="twitter:description" content="${esc(meta.description)}" />`);
  out = setOrReplace(out, /<meta\s+name="twitter:image"[^>]*>/i, `<meta name="twitter:image" content="${esc(meta.image)}" />`);

  const jsonLdTag = `<script type="application/ld+json" data-seo-jsonld="server">${JSON.stringify(meta.jsonLd).replace(/</g, '\\u003c')}</script>`;
  if (/<script\s+type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/i.test(out)) {
    out = out.replace(/<script\s+type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/i, jsonLdTag);
  } else {
    out = out.replace('</head>', `  ${jsonLdTag}\n  </head>`);
  }
  return out;
}

function notFoundMeta() {
  const canonical = `${SITE}/`;
  return {
    title: 'Page Not Found | MovieTown',
    description: 'The page you requested could not be found on MovieTown.',
    canonical,
    robots: 'noindex,follow',
    image: `${SITE}/og-image.png`,
    ogType: 'website',
    twitterCard: 'summary',
    jsonLd: { '@context': 'https://schema.org', '@type': 'WebPage', name: 'Page Not Found', url: canonical },
  };
}

export async function onRequestGet(context) {
  const { params, request, env, next } = context;
  const mediaType = params.mediaType === 'movie' || params.mediaType === 'tv' ? params.mediaType : null;
  const id = Number(params.id);
  const url = new URL(request.url);
  const canonical = `${SITE}/title/${params.mediaType}/${params.id}`;

  let baseResponse;
  try {
    baseResponse = env.ASSETS
      ? await env.ASSETS.fetch(new URL('/index.html', url.origin))
      : await fetch(new URL('/index.html', url.origin));
  } catch {
    return next();
  }

  const contentType = baseResponse.headers.get('content-type') || '';
  if (!contentType.includes('text/html')) return baseResponse;
  const template = await baseResponse.text();

  if (!mediaType || !Number.isInteger(id) || id <= 0) {
    const html = injectHead(template, notFoundMeta());
    return new Response(html, { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
  }

  try {
    const apiRes = await fetch(`${API}/catalog/${mediaType}/${id}`, { headers: { accept: 'application/json' } });
    if (apiRes.status === 404) {
      const html = injectHead(template, notFoundMeta());
      return new Response(html, { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
    }
    if (!apiRes.ok) {
      return new Response(template, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
    }

    const data = await apiRes.json();
    const item = data?.item;
    if (!item) {
      const html = injectHead(template, notFoundMeta());
      return new Response(html, { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
    }

    const year = item.year ? ` (${item.year})` : '';
    const typeLabel = mediaType === 'tv' ? 'TV Series' : 'Movie';
    const title = `${item.title}${year} | MovieTown`;
    const description = truncate(item.overview || `${item.title}${year} ${typeLabel.toLowerCase()} details, cast, and information on MovieTown.`, 220);
    const image = imageUrl(item.posterPath || item.backdropPath);
    const meta = {
      title,
      description,
      canonical,
      robots: 'index,follow,max-image-preview:large',
      image,
      ogType: mediaType === 'tv' ? 'video.tv_show' : 'video.movie',
      twitterCard: 'summary_large_image',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': mediaType === 'tv' ? 'TVSeries' : 'Movie',
            name: item.title,
            description: item.overview || undefined,
            image,
            url: canonical,
            datePublished: item.releaseDate || item.firstAirDate || undefined,
            ...(Number.isFinite(item.rating) && item.rating > 0 && item.voteCount
              ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: Number(item.rating.toFixed(1)), ratingCount: item.voteCount, bestRating: 10, worstRating: 0 } }
              : {}),
            ...(Array.isArray(item.genres) && item.genres.length ? { genre: item.genres.map((g) => g.name).filter(Boolean) } : {}),
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
              { '@type': 'ListItem', position: 2, name: mediaType === 'tv' ? 'TV Series' : 'Movies', item: `${SITE}/${mediaType === 'tv' ? 'tv' : 'movies'}` },
              { '@type': 'ListItem', position: 3, name: item.title, item: canonical },
            ],
          },
        ],
      },
    };

    const html = injectHead(template, meta);
    return new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=300, s-maxage=3600',
      },
    });
  } catch {
    return new Response(template, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
  }
}
