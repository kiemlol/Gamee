import test from 'node:test';
import assert from 'node:assert/strict';
import {SQLiteStore} from './sqlite-store.mjs';
import {createApiHandler} from './core.mjs';
import {prepareMailAttachments} from './mail-runtime.mjs';
import {defaultSave} from '../dist/src/core/engine.js';
import {createProfile} from '../dist/src/game/profile.js';
import {addItem,countOf,removeId} from '../dist/src/game/inventory.js';
import {online,sendPlayerMail} from '../dist/src/game/online.js';

const req=(api,path,token,body)=>api(new Request('https://mail.test'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})}));
const gameOf=name=>{const game={save:defaultSave(),params:{},persist(){}};const p=createProfile(game,name,'guanyu');p.stars=100;addItem(game,p,{id:'herb',n:10});return {game,p};};
async function account(api,id){const r=await req(api,'/api/register',null,{id,password:'synthetic-mail-password'});assert.equal(r.status,200);return r.json();}

test('actual mail client and server escrow agree; retries deliver once and postage is paid once',async()=>{
 const store=new SQLiteStore(':memory:'),api=createApiHandler({store,prepareMailAttachments});
 const oldFetch=globalThis.fetch;
 try{
  const sender=await account(api,'SenderMail'),recipient=await account(api,'RecipientMail');
  const {game,p}=gameOf('Mail hero');
  assert.equal((await req(api,'/api/save',sender.token,{rev:0,wipe:0,sid:'mail-start',save:game.save})).status,200);
  online.token=sender.token;online.user=sender.user;
  let deliveredBody;
  globalThis.fetch=(url,opts)=>{if(url==='/api/mail/send')deliveredBody=JSON.parse(opts.body);return api(new Request('https://mail.test'+url,opts));};
  const sent=await sendPlayerMail(game,recipient.user.code,'Owned inventory','Three herbs',null,[{id:'herb',n:3}]);
  assert.equal(sent.ok,true);assert.equal(countOf(p,'herb'),7);assert.equal(p.stars,90);
  let saved=await store.get('save:sendermail');
  assert.equal(countOf(saved.save.profiles[0],'herb'),7);assert.equal(saved.save.profiles[0].stars,90);
  const duplicate=await req(api,'/api/mail/send',sender.token,deliveredBody);
  assert.equal((await duplicate.json()).duplicate,true);
  const box=await (await req(api,'/api/mail',recipient.token)).json();
  assert.equal(box.mail.length,1);assert.deepEqual(box.mail[0].items,[{id:'herb',n:3}]);
  saved=await store.get('save:sendermail');assert.equal(saved.save.profiles[0].stars,90);
  const me=await (await req(api,'/api/me',sender.token)).json();assert.deepEqual(me.user.charges,[],'acked postage is not reissued by duplicate delivery');
 }finally{globalThis.fetch=oldFetch;online.token=null;online.user=null;store.close();}
});

test('saved outbox is not debited twice and mismatched or unavailable attachments are rejected',()=>{
 const {game,p}=gameOf('Escrow');removeId(null,p,'herb',3);
 p.mailOutbox=[{nonce:'escrow-1',items:[{id:'herb',n:3}]}];
 const prepared=prepareMailAttachments({save:game.save,pid:p.id,nonce:'escrow-1',items:[{id:'herb',n:3}]});
 assert.equal(countOf(prepared.save.profiles[0],'herb'),7);assert.equal(prepared.save.profiles[0].mailOutbox.length,0);
 assert.throws(()=>prepareMailAttachments({save:game.save,pid:p.id,nonce:'escrow-1',items:[{id:'herb',n:4}]}),/escrow/);
 assert.throws(()=>prepareMailAttachments({save:game.save,pid:p.id,nonce:'other',items:[{id:'herb',n:99}]}),/contain/);
 assert.throws(()=>prepareMailAttachments({save:game.save,pid:p.id,nonce:'other',items:[{id:'star_token',n:1}]}),/cannot/);
});
