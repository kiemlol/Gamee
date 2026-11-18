// The live line to the server (step 2 of the anti-cheat plan, user 2026-11-05: "เริ่มขั้น 2 ต่อ"): one WebSocket per account at /ws (server/online.mjs). It proves who you are with the token as its first message, never in the address.
// The server pushes: new mail, ban, level change, marquee, "this account opened elsewhere". PvP inputs go over it too (api() in game/online.js), falling back to HTTP when it is down. HTTP stays for everything else, so the game keeps working while it reconnects.
const WS = { game: null, sock: null, open: false, want: false, wait: 1000, timer: 0, beat: 0, lastSeen: 0, n: 0, calls: new Map(), hooks: null };
const PING_MS = 20000, DEAD_MS = 50000, RPC_MS = 4000;
export const wsOpen = () => WS.open;

function url() {
  const base = String(globalThis.__BOH_API__ || '');
  if (base) return base.replace(/^http/, 'ws').replace(/\/$/, '') + '/ws';
  const L = globalThis.location;
  return `${L.protocol === 'https:' ? 'wss:' : 'ws:'}//${L.host}/ws`;
}
function drop() {
  WS.open = false;
  if (WS.beat) { clearInterval(WS.beat); WS.beat = 0; }
  for (const c of WS.calls.values()) { clearTimeout(c.t); c.res(null); }
  WS.calls.clear();
  const s = WS.sock; WS.sock = null;
  if (s) { s.onopen = s.onmessage = s.onclose = s.onerror = null; try { s.close(); } catch (e) { /* gone */ } }
}
function later() {
  if (!WS.want || WS.timer) return;
  WS.timer = setTimeout(() => { WS.timer = 0; connect(); }, WS.wait);
  WS.wait = Math.min(30000, WS.wait * 2);
}
function connect() {
  const WSock = globalThis.WebSocket, token = WS.hooks && WS.hooks.token();
  if (!WS.want || WS.sock || typeof WSock !== 'function' || !token) { if (WS.want && !token) later(); return; }
  let s; try { s = new WSock(url()); } catch (e) { later(); return; }
  WS.sock = s;
  s.onopen = () => { s.send(JSON.stringify({ t: 'auth', token: WS.hooks.token() })); };
  s.onclose = () => { drop(); later(); };
  s.onerror = () => { /* onclose follows */ };
  s.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } WS.lastSeen = Date.now(); on(m); };
}
function on(m) {
  if (m.t === 'ok') {
    WS.open = true; WS.wait = 1000; WS.lastSeen = Date.now();
    WS.beat = setInterval(() => {
      if (Date.now() - WS.lastSeen > DEAD_MS) { drop(); later(); return; }
      if (WS.sock) WS.sock.send('{"t":"ping"}');
    }, PING_MS);
    if (WS.hooks.onOpen) WS.hooks.onOpen(m);
    return;
  }
  if (m.t === 'rpc') { const c = WS.calls.get(m.n); if (c) { WS.calls.delete(m.n); clearTimeout(c.t); c.res(m); } return; }
  if (m.t === 'pong') return;
  if (m.t === 'pvpf') { if (WS.pvp) WS.pvp(m); return; }   // the opponent's input frames (game/pvp_net.js), straight into the fight
  if (m.t === 'bye') { WS.want = false; drop(); }   // refused for good: no reconnect
  if (WS.hooks.onPush) WS.hooks.onPush(m);
}
/** Start (or keep) the line. hooks {token(), onOpen(m), onPush(m)} */
export function wsStart(game, hooks) { WS.game = game; WS.hooks = hooks; WS.want = true; WS.wait = 1000; connect(); }
export function wsStop() { WS.want = false; if (WS.timer) { clearTimeout(WS.timer); WS.timer = 0; } drop(); }
/** Who takes the pushed PvP frames right now (null = nobody). */
export function wsPvp(fn) { WS.pvp = fn; }
/** Send one message over the line (world chat). -> false when the line is down */
export function wsSendRaw(obj) { if (!WS.open || !WS.sock) return false; try { WS.sock.send(JSON.stringify(obj)); return true; } catch (e) { return false; } }
/** One request over the line. -> the reply, or null when the line is down or too slow (the caller uses HTTP). */
export function wsCall(path, body) {
  if (!WS.open || !WS.sock) return Promise.resolve(null);
  const n = ++WS.n;
  return new Promise((res) => {
    const t = setTimeout(() => { WS.calls.delete(n); res(null); }, RPC_MS);
    WS.calls.set(n, { res, t });
    try { WS.sock.send(JSON.stringify({ t: 'rpc', n, path, body })); } catch (e) { WS.calls.delete(n); clearTimeout(t); res(null); }
  });
}
