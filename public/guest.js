import { api, esc, slug, store, toast, unlockAudio, beep, glassSvg, optionTags } from '/common.js';

const $ = id => document.getElementById(id);
const FRAMES = ['pink', 'blue', 'yellow'];
const ACTIVE = ['queued', 'making', 'ready'];
const POLL_MS = 5000;
const MENU_MS = 60000; // 酒單（人氣、評價、斷貨）每分鐘更新一次
const FILTERS = {
  light: r => r.strength <= 2,
  strong: r => r.strength >= 3,
  sweet: r => r.flavors?.includes('sweet'),
  fresh: r => r.flavors?.some(f => f === 'fizz' || f === 'dry'),
  tea: r => r.flavors?.includes('tea'),
};

let party, menu = [], ings = {}, top = { ids: [] }, filter = '';
let myRatings = {}, drunk = null, currentSession = null;
let me = store.get('guest');
let orders = [], rev = null, pollTimer, guests = [];
const deviceId = store.get('deviceId') || crypto.randomUUID();
store.set('deviceId', deviceId);
const seenKey = `seen:${slug}`;
const seen = new Set(store.get(seenKey) || []); // 已經跳過出杯畫面的單，不重複跳
// 回訪的客人不會再點名字，第一次碰螢幕時順便解鎖音效
document.addEventListener('pointerdown', unlockAudio, { once: true });

async function loadParty() {
  const d = await api(`party/${encodeURIComponent(slug)}`);
  party = d.party; menu = d.menu; ings = d.ingredients; top = d.top;
  applyAvailability(party.closed === true);
  document.title = `Kura · ${party.name}`;
}

function applyAvailability(closed) {
  if (!party) return;
  party.closed = closed;
  $('party-name').textContent = `${party.name} · ${closed ? '已打烊' : '今夜營業中'}`;
  $('closed-notice').hidden = !closed;
  $('ordering-menu').hidden = closed;
  document.querySelector('.entry-intro').textContent = closed ? '選擇名字，可查看已有訂單與喝酒紀錄。' : '選好名字，就能開始點酒。';
  if (closed && $('order-sheet').open) $('order-sheet').close();
}
let checkingAvailability = false;
async function refreshAvailability() {
  if (!party || document.hidden || checkingAvailability) return;
  checkingAvailability = true;
  try {
    const d = await api(`party/${encodeURIComponent(slug)}/status`);
    const changed = party.closed !== d.closed;
    applyAvailability(d.closed);
    if (changed && !d.closed) await loadParty().then(renderMenu);
  } catch {} finally { checkingAvailability = false; }
}
setInterval(refreshAvailability, 3000);
document.addEventListener('visibilitychange', refreshAvailability);

// ---------- 選名字 ----------
async function showNames() {
  $('main-screen').hidden = $('dock').hidden = $('who').hidden = true;
  $('names-screen').hidden = false;
  setNameMode(false, false);
  guests = (await api(`guests?party=${encodeURIComponent(slug)}`)).guests;
  renderNames();
}
function renderNames() {
  const q = $('name-search').value.trim().toLowerCase();
  const list = guests.filter(g => !q || g.name.toLowerCase().includes(q));
  $('names').innerHTML = list.map(g => `<button data-id="${esc(g.id)}" class="${g.here ? 'here' : ''}">${esc(g.name)}</button>`).join('')
    || `<p class="entry-hint">${q ? '找不到這個名字，試試其他關鍵字。' : '名單還沒有名字。'}第一次來請切換上方「第一次來」。</p>`;
  $('name-results').textContent = list.length ? `${q ? '找到' : '已有'} ${list.length} 個名字，點自己的名字進入` : '';
}
function setNameMode(isNew, focus = true) {
  $('existing-panel').hidden = isNew;
  $('new-panel').hidden = !isNew;
  $('mode-existing').setAttribute('aria-pressed', String(!isNew));
  $('mode-new').setAttribute('aria-pressed', String(isNew));
  if (focus) $(isNew ? 'new-name' : 'name-search').focus();
}
$('mode-existing').addEventListener('click', () => setNameMode(false));
$('mode-new').addEventListener('click', () => setNameMode(true));
$('name-search').addEventListener('input', renderNames);
$('names').addEventListener('click', e => {
  const b = e.target.closest('button[data-id]');
  if (b) pick(guests.find(g => g.id === b.dataset.id));
});
$('new-panel').addEventListener('submit', async event => {
  event.preventDefault();
  if ($('new-panel').hidden || $('new-go').disabled) return;
  const name = $('new-name').value.trim();
  if (!name) return $('new-name').focus();
  $('new-go').disabled = true;
  try { await pick((await api('guests', { name })).guest); } catch (e) { toast(e.message); }
  finally { $('new-go').disabled = false; }
});

