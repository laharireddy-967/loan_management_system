import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';

const root = process.cwd();
const port = Number(process.env.PORT || 5173);

function readEnv(text) {
  return text.split(/\r?\n/).reduce((values, line) => {
    const match = line.match(/^([A-Z_]+)=(.*)$/);
    if (match) values[match[1]] = match[2].trim().replace(/^['"]|['"]$/g, '');
    return values;
  }, {});
}

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);

    if (pathname === '/config.js') {
      let env = {};
      try {
        env = readEnv(await readFile(resolve(root, '.env'), 'utf8'));
      } catch {
        env = {};
      }

      response.writeHead(200, {
        'Content-Type': 'text/javascript; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      response.end(
        `window.APP_CONFIG=${JSON.stringify({
          url: env.VITE_SUPABASE_URL || '',
          key: env.VITE_SUPABASE_ANON_KEY || '',
        })};`
      );
      return;
    }

    const filePath = resolve(root, pathname === '/' ? 'index.html' : pathname.slice(1));
    if (filePath !== root && !filePath.startsWith(root + sep)) {
      response.writeHead(403);
      response.end('Forbidden');
      return;
    }

    const content = await readFile(filePath);
    response.writeHead(200, {
      'Content-Type': mimeTypes[extname(filePath)] || 'application/octet-stream',
    });
    response.end(content);
  } catch {
    response.writeHead(404);
    response.end('Not found');
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`Loan Manager is running at http://127.0.0.1:${port}/`);
});
