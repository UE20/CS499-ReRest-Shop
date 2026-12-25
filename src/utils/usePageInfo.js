// The title in the browser tab, and what Google shows about a page.
import { useEffect } from 'react';

const SHOP_DESCRIPTION = 'Hygiene kits, wipes, seat covers and other small travel essentials from ReRest, the restroom finder.';

// Every page calls this once. isPrivate is for pages Google should never list, like the bag or the admin.
// The setting that hides the whole shop from Google until launch is on the server (ALLOW_SEARCH_ENGINES).
export function usePageInfo(title, { description = SHOP_DESCRIPTION, isPrivate = false } = {}) {
  useEffect(() => {
    document.title = title ? title + ' | ReRest Shop' : 'ReRest Shop | Hygiene and travel kits';
    document.querySelector('meta[name="description"]').content = description;
    document.querySelector('meta[name="robots"]').content = isPrivate ? 'noindex' : 'all';
  }, [title, description, isPrivate]);
}
