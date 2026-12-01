import test from 'node:test';
import assert from 'node:assert/strict';
import { createShoppingState } from '../public/tools/shopping-state.js';

const recipes = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
function memoryStorage() {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}

test('備料取消勾選、杯數、人氣與已買狀態在重開原後台連結後仍保留', () => {
  const storage = memoryStorage();
  const first = createShoppingState(recipes, '?recipes=a,b', storage);
  assert.deepEqual(first.state.selected, { a: true, b: true, c: false });
  first.state.selected.a = false;
  first.state.total = 80;
  first.state.weight.b = 2;
  first.state.bought.soda = true;
  assert.equal(first.save(), true);
  const reopened = createShoppingState(recipes, '?recipes=b,a', storage);
  assert.deepEqual(reopened.state, first.state);
});

test('不同場次與不同酒單的備料設定不互相覆蓋，全不選可保存', () => {
  const storage = memoryStorage();
  const first = createShoppingState(recipes, '?party=one&recipes=a,b', storage);
  first.state.selected.a = first.state.selected.b = false;
  first.save();
  assert.equal(createShoppingState(recipes, '?party=one&recipes=a,b', storage).state.selected.a, false);
  assert.equal(createShoppingState(recipes, '?party=two&recipes=a,b', storage).state.selected.a, true);
  assert.equal(createShoppingState(recipes, '?party=one&recipes=a,c', storage).state.selected.a, true);
  assert.deepEqual(createShoppingState(recipes, '?recipes=', storage).state.selected, { a: false, b: false, c: false });
});

test('瀏覽器儲存被拒絕時回報失敗，損壞資料仍可載入預設設定', () => {
  const denied = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  assert.equal(createShoppingState(recipes, '?recipes=a', denied).save(), false);
  assert.equal(createShoppingState(recipes, '', undefined).save(), false);
  const broken = { getItem() { return '{invalid'; }, setItem() {} };
  assert.deepEqual(createShoppingState(recipes, '?recipes=b', broken).state.selected, { a: false, b: true, c: false });
});
