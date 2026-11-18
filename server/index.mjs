import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createApiHandler } from './core.mjs';
import { SQLiteStore } from './sqlite-store.mjs';
import { createActsRuntime } from './acts-runtime.mjs';
import { createEconomyRuntime } from './economy-runtime.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm' };

export async function createGameServer({ database = process.env.SAMKOK_DB || resolve(root, 'data/game.sqlite'), staticRoot = resolve(root, 'dist'), store = new SQLiteStore(database), runAct, runEconomy, runMarket, prepareMailAttachments, pvpService, worldEvents } = {}) {
  try {
    const overrides = JSON.parse(await readFile(resolve(staticRoot, 'src/data/balance_overrides.json'), 'utf8'));
    const { applyOverrides } = await import(pathToFileURL(resolve(staticRoot, 'src/data/overrides.js')));
    applyOverrides(overrides);
  } catch (e) { if (e.code !== 'ENOENT') console.warn('Balance overrides:', e.message); }
  if (!runAct) {
    try { runAct = await createActsRuntime({ sourceRoot: pathToFileURL(resolve(staticRoot, 'src') + sep) }); }
    catch (e) { console.warn('Server action runtime unavailable:', e.message); }
  }
  if (!runEconomy) { try { runEconomy = await createEconomyRuntime({ sourceRoot: pathToFileURL(resolve(staticRoot, 'src') + sep) }); } catch (e) { console.warn('Economy runtime unavailable:', e.message); } }
  if (!runMarket) { try { const { createMarketService } = await import('./market-service.mjs'); runMarket = createMarketService({ store }); } catch (e) { if (e.code !== 'ERR_MODULE_NOT_FOUND') console.warn('Market:', e.message); } }
  if (!prepareMailAttachments) { try { ({ prepareMailAttachments } = await import('./mail-runtime.mjs')); } catch (e) { console.warn('Mail attachments:', e.message); } }
  if (!pvpService) { try { const { createPvpService } = await import('./pvp.mjs'); pvpService = createPvpService({ store }); } catch (e) { if (e.code !== 'ERR_MODULE_NOT_FOUND') console.warn('PvP:', e.message); } }
  if (!worldEvents) { try { const { createWorldEvents } = await import('./world-events.mjs'); worldEvents = createWorldEvents({ store }); } catch (e) { if (e.code !== 'ERR_MODULE_NOT_FOUND') console.warn('World events:', e.message); } }
  const peers = new Set();
  const frame = (value, opcode = 1) => {
    const data = Buffer.from(typeof value === 'string' ? value : JSON.stringify(value));
    const header = data.length < 126 ? Buffer.from([0x80 | opcode, data.length]) : Buffer.from([0x80 | opcode, 126, data.length >> 8, data.length & 255]);
    return Buffer.concat([header, data]);
  };
  const publish = (key, message) => { for (const peer of peers) if (peer.user && (key === null || key === peer.user.key)) peer.socket.write(frame(message)); };
  const api = createApiHandler({ store, runAct, runEconomy, runMarket, prepareMailAttachments, pvpService, worldEvents, publish });
  const server = createServer(async (req, res) => {
    try {
      const host = req.headers.host || 'localhost', protocol = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http', url = new URL(req.url, `${protocol}://${host}`);
      if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/')) {
        const chunks = []; let bytes = 0;
        for await (const part of req) { bytes += part.length; if (bytes > 8 * 1024 * 1024) { res.writeHead(413, { 'Content-Type': 'application/json' }); res.end('{"ok":false,"error":"Request too large"}'); return; } chunks.push(part); }
        const request = new Request(url, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks) });
        const result = await api(request);
        res.writeHead(result.status, Object.fromEntries(result.headers)); res.end(Buffer.from(await result.arrayBuffer())); return;
      }
      if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405); res.end(); return; }
      const path = resolve(staticRoot, `.${decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)}`);
      if (!path.startsWith(staticRoot + sep) || path.includes(`${sep}.`)) { res.writeHead(403); res.end(); return; }
      let info; try { info = await stat(path); } catch { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Not found'); return; }
      if (!info.isFile()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[extname(path)] || 'application/octet-stream', 'Content-Length': info.size, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': /\.(html|js|json|webmanifest)$/.test(path) ? 'no-cache' : 'public,max-age=86400' });
      if (req.method === 'HEAD') res.end(); else createReadStream(path).pipe(res);
    } catch (e) { console.error(e); if (!res.headersSent) res.writeHead(500); res.end('Server error'); }
  });
  server.on('upgrade', (req, socket) => {
    if (req.url !== '/ws' || String(req.headers.upgrade).toLowerCase() !== 'websocket' || !req.headers['sec-websocket-key']) { socket.destroy(); return; }
    if (req.headers.origin && req.headers.origin !== `http://${req.headers.host}` && req.headers.origin !== `https://${req.headers.host}`) { socket.destroy(); return; }
    const accept = createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
    const peer = { socket, user: null, buffer: Buffer.alloc(0), lastChat: 0 }; peers.add(peer);
    const authTimer = setTimeout(() => { if (!peer.user) socket.end(frame({ t: 'bye' })); }, 10000); authTimer.unref();
    socket.on('close', () => { peers.delete(peer); clearTimeout(authTimer); }); socket.on('error', () => peers.delete(peer));
    let sequence = Promise.resolve();
    const handleMessage = async (m) => {
      if (m.t === 'auth') {
        const auth = await api.authenticate(new Request('http://localhost/api/me', { headers: { Authorization: `Bearer ${m.token}` } }));
        if (!auth) { socket.end(frame({ t: 'bye' })); return; }
        peer.user = auth.user; peer.token = m.token; clearTimeout(authTimer); socket.write(frame({ t: 'ok', level: 'player' })); return;
      }
      if (!peer.user) { socket.end(frame({ t: 'bye' })); return; }
      if (m.t === 'ping') { socket.write(frame({ t: 'pong' })); return; }
      if (m.t === 'chat') { if (Date.now() - peer.lastChat < 1000) { socket.write(frame({ t: 'chatErr', msg: 'Please wait a second between messages.' })); return; } peer.lastChat = Date.now(); await api.chat(peer.user.key, m.text); }
      if (m.t === 'rpc') {
        if (m.path !== 'pvp/input') { socket.write(frame({ t: 'rpc', n: m.n, ok: false, status: 501, error: 'Unknown RPC', data: { ok: false } })); return; }
        const result = await api(new Request('http://localhost/api/pvp/input', { method: 'POST', headers: { Authorization: `Bearer ${peer.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(m.body || {}) }));
        const data = await result.json(); socket.write(frame({ t: 'rpc', n: m.n, ok: data.ok, status: result.status, error: data.error || '', data }));
      }
    };
    socket.on('data', (chunk) => {
      peer.buffer = Buffer.concat([peer.buffer, chunk]);
      if (peer.buffer.length > 131072) { socket.destroy(); return; }
      while (peer.buffer.length >= 2) {
        const b = peer.buffer, opcode = b[0] & 15, masked = (b[1] & 128) !== 0;
        let length = b[1] & 127, offset = 2;
        if (!(b[0] & 128) || !masked || length === 127) { socket.destroy(); return; }
        if (length === 126) { if (b.length < 4) return; length = b.readUInt16BE(2); offset = 4; }
        if (length > 65535) { socket.destroy(); return; }
        if (b.length < offset + 4 + length) return;
        const mask = b.subarray(offset, offset + 4), payload = Buffer.from(b.subarray(offset + 4, offset + 4 + length));
        for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i % 4];
        peer.buffer = b.subarray(offset + 4 + length);
        if (opcode === 8) { socket.end(); return; }
        if (opcode === 9) { socket.write(frame(payload.toString(), 10)); continue; }
        if (opcode !== 1) continue;
        let m; try { m = JSON.parse(payload.toString('utf8')); } catch { socket.destroy(); return; }
        sequence = sequence.then(() => handleMessage(m)).catch(() => socket.destroy());
      }
    });
  });
  server.on('close', () => { for (const p of peers) p.socket.destroy(); store.close?.(); });
  return { server, api, store };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { server } = await createGameServer();
  const args = process.argv.slice(2), arg = (name) => { const equal = args.find((a) => a.startsWith(`${name}=`)); if (equal) return equal.slice(name.length + 1); const at = args.indexOf(name); return at >= 0 ? args[at + 1] : undefined; };
  const port = Number(arg('--port') || process.env.PORT || 3000);
  server.listen(port, arg('--host') || process.env.HOST || '0.0.0.0', () => console.log(`Samkok independent server: http://127.0.0.1:${port}`));
  const stop = () => server.close(() => process.exit(0)); process.once('SIGTERM', stop); process.once('SIGINT', stop);
}
