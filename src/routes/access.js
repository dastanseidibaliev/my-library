export function landingPage(role) {
  return role === 'ADMIN' ? '/admin' : '/profile';
}

export function resolveRoute(pathname, role) {
  const path = pathname.replace(/\/+$/, '') || '/';
  const signedIn = role === 'STUDENT' || role === 'ADMIN';
  const admin = path === '/admin' || path.startsWith('/admin/');
  const reader = path.match(/^\/books\/([^/]+)\/read$/);
  if (!signedIn && (admin || path === '/profile' || reader)) return { redirect: '/login' };
  if (signedIn && path === '/login') return { redirect: landingPage(role) };
  if (admin && role !== 'ADMIN') return { path: '/403' };
  const qr = path.match(/^\/books\/qr\/([^/]+)$/);
  const book = path.match(/^\/books\/([^/]+)$/);
  const match = reader || qr || book;
  if (!match) return { path };
  try {
    const id = decodeURIComponent(match[1]);
    if (id === '.' || id === '..') return { path: '/404' };
    return { path, id, view: reader ? 'reader' : qr ? 'qr' : 'book' };
  } catch {
    return { path: '/404' };
  }
}
