import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// 執行實際客人端通知程式，以輕量 DOM 替身驗證每次輪詢的畫面狀態。
const source = readFileSync(new URL('../public/guest.js', import.meta.url), 'utf8');
const section = source.split('// ---------- 出杯號碼 ----------')[1].split('// ---------- 輪詢：')[0];
function client() {
  const elements = new Map();
  const state = { alerts: 0, focus: 0 };
  const context = vm.createContext({
    $: id => {
      if (!elements.has(id)) elements.set(id, { hidden: true, textContent: '', focus() { state.focus++; }, addEventListener() {} });
      return elements.get(id);
    },
    store: { set() {} }, beep() { state.alerts++; }, navigator: { vibrate() {} },
    slug: 'test-party', me: { name: '測試客人' }, seen: new Set(), seenKey: 'test', orders: [],
  });
  vm.runInContext(section, context);
  return { elements, state, run: code => vm.runInContext(code, context), update: orders => { context.orders = orders; vm.runInContext('checkReady()', context); } };
}
const order = (slot, status = 'ready') => ({ id: 'order-one', party: 'test-party', status, slot, recipeName: '測試酒' });

test('同筆訂單改號時，開著的通知號碼與通知吧台文字同步更新', () => {
  const c = client();
  c.update([order(1)]);
  assert.equal(c.elements.get('r-num').textContent, 1);
  c.update([order(4)]);
  assert.equal(c.elements.get('r-num').textContent, 4);
  assert.equal(c.elements.get('r-flag').textContent, '4 號不是我的酒？通知吧台');
  assert.equal(c.run('readyOrder.slot'), 4);
  assert.equal(c.state.focus, 1);
  assert.equal(c.state.alerts, 2);
  c.update([order(4)]);
  assert.equal(c.state.alerts, 2);
});

test('已關閉通知的訂單改號會再提醒，相同號碼不重複提醒', () => {
  const c = client();
  c.update([order(1)]);
  c.run('hideReady()');
  c.update([order(1)]);
  assert.equal(c.elements.get('ready').hidden, true);
  c.update([order(5)]);
  assert.equal(c.elements.get('ready').hidden, false);
  assert.equal(c.elements.get('r-num').textContent, 5);
  assert.equal(c.state.alerts, 2);
  c.update([order(5, 'picked')]);
  assert.equal(c.elements.get('ready').hidden, true);
});
