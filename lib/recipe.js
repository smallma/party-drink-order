const CHOICES = {
  strength: ['light', 'std', 'strong'],
  sweet: ['less', 'std', 'more'],
  ice: ['none', 'less', 'std'],
  fill: ['less', 'std', 'more'],
};
export const ICE_LABEL = { none: '去冰', less: '少冰', std: '正常冰' };

// 客人送來的選項只收白名單內的值，其他一律退回 400
export function normalizeOptions(recipe, raw = {}) {
  const o = {};
  for (const [k, list] of Object.entries(CHOICES)) {
    const v = raw[k] ?? 'std';
    if (!list.includes(v)) throw new Error(`選項 ${k} 不合法`);
    o[k] = v;
  }
  if (recipe.iceball && o.ice === 'less') throw new Error('冰球款只能選正常冰或去冰');
  if (!recipe.fill) o.fill = 'std';
  if (recipe.noSyrup && o.sweet === 'more') throw new Error('這款不加糖漿，請選標準甜度');
  if (recipe.fixedStrength && o.strength !== 'std') throw new Error('這款酒感依原配方調製，請選標準');
  if (recipe.noShot && raw.shot === true) throw new Error('這款不加烈酒，不能加 Shot');
  const extra = raw.extra || '';
  if (extra && !recipe.extras?.some(x => x.id === extra)) throw new Error('加選項目不合法');
  if (recipe.extras) { o.extra = extra; o.extraLabel = recipe.extras.find(x => x.id === extra)?.label || ''; }
  o.shot = raw.shot === true;
  o.note = String(raw.note ?? '').trim().slice(0, 100);
  return o;
}

// 依選項換算實際 ml，回傳給吧台照做的配方行
export function adjust(recipe, o) {
  const lines = recipe.items.map(i => ({ ...i }));
  const add = (ing, ml, role) => {
    const hit = lines.find(l => l.ing === ing);
    if (hit) hit.ml += ml; else lines.push({ ing, ml, role });
  };
  const bases = lines.filter(l => l.role === 'base');
  if (o.strength === 'light') bases.forEach(l => { l.ml = recipe.lightBaseMl?.[l.ing] ?? Math.round(l.ml * 0.7); });
  if (o.strength === 'strong' && bases[0]) bases[0].ml += 15;
  if (o.shot) add('vodka', 30, 'base');
  if (o.sweet === 'less') add('lemon', 5, 'acid');
  if (o.sweet === 'more') add('syrup', 10, 'mixer');
  if (recipe.fill) {
    const delta = { less: -30, std: 0, more: 30 }[o.fill];
    lines.push({ ing: recipe.fill.ing, ml: Math.max(0, recipe.fill.ml + delta), role: 'fill' });
  }
  const extra = recipe.extras?.find(x => x.id === o.extra);
  if (extra) lines.push(...extra.items.map(i => ({ ...i })));
  return { lines, ice: (o.ice === 'std' && (extra?.ice || recipe.servingIce)) || (recipe.iceball && o.ice === 'std' ? '大冰球' : ICE_LABEL[o.ice]) };
}

// 同款、同選項的單在 KDS 合併成一張卡
export const optionsKey = (recipeId, o) =>
  [recipeId, o.strength, o.shot ? 1 : 0, o.sweet, o.ice, o.fill, o.note].join('|') + (o.extra ? `|${o.extra}` : '');

// 標準杯：一杯含 10 g 純酒精；酒精密度 0.789 g/ml
export const units = (lines, abv) =>
  Math.round(lines.reduce((s, l) => s + l.ml * (abv[l.ing] || 0) * 0.789, 0) / 10 * 10) / 10;
