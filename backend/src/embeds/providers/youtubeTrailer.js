import { PROVIDER_BY_ID } from '../provider-config.js';
import { isValidYouTubeKey, validateEmbedUrl } from '../validation.js';

const definition = PROVIDER_BY_ID.get('youtube-trailer');

export default Object.freeze({
  id: 'youtube-trailer',
  buildEmbedUrl(context = {}) {
    if (!isValidYouTubeKey(context.videoKey)) return null;
    const url = new URL(`https://www.youtube.com/embed/${context.videoKey}`);
    url.searchParams.set('rel', '0');
    url.searchParams.set('modestbranding', '1');
    return validateEmbedUrl(url.toString(), definition.allowedHosts);
  },
});
