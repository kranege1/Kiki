import http from 'node:http';
import { execFileSync } from 'node:child_process';
import { promises as fs, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT || 8787);

/* tiny .env loader (no dependencies) */
const envFile = path.join(__dirname, '.env');
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    if (!(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const { default: apiHandler } = await import('./netlify/functions/api.mjs');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.txt': 'text/plain; charset=utf-8',
};

function toRequest(req, body) {
  const url = `http://${req.headers.host || 'localhost'}${req.url}`;
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (Array.isArray(v)) v.forEach((x) => headers.append(k, x));
    else if (v !== undefined) headers.set(k, String(v));
  }
  return new Request(url, {
    method: req.method,
    headers,
    body: ['GET', 'HEAD'].includes(req.method) ? undefined : body,
  });
}

async function sendResponse(res, response) {
  res.statusCode = response.status;
  for (const [k, v] of response.headers.entries()) {
    if (k === 'set-cookie') continue;
    res.setHeader(k, v);
  }
  const cookies = response.headers.getSetCookie?.() || [];
  if (cookies.length) res.setHeader('set-cookie', cookies);
  if (!response.body) return res.end();
  Readable.fromWeb(response.body).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

    if (url.pathname.startsWith('/api/')) {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = Buffer.concat(chunks);
      const response = await apiHandler(toRequest(req, body));
      return sendResponse(res, response);
    }

    const pathname = decodeURIComponent(url.pathname);
    let filePath = path.normalize(path.join(PUBLIC, pathname));
    if (pathname.endsWith('/')) filePath = path.join(filePath, 'index.html');
    if (!path.extname(filePath)) {
      const candidates = [filePath + '.html', path.join(filePath, 'index.html')];
      for (const c of candidates) {
        if (existsSync(c)) {
          filePath = c;
          break;
        }
      }
    }
    if (!filePath.startsWith(PUBLIC)) {
      res.writeHead(403).end('Forbidden');
      return;
    }
    let data;
    try {
      data = await fs.readFile(filePath);
    } catch {
      const fallback = await fs.readFile(path.join(PUBLIC, '404.html'), 'utf8').catch(() => 'Not found');
      res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' }).end(fallback);
      return;
    }
    res.writeHead(200, {
      'content-type': MIME[path.extname(filePath)] || 'application/octet-stream',
      'cache-control': 'no-cache',
    });
    res.end(data);
  } catch (err) {
    console.error(err);
    res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' }).end('Server error');
  }
});

function killExistingOnPort(port) {
  try {
    const out = execFileSync('lsof', ['-ti', `tcp:${port}`], { encoding: 'utf8' }).trim();
    const pids = out
      .split(/\s+/)
      .map((s) => Number.parseInt(s, 10))
      .filter((pid) => Number.isFinite(pid) && pid > 0 && pid !== process.pid);
    if (!pids.length) return false;
    for (const pid of pids) {
      try { process.kill(pid, 'SIGTERM'); } catch {}
    }
    return pids;
  } catch {
    return false;
  }
}

let retried = false;
server.on('error', async (err) => {
  if (err.code === 'EADDRINUSE' && !retried) {
    retried = true;
    const pids = killExistingOnPort(PORT);
    if (pids && pids.length) {
      console.log(`  Port ${PORT} war belegt (PID ${pids.join(', ')}) – beende alten Prozess…`);
      await new Promise((r) => setTimeout(r, 350));
      for (const pid of pids) {
        try { process.kill(pid, 'SIGKILL'); } catch {}
      }
      await new Promise((r) => setTimeout(r, 150));
      server.listen(PORT);
      return;
    }
  }
  throw err;
});

server.listen(PORT, () => {
  console.log(`\n  KidSafe läuft auf  http://localhost:${PORT}\n  Lernkarten:         http://localhost:${PORT}/lernkarten\n  Admin:              http://localhost:${PORT}/admin\n  Anleitung:          http://localhost:${PORT}/how-to\n`);
});
