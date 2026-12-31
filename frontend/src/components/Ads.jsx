import { useEffect, useState } from 'react';
import { AD_PLACEMENTS, BANNER_SNIPPETS, ensureAdScript } from '../lib/ads.js';

const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)';

function useIsDesktopViewport() {
  const [isDesktop, setIsDesktop] = useState(() => (
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(DESKTOP_MEDIA_QUERY).matches
      : true
  ));

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const media = window.matchMedia(DESKTOP_MEDIA_QUERY);
    const update = (event) => setIsDesktop(event.matches);
    setIsDesktop(media.matches);
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', update);
      return () => media.removeEventListener('change', update);
    }
    media.addListener(update);
    return () => media.removeListener(update);
  }, []);

  return isDesktop;
}

/**
 * Renders one of the three Adsterra iframe banners from its exact supplied
 * snippet. The snippet lives in an isolated srcdoc document so the global
 * `atOptions` object of one banner cannot clobber another banner on the page.
 */
export function BannerAd({ placementId, className = '' }) {
  const placement = AD_PLACEMENTS[placementId];
  const snippet = BANNER_SNIPPETS[placementId];
  if (!placement || !snippet) return null;

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>html,body{margin:0;padding:0;background:transparent;overflow:hidden}iframe{border:0;display:block;margin:0 auto}</style>
  </head>
  <body>
${snippet}
  </body>
</html>`;

  return (
    <div
      className={`ad-slot ${className}`.trim()}
      data-ad-placement={placement.id}
      role="complementary"
      aria-label="Advertisement"
    >
      <span className="ad-label" aria-hidden="true">Advertisement</span>
      <iframe
        title={`Advertisement ${placement.width} × ${placement.height}`}
        srcDoc={html}
        width={placement.width}
        height={placement.height}
        className="ad-frame"
        style={{ width: `${placement.width}px`, height: `${placement.height}px` }}
        sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
        loading="eager"
        referrerPolicy="no-referrer-when-downgrade"
      />
    </div>
  );
}

/**
 * Global top ad slot: 728×90 leaderboard on desktop, 320×50 mobile banner on
 * smaller screens. Only one size mounts at a time, avoiding hidden duplicate
 * ad requests.
 */
export function TopResponsiveAd() {
  const isDesktop = useIsDesktopViewport();
  return (
    <div className="ad-topbar" data-ad-region="top">
      <BannerAd placementId={isDesktop ? 'banner-728x90' : 'banner-320x50'} />
    </div>
  );
}

/**
 * Loads the three document-level placements once (Popunder, Social Bar, Native
 * Banner) and keeps the Native Banner container mounted across route changes
 * so the script never needs to be injected again.
 */
export function GlobalAdScripts() {
  useEffect(() => {
    ensureAdScript(AD_PLACEMENTS.popunder);
    ensureAdScript(AD_PLACEMENTS.socialBar);
    ensureAdScript(AD_PLACEMENTS.nativeBanner);
  }, []);

  return (
    <aside className="ad-native-wrap" data-ad-placement="native-banner" aria-label="Advertisement">
      <div className="container-page">
        <span className="ad-label" aria-hidden="true">Advertisement</span>
        <div id={AD_PLACEMENTS.nativeBanner.containerId} className="ad-native-container" />
      </div>
    </aside>
  );
}

/**
 * Smartlink is a plain outbound sponsored link; it opens in a new tab with
 * sponsored/noopener protections and never touches the player flow.
 */
export function SmartlinkAd({ className = '', label = 'Sponsored offer' }) {
  const placement = AD_PLACEMENTS.smartlink;
  return (
    <a
      href={placement.href}
      target="_blank"
      rel="sponsored noopener noreferrer"
      className={className}
      data-ad-placement={placement.id}
    >
      {label}
    </a>
  );
}
