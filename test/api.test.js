import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongo, handle;
const P = 'demo-night';
before(async () => {
  mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri();
  ({ handle } = await import('../lib/api.js'));
  const { getDb } = await import('../lib/db.js');
  const { seed } = await import('../lib/catalog.js');
  await seed(await getDb());
});
after(async () => { await mongo.stop(); setTimeout(() => process.exit(0), 50); });

async function call(method, path, body, headers) {
  const r = await handle(new Request('http://x/api/' + path, { method, headers, body: body && JSON.stringify(body) }));
  return { status: r.status, ...(await r.json()) };
}
const guest = async name => (await call('POST', 'guests', { name })).guest;
const order = (g, recipeId, options) => call('POST', 'orders', { party: P, guestId: g.id, recipeId, options });
const status = (o, s) => call('POST', `orders/${o.id}/status`, { status: s });

test('名字重複建立會拿到同一人，綁其他手機要確認', async () => {
  const a = await guest(' Leo ');
  assert.equal((await guest('leo')).id, a.id);
  assert.equal((await call('POST', 'session', { guestId: a.id, deviceId: 'd1' })).guest.name, 'Leo');
  assert.equal((await call('POST', 'session', { guestId: a.id, deviceId: 'd2' })).needConfirm, true);
  assert.equal((await call('POST', 'session', { guestId: a.id, deviceId: 'd2', force: true })).guest.id, a.id);
  assert.equal((await call('POST', 'guests', { name: '' })).status, 400);
});

test('點單：調整後配方、未取上限 2 杯、取消', async () => {
  const g = await guest('Ivy');
  const a = (await order(g, 'peach_plum_fizz', { strength: 'light' })).order;
  assert.equal(a.lines.find(l => l.ing === 'vodka').ml, 21);
  assert.equal(a.nth, 1);
  const b = (await order(g, 'lychee_tonic')).order;
  const c = await order(g, 'lychee_tonic');
  assert.equal(c.status, 409);
  assert.equal((await call('POST', `orders/${b.id}/cancel`, { guestId: g.id })).order.status, 'cancelled');
  assert.equal((await order(g, 'lychee_tonic')).status, 200);
  assert.equal((await order(g, 'nope')).status, 400);
});

test('出杯自動配最小空號，滿 5 個不重複分配，取走後釋放，可手動改號', async () => {
  const gs = await Promise.all(['A', 'B', 'C', 'D', 'E', 'F'].map(guest));
  const os = [];
  for (const g of gs) os.push((await order(g, 'gin_ume_sour')).order);
  // 同時出 5 杯也不能撞號
  const ready = await Promise.all(os.slice(0, 5).map(o => status(o, 'ready')));
  assert.deepEqual(ready.map(r => r.order.slot).sort(), [1, 2, 3, 4, 5]);
  const sixth = await status(os[5], 'ready');
  assert.equal(sixth.status, 409);

  const slotOf = n => ready.find(r => r.order.slot === n).order;
  // 客人拿錯號碼不能幫別人按「我拿到了」
  assert.equal((await call('POST', `orders/${slotOf(2).id}/picked`, { guestId: gs[5].id })).status, 409);
  assert.equal((await call('POST', `orders/${slotOf(2).id}/picked`, {})).order.status, 'picked');
  assert.equal((await status(os[5], 'ready')).order.slot, 2);

  assert.equal((await call('POST', `orders/${slotOf(1).id}/slot`, { slot: 3 })).status, 409);
  await call('POST', `orders/${slotOf(3).id}/picked`, {});
  const movedGuest = gs[os.findIndex(o => o.id === slotOf(1).id)];
  const beforeMove = await call('GET', `mine?party=${P}&guest=${movedGuest.id}`);
  assert.equal((await call('POST', `orders/${slotOf(1).id}/slot`, { slot: 3 })).order.slot, 3);
  const afterMove = await call('GET', `mine?party=${P}&guest=${movedGuest.id}&rev=${beforeMove.rev}`);
  assert.notEqual(afterMove.rev, beforeMove.rev);
  assert.equal(afterMove.unchanged, undefined);
  assert.equal(afterMove.orders.find(o => o.id === slotOf(1).id).slot, 3);
  assert.equal((await call('POST', `orders/${slotOf(1).id}/slot`, { slot: 6 })).status, 400);
});

