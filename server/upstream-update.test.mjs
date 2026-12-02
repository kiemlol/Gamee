import test from 'node:test';
import assert from 'node:assert/strict';
import {SQLiteStore} from './sqlite-store.mjs';
import {createApiHandler} from './core.mjs';
import {defaultSave} from '../dist/src/core/engine.js';
import {createProfile,BITMON_IDS} from '../dist/src/game/profile.js';
import {addMail,claimMail,claimAllMail} from '../dist/src/game/mail.js';
import {online,guestStart} from '../dist/src/game/online.js';
const call=(api,path,body,token)=>api(new Request('https://test.local'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})}));
test('new client guest login creates a private persistent session and reuses authenticated accounts',async()=>{
 const store=new SQLiteStore(':memory:'),api=createApiHandler({store}),oldFetch=globalThis.fetch;
 try{
  const game={save:defaultSave(),persist(){}};
  online.user=null;online.token=null;globalThis.fetch=(url,opts)=>api(new Request('https://test.local'+url,opts));
  const result=await guestStart(game);assert.equal(result.ok,true);assert.equal(online.user.guest,true);assert.ok(game.save.account.token);
  const token=online.token;
  const save={profiles:[],activeProfile:null};assert.equal((await call(api,'/api/save',{rev:0,wipe:0,save,sid:'guest-first'},token)).status,200);
  const reused=await (await call(api,'/api/guest',{},token)).json();assert.equal(reused.token,token);
  assert.equal((await (await call(api,'/api/save',null,token)).json()).rev,1);
  const other=await (await call(api,'/api/guest',{})).json();assert.notEqual(other.user.id,reused.user.id);assert.equal((await (await call(api,'/api/save',null,other.token)).json()).save,null);
  const account=await (await call(api,'/api/register',{id:'ExistingPlayer',password:'synthetic-password'})).json();
  const keep=await (await call(api,'/api/guest',{},account.token)).json();assert.equal(keep.user.id,'ExistingPlayer');assert.equal(keep.user.guest,false);assert.equal(keep.token,account.token);
  assert.equal((await call(api,'/api/guest')).status,405);
 }finally{globalThis.fetch=oldFetch;online.user=null;online.token=null;store.close();}
});
test('ticket reward mail survives reload and cannot be claimed twice or attached to player mail',()=>{
 const game={save:defaultSave(),persist(){}};const p=createProfile(game,'Ticket Tester','guanyu');
 addMail(p,{id:'server-tickets',kind:'compensation',title:'Tickets',body:'Fixture',tickets:{SS:6,SSR:3}});
 assert.equal(claimMail(game,p,'server-tickets').ok,true);assert.equal(p.gacha.tickets.SS,6);
 const restored=JSON.parse(JSON.stringify(p));claimMail(game,restored,'server-tickets');claimAllMail(game,restored);assert.equal(restored.gacha.tickets.SS,6);
 addMail(restored,{id:'player-tickets',kind:'player',tickets:{SS:999}});claimMail(game,restored,'player-tickets');assert.equal(restored.gacha.tickets.SS,6);
 assert.equal(BITMON_IDS.length,20);
});
