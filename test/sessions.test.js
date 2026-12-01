import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { MongoClient } from 'mongodb';
import { drinkingDay, ensureSession, resetSession, sessionInfo } from '../lib/sessions.js';

let mongo, client, db;
before(async () => {
  mongo = await MongoMemoryServer.create();
  client = await new MongoClient(mongo.getUri()).connect();
  db = client.db('session-tests');
});
after(async () => { await client?.close(); await mongo?.stop(); });

test('台灣時間 06:59:59 屬於前一天，07:00:00 開始新一天', () => {
  const before = drinkingDay(new Date('2026-10-24T06:59:59+08:00'));
  const after = drinkingDay(new Date('2026-10-24T07:00:00+08:00'));
  assert.equal(before.label, '2026-10-23');
  assert.equal(before.start.toISOString(), '2026-10-22T23:00:00.000Z');
  assert.equal(after.label, '2026-10-24');
  assert.equal(after.start.toISOString(), '2026-10-23T23:00:00.000Z');
  assert.equal(after.next.toISOString(), '2026-10-24T23:00:00.000Z');
});

test('隔日首次請求封存舊單，保留狀態與評論，不動本日新單或其他場次', async () => {
  const start = new Date('2026-10-23T07:00:00+08:00');
  const now = new Date('2026-10-24T07:00:01+08:00');
  const party = { _id: 'daily', sessionStartedAt: start, rev: 0, recipes: ['unchanged'] };
  await db.collection('parties').insertOne(party);
  await db.collection('orders').insertMany(['queued', 'making', 'ready', 'picked'].map((status, i) => ({
    _id: `old-${i}`, party: 'daily', status, createdAt: new Date('2026-10-24T02:00:00+08:00'), slot: i,
  })).concat([
    { _id: 'new', party: 'daily', status: 'ready', createdAt: now, slot: 5 },
    { _id: 'other', party: 'elsewhere', status: 'ready', createdAt: start, slot: 1 },
  ]));
  await db.collection('ratings').insertOne({ _id: 'review', text: '保留評論', stars: 5 });
  await Promise.all([ensureSession(db, party, now), ensureSession(db, party, now)]);
  const saved = await db.collection('parties').findOne({ _id: 'daily' });
  const orders = await db.collection('orders').find().toArray();
  for (let i = 0; i < 4; i++) {
    const o = orders.find(o => o._id === `old-${i}`);
    assert.equal(o.previousStatus, ['queued', 'making', 'ready', 'picked'][i]);
    assert.equal(o.status, i === 3 ? 'picked' : 'archived');
    assert.equal(o.archivedAt.toISOString(), '2026-10-23T23:00:00.000Z');
  }
  assert.equal(orders.find(o => o._id === 'new').archivedAt, undefined);
  assert.equal(orders.find(o => o._id === 'other').archivedAt, undefined);
  assert.equal(await db.collection('orders').countDocuments(), 6);
  assert.equal((await db.collection('ratings').findOne({ _id: 'review' })).text, '保留評論');
  assert.deepEqual(saved.recipes, ['unchanged']);
  const repeated = await ensureSession(db, saved, now);
  assert.equal(repeated.rev, saved.rev);
});

test('手動封存保留歷史、拒絕重複舊請求，下一次 7 點仍換日', async () => {
  const initial = { _id: 'manual', sessionStartedAt: new Date('2026-10-23T07:00:00+08:00'), rev: 0 };
  await db.collection('parties').insertOne(initial);
  await db.collection('orders').insertOne({ _id: 'manual-order', party: 'manual', status: 'ready', createdAt: new Date('2026-10-23T08:00:00+08:00') });
  const now = new Date('2026-10-23T10:00:00+08:00');
  const results = await Promise.all([
    resetSession(db, initial, initial.sessionStartedAt.toISOString(), now),
    resetSession(db, initial, initial.sessionStartedAt.toISOString(), now),
  ]);
  assert.equal(results.filter(Boolean).length, 1);
  const saved = results.find(Boolean);
  assert.equal(saved.sessionStartedAt.toISOString(), now.toISOString());
  assert.equal((await db.collection('orders').findOne({ _id: 'manual-order' })).archiveReason, 'manual');
  const sameDay = await ensureSession(db, saved, new Date('2026-10-23T23:00:00+08:00'));
  assert.equal(sameDay.sessionStartedAt.toISOString(), now.toISOString());
  const nextDay = await ensureSession(db, sameDay, new Date('2026-10-24T07:00:00+08:00'));
  assert.equal(nextDay.sessionStartedAt.toISOString(), '2026-10-23T23:00:00.000Z');
  assert.equal(sessionInfo(nextDay, new Date('2026-10-24T08:00:00+08:00')).nextResetAt.toISOString(), '2026-10-24T23:00:00.000Z');
});

test('封存中斷後重試仍會處理舊活動單', async () => {
  const start = new Date('2026-10-24T07:00:00+08:00');
  const party = { _id: 'retry', sessionStartedAt: start, sessionReason: 'daily', rev: 1 };
  await db.collection('parties').insertOne(party);
  await db.collection('orders').insertOne({ _id: 'retry-order', party: 'retry', status: 'ready', createdAt: new Date(start.getTime() - 1000) });
  await ensureSession(db, party, start);
  assert.equal((await db.collection('orders').findOne({ _id: 'retry-order' })).status, 'archived');
});
