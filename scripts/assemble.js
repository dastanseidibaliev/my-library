import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
export async function assemble(env = process.env, target = resolve('dist')) {
  await mkdir(target, { recursive: true });
  for (const dir of ['src', 'shared']) await cp(dir, resolve(target, dir), { recursive: true });
  await cp('public', target, { recursive: true });
  const config = {
    BASE_URL: '/',
    VITE_USE_MOCKS: env.VITE_USE_MOCKS || 'true',
    VITE_API_URL: env.VITE_API_URL || '/api',
    MODE: 'standalone',
  };
  let html = await readFile('index.html', 'utf8');
  html = html.replace('<head>', '<head><base href="/"><script src="/runtime-config.js"></script>');
  await writeFile(
    resolve(target, 'runtime-config.js'),
    'globalThis.LIBRARY_CONFIG=' + JSON.stringify(config) + ';',
  );
  await writeFile(resolve(target, 'index.html'), html);
}

// A fresh ZIP contains sources only. Use a regular Vite build when one exists.
export async function ensureSite(env = process.env, target = resolve('dist')) {
  let html;
  try {
    html = await readFile(resolve(target, 'index.html'), 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  // Pages builds use a repository prefix. Keep their dist intact when previewing at localhost:/.
  if (html && /<script\b[^>]*\bsrc="\/[^/"]+\/assets\//.test(html)) {
    const local = resolve(target, '../dist-local');
    await assemble(env, local);
    return local;
  }
  if (!html || html.includes('src="/runtime-config.js"')) {
    await assemble(env, target);
  }
  return target;
}
