// Verify the actual bundled Worker against an in-memory SQLite implementation
// of D1's prepared statement boundary, without contacting any external server.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import worker from '../dist/server/index.js';
import {defaultSave} from '../dist/src/core/engine.js';
import {createProfile} from '../dist/src/game/profile.js';

const sqlite = new DatabaseSync(':memory:');
sqlite.exec('CREATE TABLE game_kv(key TEXT PRIMARY KEY, value TEXT NOT NULL)');
const DB = {prepare(sql) { return {bind(...parameters) {
  const statement = sqlite.prepare(sql);
  return {
    async first() { return statement.get(...parameters) ?? null; },
    async all() { return {results:statement.all(...parameters)}; },
    async run() { return {meta:{changes:Number(statement.run(...parameters).changes)}}; }
  };
}}; }};
const env = {DB,ASSETS:{fetch:() => new Response('static client')}};
async function call(path,{token,body} = {}) {
  const headers = {'Content-Type':'application/json'};
  if (token) headers.Authorization='Bearer '+token;
  const response = await worker.fetch(new Request('https://worker.test'+path,{
    method:body ? 'POST':'GET',headers,body:body ? JSON.stringify(body):undefined
  }),env);
  return {status:response.status,data:await response.json()};
}
try {
  const staticResponse=await worker.fetch(new Request('https://worker.test/'),env);
  assert.equal(staticResponse.status,200);
  assert.equal(await staticResponse.text(),'static client');
  assert.equal((await call('/api/save')).status,401);
  const guest=await call('/api/guest',{body:{}});
  assert.equal(guest.status,200);assert.equal(guest.data.user.guest,true);
  const account=await call('/api/register',{body:{id:'WorkerTest',password:'synthetic-test-password'}});
  assert.equal(account.status,200);
  assert.equal(account.data.user.id,'WorkerTest');
  const token=account.data.token;
  const save=await call('/api/save',{token,body:{rev:0,wipe:0,save:{profiles:[],activeProfile:null},sid:'worker-smoke'}});
  assert.equal(save.data.rev,1);
  assert.deepEqual((await call('/api/save',{token})).data.save.profiles,[]);
  const login=await call('/api/login',{body:{id:'WorkerTest',password:'synthetic-test-password'}});
  assert.equal(login.status,200);
  assert.equal((await call('/api/save',{token:login.data.token})).data.rev,1);
  const stale=await call('/api/save',{token,body:{rev:0,wipe:0,save:{profiles:[]},sid:'stale'}});
  assert.equal(stale.status,409);
  const game={save:defaultSave(),persist(){}};
  const profile=createProfile(game,'WorkerHero','bram');
  profile.stars=10000;
  profile.ch1={cleared:20,v20:true};
  const uploaded=await call('/api/save',{token,body:{rev:1,wipe:0,save:game.save,sid:'worker-game'}});
  assert.equal(uploaded.status,200);
  const pullBody={pid:profile.id,n:1,nonce:'worker-single-pull'};
  const pull=await call('/api/gacha/pull',{token,body:pullBody});
  assert.equal(pull.status,200,JSON.stringify(pull.data));
  assert.equal(pull.data.ok,true);
  assert.equal(pull.data.res.length,1);
  const repeatedPull=await call('/api/gacha/pull',{token,body:pullBody});
  assert.deepEqual(repeatedPull.data.res,pull.data.res);
  assert.equal(repeatedPull.data.stars,pull.data.stars);
  const purchase=await call('/api/act',{token,body:{pid:profile.id,rev:2,act:'bp.buy',args:{}}});
  assert.equal(purchase.status,200,JSON.stringify(purchase.data));
  assert.equal(purchase.data.result.ok,true);
  assert.equal(typeof purchase.data.tape.seed,'number');
  const afterPurchase=(await call('/api/save',{token})).data;
  assert.equal(afterPurchase.save.profiles[0].bp.premium,true);
  const world=await call('/api/wboss',{token});
  assert.equal(world.status,200,JSON.stringify(world.data));
  assert.equal(world.data.enabled,true);
  assert.equal(typeof world.data.pool.hp,'number');
  const territories=await call('/api/wpoints',{token});
  assert.equal(territories.status,200,JSON.stringify(territories.data));
  assert.equal(territories.data.ok,true);
  const marketSync=await call('/api/market',{token,body:{op:'sync',pid:profile.id}});
  assert.equal(marketSync.status,200,JSON.stringify(marketSync.data));
  assert.equal(marketSync.data.ok,true);
  const marketList=await call('/api/market',{token,body:{op:'list',pid:profile.id,args:{q:{page:0}}}});
  assert.equal(marketList.status,200,JSON.stringify(marketList.data));
  assert.equal(marketList.data.ok,true);
  assert.ok(Array.isArray(marketList.data.value.rows));
  const logout=await call('/api/logout',{token,body:{}});
  assert.equal(logout.status,200);
  assert.equal((await call('/api/me',{token})).status,401);
  console.log('Bundled Worker smoke passed: static route, auth, persistent save, login reload, stale-write rejection, gacha+idempotency, server paid action, world boss, territories, shared market, logout.');
} finally {sqlite.close();}
