import test from 'node:test';
import assert from 'node:assert/strict';
import { compute, listText } from '../public/tools/shopping-calc.js';
const state = (overrides = {}) => ({ total: 10, buffer: 0, shot: 0, selected: { cuba_libre: true }, weight: {}, bought: {}, ...overrides });
test('備料依已選酒款計算並向上取整包裝', () => {
  const result = compute(state());
  assert.equal(result.drinks, 1);
  assert.equal(result.cups.cuba_libre, 10);
  const rows = Object.fromEntries(result.rows.map(r => [r.key,r]));
  assert.equal(rows.rum.amt, 450);
  assert.equal(rows.cola.buy, 1);
  assert.equal(rows.lemon.buy, 3);
  assert.equal(rows.ice.buy, 1);
  assert.equal(rows.vodka, undefined);
});
test('人氣比例、緩衝與加濃共同計算', () => {
  const result = compute(state({ total: 30, buffer: .2, shot: .1, selected: { cuba_libre: true, classic_umeshu_soda: true }, weight: { cuba_libre: 2, classic_umeshu_soda: 1 } }));
  assert.equal(result.cups.cuba_libre, 20);
  assert.equal(result.cups.classic_umeshu_soda, 10);
  assert.equal(result.rows.find(r => r.key === 'vodka').amt, 108);
  assert.equal(result.rows.find(r => r.key === 'rum').amt, 1080);
});
test('全取消不產生材料，複製清單保留採買進度', () => {
  assert.deepEqual(compute(state({ selected: {} })).rows, []);
  assert.match(listText(state({ bought: { cola: true } })), /☑ 可樂 1 瓶/);
  assert.match(listText(state()), /☐ 可樂 1 瓶/);
});
