const utf8 = new TextEncoder();
const b64 = (bytes) => btoa(Array.from(new Uint8Array(bytes), (n) => String.fromCharCode(n)).join(''));
const decode = (str) => Uint8Array.from(atob(str), (c) => c.charCodeAt(0));
const url64 = (bytes) => b64(bytes).replaceAll('=', '').replaceAll('+', '-').replaceAll('/', '_');
const unurl = (str) => decode(str.replaceAll('-', '+').replaceAll('_', '/'));
export const secret = () => b64(crypto.getRandomValues(new Uint8Array(32)));
export async function hashPassword(password, salt = secret()) {
  const key = await crypto.subtle.importKey('raw', utf8.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: decode(salt), iterations: 160000, hash: 'SHA-256' },
    key,
    256,
  );
  return { hash: b64(bits), salt };
}
export const matches = async (user, password) =>
  (await hashPassword(password, user.salt)).hash === user.hash;
async function keyFor(secretValue) {
  return crypto.subtle.importKey('raw', decode(secretValue), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
    'verify',
  ]);
}
export async function tokenFor(db, user, now) {
  const head = url64(utf8.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const payload = url64(
    utf8.encode(JSON.stringify({ sub: user.id, v: user.version, exp: Math.floor(now / 1000) + 3600 })),
  );
  const value = head + '.' + payload;
  return (
    value + '.' + url64(await crypto.subtle.sign('HMAC', await keyFor(db.secret), utf8.encode(value)))
  );
}
export async function identify(db, token, now) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [head, body, sig] = parts;
    if (
      !(await crypto.subtle.verify(
        'HMAC',
        await keyFor(db.secret),
        unurl(sig),
        utf8.encode(head + '.' + body),
      ))
    )
      return null;
    const data = JSON.parse(new TextDecoder().decode(unurl(body)));
    return data.exp > now / 1000
      ? db.users.find((u) => u.id === data.sub && !u.blocked && u.version === data.v)
      : null;
  } catch {
    return null;
  }
}
