// Explicit route prefetching keeps the initial bundle small while making
// hover/focus navigation feel instant. Dynamic imports are cached by the browser.
const ROUTE_LOADERS = [
  [/^\/$/, () => import('../pages/Home.jsx')],
  [/^\/trending$/, () => import('../pages/Trending.jsx')],
  [/^\/movies$/, () => import('../pages/Browse.jsx')],
  [/^\/catalog$/, () => import('../pages/Browse.jsx')],
  [/^\/tv$/, () => import('../pages/Browse.jsx')],
  [/^\/genres$/, () => import('../pages/Genres.jsx')],
  [/^\/genre\//, () => import('../pages/GenreCollection.jsx')],
  [/^\/search$/, () => import('../pages/Search.jsx')],
  [/^\/title\//, () => import('../pages/Details.jsx')],
  [/^\/watch\//, () => import('../pages/Watch.jsx')],
  [/^\/watchlist$/, () => import('../pages/Watchlist.jsx')],
  [/^\/profile$/, () => import('../pages/Profile.jsx')],
  [/^\/login$/, () => import('../pages/Auth.jsx')],
  [/^\/register$/, () => import('../pages/Auth.jsx')],
  [/^\/admin$/, () => import('../pages/Admin.jsx')],
];

const requested = new Set();

export function preloadRoute(path) {
  if (!path) return;
  const cleanPath = String(path).split('?')[0];
  const match = ROUTE_LOADERS.find(([pattern]) => pattern.test(cleanPath));
  if (!match || requested.has(cleanPath)) return;
  requested.add(cleanPath);
  match[1]().catch(() => {
    requested.delete(cleanPath);
  });
}
