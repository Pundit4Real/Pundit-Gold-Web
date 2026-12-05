import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const files = new Map([
  ['/index.html', 'text/html'],
  ['/field.css', 'text/css'],
  ['/field.js', 'text/javascript'],
  ['/screen.mjs', 'text/javascript'],
  ['/sw.js', 'text/javascript'],
  ['/field.webmanifest', 'application/manifest+json'],
]);
const address = 'http://127.0.0.1:4173';

createServer(async (request, response) => {
  const { pathname } = new URL(request.url, address);
  const path = pathname === '/' ? '/index.html' : pathname;
  const type = files.get(path);
  if (!type) {
    response.writeHead(404).end();
    return;
  }
  try {
    const content = await readFile(new URL('.' + path, import.meta.url));
    response.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
    response.end(content);
  } catch (error) {
    console.error(error);
    response.writeHead(500).end();
  }
}).listen(4173, '127.0.0.1', () => console.log(`Pundit Gold Field is running at ${address}`));
