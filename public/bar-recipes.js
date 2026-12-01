import { api, esc, slug } from '/common.js';
const $ = id => document.getElementById(id);
let data, signature = '', loading = false;

function render() {
  if (!data) return;
  const query = $('recipe-search').value.trim().toLocaleLowerCase();
  const list = data.recipes.filter(r => {
    if ($('recipe-scope').value === 'available' && !r.available) return false;
    const words = [r.name, r.enName, r.garnish, ...r.lines.map(l => l.label || data.ingredients[l.ing] || l.ing)].join(' ').toLocaleLowerCase();
    return words.includes(query);
  });
  const open = new Set([...$('recipe-list').querySelectorAll('details[open]')].map(el => el.dataset.recipe));
  $('recipe-list').innerHTML = list.map(r => {
    const status = [r.selected ? '' : '未選入本場酒單', r.missing.length ? `材料用完：${r.missing.map(id => data.ingredients[id] || id).join('、')}` : ''].filter(Boolean).join(' · ') || '目前供應';
    return `<details class="recipe-guide" data-recipe="${esc(r.id)}" ${open.has(r.id) || (query && list.length === 1) ? 'open' : ''}>
      <summary><strong>${esc(r.name)}</strong><small>${esc(status)}</small></summary>
      <div class="recipe-content">
        <h3>每杯標準配方</h3>
        <ul class="lines">${r.lines.map(l => `<li style="display:contents"><b>${esc(l.amountText || `${l.ml} ml`)}</b><span>${esc(l.label || data.ingredients[l.ing] || l.ing)}${l.role === 'fill' ? '（補滿）' : ''}</span></li>`).join('')}</ul>
        <p class="small muted">${[`冰：${r.ice}`, r.glassName && `杯型：${r.glassName}`, `裝飾／提味：${r.garnish || '—'}`].filter(Boolean).map(esc).join(' · ')}</p>
        <h3>製作步驟</h3>
        ${r.steps.length ? `<ol>${r.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : '<p class="muted">尚未提供製作步驟</p>'}
        ${r.recipeNotes ? `<p class="small muted">${esc(r.recipeNotes)}</p>` : ''}
      </div>
    </details>`;
  }).join('') || '<p class="empty">找不到符合的酒款，換個關鍵字或查看全部酒譜。</p>';
  $('recipe-status').textContent = `顯示 ${list.length} / ${data.recipes.length} 款 · 材料狀態每 15 秒更新`;
}

async function load() {
  if (loading || $('recipes-panel').hidden) return;
  loading = true;
  if (!data) $('recipe-status').textContent = '正在載入酒譜…';
  try {
    const next = await api(`bar/recipes?party=${encodeURIComponent(slug)}`);
    const nextSignature = JSON.stringify(next);
    if (nextSignature !== signature) { data = next; signature = nextSignature; render(); }
    else if ($('recipe-status').textContent.startsWith('讀取失敗')) render();
  } catch (e) { $('recipe-status').textContent = `讀取失敗：${e.message}，稍後自動重試。`; }
  finally { loading = false; }
}
function show(open) {
  $('recipes-panel').hidden = !open;
  $('recipes-toggle').setAttribute('aria-expanded', String(open));
  if (open) load();
}
$('recipes-toggle').addEventListener('click', () => show($('recipes-panel').hidden));
$('recipes-close').addEventListener('click', () => show(false));
$('recipe-search').addEventListener('input', render);
$('recipe-scope').addEventListener('change', render);
setInterval(() => { if (!document.hidden) load(); }, 15000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
if (new URLSearchParams(location.search).get('recipes') === '1') show(true);
