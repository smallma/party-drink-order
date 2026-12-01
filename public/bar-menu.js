import { api, esc, slug, store } from '/common.js';
import { compute, GROUPS, listText } from '/tools/shopping-calc.js';

const $ = id => document.getElementById(id);
let snapshot, saving = false, loading = false, dirty = false, edits = 0;
$('bar-home').href = `/?party=${encodeURIComponent(slug)}`;
function lock(value) {
  $('menu-settings').querySelectorAll('input,select,#menu-save,#menu-reload').forEach(el => { el.disabled = value; });
  if (!value && snapshot) update();
}
function render() {
  const { state, recipes } = snapshot;
  $('menu-stock-choices').innerHTML = Object.entries(snapshot.ingredients).map(([id,name]) => `<label><input type="checkbox" data-stock="${esc(id)}" ${snapshot.soldOut.includes(id) ? 'checked' : ''}>${esc(name)}</label>`).join('');
  $('menu-choices').innerHTML = recipes.map(r => `<div class="menu-drink" data-recipe="${esc(r.id)}">
    <label><input type="checkbox" data-drink="${esc(r.id)}" ${state.selected[r.id] ? 'checked' : ''}>${esc(r.name)}</label>
    <span class="stock-reason"></span>
    <div class="prep-weight"><select data-weight="${esc(r.id)}" aria-label="${esc(r.name)} 人氣">${[[.5,'冷門'],[1,'一般'],[2,'熱門']].map(([n,t]) => `<option value="${n}" ${state.weight[r.id] === n ? 'selected' : ''}>${t}</option>`).join('')}</select><span data-cups></span></div>
  </div>`).join('');
  for (const field of ['total','buffer','shot']) $('prep-' + field).value = state[field];
  update();
}
function update() {
  const { state, recipes } = snapshot, result = compute(state);
  $('menu-count').textContent = `供應 ${result.drinks} / ${recipes.length} 款`;
  $('menu-choices').querySelectorAll('[data-recipe]').forEach(card => {
    const id = card.dataset.recipe, on = state.selected[id];
    const missing = recipes.find(r => r.id === id).ingredients.filter(ing => snapshot.soldOut.includes(ing));
    card.querySelector('[data-drink]').disabled = missing.length > 0 || saving;
    card.querySelector('.stock-reason').textContent = missing.length ? `已用完：${missing.map(ing => snapshot.ingredients[ing]).join('、')}` : '';
    card.classList.toggle('off', !on);
    card.querySelector('select').disabled = !on || saving;
    card.querySelector('[data-cups]').textContent = on ? `預估約 ${Math.round(result.cups[id] || 0)} 杯` : '本次不供應';
  });
  $('prep-groups').innerHTML = Object.entries(GROUPS).map(([group,title]) => {
    const rows = result.rows.filter(r => r.group === group), base = group === 'base';
    if (!rows.length) return '';
    return `<section><h3>${esc(title)}</h3>${rows.map(r => `<div class="prep-row${base ? ' base' : ''}${!base && state.bought[r.key] ? ' done' : ''}">
      ${base ? '' : `<input id="buy-${r.key}" type="checkbox" data-buy="${r.key}" ${state.bought[r.key] ? 'checked' : ''} ${saving ? 'disabled' : ''}>`}
      ${base ? `<span>${esc(r.name)}</span>` : `<label for="buy-${r.key}">${esc(r.name)}</label>`}<strong>${base ? '需 ' : ''}${r.buy} ${r.unit}</strong>
      <small>${esc(r.detail)}</small><small>用在：${esc(r.used.join('、'))}</small></div>`).join('')}</section>`;
  }).join('') || '<p class="empty">勾選上方酒款後，就會顯示採買清單。</p>';
  const required = result.rows.filter(r => !['base','garnish'].includes(r.group));
  $('prep-progress').textContent = `必買 ${required.length} 項 · 已買 ${required.filter(r => state.bought[r.key]).length} 項`;
  if (!$('prep-copy-text').hidden) $('prep-copy-text').value = listText(state);
}
async function load(poll = false) {
  if (saving || loading) return;
  loading = true;
  const startedEdit = edits;
  if (!poll) { lock(true); $('menu-status').textContent = '載入酒單與備料中…'; }
  try {
    const next = await api(`party/${encodeURIComponent(slug)}/shopping`);
    if (edits !== startedEdit) return;
    if (poll && dirty) {
      if (next.version !== snapshot.version) $('menu-status').textContent = '另一台裝置已更新。請先重新載入設定，再修改儲存。';
      return;
    }
    if (poll && next.version === snapshot?.version) return;
    snapshot = next; dirty = false; render();
    $('menu-status').textContent = '已載入雲端設定，修改後按「儲存酒單與備料」套用。';
  } catch (e) { $('menu-status').textContent = e.message; }
  finally { loading = false; if (!poll) lock(false); $('menu-save').disabled = !snapshot; }
}
function show(open) {
  $('menu-settings').hidden = !open;
  $('menu-toggle').setAttribute('aria-expanded', String(open));
  $('soldout-toggle').setAttribute('aria-expanded', String(open));
  if (open && !dirty) load();
}
function showPrep(open) {
  $('prep-panel').hidden = !open;
  $('menu-settings').classList.toggle('prep-open', open);
  $('bar-shopping').setAttribute('aria-expanded', String(open));
  $('bar-shopping').textContent = open ? '收起備料' : '計算備料';
}
$('bar-shopping').addEventListener('click', () => showPrep($('prep-panel').hidden));
$('menu-toggle').addEventListener('click', () => show($('menu-settings').hidden));
$('menu-close').addEventListener('click', () => show(false));
$('menu-reload').addEventListener('click', () => load());
$('soldout-toggle').addEventListener('click', () => show(true));
async function stockChanged(t) {
  if (saving || loading || !snapshot) return;
  const draft = structuredClone(snapshot.state), wasDirty = dirty, previousOut = snapshot.soldOut;
  saving = true; lock(true);
  $('menu-stock-status').textContent = '正在同步材料與供應酒單…';
  try {
    const result = await api(`party/${encodeURIComponent(slug)}/soldout`, { ing: t.dataset.stock, on: t.checked, version: snapshot.version });
    snapshot = result;
    if (wasDirty) {
      for (const r of result.recipes) {
        if (r.ingredients.some(ing => result.soldOut.includes(ing))) draft.selected[r.id] = false;
        else if (r.ingredients.some(ing => previousOut.includes(ing))) draft.selected[r.id] = result.state.selected[r.id];
      }
      snapshot.state = draft;
    }
    edits++; render();
    $('menu-stock-status').textContent = t.checked ? '已儲存：相關酒款暫停供應，取消材料勾選即可恢復。' : '已恢復材料供應；材料齊全的原供應酒款已立即恢復。';
    $('menu-status').textContent = wasDirty ? '其他修改尚未儲存，請按「儲存酒單與備料」。' : '材料與供應酒單已同步。';
  } catch(e) { t.checked = !t.checked; $('menu-stock-status').textContent = e.message; }
  finally { saving = false; lock(false); }
}
function changed(e) {
  if (!snapshot || saving) return;
  const t = e.target, state = snapshot.state;
  if (t.dataset.stock) { stockChanged(t); return; }
  if (t.dataset.drink) state.selected[t.dataset.drink] = t.checked;
  else if (t.dataset.weight) state.weight[t.dataset.weight] = Number(t.value);
  else if (t.dataset.buy) state.bought[t.dataset.buy] = t.checked;
  else if (['prep-total','prep-buffer','prep-shot'].includes(t.id)) {
    if (!t.checkValidity()) { dirty = true; edits++; $('menu-status').textContent = '杯數請輸入 0 到 100000 的整數。'; return; }
    state[t.id.slice(5)] = Number(t.value);
  } else return;
  dirty = true; edits++; update(); $('menu-status').textContent = '修改尚未儲存，按「儲存酒單與備料」同步。';
}
$('menu-settings').addEventListener('change', changed);
$('prep-total').addEventListener('input', changed);
$('menu-save').addEventListener('click', async () => {
  if (saving || loading || !snapshot) return;
  if (!$('prep-total').checkValidity()) { showPrep(true); $('prep-total').reportValidity(); return; }
  const state = structuredClone(snapshot.state);
  const key = $('menu-login').hidden ? store.get('adminKey') || '' : $('menu-key').value;
  saving = true; lock(true); $('menu-status').textContent = '正在同步酒單與備料…';
  try {
    const response = await fetch(`/api/admin/party/${encodeURIComponent(slug)}/shopping`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-admin-key': key },
      body: JSON.stringify({ state, version: snapshot.version }),
    });
    const result = await response.json();
    if (response.status === 401) { $('menu-login').hidden = false; throw new Error('請輸入後台密碼，再按「儲存酒單與備料」。'); }
    if (!response.ok) throw new Error(result.error || '儲存失敗，請再試一次');
    if (!$('menu-login').hidden) { store.set('adminKey', key); $('menu-key').value = ''; $('menu-login').hidden = true; }
    snapshot = { ...snapshot, ...result }; dirty = false; render();
    $('menu-status').textContent = '已儲存，客人酒單、備料設定與採買進度已同步。';
  } catch (e) { $('menu-status').textContent = e.message; }
  finally { saving = false; lock(false); if (!$('menu-login').hidden) $('menu-key').focus(); }
});
$('prep-copy').addEventListener('click', async () => {
  if (!snapshot) return;
  const text = listText(snapshot.state);
  try { await navigator.clipboard.writeText(text); $('prep-copy-status').textContent = '已複製採買清單。'; }
  catch { $('prep-copy-text').hidden = false; $('prep-copy-text').value = text; $('prep-copy-text').select(); $('prep-copy-status').textContent = '請複製下方清單文字。'; }
});
const params = new URLSearchParams(location.search);
if (params.get('prep') === '1') showPrep(true);
if (params.get('menu') === '1' || params.get('prep') === '1') show(true);
setInterval(() => { if (!$('menu-settings').hidden && !document.hidden) load(true); }, 10000);
