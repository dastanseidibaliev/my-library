export const isPages = import.meta.env.MODE === 'pages';
export function assetUrl(path) {
  return typeof path === 'string' && /^\/(?!\/)/.test(path) ? import.meta.env.BASE_URL + path.slice(1) : path;
}
