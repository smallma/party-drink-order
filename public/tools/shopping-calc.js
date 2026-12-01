// 容量與換算都是估計值：瓶罐容量以常見規格計，檸檬 1 顆 ≈ 30 ml 汁或切 8 角
const ING = {
  cranberry: { name: '蔓越莓汁', group: 'mixer', unit: '瓶', base: 'ml', size: 1000, sizeNote: '1 L 瓶' },
  whisky: { name: '威士忌', group: 'base', unit: '瓶', base: 'ml', size: 700 },
  sencha: { name: '日式無糖綠茶（煎茶）', group: 'mixer', unit: '瓶', base: 'ml', size: 1000, sizeNote: '1 L 瓶' },
  vodka_plain: { name: '伏特加', group: 'base', unit: '瓶', base: 'ml', size: 700 },
  vodka:   { name: '水蜜桃風味伏特加', group: 'base', unit: '瓶', base: 'ml', size: 700 },
  umeshu:  { name: '梅乃宿 黑標梅酒', group: 'base', unit: '瓶', base: 'ml', size: 720 },
  lychee:  { name: '梅乃宿 荔枝酒', group: 'base', unit: '瓶', base: 'ml', size: 720 },
  gin:     { name: '琴酒', group: 'base', unit: '瓶', base: 'ml', size: 700 },
  rum:     { name: '百加得蘭姆酒', group: 'base', unit: '瓶', base: 'ml', size: 750 },
  muscat:  { name: 'Asahi 贅沢搾り 麝香葡萄沙瓦', group: 'can', unit: '罐', base: 'ml', size: 350 },
  grape:   { name: 'Asahi 贅沢搾り 紫葡萄沙瓦', group: 'can', unit: '罐', base: 'ml', size: 350 },
  soda:    { name: '無糖氣泡水', group: 'mixer', unit: '瓶', base: 'ml', size: 1000, sizeNote: '1 L 瓶' },
  tonic:   { name: '通寧水', group: 'mixer', unit: '罐', base: 'ml', size: 330 },
  cola:    { name: '可樂', group: 'mixer', unit: '瓶', base: 'ml', size: 1250, sizeNote: '1.25 L 瓶' },
  oolong:  { name: '無糖烏龍茶', group: 'mixer', unit: '瓶', base: 'ml', size: 1000, sizeNote: '1 L 瓶' },
  hojicha: { name: '無糖焙茶', group: 'mixer', unit: '瓶', base: 'ml', size: 1000, sizeNote: '1 L 瓶' },
  jasmine: { name: '無糖茉莉綠茶', group: 'mixer', unit: '瓶', base: 'ml', size: 1000, sizeNote: '1 L 瓶' },
  lemon:   { name: '檸檬', group: 'fresh', unit: '顆' },
  mint:    { name: '新鮮薄荷', group: 'fresh', unit: '盒', base: '片', size: 60, sizeNote: '1 盒約 60 片' },
  plum:    { name: '鹹話梅', group: 'fresh', unit: '包', base: '顆', size: 20, sizeNote: '1 包約 20 顆' },
  ice:     { name: '冰塊', group: 'ice', unit: '包', base: 'kg', size: 2, sizeNote: '1 包約 2 kg' },
  iceball: { name: '大冰球（或大塊老冰）', group: 'ice', unit: '顆', base: '顆', size: 1 },
  salt:    { name: '細海鹽（半鹽口）', group: 'garnish', unit: '包', base: 'g', size: 500, sizeNote: '1 包約 500 g' },
};
// use: 每杯用量；lemonJuice 單位 ml、lemonWedge 單位「角」，合併成檸檬顆數
const RECIPES = [
  { id: 'lychee_grape_sawa', name: '蜜戀紫葡萄荔枝沙瓦', noShot: true, use: { lychee: 20, grape: 180, lemonWedge: 1, ice: 0.18 } },
  { id: 'lychee_cranberry_cooler', name: '荔枝蔓越莓冰霜', use: { gin: 30, lychee: 30, cranberry: 60, lemonJuice: 10, ice: 0.18 } },
  { id: 'cranberry_green_tea_gin', name: '蔓越莓綠茶琴割', use: { gin: 40, sencha: 60, cranberry: 50, lemonWedge: 1, ice: 0.18 } },
  { id: 'smoky_salted_plum_highball', name: '煙燻鹹梅 Highball', use: { whisky: 45, oolong: 60, soda: 50, plum: 1, ice: 0.18 } },
  { id: 'pure_umeshu_hojicha', name: '極簡日式梅香茶割', use: { umeshu: 45, hojicha: 90, plum: 1, ice: 0.18 } },
  { id: 'kyoho_grape_sour', name: '巨峰紫沙瓦', use: { vodka_plain: 20, grape: 30, lemonJuice: 15, soda: 100, ice: 0.18 } },
  { id: 'grape_hojicha_sour', name: '紫葡萄焙茶沙瓦', use: { vodka_plain: 30, grape: 30, hojicha: 60, lemonJuice: 10, soda: 40, ice: 0.18 } },
  { id: 'lychee_sencha', name: '荔枝綠茶割（日式煎茶版）', use: { lychee: 30, sencha: 90, lemonWedge: 1, ice: 0.18 } },
  { id: 'peach_plum_fizz', name: '桃香梅影 Fizz', use: { vodka: 30, umeshu: 30, lemonJuice: 15, soda: 110, lemonWedge: 1, ice: 0.18 } },
  { id: 'peach_muscat_spritz', name: '蜜桃白葡萄 Spritzer', use: { vodka: 30, muscat: 90, soda: 40, lemonWedge: 1, ice: 0.18 } },
  { id: 'peach_oolong_highball', name: '白桃烏龍茶割', use: { vodka: 30, umeshu: 20, oolong: 120, ice: 0.18 } },
  { id: 'peach_lychee_punch', name: '蜜桃荔枝微醺 Punch', use: { vodka: 30, lychee: 20, lemonJuice: 10, soda: 100, mint: 5, ice: 0.2 } },
  { id: 'ume_hojicha_highball', name: '梅香焙茶 Highball', use: { umeshu: 45, hojicha: 90, ice: 0.18 } },
  { id: 'lychee_jasmine_cooler', name: '翡翠荔枝茉莉', use: { lychee: 45, jasmine: 100, ice: 0.18 } },
  { id: 'classic_umeshu_soda', name: '經典梅酒蘇打', use: { umeshu: 50, soda: 100, plum: 1, ice: 0.18 } },
  { id: 'gin_ume_sour', name: '琴酒梅香 Sour', use: { umeshu: 45, gin: 20, lemonJuice: 15, soda: 60, ice: 0.3 } },
  { id: 'lychee_tonic', name: '荔枝粉紅通寧', use: { lychee: 45, tonic: 120, lemonWedge: 1, ice: 0.18 } },
  { id: 'double_grape_punch', name: '紫葡萄梅酒特調', use: { umeshu: 40, lemonJuice: 10, grape: 120, ice: 0.18 } },
  { id: 'lychee_mojito', name: '荔枝莫西多', use: { lychee: 45, vodka: 15, lemonWedge: 2, mint: 6, soda: 90, ice: 0.2 } },
  { id: 'lychee_muscat_spritz', name: '白葡萄荔枝 Spritz', use: { lychee: 30, muscat: 350, soda: 30, ice: 0.2 } },
  { id: 'peach_vodka_lime', name: '蜜桃伏特加萊姆', use: { vodka: 45, lemonJuice: 20, soda: 20, lemonWedge: 2, iceball: 1, salt: 1 } },
  { id: 'tropical_punch', name: '熱帶島嶼水果 Punch', use: { rum: 30, vodka: 15, muscat: 100, lemonWedge: 1, ice: 0.18 } },
  { id: 'rum_umeshu_oolong', name: '南洋梅香茶割', use: { rum: 30, umeshu: 20, oolong: 100, ice: 0.18 } },
  { id: 'cuba_libre', name: '自由古巴', use: { rum: 45, cola: 120, lemonWedge: 2, ice: 0.18 } },
  { id: 'salted_plum_oolong_highball', name: '鹹梅烏龍茶割 Highball', use: { vodka_plain: 45, oolong: 100, soda: 45, plum: 1, lemonWedge: 1, ice: 0.18 } },
  { id: 'lychee_oolong_cooler', name: '荔枝烏龍茶割', use: { lychee: 30, oolong: 90, lemonWedge: 1, ice: 0.18 } },
  { id: 'lychee_gin_martini', name: '荔枝馬丁尼／荔枝琴蕾', use: { gin: 45, lychee: 20, lemonJuice: 15, ice: 0.18 } },
];
const SHOT_ML = 30;

