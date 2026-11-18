import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldEvents} from './world-events.mjs';
import {defaultSave} from '../dist/src/core/engine.js';
import {createProfile} from '../dist/src/game/profile.js';
function fixture(){
 const data=new Map(),clone=v=>v==null?null:structuredClone(v);
 const store={async get(k){return clone(data.get(k));},async set(k,v){data.set(k,clone(v));},async delete(k){data.delete(k);},async list(prefix){return [...data].filter(([k])=>k.startsWith(prefix)).map(([key,value])=>({key,value:clone(value)}));},async compareAndSet(k,a,b){if(JSON.stringify(data.get(k)??null)!==JSON.stringify(a))return false;data.set(k,clone(b));return true;}};
 let clock=Date.UTC(2026,10,18,12), game={save:defaultSave(),persist(){}};
 const p=createProfile(game,'WorldTester','bram');p.ch1={cleared:20,v20:true};
 data.set('save:alice',{save:clone(game.save),rev:1,wipe:0,sids:[]});
 data.set('save:bob',{save:clone(game.save),rev:1,wipe:0,sids:[]});
 const handler=createWorldEvents({store,now:()=>clock});
 return {store,data,p,advance(ms){clock+=ms;},async call(path,body,key='alice'){
 const url=new URL('http://localhost'+path),r=await handler({path:url.pathname,url,body,method:body?'POST':'GET',user:{id:key},key});return {status:r.status,...await r.json()};
 }};
}
test('world boss uses server-owned tickets and an owned team snapshot',async()=>{
 const f=fixture();const state=await f.call('/api/wboss');assert.equal(state.me.tickets,3);assert.equal(state.enabled,true);
 const forged=await f.call('/api/wboss/start',{team:[{heroId:'not_a_hero'}]});assert.equal(forged.ok,false);
 const a=await f.call('/api/wboss/start',{team:[{heroId:f.p.heroId,build:{level:999}}]});assert.equal(a.ok,true);assert.notEqual(a.team[0].build.level,999);assert.equal(a.me.tickets,2);
 for(let i=0;i<2;i++)assert.equal((await f.call('/api/wboss/start',{team:[{heroId:f.p.heroId}]})).ok,true);
 const empty=await f.call('/api/wboss/start',{team:[{heroId:f.p.heroId}]});assert.equal(empty.status,402);
});
test('hunt result requires ticket ownership and timeline, and rewards replay once',async()=>{
 const f=fixture(),a=await f.call('/api/wboss/start',{team:[{heroId:f.p.heroId}]});
 const payload={attemptId:a.attempt.id,token:a.attempt.token,v:2,ticks:600,dmg:1200,perSec:[1200]};
 f.advance(10000);
 assert.equal((await f.call('/api/wboss/result',payload,'bob')).status,403);
 assert.equal((await f.call('/api/wboss/result',{...payload,dmg:50000})).ok,false);
 const out=await f.call('/api/wboss/result',payload);assert.equal(out.ok,true);assert.equal(out.outcome.total,1200);
 const repeat=await f.call('/api/wboss/result',payload);assert.equal(repeat.repeat,true);assert.equal(repeat.outcome.total,1200);
 assert.equal((await f.store.list('mail:alice:')).length,1);
 assert.equal((await f.call('/api/wboss/board')).rows[0].total,1200);
});
test('territory capture requires owned attack and enforces shield and timed claims',async()=>{
 const f=fixture();const a=await f.call('/api/wpoints/attack',{id:'wp_west'});assert.equal(a.ok,true);
 f.advance(3000);
 assert.equal((await f.call('/api/wpoints/result',{aid:a.aid,won:true,fightT:3},'bob')).status,403);
 const won=await f.call('/api/wpoints/result',{aid:a.aid,won:true,fightT:3});assert.equal(won.point.owner.mine,true);
 assert.equal((await f.call('/api/wpoints/attack',{id:'wp_west'},'bob')).ok,false);
 assert.equal((await f.call('/api/wpoints/station',{id:'wp_west',heroes:[]},'bob')).status,403);
 assert.equal((await f.call('/api/wpoints/claim',{id:'wp_west'})).ok,false);
 f.advance(6*3600000);
 const supplies=await f.call('/api/wpoints/claim',{id:'wp_west'});assert.equal(supplies.ok,true);assert.equal(supplies.portions,1);
 assert.equal((await f.call('/api/wpoints/claim',{id:'wp_west'})).ok,false);
});
test('territory attack cannot settle after point changes hands',async()=>{
 const f=fixture(),a=await f.call('/api/wpoints/attack',{id:'wp_east'}),b=await f.call('/api/wpoints/attack',{id:'wp_east'},'bob');
 f.advance(3000);
 assert.equal((await f.call('/api/wpoints/result',{aid:b.aid,won:true,fightT:3},'bob')).ok,true);
 const stale=await f.call('/api/wpoints/result',{aid:a.aid,won:true,fightT:3});assert.equal(stale.status,409);
});