test('客人看到排隊位置；rev 沒變就不重送', async () => {
  const g = await guest('Sam');
  const o = (await order(g, 'ume_hojicha_highball')).order;
  const m = await call('GET', `mine?party=${P}&guest=${g.id}`);
  const mine = m.orders.find(x => x.id === o.id);
  assert.ok(mine.ahead >= 1);
  assert.equal(mine.etaMin, (mine.ahead + 1) * 2);
  assert.equal((await call('GET', `mine?party=${P}&guest=${g.id}&rev=${m.rev}`)).unchanged, true);
  const bar = await call('GET', `bar?party=${P}`);
  assert.ok(bar.orders.some(x => x.id === o.id && x.key));
});

test('斷貨材料讓酒款下架，也擋住用到它的選項', async () => {
  await call('POST', `party/${P}/soldout`, { ing: 'mint', on: true });
  const m = await call('GET', `party/${P}`);
  assert.equal(m.menu.some(r => r._id === 'peach_lychee_punch'), false);
  await call('POST', `party/${P}/soldout`, { ing: 'syrup', on: true });
  const g = await guest('Joy');
  assert.equal((await order(g, 'lychee_tonic', { sweet: 'more' })).status, 409);
  await call('POST', `party/${P}/soldout`, { ing: 'mint', on: false });
  assert.equal((await call('GET', `party/${P}`)).menu.some(r => r._id === 'peach_lychee_punch'), true); // 補貨立即恢復
});

test('評價：喝過才能評、每人每款一則可修改、酒單顯示平均和短評', async () => {
  const g = await guest('Rater');
  const rate = (stars, text) => call('POST', 'ratings', { guestId: g.id, recipeId: 'lychee_jasmine_cooler', stars, text });
  assert.equal((await rate(5, '讚')).status, 409);
  const o = (await order(g, 'lychee_jasmine_cooler')).order;
  await status(o, 'ready');
  assert.equal((await rate(6)).status, 400);
  assert.equal((await rate(3, '普通')).ok, true);
  assert.equal((await rate(5, '超好喝')).ok, true);
  const r = (await call('GET', `party/${P}`)).menu.find(x => x._id === 'lychee_jasmine_cooler').rating;
  assert.deepEqual([r.avg, r.count, r.reviews[0].text], [5, 1, '超好喝']);
  const m = await call('GET', `mine?party=${P}&guest=${g.id}`);
  assert.equal(m.ratings.lychee_jasmine_cooler.stars, 5);
  assert.equal(m.drunk.cups, 1);
  assert.ok(m.drunk.units > 0.2 && m.drunk.units < 0.4);
});

test('Top 3：滿門檻杯數前用主打，之後改人氣排名', async () => {
  const top = (await call('GET', `party/${P}`)).top;
  // 前面的測試已經點超過 10 杯，琴酒梅香 Sour 最多
  assert.equal(top.mode, 'popular');
  assert.equal(top.ids[0], 'gin_ume_sour');
  const admin = await call('GET', 'admin');
  const p = admin.parties.find(x => x.slug === P);
  await call('POST', 'admin/party', { ...p, settings: { ...p.settings, top3Threshold: 500 } });
  const t2 = (await call('GET', `party/${P}`)).top;
  assert.equal(t2.mode, 'featured');
  assert.deepEqual(t2.ids, p.featured);
});

