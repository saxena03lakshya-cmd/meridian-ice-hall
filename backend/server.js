import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { event } from './event.js';

const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json' };
const server = createServer(async (req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  if (req.method === 'GET' && (pathname === '/api/event' || pathname === '/api/event.json')) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(event));
    return;
  }
  if (req.method === 'GET' && (pathname === '/' || /^\/assets\/[\w.-]+\.(js|css)$/.test(pathname))) {
    const file = pathname === '/' ? 'index.html' : pathname.slice(1);
    try {
      const body = await readFile(new URL(`../frontend/dist/${file}`, import.meta.url));
      res.writeHead(200, { 'Content-Type': types[file.split('.').pop()] });
      res.end(body);
      return;
    } catch (error) {
      if (error.code !== 'ENOENT') {
        res.writeHead(500).end('Could not read frontend build.');
        return;
      }
    }
  }
  res.writeHead(404).end('Not found. Build the frontend to serve the prototype.');
});

server.listen(Number(process.env.PORT || 4173), '127.0.0.1', () => {
  console.log('Meridian Ice Hall running at http://127.0.0.1:' + server.address().port);
});
