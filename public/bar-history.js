import { api, esc, slug } from '/common.js';
const $ = id => document.getElementById(id);
let data, rev = null, loading = false;
const when = value => value ? new Date(value).toLocaleString('zh-TW', { timeZone:'Asia/Taipei', month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false }) : '';
const status = o => o.status === 'archived'
  ? ({ready:'已封存・已出杯，未確認取走',queued:'已封存・未製作',making:'已封存・製作中止'}[o.previousStatus] || '已封存')
  : ({picked:'已取酒',ready:'待取酒',queued:'排隊中',making:'調製中',cancelled:'已取消'}[o.status] || o.status);
function render() {
  const t=data.totals;
  $('history-totals').innerHTML = [[t.people,'人有紀錄'],[t.picked,'杯已取'],[t.ready,'杯待取'],[t.pending,'杯製作／排隊中']].map(([n,label])=>`<span><b>${n}</b>${label}</span>`).join('');
  $('history-period').textContent = data.scope === 'current' ? `本輪開始：${when(data.session.startedAt)}（台灣時間）；每日 07:00 或手動封存後重新計算。` : '包含這場活動的所有日期與封存紀錄；取消及未取酒不計入已取杯數。';
  const query=$('history-search').value.trim().toLocaleLowerCase();
  const guests=data.guests.filter(g=>g.name.toLocaleLowerCase().includes(query));
  const open=new Set([...$('history-guests').querySelectorAll('details[open]')].map(d=>d.dataset.guest));
  $('history-guests').innerHTML=guests.map(g=>`<article class="history-guest">
    <div class="menu-settings-head"><h3>${esc(g.name)}</h3><span class="history-count">${g.picked} 杯已取</span></div>
    <p class="small muted">待取 ${g.ready} 杯 · 製作／排隊 ${g.pending} 杯</p>
    ${g.recipes.length ? `<ul class="history-recipes">${g.recipes.map(r=>`<li><span>${esc(r.name)}</span><b>× ${r.cups}</b></li>`).join('')}</ul>` : '<p class="small muted">尚無已取酒紀錄</p>'}
    <details data-guest="${esc(g.id)}" ${open.has(g.id)?'open':''}><summary>逐杯明細（${g.orders.length} 筆）</summary><ol class="history-orders">${g.orders.map(o=>`<li>${esc(o.recipeName)}${o.extraLabel?`<small>${esc(o.extraLabel)}</small>`:''}<small>${esc(status(o))} · 點單 ${esc(when(o.createdAt))}${o.pickedAt?` · 取酒 ${esc(when(o.pickedAt))}`:''}</small></li>`).join('')}</ol></details>
  </article>`).join('') || `<p class="empty">${query?'找不到這個名字':'這個範圍尚無點單紀錄'}</p>`;
}
async function load() {
  if (loading || $('history-panel').hidden) return;
  loading=true;
  const scope=$('history-scope').value;
  if (!data) $('history-status').textContent='正在讀取飲酒紀錄…';
  try {
    const next=await api(`bar/history?party=${encodeURIComponent(slug)}&scope=${scope}${rev===null?'':`&rev=${encodeURIComponent(rev)}`}`);
    if (scope!==$('history-scope').value) return;
    if (!next.unchanged) { data=next; rev=next.rev; render(); }
    $('history-status').textContent='每 5 秒自動更新 · 杯數以已取酒紀錄計算，不代表已喝完。';
  } catch(e) { $('history-status').textContent=`讀取失敗：${e.message}，稍後自動重試。`; }
  finally { loading=false; if (scope!==$('history-scope').value) load(); }
}
function show(open) { $('history-panel').hidden=!open; $('history-toggle').setAttribute('aria-expanded',String(open)); if(open) load(); }
$('history-toggle').addEventListener('click',()=>show($('history-panel').hidden));
$('history-close').addEventListener('click',()=>show(false));
$('history-scope').addEventListener('change',()=>{ rev=null; data=null; $('history-guests').replaceChildren(); $('history-totals').replaceChildren(); $('history-period').textContent=''; load(); });
$('history-search').addEventListener('input',()=>{if(data)render();});
setInterval(()=>{if(!document.hidden)load();},5000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)load();});
if(new URLSearchParams(location.search).get('history')==='1') show(true);