test('後台建立 Party 會驗證欄位', async () => {
  const base = { slug: 'test-party', name: '測試場', date: '2026-11-01', recipes: ['lychee_tonic'], featured: ['lychee_tonic'] };
  assert.equal((await call('POST', 'admin/party', base)).ok, true);
  assert.equal((await call('POST', 'admin/party', { ...base, slug: 'Bad Slug' })).status, 400);
  assert.equal((await call('POST', 'admin/party', { ...base, recipes: [] })).status, 400);
  assert.equal((await call('POST', 'admin/party', { ...base, settings: { slots: 0 } })).status, 400);
  const m = await call('GET', 'party/test-party');
  assert.deepEqual(m.menu.map(r => r._id), ['lychee_tonic']);
  assert.equal(m.party.settings.slots, 5);
});

test('後台封存要管理密碼，清空本輪但保留完整酒單、名字、喝酒紀錄與評論', async () => {
  const before = (await call('GET', 'admin')).parties.find(p => p.slug === P);
  const rater = await guest('Rater');
  const history = await call('GET', `mine?party=${P}&guest=${rater.id}`);
  const body = { confirm: true, expectedStartedAt: before.session.startedAt };
  process.env.ADMIN_KEY = 'isolated-test-key';
  try {
    assert.equal((await call('POST', `admin/party/${P}/reset`, body)).status, 401);
    assert.equal((await call('POST', `admin/party/${P}/reset`, body, { 'x-admin-key': 'isolated-test-key' })).status, 200);
    assert.equal((await call('POST', `admin/party/${P}/reset`, body, { 'x-admin-key': 'isolated-test-key' })).status, 409);
  } finally { delete process.env.ADMIN_KEY; }
  const mine = await call('GET', `mine?party=${P}&guest=${rater.id}&rev=${history.rev}`);
  assert.equal(mine.drunk.cups, 0);
  assert.equal(mine.drunk.units, 0);
  assert.equal(mine.orders.length, history.orders.length);
  assert.deepEqual(mine.ratings, history.ratings);
  assert.equal(mine.orders[0].previousStatus, 'ready');
  assert.equal(mine.orders[0].status, 'archived');
  assert.equal((await call('GET', `bar?party=${P}`)).orders.length, 0);
  const after = (await call('GET', 'admin')).parties.find(p => p.slug === P);
  assert.deepEqual(after.recipes, before.recipes);
  assert.deepEqual(after.featured, before.featured);
  assert.deepEqual(after.settings, before.settings);
  assert.equal((await guest('Rater')).id, rater.id);
  assert.equal((await call('POST', 'ratings', { guestId: rater.id, recipeId: 'lychee_jasmine_cooler', stars: 4, text: '封存後仍可評價' })).status, 200);
  const next = (await order(rater, 'lychee_jasmine_cooler')).order;
  assert.equal(next.nth, 1);
  assert.equal((await status(next, 'ready')).order.slot, 1);
});


