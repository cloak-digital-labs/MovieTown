import { useEffect } from 'react';

const SITE_NAME = 'MovieTown';
const DEFAULT_TITLE = 'MovieTown — Movies & TV Discovery';
const DEFAULT_DESCRIPTION = 'Discover trending movies and TV series, browse genres and OTT collections, and build your watchlist.';
const DEFAULT_IMAGE = '';

function setMeta(attribute, key, content) {
  let element = document.head.querySelector(`meta[${attribute}="${key}"]`);
  if (!content) {
    element?.remove();
    return;
  }
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

function setCanonical(href) {
  if (!href) return;
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function setJsonLd(data) {
  let script = document.head.querySelector('script[type="application/ld+json"]');
  if (!data) {
    script?.remove();
    return;
  }
  if (!script) {
    script = document.createElement('script');
    script.setAttribute('type', 'application/ld+json');
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

export function useSEO({ title, description, image, type = 'website', jsonLd, canonical, robots } = {}) {
  useEffect(() => {
    const fullTitle = title ? `${title} | ${SITE_NAME}` : DEFAULT_TITLE;
    const fullDescription = description ? description.slice(0, 300) : DEFAULT_DESCRIPTION;
    const resolvedImage = image || DEFAULT_IMAGE;
    const pageUrl = canonical || (typeof window !== 'undefined' ? window.location.href : '');

    document.title = fullTitle;
    setMeta('name', 'description', fullDescription);
    setMeta('property', 'og:title', fullTitle);
    setMeta('property', 'og:description', fullDescription);
    setMeta('property', 'og:type', type);
    if (resolvedImage) setMeta('property', 'og:image', resolvedImage);
    else setMeta('property', 'og:image', '');
    setMeta('property', 'og:url', pageUrl);
    setMeta('property', 'og:site_name', SITE_NAME);
    setMeta('name', 'twitter:card', 'summary');
    setMeta('name', 'twitter:title', fullTitle);
    setMeta('name', 'twitter:description', fullDescription);
    if (resolvedImage) setMeta('name', 'twitter:image', resolvedImage);
    else setMeta('name', 'twitter:image', '');
    setCanonical(pageUrl);
    setJsonLd(jsonLd ?? null);
    // Robots meta tag for indexing control (e.g. "noindex")
    if (robots) {
      setMeta('name', 'robots', robots);
    } else {
      const existing = document.querySelector('meta[name="robots"]');
      existing?.remove();
    }
  }, [title, description, image, type, jsonLd, canonical, robots]);
}