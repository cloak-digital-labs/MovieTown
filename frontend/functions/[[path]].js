const SPA_ROUTES = new Set([
  '/search',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/profile',
  '/watchlist',
  '/admin',
]);

function isSpaRoute(pathname) {
  if (SPA_ROUTES.has(pathname)) return true;
  if (pathname === '/watch' || pathname.startsWith('/watch/')) return true;
  // title routes are handled by a more specific function, but keep as fallback
  if (pathname === '/title' || pathname.startsWith('/title/')) return true;
  return false;
}

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const pathname = url.pathname.replace(/\/+$/, '') || '/';

  // Let static assets pass through.
  if (/\.[a-zA-Z0-9]+$/.test(pathname)) return context.next();
  if (!isSpaRoute(pathname)) return context.next();

  try {
    if (context.env?.ASSETS) {
      const res = await context.env.ASSETS.fetch(new URL('/index.html', url.origin));
      return new Response(res.body, {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      });
    }
  } catch {
    // fall through
  }
  return context.next();
}
