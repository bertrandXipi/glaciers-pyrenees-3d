// Petit serveur statique local (tests et rendus), sans dépendance.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.mp4': 'video/mp4' };
export function serve(root) {
  const R = resolve(root);
  return new Promise((ok) => {
    const srv = createServer(async (req, res) => {
      try {
        let p = join(R, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        if (!p.startsWith(R)) throw new Error('hors racine');
        if (p.endsWith('/')) p += 'index.html';
        const body = await readFile(p);
        res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' });
        res.end(body);
      } catch (e) { res.writeHead(404); res.end('404'); }
    });
    srv.listen(0, '127.0.0.1', () => ok({ srv, url: `http://127.0.0.1:${srv.address().port}` }));
  });
}
