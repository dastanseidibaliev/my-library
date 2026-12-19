import { defineConfig, loadEnv } from 'vite';
import { cp } from 'node:fs/promises';
import { basename } from 'node:path';
import { middleware } from './server/service.js';
import { createLibraryMiddleware } from './server/extras.mjs';

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
  const mocks = env.VITE_USE_MOCKS !== 'false';
  const pages = mode === 'pages';
  const repo = env.GITHUB_REPOSITORY?.split('/')[1] || 'my-library';
  const base = pages && !repo.endsWith('.github.io') ? '/' + repo + '/' : '/';

  function connect(server) {
    server.middlewares.use(middleware(env));
    server.middlewares.use(
      createLibraryMiddleware(undefined, {
        publicMode: true,
        moderationKey: env.COMMENT_MODERATION_KEY,
      }),
    );
  }

  return {
    base,
    define: { __LIBRARY_MOCKS__: JSON.stringify(mocks) },
    plugins: [
      {
        name: 'library-api',
        configureServer: connect,
        configurePreviewServer: connect,
        generateBundle() {
          if (!pages) return;
          // Support a direct link to a route on Pages as well as the existing hash URLs.
          const start = JSON.stringify(base);
          this.emitFile({
            type: 'asset',
            fileName: '404.html',
            source:
              '<!doctype html><html lang="ru"><meta charset="utf-8"><title>LibraryHub</title>' +
              '<script>const base=' +
              start +
              ';location.replace(base+"#/"+location.pathname.slice(base.length)+location.search)</script>' +
              '<a href="' +
              base +
              '">На главную</a></html>',
          });
        },
        async writeBundle({ dir }) {
          if (mocks) return;
          // In real mode the server supplies PDFs only after authentication.
          await cp('public', dir, {
            recursive: true,
            filter: (path) => !['demo-accounts.json', 'demo-pdf'].includes(basename(path)),
          });
        },
      },
    ],
    server: { port: 5173, fs: { deny: ['.env', '.env.*', '**/data/**', '**/.git/**'] } },
    build: { target: 'es2022', copyPublicDir: mocks },
  };
});