async function pick(g, force = false) {
  unlockAudio();
  try {
    const d = await api('session', { guestId: g.id, deviceId, force });
    if (d.needConfirm) {
      if (confirm(`「${d.name}」在另一支手機用過，這是你嗎？`)) return pick(g, true);
      return;
    }
    me = d.guest;
    store.set('guest', me);
    showMain();
  } catch (e) { toast(e.message); }
}
$('who').addEventListener('click', () => {
  if (!confirm(`現在是「${me.name}」，要換人嗎？`)) return;
  me = null; store.del('guest'); orders = []; rev = null;
  clearTimeout(pollTimer);
  showNames();
});

// ---------- 酒單 ----------
function showMain() {
  $('names-screen').hidden = true;
  $('main-screen').hidden = $('dock').hidden = $('who').hidden = false;
  $('who').textContent = me.name;
  renderMenu();
  poll();
}
function card(r, i) {
  const f = FRAMES[i % 3];
  const parts = [...r.items.map(x => ings[x.ing]), r.fill && ings[r.fill.ing]].filter(Boolean);
  return `<article class="card frame-${f}">
    ${glassSvg(r)}
    <div class="info">
      <span class="name">${esc(r.name)}</span>
      <span class="small muted">${esc(parts.join(' · '))}</span>
      <span class="small"><span class="dots" aria-label="酒感 ${r.strength} 分">${'●'.repeat(r.strength)}${'○'.repeat(5 - r.strength)}</span> <span class="muted">${esc(r.abvNote)}</span></span>
      <span class="small muted">${esc(r.badge)}</span>
      ${ratingBlock(r.rating)}
    </div>
    <button class="btn ${i % 3 ? '' : 'btn-pink'}" data-order="${esc(r._id)}">點這杯</button>
  </article>`;
}
const review = v => `<span class="review">「${esc(v.text)}」— ${esc(v.name)} <span class="stars">${'★'.repeat(v.stars)}</span></span>`;
function ratingBlock(rt) {
  if (!rt.count) return '<span class="small muted">尚無評價</span>';
  const more = rt.reviews.slice(2);
  return `<span class="stars">★ ${rt.avg.toFixed(1)} <span class="muted">· ${rt.count} 則評價</span></span>
    ${rt.reviews.slice(0, 2).map(review).join('')}
    ${more.length ? `<details><summary>看全部 ${rt.reviews.length} 則短評</summary><div style="display:flex;flex-direction:column;gap:3px">${more.map(review).join('')}</div></details>` : ''}`;
}
function renderMenu() {
  const keep = FILTERS[filter] || (() => true);
  const list = menu.filter(keep);
  const featured = top.ids.map(id => list.find(r => r._id === id)).filter(Boolean);
  $('featured-wrap').hidden = !featured.length;
  $('top-sub').textContent = top.mode === 'popular'
    ? `今晚人氣排名 · 全場已點 ${top.total} 杯`
    : `主理人推薦 · 全場滿 ${top.threshold} 杯後改成人氣排名`;
  $('featured').innerHTML = featured.map(card).join('');
  $('menu').innerHTML = list.filter(r => !featured.includes(r)).map((r, i) => card(r, i + featured.length)).join('')
    || `<p class="muted">${menu.length ? '這個口味今晚沒有，換個篩選看看' : '今晚的酒都賣完了'}</p>`;
}
$('filters').addEventListener('click', e => {
  const b = e.target.closest('[data-f]');
  if (!b) return;
  filter = b.dataset.f;
  $('filters').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  renderMenu();
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-order]');
  if (b) openOrder(b.dataset.order);
});

