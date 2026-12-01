import { api, esc, slug, toast, unlockAudio, beep, optionTags } from '/common.js';

const $ = id => document.getElementById(id);
const POLL_MS = 3000;
const LATE_MS = 10 * 60 * 1000;

let data, rev = null, pollTimer, soundOn = false, busy = false;
let known = null; // 已經看過的待製作單，新單進來才響

const mmss = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function freeSlots(except) {
  const used = new Set(data.orders.filter(o => o.id !== except && o.slot).map(o => o.slot));
  return Array.from({ length: data.party.slots }, (_, i) => i + 1).filter(n => !used.has(n));
}

function cupControl(o) {
  return `<label class="cup-control"><span><b>${esc(o.guestName)}</b> 的舊杯位置</span>
    <select data-cup="${o.id}" aria-label="${esc(o.guestName)} 的舊杯位置">
      <option value="" ${o.slot ? '' : 'selected'}>未指定，出杯自動配號</option>
      ${freeSlots(o.id).map(n => `<option value="${n}" ${o.slot === n ? 'selected' : ''}>舊杯在 ${n} 號，出杯沿用</option>`).join('')}
    </select></label>`;
}

function body(o) {
  const r = data.recipes[o.recipe] || {};
  const tags = optionTags(o.options);
  return `
    ${tags.length ? `<div class="chips">${tags.map(t => `<span class="chip">${esc(t)}</span>`).join('')}</div>` : ''}
    <strong class="small">每杯用量</strong>
    <ul class="lines">${o.lines.map(l => `<li style="display:contents"><b>${esc(l.amountText || l.ml)}</b><span class="${l.role === 'fill' ? 'fill' : ''}">${l.amountText ? '' : 'ml '}${esc(l.label || data.ingredients[l.ing] || l.ing)}${l.role === 'fill' ? '（補滿）' : ''}</span></li>`).join('')}</ul>
    ${r.recipeNotes ? `<div class="small muted">${esc(r.recipeNotes)}</div>` : ''}
    <div class="small muted">${[`冰：${o.ice}`, r.glassName, `裝飾：${r.garnish || '—'}`].filter(Boolean).map(esc).join(' · ')}</div>
    ${o.options.note ? `<div class="note">備註：${esc(o.options.note)}</div>` : ''}
    <details><summary>做法</summary><ol>${(r.steps || []).map(s => `<li>${esc(s)}</li>`).join('')}</ol></details>`;
}

function render() {
  const { orders, party } = data;
  $('party-name').textContent = party.name;
  $('availability-toggle').disabled = false;
  $('availability-toggle').textContent = party.closed ? '已打烊・恢復接單' : '營業中・打烊關單';
  $('availability-toggle').setAttribute('aria-pressed', String(!!party.closed));
  $('availability-toggle').classList.toggle('frame-yellow', !!party.closed);
  $('availability-status').textContent = party.closed ? '已打烊：停止新點單，原有訂單仍可製作與取酒。恢復接單需手動切換。' : '';
  const queued = orders.filter(o => o.status === 'queued');
  const making = orders.filter(o => o.status === 'making');
  const ready = orders.filter(o => o.status === 'ready');
  $('n-queued').textContent = queued.length;
  $('n-making').textContent = making.length;
  const reserved = orders.filter(o => o.slot && o.status !== 'ready').length;
  $('n-ready').textContent = `空位 ${freeSlots().length} · 舊杯 ${reserved} · 待取 ${ready.length}`;

  const groups = new Map();
  for (const o of queued) (groups.get(o.key) || groups.set(o.key, []).get(o.key)).push(o);
  $('queued').innerHTML = [...groups.values()].map(g => {
    const o = g[0];
    const ids = g.map(x => x.id).join(',');
    return `<article class="kcard" data-since="${esc(o.createdAt)}">
      <div class="khead"><span class="kname">${esc(o.recipeName)}${g.length > 1 ? ` ×${g.length}` : ''}</span><span class="timer"></span></div>
      <div class="cup-controls">${g.map(cup => `<div class="cup-row">
        ${cupControl(cup)}
        <span class="small muted">今晚第 ${cup.nth} 杯</span>
        ${g.length > 1 ? `<div class="kactions">
          <button class="btn" data-act="making" data-ids="${cup.id}" aria-label="先做 ${esc(cup.guestName)} 這杯">先做這杯</button>
          <button class="btn" data-act="cancelled" data-ids="${cup.id}" aria-label="取消 ${esc(cup.guestName)} 這杯">取消這杯</button>
        </div>` : ''}
      </div>`).join('')}</div>
      ${body(o)}
      <div class="kactions"><button class="btn btn-blue grow" data-act="making" data-ids="${ids}">開始做 ${g.length} 杯</button>
        ${g.length === 1 ? `<button class="btn" data-act="cancelled" data-ids="${o.id}">取消這杯</button>` : ''}</div>
    </article>`;
  }).join('') || '<div class="empty">沒有待製作的單</div>';

  const next = freeSlots()[0];
  $('making').innerHTML = making.map(o => `<article class="kcard making" data-since="${esc(o.createdAt)}">
      <div class="khead"><span class="kname">${esc(o.recipeName)}</span><span class="timer"></span></div>
      <div class="who">${esc(o.guestName)}<span class="small muted">（今晚第 ${o.nth} 杯）</span></div>
      ${cupControl(o)}
      ${body(o)}
      <div class="kactions">
        <button class="btn btn-yellow grow" data-act="ready" data-ids="${o.id}" ${o.slot || next ? '' : 'disabled'}>${o.slot ? `出杯 → 沿用 ${o.slot} 號舊杯` : next ? `出杯 → 放 ${next} 號` : '取酒位滿了，先清位子'}</button>
        <button class="btn" data-act="queued" data-ids="${o.id}">退回</button>
      </div>
    </article>`).join('') || '<div class="empty">按「開始做」的單會出現在這裡</div>';

  const bySlot = new Map(orders.filter(o => o.slot).map(o => [o.slot, o]));
  $('slots').innerHTML = Array.from({ length: party.slots }, (_, i) => i + 1).map(n => {
    const o = bySlot.get(n);
    if (!o) return `<div class="slot"><span class="n" style="color:var(--dim)">${n}</span><span class="muted">${n === next ? '下一杯放這' : '空'}</span></div>`;
    if (o.status !== 'ready') return `<div class="slot reserved"><span class="n tube-blue">${n}</span><div class="info"><span class="name">${esc(o.guestName)}</span><span>${esc(o.recipeName)}</span><span class="small muted">舊杯已留號 · ${o.status === 'making' ? '調製中' : '待製作'}</span></div></div>`;
    const moves = freeSlots(o.id).filter(x => x !== n);
    return `<div class="slot full frame-yellow ${o.flag ? 'flag' : ''}" data-ready-since="${esc(o.readyAt)}">
      <span class="n tube-yellow">${n}</span>
      <div class="info">
        <span class="name">${esc(o.guestName)}</span>
        <span>${esc(o.recipeName)}</span>
        <span class="small muted">出杯 <span class="ready-timer"></span></span>
        ${o.flag ? '<span class="warn">客人說這杯不是他的，過去確認一下</span>' : ''}
        <div class="kactions" style="margin-top:4px">
          <button class="btn" data-picked="${o.id}">已取走</button>
          ${moves.length ? `<select data-move="${o.id}" aria-label="把 ${esc(o.guestName)} 的酒改到其他號碼"><option value="">改號…</option>${moves.map(m => `<option value="${m}">改到 ${m} 號</option>`).join('')}</select>` : ''}
        </div>
      </div>
    </div>`;
  }).join('');

  tick();
}

