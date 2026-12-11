import { defineConfig, type Plugin } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const INSTR_DIR = path.join(ROOT, 'SynfulOrchestra/Instruments');
const MIDI_DIR = path.join(ROOT, 'SynfulOrchestra/Examples/Midi');
const WASM_DIR = path.join(ROOT, 'build/wasm-release');

function serveSynfulAssetsPlugin(): Plugin {
  const routes: Array<{ prefix: string; dir: string; contentType: (f: string) => string }> = [
    {
      prefix: '/instruments/',
      dir: INSTR_DIR,
      contentType: () => 'application/octet-stream',
    },
    {
      prefix: '/examples/midi/',
      dir: MIDI_DIR,
      contentType: () => 'audio/midi',
    },
    {
      prefix: '/wasm/',
      dir: WASM_DIR,
      contentType: (f) => (f.endsWith('.wasm') ? 'application/wasm' : 'application/javascript'),
    },
  ];

  const middleware = (req: any, res: any, next: any) => {
    const rawUrl = (req.url || '').split('?')[0];
    for (const r of routes) {
      if (rawUrl.startsWith(r.prefix)) {
        const rel = decodeURIComponent(rawUrl.slice(r.prefix.length));
        if (rel.includes('..')) {
          res.statusCode = 403;
          res.end('Forbidden');
          return;
        }
        const full = path.join(r.dir, rel);
        if (fs.existsSync(full) && fs.statSync(full).isFile()) {
          res.setHeader('Content-Type', r.contentType(full));
          res.setHeader('Cache-Control', 'public, max-age=86400');
          fs.createReadStream(full).pipe(res);
          return;
        }
      }
    }
    next();
  };

  return {
    name: 'serve-synful-assets',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [serveSynfulAssetsPlugin()],
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
        modern: path.resolve(__dirname, 'modern.html'),
      },
    },
  },
  server: {
    port: 5173,
  },
});
