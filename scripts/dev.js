// 本機開發：沒設 MONGODB_URI 就開一個記憶體 MongoDB（重開資料會清空）
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

if (!process.env.MONGODB_URI) {
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  process.env.MONGODB_URI = (await MongoMemoryServer.create()).getUri();
}
const { handle } = await import('../lib/api.js');
const { getDb } = await import('../lib/db.js');
const { seed, SEED_PARTY } = await import('../lib/catalog.js');
await seed(await getDb());

const PUBLIC = new URL('../public/', import.meta.url).pathname;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
// 跟 vercel.json 的 rewrites 一致
const REWRITES = [[/^\/admin$/, '/admin.html'], [/^\/p\/[^/]+\/bar$/, '/bar.html'], [/^\/p\/[^/]+\/board$/, '/board.html'], [/^\/p\/[^/]+$/, '/guest.html']];

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const r = await handle(new Request(url, { method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined }));
    res.writeHead(r.status, Object.fromEntries(r.headers));
    return res.end(Buffer.from(await r.arrayBuffer()));
  }
  const path = REWRITES.find(([re]) => re.test(url.pathname))?.[1] ?? url.pathname;
  const file = normalize(join(PUBLIC, path === '/' ? 'index.html' : path));
  if (!file.startsWith(PUBLIC)) return res.writeHead(403).end();
  try {
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(data);
  } catch { res.writeHead(404).end('Not found'); }
}).listen(process.env.PORT || 3000, () => {
  const p = process.env.PORT || 3000;
  console.log(`客人 http://localhost:${p}/p/${SEED_PARTY.slug}\n吧台 http://localhost:${p}/p/${SEED_PARTY.slug}/bar\n看板 http://localhost:${p}/p/${SEED_PARTY.slug}/board\n後台 http://localhost:${p}/admin`);
});