function compute(s) {
  const sel = RECIPES.filter(r => s.selected[r.id]);
  const wSum = sel.reduce((a, r) => a + (s.weight[r.id] ?? 1), 0);
  const cups = {};
  sel.forEach(r => { cups[r.id] = wSum ? s.total * (s.weight[r.id] ?? 1) / wSum : 0; });
  const need = {}, used = {};
  sel.forEach(r => Object.entries(r.use).forEach(([k, v]) => {
    need[k] = (need[k] || 0) + cups[r.id] * v;
    (used[k === 'lemonJuice' || k === 'lemonWedge' ? 'lemon' : k] ||= new Set()).add(r.name);
  }));
  // 只計允許加 Shot 的酒款；不加烈酒款不預留伏特加。
  const shotCups = sel.reduce((n, r) => n + (r.noShot ? 0 : cups[r.id]), 0) * s.shot;
  const shotMl = shotCups * SHOT_ML;
  if (shotMl) { need.vodka = (need.vodka || 0) + shotMl; (used.vodka ||= new Set()).add('加濃 +Shot'); }
  const k = 1 + s.buffer;
  const rows = [];
  for (const [key, ing] of Object.entries(ING)) {
    if (key === 'lemon') {
      const juice = (need.lemonJuice || 0) * k, wedge = (need.lemonWedge || 0) * k;
      if (!juice && !wedge) continue;
      rows.push({ key, ...ing, buy: Math.ceil(juice / 30 + wedge / 8), used: [...used.lemon],
        detail: `擠汁 ${fmt(juice)} ml + 切角 ${fmt(wedge)} 個 · 以 1 顆 ≈ 30 ml 汁、切 8 角估` });
      continue;
    }
    if (!need[key]) continue;
    const amt = need[key] * k;
    const per = ing.sizeNote ? `以${ing.sizeNote}估` : ing.base === 'ml' ? `以 ${ing.size} ml/${ing.unit}計` : '';
    const extra = key === 'vodka' && shotMl ? `，含加濃 +Shot 約 ${fmt(shotCups)} 份` : '';
    rows.push({ key, ...ing, amt, buy: Math.ceil(amt / ing.size), used: [...used[key]],
      detail: [`需 ${fmt(amt, ing.base === 'kg' ? 1 : 0)} ${ing.base}${extra}`, per].filter(Boolean).join(' · ') });
  }
  return { cups, rows, drinks: sel.length };
}
function fmt(n, d = 0) { return Number(n.toFixed(d)).toLocaleString('zh-TW'); }

