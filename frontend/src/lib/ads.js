// Central registry for the seven MovieTown ad placements. Every ad snippet is
// defined here so the exact supplied code, required hosts, and script de-dupe
// behavior can be audited in one place.

function bannerInlineScript({ key, width, height }) {
  return `
  atOptions = {
    'key' : '${key}',
    'format' : 'iframe',
    'height' : ${height},
    'width' : ${width},
    'params' : {}
  };
`;
}

function bannerSnippet(placement) {
  return `<script>${bannerInlineScript(placement)}</script>\n<script data-cfasync="false" src="${placement.scriptUrl}"></script>`;
}

const BANNER_320x50 = Object.freeze({
  id: 'banner-320x50',
  type: 'banner',
  width: 320,
  height: 50,
  key: '7433848a4616d7015e036a03f590567c',
  scriptUrl: 'https://bancadeltempoidea.org/22/7433848a4616d7015e036a03f590567c',
});

const BANNER_300x250 = Object.freeze({
  id: 'banner-300x250',
  type: 'banner',
  width: 300,
  height: 250,
  key: '15d2ed42d3d4f04cfa3586d5adaa015a',
  scriptUrl: 'https://bancadeltempoidea.org/22/15d2ed42d3d4f04cfa3586d5adaa015a',
});

const BANNER_728x90 = Object.freeze({
  id: 'banner-728x90',
  type: 'banner',
  width: 728,
  height: 90,
  key: '0e79a878f66c3e35e0887c253b73006d',
  scriptUrl: 'https://bancadeltempoidea.org/22/0e79a878f66c3e35e0887c253b73006d',
});

export const AD_PLACEMENTS = Object.freeze({
  popunder: Object.freeze({
    id: 'popunder',
    type: 'script',
    src: 'https://aarems.org/1/480aa952003c1cf72c44cb3e37eb7597',
    attributes: Object.freeze({ 'data-cfasync': 'false' }),
  }),
  smartlink: Object.freeze({
    id: 'smartlink',
    type: 'link',
    href: 'https://directyp.org/4/463d21a5c45d9318d16d9640d9090491',
  }),
  socialBar: Object.freeze({
    id: 'social-bar',
    type: 'script',
    src: 'https://bancadeltempoidea.org/14/62569f2afab7dbd804a6635b96d20a4b',
    attributes: Object.freeze({ 'data-cfasync': 'false' }),
  }),
  nativeBanner: Object.freeze({
    id: 'native-banner',
    type: 'native',
    containerId: 'container-f85c841a457206510d783daf879873ce',
    src: 'https://bancadeltempoidea.org/21/f85c841a457206510d783daf879873ce',
    attributes: Object.freeze({ async: true, fetchpriority: 'high', 'data-cfasync': 'false' }),
  }),
  [BANNER_320x50.id]: BANNER_320x50,
  [BANNER_300x250.id]: BANNER_300x250,
  [BANNER_728x90.id]: BANNER_728x90,
});

// Exact banner snippets (the inline atOptions block + external Adsterra script).
// Each snippet is rendered inside its own isolated srcdoc iframe so multiple
// atOptions globals can never overwrite one another.
export const BANNER_SNIPPETS = Object.freeze({
  [BANNER_320x50.id]: bannerSnippet(BANNER_320x50),
  [BANNER_300x250.id]: bannerSnippet(BANNER_300x250),
  [BANNER_728x90.id]: bannerSnippet(BANNER_728x90),
});

// Inline <script> bodies used to compute the CSP hashes in public/_headers.
export const BANNER_INLINE_SCRIPTS = Object.freeze({
  [BANNER_320x50.id]: bannerInlineScript(BANNER_320x50),
  [BANNER_300x250.id]: bannerInlineScript(BANNER_300x250),
  [BANNER_728x90.id]: bannerInlineScript(BANNER_728x90),
});

const SCRIPT_REGISTRY_KEY = '__movieTownAdScripts';
const ADS_ENABLED_KEY = '__movieTownAdsEnabled';

export function setAdsRuntimeEnabled(enabled) {
  if (typeof window === 'undefined') return;
  window[ADS_ENABLED_KEY] = enabled === true;
}

export function areAdsRuntimeEnabled() {
  if (typeof window === 'undefined') return false;
  // Default to false until auth state is explicitly resolved.
  return window[ADS_ENABLED_KEY] === true;
}

function getScriptRegistry() {
  if (typeof window === 'undefined') return new Map();
  if (!(window[SCRIPT_REGISTRY_KEY] instanceof Map)) {
    window[SCRIPT_REGISTRY_KEY] = new Map();
  }
  return window[SCRIPT_REGISTRY_KEY];
}

function findExistingScript(src) {
  return Array.from(document.scripts).find((script) => script.getAttribute('src') === src || script.src === src) || null;
}

export function hasInjectedAdScripts() {
  if (typeof document === 'undefined') return false;
  const registry = getScriptRegistry();
  if (registry.size > 0) return true;
  const knownSrcs = Object.values(AD_PLACEMENTS)
    .map((p) => p && p.src)
    .filter(Boolean);
  return Array.from(document.scripts).some((script) => {
    const src = script.getAttribute('src') || script.src || '';
    return knownSrcs.some((known) => src === known);
  });
}

/**
 * Append a third-party ad script at most once per page, even across React
 * StrictMode double-effects, route changes, or component remounts.
 * Refuses to inject unless ads are explicitly enabled for the current user.
 */
export function ensureAdScript(placement) {
  if (typeof document === 'undefined' || !placement?.src) return null;
  if (!areAdsRuntimeEnabled()) return null;
  const registry = getScriptRegistry();
  if (registry.has(placement.id)) return registry.get(placement.id);
  const existing = findExistingScript(placement.src);
  if (existing) {
    registry.set(placement.id, existing);
    return existing;
  }
  const script = document.createElement('script');
  for (const [name, value] of Object.entries(placement.attributes || {})) {
    if (name === 'async') {
      script.async = Boolean(value);
    } else {
      script.setAttribute(name, String(value));
    }
  }
  script.src = placement.src;
  document.head.appendChild(script);
  registry.set(placement.id, script);
  return script;
}
