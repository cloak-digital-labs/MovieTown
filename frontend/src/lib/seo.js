import { useEffect } from 'react';

export const SITE_NAME = 'MovieTown';
export const SITE_URL = 'https://movietown.info';
export const DEFAULT_TITLE = 'MovieTown — Movies & TV Discovery';
export const DEFAULT_DESCRIPTION = 'Discover trending movies and TV series, browse genres and OTT collections, and build your watchlist.';
export const DEFAULT_IMAGE = `${SITE_URL}/og-image.png`;

export function absoluteUrl(path = '/') {
  const clean = String(path || '/');
  if (/^https?:\/\//i.test(clean)) return clean;
  return `${SITE_URL}${clean.startsWith('/') ? clean : `/${clean}`}`;
}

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
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!href) {
    link?.remove();
    return;
  }
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function setJsonLd(data) {
  const id = 'seo-jsonld';
  let script = document.head.querySelector(`script[data-seo-jsonld="${id}"]`) || document.head.querySelector('script[type="application/ld+json"]');
  if (!data) {
    // Preserve default static schema only when no dynamic schema is provided by leaving it untouched.
    // If a dynamic schema was previously injected by this hook, remove it.
    const managed = document.head.querySelector(`script[data-seo-jsonld="${id}"]`);
    managed?.remove();
    return;
  }
  if (!script || !script.hasAttribute('data-seo-jsonld')) {
    script = document.createElement('script');
    script.setAttribute('type', 'application/ld+json');
    script.setAttribute('data-seo-jsonld', id);
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

export function useSEO({
  title,
  description,
  image,
  type = 'website',
  jsonLd,
  canonical,
  robots,
  twitterCard,
} = {}) {
  useEffect(() => {
    const fullTitle = title ? `${title} | ${SITE_NAME}` : DEFAULT_TITLE;
    const fullDescription = (description || DEFAULT_DESCRIPTION).replace(/\s+/g, ' ').trim().slice(0, 300);
    const resolvedImage = image || DEFAULT_IMAGE;
    const pageUrl = canonical
      ? absoluteUrl(canonical)
      : (typeof window !== 'undefined' ? `${SITE_URL}${window.location.pathname}` : SITE_URL);
    const card = twitterCard || (resolvedImage && resolvedImage !== DEFAULT_IMAGE ? 'summary_large_image' : 'summary');

    document.title = fullTitle;
    setMeta('name', 'description', fullDescription);
    setMeta('name', 'robots', robots || '');

    setMeta('property', 'og:title', fullTitle);
    setMeta('property', 'og:description', fullDescription);
    setMeta('property', 'og:type', type);
    setMeta('property', 'og:image', resolvedImage);
    setMeta('property', 'og:url', pageUrl);
    setMeta('property', 'og:site_name', SITE_NAME);
    setMeta('property', 'og:locale', 'en_US');

    setMeta('name', 'twitter:card', card);
    setMeta('name', 'twitter:title', fullTitle);
    setMeta('name', 'twitter:description', fullDescription);
    setMeta('name', 'twitter:image', resolvedImage);

    setCanonical(pageUrl);
    setJsonLd(jsonLd ?? null);
  }, [title, description, image, type, jsonLd, canonical, robots, twitterCard]);
}