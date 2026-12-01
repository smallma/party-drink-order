// 以已取酒代表完成杯數；未取、取消與未製作的封存單不計入。
export function summarizeHistory(orders) {
  const guests = new Map();
  for (const o of orders) {
    const id = String(o.guest);
    if (!guests.has(id)) guests.set(id, { id, name: o.guestName, picked: 0, ready: 0, pending: 0, recipes: [], orders: [] });
    const g = guests.get(id);
    if (o.status === 'picked') {
      g.picked++;
      let recipe = g.recipes.find(r => r.id === o.recipe);
      if (!recipe) { recipe = { id: o.recipe, name: o.recipeName, cups: 0 }; g.recipes.push(recipe); }
      recipe.cups++;
    }
    if (o.status === 'ready') g.ready++;
    if (['queued', 'making'].includes(o.status)) g.pending++;
    g.orders.push({ id: String(o._id), recipeName: o.recipeName, status: o.status, previousStatus: o.previousStatus,
      createdAt: o.createdAt, pickedAt: o.pickedAt || null, readyAt: o.readyAt || null, extraLabel: o.options?.extraLabel || '' });
  }
  const list = [...guests.values()].sort((a,b) => b.picked - a.picked || a.name.localeCompare(b.name, 'zh-Hant'));
  return { guests: list, totals: { people: list.length, picked: list.reduce((n,g)=>n+g.picked,0), ready: list.reduce((n,g)=>n+g.ready,0), pending: list.reduce((n,g)=>n+g.pending,0) } };
}