test('備料存到資料庫並同步客人酒單，其他裝置讀到相同內容且舊版本不能覆蓋', async () => {
  const initial = await call('GET', `party/${P}/shopping`);
  const oldAdmin = (await call('GET', 'admin')).parties.find(p => p.slug === P);
  const beforeOther = await call('GET', 'party/test-party/shopping');
  const rater = await guest('Rater');
  const history = await call('GET', `mine?party=${P}&guest=${rater.id}`);
  const state = structuredClone(initial.state);
  state.selected.peach_plum_fizz = false;
  state.total = 120; state.weight.lychee_tonic = 2; state.bought.soda = true;
  process.env.ADMIN_KEY = 'shopping-test-only';
  let saved;
  try {
    const path = `admin/party/${P}/shopping`, body = { state, version: initial.version }, headers = { 'x-admin-key': 'shopping-test-only' };
    assert.equal((await call('POST', path, body)).status, 401);
    saved = await call('POST', path, body, headers);
    assert.equal(saved.status, 200);
    assert.equal(saved.version, initial.version + 1);
    assert.deepEqual(saved.state, state);
    assert.equal((await call('POST', path, body, headers)).status, 409);
    assert.equal((await call('POST', path, { ...body, version: saved.version, state: { ...state, total: -1 } }, headers)).status, 400);
    assert.equal((await call('POST', path, { ...body, version: saved.version, state: { ...state, bought: { '$bad': true } } }, headers)).status, 400);
  } finally { delete process.env.ADMIN_KEY; }
  assert.deepEqual((await call('GET', `party/${P}/shopping`)).state, state);
  assert.equal((await call('GET', `party/${P}`)).menu.some(r => r._id === 'peach_plum_fizz'), false);
  assert.equal((await order(rater, 'peach_plum_fizz')).status, 400);
  const admin = (await call('GET', 'admin')).parties.find(p => p.slug === P);
  assert.equal(admin.recipes.includes('peach_plum_fizz'), false);
  assert.equal(admin.featured.includes('peach_plum_fizz'), false);
  assert.equal((await call('POST', 'admin/party', oldAdmin)).status, 409);
  assert.deepEqual(await call('GET', 'party/test-party/shopping'), beforeOther);
  const after = await call('GET', `mine?party=${P}&guest=${rater.id}`);
  assert.deepEqual(after.orders, history.orders); assert.deepEqual(after.ratings, history.ratings);
  assert.equal((await call('POST', 'admin/party', { ...admin, recipes: [...admin.recipes, 'peach_plum_fizz'] })).status, 200);
  const reverse = await call('GET', `party/${P}/shopping`);
  assert.equal(reverse.state.selected.peach_plum_fizz, true);
  assert.equal(reverse.state.total, 120); assert.equal(reverse.state.bought.soda, true);
  assert.equal(reverse.version, saved.version + 1);
});


test('移出名字需後台權限，不刪喝酒紀錄或評論，可恢復且其他客人不受影響', async () => {
  const g = await guest('名單移除測試');
  const o = (await order(g, 'peach_plum_fizz')).order;
  const path = `admin/guests/${g.id}/visibility`, body = { expectedName: g.name, hidden: true };
  assert.equal((await call('POST', path, body)).status, 409);
  await status(o, 'ready'); await call('POST', `orders/${o.id}/picked`, {});
  await call('POST', 'ratings', { guestId: g.id, recipeId: 'peach_plum_fizz', stars: 5, text: '保留評論' });
  const before = await call('GET', `mine?party=${P}&guest=${g.id}`);
  const others = (await call('GET', 'guests')).guests.filter(x => x.id !== g.id);
  process.env.ADMIN_KEY = 'visibility-test-only';
  try {
    assert.equal((await call('POST', path, body)).status, 401);
    const headers = { 'x-admin-key': 'visibility-test-only' };
    assert.equal((await call('POST', path, { ...body, expectedName: 'wrong' }, headers)).status, 409);
    assert.equal((await call('POST', path, body, headers)).status, 200);
    assert.deepEqual((await call('GET', 'guests')).guests, others);
    assert.equal((await call('POST', 'guests', { name: g.name })).status, 409);
    assert.equal((await call('POST', 'session', { guestId: g.id, deviceId: 'test' })).status, 404);
    assert.equal((await order(g, 'peach_plum_fizz')).status, 404);
    assert.equal((await call('GET', `mine?party=${P}&guest=${g.id}&rev=${before.rev}`)).status, 404);
    assert.equal((await call('POST', path, { ...body, hidden: false }, headers)).status, 200);
  } finally { delete process.env.ADMIN_KEY; }
  const after = await call('GET', `mine?party=${P}&guest=${g.id}`);
  assert.deepEqual(after.orders, before.orders); assert.deepEqual(after.ratings, before.ratings);
  assert.ok((await call('GET', 'guests')).guests.some(x => x.id === g.id));
});
