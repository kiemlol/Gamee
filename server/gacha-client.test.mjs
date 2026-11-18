import test from 'node:test';
import assert from 'node:assert/strict';
import {SQLiteStore} from './sqlite-store.mjs';
import {createApiHandler} from './core.mjs';
import {createEconomyRuntime} from './economy-runtime.mjs';
import {Game} from '../dist/src/core/engine.js';
import {createProfile,loadProfiles,activeProfile} from '../dist/src/game/profile.js';
import {online} from '../dist/src/game/online.js';
import {pullOnServer,exchangeOnServer} from '../dist/src/game/gacha_net.js';
import {gachaState,gachaPool} from '../dist/src/game/gacha.js';

test('client accepts authoritative gacha profile without granting a second copy',async()=>{
 const store=new SQLiteStore(':memory:');
 const api=createApiHandler({store,runEconomy:await createEconomyRuntime()});
 const realFetch=globalThis.fetch;
 try {
  const auth=await api(new Request('https://local.test/api/register',{method:'POST',body:JSON.stringify({id:'GachaLocal',password:'synthetic-test-password'})}));
  const user=await auth.json();assert.equal(user.ok,true);
  online.token=user.token;online.user=user.user;
  const game=new Game(null);loadProfiles(game);createProfile(game,'Gacha Tester','bram');
  const p=activeProfile(game);p.stars=1000000;
  const gs=gachaState(p);gs.tickets={SSR:1000,SS:1000,A:1000};
  const initial=await api(new Request('https://local.test/api/save',{method:'POST',headers:{Authorization:'Bearer '+user.token},body:JSON.stringify({rev:0,wipe:0,sid:'gacha-init',save:game.save})}));
  assert.equal(initial.status,200);
  globalThis.fetch=(url,opts)=>api(new Request('https://local.test'+url,opts));
  const out=await pullOnServer(game,p,10);assert.equal(out.ok,true);
  const record=await store.get('save:gachalocal');
  assert.deepEqual(JSON.parse(JSON.stringify(p)),record.save.profiles.find(x=>x.id===p.id),'the browser and server own exactly the same copies and traits');
  const id=gachaPool().A[0];assert.ok(id);
  for(let repeat=0;repeat<2;repeat++) {
   const exchanged=await exchangeOnServer(game,p,'A',id);assert.equal(exchanged.ok,true);
   const after=await store.get('save:gachalocal');
   assert.deepEqual(JSON.parse(JSON.stringify(p)),after.save.profiles.find(x=>x.id===p.id),'ticket exchange does not grant an extra local copy');
  }
 }finally{globalThis.fetch=realFetch;online.token=null;online.user=null;store.close();}
});
