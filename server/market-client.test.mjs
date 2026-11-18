import test from 'node:test';
import assert from 'node:assert/strict';
import {SQLiteStore} from './sqlite-store.mjs';
import {createApiHandler} from './core.mjs';
import {createMarketService} from './market-service.mjs';
import {Market} from '../dist/src/game/market.js';
import {ServerBackend} from '../dist/src/game/market_net.js';
import {defaultSave} from '../dist/src/core/engine.js';
import {createProfile,storeEntry} from '../dist/src/game/profile.js';
import {countOf} from '../dist/src/game/inventory.js';
import {online} from '../dist/src/game/online.js';

test('actual market client preserves both inventories and wallets through listing, purchase and collection',async()=>{
 const store=new SQLiteStore(':memory:'),api=createApiHandler({store,runMarket:createMarketService({store})});
 const oldFetch=globalThis.fetch;
 const call=(path,body,token)=>api(new Request('https://market.test'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})}));
 try{
  const users=[];
  for(const id of ['MarketSeller','MarketBuyer']){
   const auth=await (await call('/api/register',{id,password:'synthetic-market-password'})).json();
   const game={save:defaultSave(),persist(){},params:{}};
   const p=createProfile(game,id,'guanyu');p.gold=10000;p.stats.runs=1;
   if(!users.length)storeEntry(p,{id:'herb',n:20});
   assert.equal((await call('/api/save',{rev:0,wipe:0,sid:id,save:game.save},auth.token)).status,200);
   users.push({auth,game,p,market:new Market(game,new ServerBackend(game))});
  }
  globalThis.fetch=(url,opts)=>api(new Request('https://market.test'+url,opts));
  const login=u=>{online.user=u.auth.user;online.token=u.auth.token;};
  const [seller,buyer]=users;login(seller);
  const sale=await seller.market.post(seller.p,seller.market.sellables(seller.p).find(x=>x.key==='herb'),{qty:10,unit:10,cur:'gold',durH:24});
  assert.equal(sale.ok,true,JSON.stringify(sale));
  login(buyer);
  const listings=await buyer.market.list({});
  const bought=await buyer.market.buy(buyer.p,listings.rows[0],4);
  assert.equal(bought.ok,true,JSON.stringify(bought));assert.equal(countOf(buyer.p,'herb'),4);
  login(seller);await seller.market.collect(seller.p);
  for(const u of users){
   const record=await store.get('save:'+u.auth.user.id.toLowerCase());const saved=record.save.profiles.find(x=>x.id===u.p.id);
   assert.equal(saved.gold,u.p.gold);assert.equal(countOf(saved,'herb'),countOf(u.p,'herb'));
  }
 }finally{globalThis.fetch=oldFetch;online.user=null;online.token=null;store.close();}
});