function tick() {
  const now = Date.now();
  document.querySelectorAll('[data-since]').forEach(el => {
    const ms = now - new Date(el.dataset.since);
    el.querySelector('.timer').textContent = mmss(ms);
    el.classList.toggle('late', ms > LATE_MS);
  });
  document.querySelectorAll('[data-ready-since]').forEach(el => {
    el.querySelector('.ready-timer').textContent = `${Math.floor((now - new Date(el.dataset.readySince)) / 60000)} 分鐘前`;
  });
}
setInterval(tick, 1000);

async function poll() {
  clearTimeout(pollTimer);
  try {
    const d = await api(`bar?party=${encodeURIComponent(slug)}${rev === null ? '' : `&rev=${rev}`}`);
    if (!d.unchanged && !busy) {
      rev = d.rev; data = d;
      const ids = d.orders.filter(o => o.status === 'queued').map(o => o.id);
      if (known && soundOn && ids.some(id => !known.has(id))) beep(2);
      known = new Set(ids);
      render();
    }
  } catch (e) {
    if (e.status === 404) { $('party-name').textContent = '找不到這場 Party'; return; }
  }
  clearTimeout(pollTimer);
  pollTimer = setTimeout(poll, document.hidden ? POLL_MS * 5 : POLL_MS);
}

async function act(fn) {
  if (busy) return;
  busy = true;
  document.querySelectorAll('.grid button,.grid select').forEach(el => { el.disabled = true; });
  try { await fn(); } catch (e) { toast(e.message); }
  busy = false;
  render();
  rev = null;
  poll();
}

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.act) {
    const ids = b.dataset.ids.split(',');
    if (b.dataset.act === 'cancelled' && !confirm(`確定取消 ${data.orders.find(o => o.id === ids[0])?.guestName} 的這杯酒？`)) return;
    b.disabled = true;
    act(async () => {
      for (const id of ids) {
        const { order } = await api(`orders/${id}/status`, { status: b.dataset.act });
        if (order.status === 'ready') toast(`${order.guestName} 的 ${order.recipeName} → 放 ${order.slot} 號`);
      }
    });
  } else if (b.dataset.picked) {
    b.disabled = true;
    act(() => api(`orders/${b.dataset.picked}/picked`, {}));

  }
});
document.addEventListener('change', e => {
  const cup = e.target.closest('select[data-cup]');
  if (cup) {
    const slot = cup.value ? Number(cup.value) : null;
    act(async () => {
      const { order } = await api(`orders/${cup.dataset.cup}/cup-slot`, { slot });
      toast(order.slot ? `${order.guestName} 的舊杯留在 ${order.slot} 號，出杯會沿用` : '已取消留號，出杯時自動配號');
    });
    return;
  }
  const s = e.target.closest('select[data-move]');
  if (s?.value) act(() => api(`orders/${s.dataset.move}/slot`, { slot: Number(s.value) }));
});
$('sound').addEventListener('click', () => {
  unlockAudio();
  soundOn = !soundOn;
  $('sound').textContent = soundOn ? '提示音：開' : '開啟提示音';
  if (soundOn) beep(1);
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });

poll();

$('availability-toggle').addEventListener('click', async () => {
  if (busy || !data) return;
  const expectedClosed = !!data.party.closed;
  $('availability-toggle').disabled = true;
  await act(async () => {
    const next = await api(`party/${encodeURIComponent(slug)}/availability`, { closed: !expectedClosed, expectedClosed });
    data.party.closed = next.closed;
    toast(next.closed ? '已打烊，客人頁將同步停止接單' : '已恢復接單');
  });
});
