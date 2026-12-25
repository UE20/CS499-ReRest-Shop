// Turns an image path into a link.
// Local images get the base path in front, full https links stay the same.

export function imageUrl(path) {
  if (!path) {
    return '';
  }
  // Full links (and pasted data images) already work as they are.
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path;
  }
  // BASE_URL is "/shop/" (from vite.config.js), so drop any "/" at the start.
  return import.meta.env.BASE_URL + path.replace(/^\/+/, '');
}
