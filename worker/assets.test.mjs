import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
test('R2 upload requires the deployment key and serves exact stored bytes with metadata',async()=>{
 const values=new Map();
 const BUCKET={
  async put(key,body,options){values.set(key,{bytes:new Uint8Array(await new Response(body).arrayBuffer()),type:options.httpMetadata.contentType});},
  async get(key){const v=values.get(key);return v?{body:v.bytes,httpEtag:'"fixture"',writeHttpMetadata(h){h.set('Content-Type',v.type);}}:null;},
  async head(key){return this.get(key);}
 };
 const env={BUCKET,ASSET_UPLOAD_KEY:'synthetic-upload-key',ASSETS:{fetch:()=>new Response('missing',{status:404})}};
 const url='https://assets.test/_assets-upload/assets/test.bin';
 const denied=await worker.fetch(new Request(url,{method:'PUT',body:'hello'}),env);assert.equal(denied.status,403);assert.equal(values.size,0);
 const accepted=await worker.fetch(new Request(url,{method:'PUT',headers:{'X-Asset-Upload-Key':env.ASSET_UPLOAD_KEY,'Content-Type':'application/octet-stream'},body:'hello'}),env);assert.equal(accepted.status,200);
 const fetched=await worker.fetch(new Request('https://assets.test/assets/test.bin'),env);assert.equal(await fetched.text(),'hello');assert.equal(fetched.headers.get('Content-Type'),'application/octet-stream');
 const versioned=await worker.fetch(new Request(url+'.v-abcdef12',{method:'PUT',headers:{'X-Asset-Upload-Key':env.ASSET_UPLOAD_KEY},body:'new pack'}),env);assert.equal(versioned.status,200);
 assert.equal(await (await worker.fetch(new Request('https://assets.test/assets/test.bin?v=abcdef12'),env)).text(),'new pack');
 assert.equal(await (await worker.fetch(new Request('https://assets.test/assets/test.bin?v=11111111'),env)).text(),'hello');
 const head=await worker.fetch(new Request('https://assets.test/assets/test.bin',{method:'HEAD'}),env);assert.equal(await head.text(),'');
 assert.equal((await worker.fetch(new Request('https://assets.test/assets/missing.bin'),env)).status,404);
 const tooLarge=await worker.fetch(new Request(url,{method:'PUT',headers:{'X-Asset-Upload-Key':env.ASSET_UPLOAD_KEY,'Content-Length':'9000000'},body:'tiny'}),env);assert.equal(tooLarge.status,400);
});
