import { useEffect } from 'react';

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

export function useSEO({ title, description, image, type = 'website' } = {}) {
  useEffect(() => {
    const fullTitle = title ? `${title} | MovieTown` : 'MovieTown — Movies & TV Discovery';
    document.title = fullTitle;
    setMeta('name', 'description', description ? description.slice(0, 300) : 'Discover trending movies and TV series on MovieTown.');
    setMeta('property', 'og:title', fullTitle);
    setMeta('property', 'og:description', description ? description.slice(0, 300) : 'Discover trending movies and TV series on MovieTown.');
    setMeta('property', 'og:type', type);
    setMeta('property', 'og:image', image || '');
  }, [title, description, image, type]);
}
