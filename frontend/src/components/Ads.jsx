import { useEffect, useRef, useState } from 'react';
import { AD_PLACEMENTS, BANNER_SNIPPETS, ensureAdScript } from '../lib/ads.js';
import { useAdsEnabled } from '../lib/auth.jsx';

const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)';
const BANNER_FILL_TIMEOUT_MS = 8000;
const NATIVE_FILL_TIMEOUT_MS = 8000;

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
 * The wrapper stays hidden unless the banner reports a fill, to avoid showing
 * an empty "Advertisement" label or blank space.
 */
export function BannerAd({ placementId, className = '' }) {
  const adsEnabled = useAdsEnabled();
  const placement = AD_PLACEMENTS[placementId];
  const snippet = BANNER_SNIPPETS[placementId];
  const [filled, setFilled] = useState(false);
  const frameRef = useRef(null);
  const tokenRef = useRef(`ad-${placementId}-${Math.random().toString(36).slice(2)}`);

  useEffect(() => {
    setFilled(false);
  }, [placementId]);

  useEffect(() => {
    if (!adsEnabled || !placement || !snippet) return undefined;
    const token = tokenRef.current;
    const onMessage = (event) => {
      const data = event.data;
      if (!data || data.type !== 'movietown-ad-fill') return;
      if (data.token !== token) return;
      if (data.status === 'filled') setFilled(true);
    };
    window.addEventListener('message', onMessage);
    const timeout = window.setTimeout(() => {
      // No fill reported; keep container hidden.
    }, BANNER_FILL_TIMEOUT_MS);
    return () => {
      window.removeEventListener('message', onMessage);
      window.clearTimeout(timeout);
    };
  }, [adsEnabled, placement, snippet]);

  if (!adsEnabled || !placement || !snippet) return null;

  const monitor = `
<script>
(function(){
  var token = ${JSON.stringify(tokenRef.current)};
  function reportFilled(){
    try { parent.postMessage({ type: 'movietown-ad-fill', token: token, status: 'filled' }, '*'); } catch (e) {}
  }
  function hasAdContent(){
    try {
      // Ad networks typically inject iframe/img/div elements into body.
      var body = document.body;
      if (!body) return false;
      var els = body.querySelectorAll('iframe, img, video, embed, object, ins, a[href]');
      for (var i = 0; i < els.length; i++) {
        var el = els[i];
        if (!el) continue;
        var tag = (el.tagName || '').toLowerCase();
        if (tag === 'script') continue;
        if (tag === 'a' && !el.querySelector('img,video,iframe')) continue;
        var rect = el.getBoundingClientRect ? el.getBoundingClientRect() : {width:0,height:0};
        var w = rect.width || el.offsetWidth || 0;
        var h = rect.height || el.offsetHeight || 0;
        if (w > 10 && h > 10) return true;
      }
      // Fallback: body has meaningful rendered height beyond empty.
      if (body.scrollHeight > 20 || body.offsetHeight > 20) return true;
    } catch (e) {}
    return false;
  }
  function check(){
    if (hasAdContent()) { reportFilled(); return true; }
    return false;
  }
  var tries = 0;
  var timer = setInterval(function(){
    tries++;
    if (check() || tries > 40) clearInterval(timer);
  }, 250);
  window.addEventListener('load', function(){ setTimeout(check, 50); });
  setTimeout(check, 100);
  setTimeout(check, 1000);
  setTimeout(check, 2500);
})();
</script>`;

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>html,body{margin:0;padding:0;background:transparent;overflow:hidden}iframe{border:0;display:block;margin:0 auto}</style>
  </head>
  <body>
${snippet}
${monitor}
  </body>
</html>`;

  return (
    <div
      className={`ad-slot ${className}`.trim()}
      data-ad-placement={placement.id}
      role="complementary"
      aria-label="Advertisement"
      aria-hidden={filled ? undefined : 'true'}
      style={filled ? undefined : { maxHeight: 0, overflow: 'hidden', opacity: 0, pointerEvents: 'none', margin: 0, padding: 0 }}
    >
      {filled ? <span className="ad-label" aria-hidden="true">Advertisement</span> : null}
      <iframe
        ref={frameRef}
        title={`Advertisement ${placement.width} x ${placement.height}`}
        srcDoc={html}
        width={placement.width}
        height={placement.height}
        className="ad-frame"
        style={{ width: `${placement.width}px`, height: `${placement.height}px` }}
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms"
        loading="eager"
        referrerPolicy="no-referrer-when-downgrade"
      />
    </div>
  );
}

/**
 * Global top ad slot: 728A-90 leaderboard on desktop, 320A-50 mobile banner on
 * smaller screens. Only one size mounts at a time, avoiding hidden duplicate
 * ad requests.
 */
export function TopResponsiveAd() {
  const adsEnabled = useAdsEnabled();
  const isDesktop = useIsDesktopViewport();
  if (!adsEnabled) return null;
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
 * The native banner wrapper is hidden until the container actually receives
 * ad content, preventing an empty "Advertisement" label/blank space.
 */
export function GlobalAdScripts() {
  const adsEnabled = useAdsEnabled();
  const [nativeFilled, setNativeFilled] = useState(false);

  useEffect(() => {
    if (!adsEnabled) return undefined;
    ensureAdScript(AD_PLACEMENTS.popunder);
    ensureAdScript(AD_PLACEMENTS.socialBar);
    ensureAdScript(AD_PLACEMENTS.nativeBanner);
  }, [adsEnabled]);

  useEffect(() => {
    if (!adsEnabled) return undefined;
    if (typeof document === 'undefined') return undefined;
    const id = AD_PLACEMENTS.nativeBanner.containerId;
    const el = document.getElementById(id);
    if (!el) return undefined;

    const hasFill = () => {
      if (!el) return false;
      // Native ad scripts usually inject child elements (iframes/images/divs)
      const children = el.children ? el.children.length : 0;
      const text = (el.textContent || '').trim();
      const height = el.offsetHeight || 0;
      return children > 0 || text.length > 0 || height > 20;
    };

    if (hasFill()) {
      setNativeFilled(true);
      return undefined;
    }

    const observer = new MutationObserver(() => {
      if (hasFill()) setNativeFilled(true);
    });
    observer.observe(el, { childList: true, subtree: true, characterData: true });

    const interval = window.setInterval(() => {
      if (hasFill()) {
        setNativeFilled(true);
        window.clearInterval(interval);
      }
    }, 500);

    const timeout = window.setTimeout(() => {
      window.clearInterval(interval);
      observer.disconnect();
    }, NATIVE_FILL_TIMEOUT_MS);

    return () => {
      window.clearTimeout(timeout);
      window.clearInterval(interval);
      observer.disconnect();
    };
  }, [adsEnabled]);

  if (!adsEnabled) return null;

  return (
    <aside
      className="ad-native-wrap"
      data-ad-placement="native-banner"
      aria-label="Advertisement"
      aria-hidden={nativeFilled ? undefined : 'true'}
      style={nativeFilled ? undefined : { maxHeight: 0, overflow: 'hidden', opacity: 0, pointerEvents: 'none', margin: 0, padding: 0 }}
    >
      <div className="container-page">
        {nativeFilled ? <span className="ad-label" aria-hidden="true">Advertisement</span> : null}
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
  const adsEnabled = useAdsEnabled();
  const placement = AD_PLACEMENTS.smartlink;
  if (!adsEnabled) return null;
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
