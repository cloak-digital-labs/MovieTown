import { Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from './Navbar.jsx';
import Footer from './Footer.jsx';
import MobileTabBar from './MobileTabBar.jsx';
import { GlobalAdScripts, TopResponsiveAd } from './Ads.jsx';
import { Spinner } from './Skeleton.jsx';

function ScrollToTop() {
  const { pathname, search } = useLocation();
  // Reset scroll on route changes and whenever the pagination query changes so
  // moving to another page (e.g. ?page=2) always starts at the top.
  const page = new URLSearchParams(search).get('page') || '';
  useEffect(() => {
    // Let the app control scroll position so browser back/forward history
    // restoration cannot leave a paginated view scrolled to the bottom.
    if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, page]);
  return null;
}

export default function Layout() {
  const { pathname } = useLocation();
  return (
    <div className="flex min-h-screen flex-col">
      <ScrollToTop />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-full focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-ink-950"
      >
        Skip to content
      </a>
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        <Suspense
          fallback={(
            <div className="container-page pt-6 sm:pt-8">
              <Spinner label="Loading..." />
            </div>
          )}
        >
          <div key={pathname} className="page-enter">
            <Outlet />
          </div>
        </Suspense>
      </main>
      <TopResponsiveAd />
      <GlobalAdScripts />
      <Footer />
      <MobileTabBar />
    </div>
  );
}
