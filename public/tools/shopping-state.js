// 後台網址只提供第一次開啟時的預設酒款；之後以這份備料清單的儲存內容為準。
export function createShoppingState(recipes, search, storage) {
  const params = new URLSearchParams(search);
  const ids = recipes.map(r => r.id);
  const initial = params.has('recipes')
    ? [...new Set(params.get('recipes').split(','))].filter(id => ids.includes(id)).sort()
    : null;
  const party = params.get('party') || '';
  const key = initial !== null || party
    ? `party-shopping-v2:${encodeURIComponent(party)}:${initial?.join(',') ?? 'all'}`
    : 'party-shopping-v1';
  const state = {
    total: 200, buffer: 0.15, shot: 0.1,
    selected: Object.fromEntries(ids.map(id => [id, initial === null || initial.includes(id)])),
    weight: Object.fromEntries(ids.map(id => [id, 1])),
    bought: {},
  };
  let hasSaved = false;
  try {
    const saved = JSON.parse(storage?.getItem(key) || 'null');
    if (saved && typeof saved === 'object') {
      hasSaved = true;
      if (Number.isFinite(saved.total) && saved.total >= 0) state.total = saved.total;
      if ([0, 0.1, 0.15, 0.2, 0.3].includes(saved.buffer)) state.buffer = saved.buffer;
      if ([0, 0.05, 0.1, 0.2].includes(saved.shot)) state.shot = saved.shot;
      for (const id of ids) {
        if (typeof saved.selected?.[id] === 'boolean') state.selected[id] = saved.selected[id];
        if ([0.5, 1, 2].includes(saved.weight?.[id])) state.weight[id] = saved.weight[id];
      }
      if (saved.bought && typeof saved.bought === 'object' && !Array.isArray(saved.bought)) {
        state.bought = Object.fromEntries(Object.entries(saved.bought).filter(([, value]) => typeof value === 'boolean'));
      }
    }
  } catch { /* 無法讀取時仍可計算；儲存失敗會由頁面明確顯示。 */ }
  return {
    state, hasSaved,
    save() {
      try {
        if (!storage) return false;
        storage.setItem(key, JSON.stringify(state));
        return true;
      } catch { return false; }
    },
  };
}
