import test from 'node:test';
import assert from 'node:assert/strict';
import {createPvpService} from './pvp.mjs';
const clone = v => v == null ? null : structuredClone(v);
function memory() { const map=new Map(); return {get:async k=>clone(map.get(k)),set:async(k,v)=>{map.set(k,clone(v));},delete:async k=>map.delete(k),compareAndSet:async(k,a,b)=>{if(JSON.stringify(map.get(k)??null)!==JSON.stringify(a))return false;map.set(k,clone(b));return true;}}; }
const a={id:'Alice',key:'alice',code:'ABCD22',hash:'secret'},b={id:'Bob',key:'bob',code:'EFGH22',hash:'secret'};
const team=name=>({profile:{name,heroId:'bram'},team:[{heroId:'bram',build:{level:1}}]});
async function setup() {const service=createPvpService({store:memory()});const call=(path,method,body,user=a)=>service.handle(path.split('?')[0],method,body,user,new URL('http://localhost'+path));await call('/api/pvp/team','POST',team('Alice'),a);await call('/api/pvp/team','POST',team('Bob'),b);return {service,call};}
test('two accounts match, relay duplicate and gapped frames, and settle matching results once',async()=>{
 const {call}=await setup();
 assert.equal((await call('/api/pvp/search','POST',{mode:'rank',at:1},a)).data.status,'waiting');
 const blue=(await call('/api/pvp/search','POST',{mode:'rank',at:1},b)).data;
 const red=(await call('/api/pvp/search','GET',{},a)).data;
 assert.equal(blue.match.id,red.match.id);assert.equal(blue.match.side,'blue');assert.equal(red.match.side,'red');
 const send=(who,payload,from,frames,have=0)=>call('/api/pvp/input','POST',{id:payload.match.id,token:payload.match.token,from,frames,have},who);
 assert.equal((await send(b,blue,5,['AAA'])).data.mine,0);
 assert.equal((await send(b,blue,0,['AAA','BAA'])).data.mine,2);
 assert.equal((await send(b,blue,0,['AAA','BAA'])).data.mine,2);
 assert.deepEqual((await send(a,red,0,['AAA'])).data.opp,['AAA','BAA']);
 const report=(who,payload,winner)=>call('/api/pvp/result','POST',{id:payload.match.id,token:payload.match.token,winner,fightT:1,ticks:2},who);
 assert.equal((await report(b,blue,'blue')).data.pending,true);
 const result=await report(a,red,'blue');assert.equal(result.data.outcome.result,'lose');assert.equal(result.data.outcome.scoreAfter,980);
 assert.equal((await report(a,red,'blue')).data.outcome.scoreAfter,980);
 const hist=(await call('/api/pvp/history','GET',{},a)).data.history;assert.equal(hist.length,1);
 const replay=(await call('/api/pvp/replay?id='+blue.match.id,'GET',{},a)).data.replay;assert.equal(replay.inputs.blue,'AAA,BAA');assert.equal(replay.inputs.red,'AAA');
});
test('secrets, authentication, team validation and match token boundaries',async()=>{
 const {call,service}=await setup();
 const response=await call('/api/pvp/team','POST',team('Alice'));assert.equal(response.data.user.hash,undefined);
 assert.equal((await call('/api/pvp/team','POST',{team:[{heroId:'nonexistent',build:{level:1}}]})).status,400);
 assert.equal((await service.handle('/api/pvp/board','GET',{},null)).status,401);
 assert.equal((await call('/api/pvp/search','POST',{mode:'hardcore',at:1})).status,503);
 await call('/api/pvp/search','POST',{mode:'rank',at:1},a);const m=(await call('/api/pvp/search','POST',{mode:'rank',at:1},b)).data;
 assert.equal((await call('/api/pvp/input','POST',{id:m.match.id,token:'wrong',from:0,frames:[],have:0},a)).status,404);
 assert.equal((await call('/api/pvp/input','POST',{id:m.match.id,token:m.match.token,from:0,frames:['invalidframe'],have:0},b)).status,400);
});
test('a forfeit settles and both histories/board reflect scores',async()=>{
 const {call}=await setup();await call('/api/pvp/search','POST',{mode:'rank',at:1},a);const m=(await call('/api/pvp/search','POST',{mode:'rank',at:1},b)).data;
 const r=await call('/api/pvp/result','POST',{id:m.match.id,token:m.match.token,result:'forfeit'},b);assert.equal(r.data.outcome.result,'lose');
 const board=(await call('/api/pvp/board','GET',{},a)).data.rows;assert.equal(board[0].id,'Alice');assert.equal(board[0].score,1025);
});
test('match creation charges each account once; ack removes only acknowledged charge IDs',async()=>{
 const store=memory();await store.set('user:alice',a);await store.set('user:bob',b);
 const svc=createPvpService({store});const call=(path,method,body,user)=>svc.handle(path,method,body,user,new URL('http://localhost'+path));
 await call('/api/pvp/team','POST',team('Alice'),a);await call('/api/pvp/team','POST',team('Bob'),b);
 await call('/api/pvp/search','POST',{mode:'rank',at:1},a);const m=(await call('/api/pvp/search','POST',{mode:'rank',at:1},b)).data;
 await call('/api/pvp/search','POST',{mode:'rank',at:1},b);
 assert.deepEqual((await store.get('user:alice')).atCharges,[{id:m.match.id,n:1}]);
 assert.deepEqual((await store.get('user:bob')).atCharges,[{id:m.match.id,n:1}]);
 const ack=await call('/api/pvp/at/ack','POST',{ids:[m.match.id]},a);assert.deepEqual(ack.data.user.atCharges,[]);assert.equal(ack.data.user.hash,undefined);
});
test('a match CAS retry preserves settled outcomes and prevents double score changes',async()=>{
 const store=memory();let failNext=false;const cas=store.compareAndSet;
 store.compareAndSet=async(k,a,b)=>{if(failNext&&k.startsWith('pvp:match:')&&b.status==='done'){failNext=false;return false;}return cas(k,a,b);};
 const svc=createPvpService({store});const call=(path,method,body,user)=>svc.handle(path,method,body,user,new URL('http://localhost'+path));
 await call('/api/pvp/team','POST',team('Alice'),a);await call('/api/pvp/team','POST',team('Bob'),b);
 await call('/api/pvp/search','POST',{mode:'rank',at:1},a);const m=(await call('/api/pvp/search','POST',{mode:'rank',at:1},b)).data;
 failNext=true;const result=await call('/api/pvp/result','POST',{id:m.match.id,token:m.match.token,result:'forfeit'},b);
 assert.equal(result.data.outcome.result,'lose');assert.equal(result.data.outcome.scoreAfter,980);
 assert.equal((await svc.publicState(a)).score,1025);assert.equal((await svc.publicState(b)).score,980);
});
