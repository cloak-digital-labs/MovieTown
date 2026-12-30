// Cloudflare Pages Function: keep the frontend and API on one public origin.
// API_ORIGIN is the deployed MovieTown Worker URL, stored as a Pages secret.
const proxied = (pathname) => pathname === '/api' || pathname.startsWith('/api/') || pathname === '/sitemap.xml' || pathname === '/robots.txt';

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  if (!proxied(url.pathname)) return context.next();
  if (!env.API_ORIGIN) return new Response(JSON.stringify({ error: 'API_ORIGIN is not configured.' }), { status: 503, headers: { 'content-type': 'application/json' } });
  const target = new URL(`${url.pathname}${url.search}`, env.API_ORIGIN);
  const headers = new Headers(request.headers);
  headers.delete('host');
  headers.delete('content-length');
  const method = request.method.toUpperCase();
  return fetch(target, {
    method,
    headers,
    body: method === 'GET' || method === 'HEAD' ? undefined : request.body,
    redirect: 'manual',
  });
}
