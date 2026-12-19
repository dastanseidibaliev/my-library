import { assemble } from './assemble.js';
import { launch } from '../server/start.js';

await assemble();
if (!process.argv.includes('--build')) {
  const port = Number(process.env.PORT || 5173);
  const app = launch({ port, host: '127.0.0.1' }, !process.env.PORT);
  if (process.argv.includes('--open') && process.platform === 'win32') {
    app.once('listening', async () => {
      const { spawn } = await import('node:child_process');
      const open = spawn('explorer.exe', ['http://localhost:' + app.address().port], {
        windowsHide: true,
        stdio: 'ignore',
      });
      open.on('error', () => console.info('Open http://localhost:' + app.address().port));
      open.unref();
    });
  }
}