// ---------- 點酒客製 ----------
let current;
const hasPreviousCup = () => orders.some(o => o.party === slug && o.status !== 'cancelled');
async function refreshCupReminder() {
  $('cup-return-reminder').hidden = !hasPreviousCup();
  if (hasPreviousCup() || !me) return;
  const guestId = me.id;
  try {
    // 剛進頁面或另一裝置剛點過時，不依賴尚未完成的訂單輪詢。
    const d = await api(`mine?party=${encodeURIComponent(slug)}&guest=${guestId}`);
    if (me?.id === guestId && $('order-sheet').open) {
      $('cup-return-reminder').hidden = !d.orders.some(o => o.party === slug && o.status !== 'cancelled');
    }
  } catch {}
}
function openOrder(recipeId, options = {}) {
  if (party.closed) return toast('已打烊，暫停接單');
  current = menu.find(r => r._id === recipeId);
  if (!current) return toast('這款酒剛賣完了');
  const form = $('order-form');
  form.reset();
  $('o-name').textContent = current.name;
  $('o-desc').textContent = current.desc;
  const out = new Set(party.soldOut);
  form.querySelector('[name=sweet][value=less]').disabled = out.has('lemon');
  form.querySelector('[name=sweet][value=more]').disabled = out.has('syrup') || current.noSyrup === true;
  $('extra-set').hidden = !current.extras?.length;
  $('o-extra').innerHTML = '<option value="">標準版，不加選</option>' + (current.extras || []).map(x => `<option value="${esc(x.id)}" ${x.items.some(i => out.has(i.ing)) ? 'disabled' : ''}>${esc(x.label)}${x.items.some(i => out.has(i.ing)) ? '（材料用完）' : ''}</option>`).join('');
  if (options.extra && current.extras?.some(x => x.id === options.extra && !x.items.some(i => out.has(i.ing)))) $('o-extra').value = options.extra;
  $('o-recipe-notes').hidden = !current.recipeNotes;
  $('o-recipe-notes').textContent = current.recipeNotes || '';
  $('strength-set').hidden = !!current.fixedStrength;
  $('shot-set').hidden = !!current.noShot;
  $('o-shot').disabled = out.has('vodka') || !!current.noShot;
  $('ice-less').hidden = !!current.iceball;
  updateExtraIce();
  $('fill-set').hidden = !current.fill;
  if (current.fill) $('fill-legend').textContent = `${ings[current.fill.ing]}量`;
  for (const k of ['strength', 'sweet', 'ice', 'fill']) {
    const el = options[k] && form.querySelector(`[name=${k}][value=${options[k]}]`);
    if (el && !el.disabled && !el.closest('[hidden]')) el.checked = true;
  }
  $('o-shot').checked = !!options.shot && !$('o-shot').disabled;
  form.note.value = options.note || '';
  $('taste-options').open = hasCustomTaste();
  updateOrderLabel();
  $('order-sheet').showModal();
  refreshCupReminder();
}
function hasCustomTaste() {
  const fields = new FormData($('order-form'));
  return ['strength', 'sweet', 'ice', 'fill'].some(key => fields.get(key) && fields.get(key) !== 'std')
    || !!(fields.get('shot') || fields.get('extra') || fields.get('note')?.trim());
}
function updateOrderLabel() {
  $('o-submit').textContent = hasCustomTaste() ? '依我的口味點一杯' : '照原配方點一杯';
}
$('order-form').addEventListener('input', updateOrderLabel);
function updateExtraIce() {
  const extra = current.extras?.find(x => x.id === $('o-extra').value);
  $('ice-std').textContent = extra?.ice || (current.iceball ? '大冰球' : current.servingIce || '正常');
}
$('o-extra').addEventListener('change', updateExtraIce);
$('order-form').addEventListener('submit', async e => {
  if (e.submitter?.value !== 'order') return;
  e.preventDefault();
  if (party.closed) return toast('已打烊，暫停接單');
  const f = new FormData(e.target);
  const options = { strength: f.get('strength'), sweet: f.get('sweet'), ice: f.get('ice'), fill: f.get('fill'), shot: f.get('shot') === 'on', note: f.get('note'), extra: f.get('extra') };
  $('o-submit').disabled = true;
  try {
    const { order } = await api('orders', { party: slug, guestId: me.id, recipeId: current._id, options });
    orders = [order, ...orders.filter(o => o.id !== order.id)];
    $('order-sheet').close();
    toast(`點好了：${current.name}`);
    rev = null;
    poll();
  } catch (err) {
    toast(err.message);
    if (err.status === 409) loadParty().then(renderMenu).catch(() => {});
  } finally { $('o-submit').disabled = false; }
});

