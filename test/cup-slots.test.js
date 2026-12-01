import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongo, handle, serial = 0;
before(async () => {
  mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri();
  delete process.env.ADMIN_KEY;
  ({ handle } = await import('../lib/api.js'));
});
after(async () => { await mongo.stop(); setTimeout(() => process.exit(0), 50); });
async function call(method, path, body) {
  const r = await handle(new Request('http://x/api/' + path, { method, body: body && JSON.stringify(body) }));
  return { code: r.status, ...await r.json() };
}
async function setup(slots = 10) {
  const party = `cups-${++serial}`;
  const created = await call('POST', 'admin/party', { slug: party, name: party, date: '2026-10-24', recipes: ['cuba_libre'], settings: { slots } });
  assert.equal(created.code, 200);
  const orders = [];
  for (let i = 0; i < 3; i++) {
    const { guest } = await call('POST', 'guests', { name: `${party}-${i}` });
    const { order } = await call('POST', 'orders', { party, guestId: guest.id, recipeId: 'cuba_libre' });
    orders.push({ ...order, guestId: guest.id });
  }
  return { party, orders };
}
const reserve = (o, slot) => call('POST', `orders/${o.id}/cup-slot`, { slot });
const status = (o, status) => call('POST', `orders/${o.id}/status`, { status });

test('同款合併訂單各自留號，開始做／退回／出杯沿用，客人收到同號', async () => {
  const { party, orders: [a, b] } = await setup();
  assert.equal((await reserve(a, 6)).order.slot, 6);
  assert.equal((await reserve(b, 10)).order.slot, 10);
  const bar = await call('GET', `bar?party=${party}`);
  assert.equal(bar.orders.find(o => o.id === a.id).key, bar.orders.find(o => o.id === b.id).key);
  assert.equal(bar.orders.find(o => o.id === a.id).slot, 6);
  assert.equal((await status(a, 'making')).order.slot, 6);
  assert.equal((await status(a, 'queued')).order.slot, 6);
  assert.equal((await status(a, 'making')).order.slot, 6);
  assert.equal((await status(a, 'ready')).order.slot, 6);
  const mine = await call('GET', `mine?party=${party}&guest=${a.guestId}`);
  assert.equal(mine.orders[0].slot, 6);
  assert.equal(mine.orders[0].status, 'ready');
  assert.equal((await reserve(a, null)).code, 409);
});

test('保留位置不能重複指定，未指定的出杯與已出杯改號都避開舊杯', async () => {
  const { orders: [a, b, c] } = await setup();
  await reserve(a, 1);
  assert.equal((await reserve(b, 1)).code, 409);
  assert.equal((await status(b, 'ready')).order.slot, 2);
  assert.equal((await reserve(c, 2)).code, 409);
  assert.equal((await call('POST', `orders/${b.id}/slot`, { slot: 1 })).code, 409);
  await reserve(a, 3);
  assert.equal((await reserve(c, 1)).order.slot, 1);
  await reserve(a, null);
  assert.equal((await status(a, 'ready')).order.slot, 3);
});

test('兩人同時搶舊杯號只成功一人，留號與自動出杯競爭不撞號', async () => {
  const { party, orders: [a, b, c] } = await setup();
  const result = await Promise.all([reserve(a, 1), reserve(b, 1)]);
  assert.deepEqual(result.map(r => r.code).sort(), [200, 409]);
  const loser = result[0].code === 409 ? a : b;
  await Promise.all([reserve(loser, 2), status(c, 'ready')]);
  const { orders } = await call('GET', `bar?party=${party}`);
  const assigned = orders.filter(o => o.slot).map(o => o.slot);
  assert.equal(new Set(assigned).size, assigned.length);
});

test('全部位置已留舊杯仍可原號出杯；取消、取走和封存釋放位置', async () => {
  const { party, orders: [a, b, c] } = await setup(2);
  await reserve(a, 1); await reserve(b, 2);
  assert.equal((await status(c, 'ready')).code, 409);
  assert.equal((await status(a, 'ready')).order.slot, 1);
  await call('POST', `orders/${a.id}/picked`, {});
  assert.equal((await reserve(c, 1)).order.slot, 1);
  await call('POST', `orders/${c.id}/cancel`, { guestId: c.guestId });
  await reserve(b, 1);
  const { party: before } = await call('GET', `bar?party=${party}`);
  assert.equal((await call('POST', `admin/party/${party}/reset`, { confirm: true, expectedStartedAt: before.session.startedAt })).code, 200);
  assert.equal((await reserve(b, 2)).code, 409);
  const { order: next } = await call('POST', 'orders', { party, guestId: b.guestId, recipeId: 'cuba_libre' });
  assert.equal((await reserve(next, 1)).order.slot, 1);
});

test('號碼範圍與型別驗證；吧台取消釋放，改號會更新同步版本', async () => {
  const { party, orders: [a, b] } = await setup();
  for (const slot of [0, 11, -1, 1.5, '6']) assert.equal((await reserve(a, slot)).code, 400);
  const before = await call('GET', `bar?party=${party}`);
  await reserve(a, 6);
  assert.equal((await call('GET', `bar?party=${party}&rev=${before.rev}`)).unchanged, undefined);
  await status(a, 'cancelled');
  assert.equal((await reserve(b, 6)).order.slot, 6);
});
