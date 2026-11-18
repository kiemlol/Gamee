import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createD1Store} from './d1-store.mjs';

function fixture() {
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE game_kv(key TEXT PRIMARY KEY, value TEXT NOT NULL)');
  const d1 = {prepare(sql) { return {bind(...parameters) {
    const statement = db.prepare(sql);
    return {
      async first() { return statement.get(...parameters) ?? null; },
      async all() { return {results: statement.all(...parameters)}; },
      async run() { const result = statement.run(...parameters); return {meta:{changes: Number(result.changes)}}; }
    };
  }}; }};
  return {db, store: createD1Store(d1)};
}

test('D1 adapter persists JSON and filters exact key prefixes', async t => {
  const {db,store} = fixture(); t.after(() => db.close());
  assert.equal(await store.get('save:a'), null);
  await store.set('save:a', {rev:1,profiles:[{name:'Đỗ'}]});
  await store.set('save:b', {rev:2});
  await store.set('user:a', {id:'a'});
  assert.deepEqual(await store.get('save:a'), {rev:1,profiles:[{name:'Đỗ'}]});
  assert.deepEqual((await store.list('save:')).map(entry => entry.key), ['save:a','save:b']);
  await store.delete('save:b');
  assert.equal(await store.get('save:b'), null);
});

test('D1 compare-and-set refuses duplicate initialization and stale writes', async t => {
  const {db,store} = fixture(); t.after(() => db.close());
  const first = {rev:1,coins:10}, second = {rev:2,coins:5};
  assert.equal(await store.compareAndSet('save:a',null,first),true);
  assert.equal(await store.compareAndSet('save:a',null,{rev:3}),false);
  assert.equal(await store.compareAndSet('save:a',{rev:0},second),false);
  assert.equal(await store.compareAndSet('save:a',first,second),true);
  assert.equal(await store.compareAndSet('save:a',first,{rev:4}),false);
  assert.deepEqual(await store.get('save:a'),second);
});