// ---------- 我的酒杯 ----------
const hhmm = t => new Date(t).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', hour12: false });
const historyTime = t => new Date(t).toLocaleString('zh-TW', { timeZone: 'Asia/Taipei', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
const inCurrentSession = o => o.party === slug && (!currentSession?.startedAt || new Date(o.createdAt) >= new Date(currentSession.startedAt));
function statusText(o) {
  if (o.status === 'archived') return `已封存 · ${{ queued: '未製作', making: '製作中止', ready: '已出杯' }[o.previousStatus] || '歷史紀錄'}`;
  if (o.status === 'queued') return `排隊中 · 前面 ${o.ahead} 杯 · 約 ${o.etaMin} 分鐘 · 出杯時才會配號碼`;
  if (o.status === 'making') return `調製中 · 前面 ${o.ahead} 杯 · 出杯時才會配號碼`;
  if (o.status === 'ready') return `已出杯 · 在 ${o.slot} 號等你`;
  return `已取 · ${hhmm(o.pickedAt || o.createdAt)}`;
}
function tag(o) {
  if (o.status === 'ready') return `<span class="tag tag-ready frame-yellow" aria-label="${o.slot} 號">${o.slot}</span>`;
  if (o.slot) return `<span class="tag tag-done" aria-label="${o.slot} 號">${o.slot}</span>`;
  return `<span class="tag tag-wait" aria-label="還沒配號">?</span>`;
}
function cupRow(o, withActions) {
  const opts = optionTags(o.options).join(' · ');
  let actions = '';
  if (withActions) {
    if (o.status === 'queued') actions = `<button class="btn" data-cancel="${esc(o.id)}">取消</button>`;
    else if (o.status === 'ready') actions = `<button class="btn btn-yellow" data-picked="${esc(o.id)}">我拿到了</button>`;
  }
  if (['ready', 'picked'].includes(o.status) || (o.status === 'archived' && o.previousStatus === 'ready')) {
    const mine = myRatings[o.recipe];
    actions += `<button class="btn" data-rate="${esc(o.id)}">${mine ? `★${mine.stars}` : '評價'}</button>`;
  }
  if (!ACTIVE.includes(o.status) && menu.some(r => r._id === o.recipe)) actions += `<button class="btn frame-blue" data-again="${esc(o.id)}">再來一杯</button>`;
  return `<div class="cup">${tag(o)}
    <div class="info"><span style="font-weight:700">${esc(o.recipeName)}</span>
      <span class="small" style="color:${o.status === 'ready' ? 'var(--yellow)' : 'var(--muted)'}">${esc(inCurrentSession(o) ? statusText(o) : `${historyTime(o.createdAt)} · ${statusText(o)}`)}</span>
      ${opts ? `<span class="small muted">${esc(opts)}</span>` : ''}</div>
    <div class="actions">${actions}</div></div>`;
}
function renderOrders() {
  const now = orders.filter(inCurrentSession);
  const old = orders.filter(o => !inCurrentSession(o));
  const live = now.filter(o => ACTIVE.includes(o.status));
  $('live').innerHTML = live.map(o => {
    const ready = o.status === 'ready';
    return `<button class="live-card frame-${ready ? 'yellow' : 'blue'}" data-live="${esc(o.id)}">
      <span style="display:flex;flex-direction:column;min-width:0">
        <span style="font-weight:900">${esc(o.recipeName)} · ${ready ? '好了！' : o.status === 'making' ? '調製中' : '排隊中'}</span>
        <span class="small muted">${ready ? `到桌上 ${o.slot} 號拿酒` : `前面還有 ${o.ahead} 杯 · 約 ${o.etaMin} 分鐘`}</span>
      </span>
      <span class="big ${ready ? 'tube-yellow' : 'tube-blue'}">${ready ? o.slot : `${o.etaMin}'`}</span>
    </button>`;
  }).join('');
  $('dock-title').textContent = `本輪酒杯 · ${now.length}`;
  const meter = drunk ? `本輪已出杯 ${drunk.cups} 杯 · 約 ${drunk.units} 份標準酒精` : '';
  $('dock-sub').textContent = [live.length && `${live.length} 杯進行中`, meter].filter(Boolean).join(' · ') || '還沒點';
  const over = drunk && drunk.units >= drunk.limit;
  $('drunk-sheet').hidden = !meter;
  $('drunk-sheet').textContent = over ? `${meter}。已經超過 ${drunk.limit} 份，喝杯水休息一下，回家記得叫車不要開車。` : `${meter}（1 份 = 10 g 酒精，估算值）`;
  $('drunk-warn').hidden = !over;
  $('drunk-warn').textContent = `本輪已經約 ${drunk?.units} 份酒精了，喝杯水休息一下，回家記得叫車。`;
  $('cups-now').innerHTML = now.map(o => cupRow(o, true)).join('') || '<p class="muted">本輪還沒點酒。每天台灣時間早上 7 點換日，舊紀錄在下方。</p>';
  $('cups-old-wrap').hidden = !old.length;
  $('cups-old').innerHTML = old.map(o => cupRow(o, false)).join('');
}
$('dock-open').addEventListener('click', () => $('cups-sheet').showModal());
$('cups-close').addEventListener('click', () => $('cups-sheet').close());
$('live').addEventListener('click', e => {
  const b = e.target.closest('[data-live]');
  const o = b && orders.find(x => x.id === b.dataset.live);
  if (o?.status === 'ready') showReady(o); else if (o) $('cups-sheet').showModal();
});
$('cups-sheet').addEventListener('click', async e => {
  const t = e.target.closest('button');
  if (!t) return;
  try {
    if (t.dataset.cancel) {
      if (!confirm('確定取消這杯？')) return;
      await api(`orders/${t.dataset.cancel}/cancel`, { guestId: me.id });
      toast('取消了');
    } else if (t.dataset.picked) {
      await picked(t.dataset.picked);
    } else if (t.dataset.rate) {
      return openRate(orders.find(x => x.id === t.dataset.rate));
    } else if (t.dataset.again) {
      const o = orders.find(x => x.id === t.dataset.again);
      $('cups-sheet').close();
      return openOrder(o.recipe, o.options);
    } else return;
    rev = null; poll();
  } catch (err) { toast(err.message); }
});

// ---------- 評價 ----------
let rating;
function paintStars() {
  const v = Number(new FormData($('rate-form')).get('stars') || 0);
  $('star-pick').querySelectorAll('label').forEach((l, i) => l.classList.toggle('on', i < v));
}
function openRate(o) {
  rating = o;
  const form = $('rate-form');
  form.reset();
  const mine = myRatings[o.recipe];
  if (mine) { form.querySelector(`[name=stars][value="${mine.stars}"]`).checked = true; form.text.value = mine.text || ''; }
  $('rate-name').textContent = o.recipeName;
  paintStars();
  $('rate-sheet').showModal();
}
$('star-pick').addEventListener('change', paintStars);
$('rate-form').addEventListener('submit', async e => {
  if (e.submitter?.value !== 'rate') return;
  e.preventDefault();
  const f = new FormData(e.target);
  try {
    await api('ratings', { guestId: me.id, recipeId: rating.recipe, stars: Number(f.get('stars')), text: f.get('text') });
    $('rate-sheet').close();
    toast('謝謝評價！');
    rev = null; poll();
    loadParty().then(renderMenu).catch(() => {});
  } catch (err) { toast(err.message); }
});

// ---------- 出杯號碼 ----------
let readyOrder;
const readySlots = new Map();
function showReady(o, focus = true) {
  readyOrder = o;
  $('r-cheers').textContent = `Cheers, ${me.name}!`;
  $('r-title').textContent = `你的 ${o.recipeName} 好了`;
  $('r-num').textContent = o.slot;
  $('r-flag').textContent = `${o.slot} 號不是我的酒？通知吧台`;
  $('ready').hidden = false;
  if (focus) $('r-picked').focus();
}
function hideReady() {
  if (readyOrder) { seen.add(readyOrder.id); store.set(seenKey, [...seen].slice(-50)); }
  $('ready').hidden = true;
  readyOrder = null;
}
async function picked(id) {
  await api(`orders/${id}/picked`, { guestId: me.id });
  toast('乾杯！');
}
$('r-picked').addEventListener('click', async () => {
  try { await picked(readyOrder.id); hideReady(); rev = null; poll(); } catch (e) { toast(e.message); hideReady(); }
});
$('r-later').addEventListener('click', hideReady);
$('r-flag').addEventListener('click', async () => {
  try { await api(`orders/${readyOrder.id}/flag`, { guestId: me.id }); toast('已通知吧台，請在吧台旁等一下'); } catch (e) { toast(e.message); }
});
function checkReady() {
  const ready = orders.filter(o => o.party === slug && o.status === 'ready');
  for (const o of ready) {
    if (readySlots.has(o.id) && readySlots.get(o.id) !== o.slot) {
      seen.delete(o.id); // 客人已關閉的通知，換取酒位後要再提醒。
      store.set(seenKey, [...seen].slice(-50));
    }
  }
  readySlots.clear();
  ready.forEach(o => readySlots.set(o.id, o.slot));
  if (readyOrder) {
    const updated = ready.find(o => o.id === readyOrder.id);
    if (updated) {
      if (updated.slot !== readyOrder.slot) {
        showReady(updated, false); // 同步開著的通知，不搶走客人的鍵盤焦點。
        beep(3); navigator.vibrate?.([200, 100, 200]);
      } else readyOrder = updated;
      return;
    }
    hideReady();
  }
  const fresh = ready.find(o => !seen.has(o.id));
  if (fresh) { showReady(fresh); beep(3); navigator.vibrate?.([200, 100, 200]); }
}

// ---------- 輪詢：有進行中的單、而且頁面在前景才問 ----------
async function poll() {
  clearTimeout(pollTimer);
  if (!me) return;
  try {
    const d = await api(`mine?party=${encodeURIComponent(slug)}&guest=${me.id}${rev === null ? '' : `&rev=${rev}`}`);
    if (!d.unchanged) { rev = d.rev; orders = d.orders; myRatings = d.ratings; drunk = d.drunk; currentSession = d.session; renderOrders(); checkReady(); }
  } catch (e) {
    if (e.status === 400 || e.status === 404) { me = null; store.del('guest'); return showNames(); }
  }
  if (!document.hidden) {
    clearTimeout(pollTimer);
    pollTimer = setTimeout(poll, orders.some(o => inCurrentSession(o) && ACTIVE.includes(o.status)) ? POLL_MS : 30000);
  }
}
setInterval(() => { if (me && !document.hidden) loadParty().then(renderMenu).catch(() => {}); }, MENU_MS);
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !me) return;
  loadParty().then(renderMenu).catch(() => {});
  poll();
});

try {
  await loadParty();
  // 記住的名字可能已被刪或改綁別支手機，先跟伺服器確認一次
  const d = me && await api('session', { guestId: me.id, deviceId }).catch(() => ({}));
  if (d?.guest) { me = d.guest; store.set('guest', me); showMain(); }
  else { me = null; store.del('guest'); showNames(); }
} catch (e) {
  $('party-name').textContent = e.status === 404 ? '找不到這場 Party，確認一下 QR code' : '連不上伺服器，重新整理看看';
}
