export function shoppingView(party, ids) {
  return {
    party: { slug: party._id, name: party.name }, version: party.shoppingVersion || 0,
    updatedAt: party.shoppingUpdatedAt || null,
    state: {
      total: 200, buffer: 0.15, shot: 0.1, bought: {},
      ...party.shopping,
      weight: Object.fromEntries(ids.map(id => [id, party.shopping?.weight?.[id] ?? 1])),
      selected: Object.fromEntries(ids.map(id => [id, party.recipes.includes(id)])),
    },
  };
}

export function validateShopping(state, ids, ingredients) {
  const object = v => v && typeof v === 'object' && !Array.isArray(v);
  if (!object(state) || !Number.isInteger(state.total) || state.total < 0 || state.total > 100000
    || ![0, 0.1, 0.15, 0.2, 0.3].includes(state.buffer) || ![0, 0.05, 0.1, 0.2].includes(state.shot)
    || !object(state.selected) || !object(state.weight) || !object(state.bought)) throw new Error('備料設定格式不正確');
  if (Object.keys(state.selected).some(id => !ids.includes(id)) || ids.some(id => typeof state.selected[id] !== 'boolean')
    || Object.keys(state.weight).some(id => !ids.includes(id)) || ids.some(id => ![0.5, 1, 2].includes(state.weight[id]))) throw new Error('酒款選擇或人氣設定不正確');
  const recipes = ids.filter(id => state.selected[id]);
  if (Object.entries(state.bought).some(([id, value]) => !ingredients.includes(id) || typeof value !== 'boolean')) throw new Error('已買材料格式不正確');
  return { recipes, shopping: { total: state.total, buffer: state.buffer, shot: state.shot, weight: state.weight, bought: state.bought } };
}
