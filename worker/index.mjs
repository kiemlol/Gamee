import './balance.mjs';
import {createApiHandler} from '../server/core.mjs';
import {createPvpService} from '../server/pvp.mjs';
import {createWorldEvents} from '../server/world-events.mjs';
import {createMarketService} from '../server/market-service.mjs';
import {prepareMailAttachments} from '../server/mail-runtime.mjs';
import {runActWithModules} from '../server/acts-runtime.mjs';
import {runEconomyWithModules} from '../server/economy-runtime.mjs';
import {ACTS} from '../dist/src/game/acts_table.js';
import {gachaPull,gachaExchange,gachaState} from '../dist/src/game/gacha.js';
import {rerollTrait,heroTraits} from '../dist/src/mtw/hero_sheet.js';
import {rng} from '../dist/src/core/math.js';
import {loadProfiles} from '../dist/src/game/profile.js';
import {createD1Store} from './d1-store.mjs';

// Connections are local to this Worker isolate. Durable records live in D1;
// cross-isolate live broadcasts need a Durable Object when scaling the server.
const handlers = new WeakMap();
const peers = new Set();

function send(peer, value) {
  try { peer.socket.send(JSON.stringify(value)); }
  catch { peers.delete(peer); }
}
function publish(key, message) {
  for (const peer of peers) if (peer.user && (key === null || key === peer.user.key)) send(peer,message);
}
function getApi(database) {
  let api = handlers.get(database);
  if (!api) {
    const store = createD1Store(database);
    api = createApiHandler({
      store,
      pvpService:createPvpService({store}),
      worldEvents:createWorldEvents({store}),
      runMarket:createMarketService({store}),
      prepareMailAttachments,
      runAct:input => runActWithModules(input,{ACTS,rng,loadProfiles}),
      runEconomy:input => runEconomyWithModules(input,{gachaPull,gachaExchange,gachaState,rerollTrait,heroTraits,loadProfiles}),
      publish
    });
    handlers.set(database,api);
  }
  return api;
}

function connectSocket(request, api) {
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return new Response('Cross-origin WebSocket refused',{status:403});
  if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('WebSocket upgrade required',{status:426});
  const pair = new WebSocketPair();
  const client = pair[0], server = pair[1];
  server.accept();
  const peer = {socket:server,user:null,token:null,lastChat:0};
  peers.add(peer);
  const close = () => { peers.delete(peer); clearTimeout(authTimer); };
  const authTimer = setTimeout(() => { if (!peer.user) { server.close(1008,'Authentication required'); close(); } },5000);
  const authRequest = token => new Request(request.url,{headers:{Authorization:`Bearer ${token}`}});
  let pending = Promise.resolve();
  server.addEventListener('message',event => {
    pending = pending.then(async () => {
      if (typeof event.data !== 'string' || event.data.length > 65536) { server.close(1009,'Message too large'); return; }
      let message; try { message = JSON.parse(event.data); } catch { send(peer,{t:'chatErr',error:'Invalid JSON'}); return; }
      if (!message || typeof message !== 'object') return;
      if (!peer.user) {
        if (message.t !== 'auth' || typeof message.token !== 'string') { server.close(1008,'Authentication required'); return; }
        const auth = await api.authenticate(authRequest(message.token));
        if (!auth) { send(peer,{t:'bye'}); server.close(1008,'Invalid session'); return; }
        peer.user = auth.user; peer.token = auth.token; clearTimeout(authTimer);
        send(peer,{t:'ok',level:'player',serverTime:Date.now()}); return;
      }
      const auth = await api.authenticate(authRequest(peer.token));
      if (!auth) { send(peer,{t:'bye'}); server.close(1008,'Session expired'); return; }
      if (message.t === 'ping') { send(peer,{t:'pong'}); return; }
      if (message.t === 'chat') {
        if (Date.now()-peer.lastChat < 1000) { send(peer,{t:'chatErr',error:'Please wait before sending another message'}); return; }
        peer.lastChat=Date.now(); await api.chat(peer.user.key,String(message.text || '').slice(0,80)); return;
      }
      if (message.t === 'rpc') {
        const path = String(message.path || '');
        if (path !== 'pvp/input') return;
        const response = await api(new Request(new URL('/api/'+path,request.url),{
          method:'POST',headers:{Authorization:`Bearer ${peer.token}`,'Content-Type':'application/json'},
          body:JSON.stringify(message.body || {})
        }));
        const data = await response.json();
        send(peer,{t:'rpc',n:message.n,ok:response.ok && data.ok !== false,status:response.status,data,error:data.error || ''});
      }
    }).catch(error => { console.error('WebSocket request failed',error); send(peer,{t:'chatErr',error:'Request failed'}); });
  });
  server.addEventListener('close',close);
  server.addEventListener('error',close);
  return new Response(null,{status:101,webSocket:client});
}

export default {
  async fetch(request,env) {
    const path = new URL(request.url).pathname;
    const uploadPrefix = '/_assets-upload/';
    if (path.startsWith(uploadPrefix)) {
      if (request.method !== 'PUT' || !env.ASSET_UPLOAD_KEY || request.headers.get('X-Asset-Upload-Key') !== env.ASSET_UPLOAD_KEY) return new Response('Forbidden',{status:403});
      if (!env.BUCKET) return new Response('Asset storage unavailable',{status:503});
      const key = decodeURIComponent(path.slice(uploadPrefix.length));
      if (!key.startsWith('assets/') || key.includes('..') || Number(request.headers.get('Content-Length') || 0) > 8*1024*1024) return new Response('Invalid asset',{status:400});
      await env.BUCKET.put(key,request.body,{httpMetadata:{contentType:request.headers.get('Content-Type') || 'application/octet-stream'}});
      return Response.json({ok:true,key});
    }
    if (path.startsWith('/assets/') && env.BUCKET && ['GET','HEAD'].includes(request.method)) {
      const key = decodeURIComponent(path.slice(1));
      const version = new URL(request.url).searchParams.get('v');
      const read = candidate => request.method === 'HEAD' ? env.BUCKET.head(candidate) : env.BUCKET.get(candidate);
      const versioned = key.endsWith('.bin') && /^[a-f0-9]{8,64}$/.test(version || '') ? await read(`${key}.v-${version}`) : null;
      const object = versioned || await read(key);
      if (object) {
        const headers = new Headers();object.writeHttpMetadata(headers);
        headers.set('ETag',object.httpEtag);
        headers.set('Cache-Control',key.endsWith('.json') ? 'no-cache' : 'public, max-age=86400');
        return new Response(request.method === 'HEAD' ? null : object.body,{headers});
      }
    }
    if (path.startsWith('/api/') || path.startsWith('/auth/') || path === '/ws') {
      if (!env.DB) return Response.json({ok:false,error:'Database binding DB is unavailable'},{status:503});
      const api = getApi(env.DB);
      return path === '/ws' ? connectSocket(request,api) : api(request);
    }
    if (!env.ASSETS) return new Response('Static asset binding ASSETS is unavailable',{status:503});
    return env.ASSETS.fetch(request);
  }
};
