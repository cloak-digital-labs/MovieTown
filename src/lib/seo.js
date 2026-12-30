import { useEffect } from 'react';

export function useSEO(title, description, image) {
  useEffect(() => {
    const fullTitle = title ? `${title} · MovieTown` : 'MovieTown — Your next story starts here';
    document.title = fullTitle;
    const setMeta = (selector, attribute, value) => {
      let tag = document.head.querySelector(selector);
      if (!tag) { tag = document.createElement('meta'); document.head.appendChild(tag); }
      tag.setAttribute(attribute, value || '');
    };
    setMeta('meta[name="description"]', 'name', description || 'Discover movies and TV shows on MovieTown.');
    setMeta('meta[property="og:title"]', 'property', fullTitle);
    setMeta('meta[property="og:description"]', 'property', description || 'Discover movies and TV shows on MovieTown.');
    setMeta('meta[property="og:type"]', 'property', 'website');
    setMeta('meta[property="og:image"]', 'property', image || `${window.location.origin}/favicon.svg`);
    setMeta('meta[name="twitter:card"]', 'name', 'summary_large_image');
  }, [title, description, image]);
}
