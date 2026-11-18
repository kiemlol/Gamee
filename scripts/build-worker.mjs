import {build} from 'esbuild';
import {cp, mkdir, readdir, writeFile, readFile, rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../',import.meta.url));
const dist = path.join(root,'dist');
const client = path.join(dist,'client');
const manifest = JSON.parse(await readFile(path.join(root,'.openai/hosting.json'),'utf8'));
await mkdir(path.join(dist,'server'),{recursive:true});
await rm(client,{recursive:true,force:true});
await mkdir(client,{recursive:true});
for (const entry of await readdir(dist,{withFileTypes:true})) {
  if (['client','server','.openai'].includes(entry.name) || (entry.name === 'assets' && manifest.r2)) continue;
  await cp(path.join(dist,entry.name),path.join(client,entry.name),{recursive:true});
}
const result = await build({
  absWorkingDir: root,
  entryPoints: ['worker/index.mjs'],
  outfile: 'dist/server/index.js',
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  minify: true,
  treeShaking: true,
  legalComments: 'inline',
  metafile: true,
  conditions: ['worker','browser'],
  logLevel: 'info'
});
await mkdir(path.join(dist,'.openai'),{recursive:true});
await cp(path.join(root,'.openai/hosting.json'),path.join(dist,'.openai/hosting.json'));
await writeFile(path.join(dist,'server/wrangler.json'),JSON.stringify({
  name: 'samkok-independent-server',
  main: './index.js',
  compatibility_date: '2026-11-01',
  assets:{directory:'../client',binding:'ASSETS',run_worker_first:true},
  r2_buckets:[{binding:'BUCKET',bucket_name:'samkok-independent-assets'}],
  d1_databases:[{binding:'DB',database_name:'samkok-independent-server',migrations_dir:'../../drizzle'}]
},null,2)+'\n');
await writeFile(path.join(root,'worker/build-meta.json'),JSON.stringify({
  inputs:Object.keys(result.metafile.inputs),
  outputs:result.metafile.outputs
},null,2)+'\n');
if (!manifest.project_id) throw new Error('Hosting manifest has no project_id');
console.log('Built Worker API with static client and D1 binding DB.');