const GROUPS = { can: '罐裝沙瓦', mixer: '調和飲料', fresh: '新鮮材料', ice: '冰塊', garnish: '裝飾（可省略）', base: '家裡的基酒：確認瓶數夠' };
function listText(state) {
  const last = compute(state);
  const head = `派對備料清單｜${last.drinks} 款酒・約 ${state.total} 杯・含 ${Math.round(state.buffer * 100)}% 緩衝`;
  const parts = [head, '煙燻鹹梅 Highball 需備威士忌，氣泡水按 50 ml 上限估算，烏龍可用大禹嶺高山烏龍或白毫烏龍；極簡日式梅香茶割不含氣泡水。兩款各需甘甜紹興梅 / 鹹話梅 1 顆。', '巨峰紫沙瓦氣泡水按 100 ml 上限估算；紫葡萄焙茶沙瓦按焙茶版計算，薄荷或檸檬角裝飾另備。', '新酒依標準版估算：鹹梅烏龍茶取 100 ml 上限；可選梅酒、烈酒與費士補滿氣泡水另備。冰塊為採買估計。'];
  parts.push('荔枝蔓越莓冰霜按琴酒 30 ml 標準版估算，微醺版琴酒為 15 ml；蔓越莓綠茶琴割按日式無糖綠茶版計算，可改用等量高山烏龍。');
  parts.push('蜜戀紫葡萄荔枝沙瓦按上限估算：荔枝酒 20 ml、紫葡萄沙瓦 180 ml、檸檬角 1 角；不加烈酒，也不計加濃 Shot。');
  for (const [g, title] of Object.entries(GROUPS)) {
    const rows = last.rows.filter(r => r.group === g);
    if (!rows.length) continue;
    parts.push(`\n【${title}】`);
    rows.forEach(r => parts.push(`${g === 'base' ? '・' : state.bought[r.key] ? '☑' : '☐'} ${r.name} ${g === 'base' ? '需 ' : ''}${r.buy} ${r.unit}`));
  }
  return parts.join('\n');
}

export { ING, RECIPES, compute, fmt, GROUPS, listText };
