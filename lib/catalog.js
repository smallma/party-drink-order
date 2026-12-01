import { ADDITIONAL_RECIPES, ADDITIONAL_INGREDIENTS } from './additions-oct24.js';
// 第一批材料與酒譜，來源：artisan_cocktail_bar_kds.html 的 DRINKS 與 public/tools/shopping-list.html 的用量
// abv：估算用酒精濃度，shortcut: 依常見標示估，買到實際的酒後照瓶身改
export const INGREDIENTS = [
  ...ADDITIONAL_INGREDIENTS,
  { _id: 'vodka', name: '水蜜桃伏特加', group: 'base', abv: 0.35 },
  { _id: 'umeshu', name: '黑標梅酒', group: 'base', abv: 0.12 },
  { _id: 'lychee', name: '荔枝酒', group: 'base', abv: 0.08 },
  { _id: 'gin', name: '琴酒', group: 'base', abv: 0.4 },
  { _id: 'rum', name: '百加得蘭姆酒', group: 'base', abv: 0.4 },
  { _id: 'muscat', name: '麝香葡萄沙瓦', group: 'can', abv: 0.04 },
  { _id: 'grape', name: '紫葡萄沙瓦', group: 'can', abv: 0.04 },
  { _id: 'soda', name: '氣泡水', group: 'mixer' },
  { _id: 'tonic', name: '通寧水', group: 'mixer' },
  { _id: 'cola', name: '可樂', group: 'mixer' },
  { _id: 'oolong', name: '烏龍茶', group: 'mixer' },
  { _id: 'hojicha', name: '焙茶', group: 'mixer' },
  { _id: 'jasmine', name: '茉莉綠茶', group: 'mixer' },
  { _id: 'lemon', name: '檸檬汁', group: 'fresh' },
  { _id: 'syrup', name: '果糖', group: 'mixer' },
  { _id: 'mint', name: '薄荷', group: 'fresh' },
  { _id: 'plum', name: '鹹話梅', group: 'fresh' },
  { _id: 'iceball', name: '大冰球', group: 'ice' },
  { _id: 'salt', name: '細海鹽', group: 'garnish' },
];

// items：role base＝基酒（第一個是主基酒）、acid＝檸檬汁、mixer＝其他液體；fill＝補滿液，客人可調 ±30 ml
// uses：不以 ml 計、但斷貨會讓酒款下架的材料
export const RECIPES = [
  {
    _id: 'peach_plum_fizz', name: '桃香梅影 Fizz', enName: 'Peach Plum Fizz', badge: '酸甜明亮 · 雙果交融',
    glass: 'tall', glassName: '高球杯', color: '#ff9d76', flavors: ['sweet', 'fizz'],
    items: [{ ing: 'vodka', ml: 30, role: 'base' }, { ing: 'umeshu', ml: 30, role: 'base' }, { ing: 'lemon', ml: 15, role: 'acid' }],
    fill: { ing: 'soda', ml: 110 }, garnish: '檸檬角',
    desc: '水蜜桃伏特加的清甜碰上黑標梅酒的酸韻，檸檬汁拉出酸度，氣泡推開雙重核果香。',
    steps: ['高球杯放滿冰塊冰杯', '依序倒入伏特加、梅酒、檸檬汁', '吧叉匙由底往上提拉兩下', '沿冰塊注入氣泡水至九分滿', '擠一顆檸檬角投入出杯'],
  },
  {
    _id: 'peach_muscat_spritz', name: '蜜桃白葡萄 Spritzer', enName: 'Peach Muscat Spritz', badge: '沙瓦升級 · 果汁感',
    glass: 'stem', glassName: '紅酒杯', color: '#f3d77a', flavors: ['sweet', 'fizz'],
    items: [{ ing: 'vodka', ml: 30, role: 'base' }, { ing: 'muscat', ml: 90, role: 'mixer' }],
    fill: { ing: 'soda', ml: 40 }, garnish: '檸檬角',
    desc: '麝香葡萄沙瓦的果汁感加上白桃伏特加，氣泡水收掉甜膩。',
    steps: ['杯中放八分滿大冰塊', '先倒伏特加', '慢慢倒入麝香葡萄沙瓦和氣泡水', '擠檸檬角滴幾滴後投入，輕提一次'],
  },
  {
    _id: 'peach_oolong_highball', name: '白桃烏龍茶割', enName: 'Peach Oolong Highball', badge: '茶單寧 · 回甘',
    glass: 'tall', glassName: '薄吹高球杯', color: '#c98a3d', flavors: ['tea', 'dry'],
    items: [{ ing: 'vodka', ml: 30, role: 'base' }, { ing: 'umeshu', ml: 20, role: 'base' }],
    fill: { ing: 'oolong', ml: 120 }, garnish: '—',
    desc: '居酒屋私房茶割，烏龍茶單寧收斂桃香甜感，尾韻有梅酒回甘。',
    steps: ['杯中放滿冰塊', '倒入伏特加和梅酒', '順時針輕攪 6 圈', '補滿烏龍茶'],
  },
  {
    _id: 'peach_lychee_punch', name: '蜜桃荔枝微醺 Punch', enName: 'Peach Lychee Punch', badge: '熱帶果香 · 薄荷',
    glass: 'tall', glassName: '柯林杯', color: '#ffc2d1', flavors: ['sweet', 'fizz'],
    items: [{ ing: 'vodka', ml: 30, role: 'base' }, { ing: 'lychee', ml: 20, role: 'base' }, { ing: 'lemon', ml: 10, role: 'acid' }],
    fill: { ing: 'soda', ml: 100 }, garnish: '薄荷葉 4–5 片（拍香）', uses: ['mint'],
    desc: '荔枝酒的花果香和白桃伏特加融在一起，薄荷和檸檬平衡甜度。',
    steps: ['薄荷葉拍出香氣放杯底', '加滿碎冰，倒入伏特加和荔枝酒', '補滿氣泡水、加檸檬汁，由下往上提攪'],
  },
  {
    _id: 'ume_hojicha_highball', name: '梅香焙茶 Highball', enName: 'Plum Hojicha Highball', badge: '焙火香 · 醇厚',
    glass: 'rocks', glassName: '老式杯', color: '#b5703a', flavors: ['tea'],
    items: [{ ing: 'umeshu', ml: 45, role: 'base' }],
    fill: { ing: 'hojicha', ml: 90 }, garnish: '—',
    desc: '大人系焙火茶香，茶的單寧和微苦收斂梅酒的甜，甘醇解膩。',
    steps: ['杯中裝滿冰塊', '倒入梅酒', '注入無糖焙茶（梅酒 1：茶 2），輕攪'],
  },
  {
    _id: 'lychee_jasmine_cooler', name: '翡翠荔枝茉莉', enName: 'Jade Lychee Jasmine', badge: '茉莉花香 · 輕飲',
    glass: 'stem', glassName: '高腳杯', color: '#e8efb0', flavors: ['tea', 'light'],
    items: [{ ing: 'lychee', ml: 45, role: 'base' }],
    fill: { ing: 'jasmine', ml: 100 }, garnish: '—',
    desc: '不加烈酒，茉莉綠茶的花香稀釋荔枝酒的甜，清爽解渴。',
    steps: ['滿杯冰塊', '先倒荔枝酒', '再加冷泡茉莉綠茶（荔枝酒 1：茶 2～2.5），輕攪兩圈'],
  },
  {
    _id: 'classic_umeshu_soda', name: '經典梅酒蘇打', enName: 'Classic Umeshu Soda', badge: '鹹甜生津 · 解膩',
    glass: 'tall', glassName: '高球杯', color: '#e2b35a', flavors: ['fizz', 'dry'],
    items: [{ ing: 'umeshu', ml: 50, role: 'base' }],
    fill: { ing: 'soda', ml: 100 }, garnish: '加分：鹹話梅 1 顆，或擠幾滴檸檬汁',
    desc: '清爽解膩首選。丟一顆鹹話梅或擠幾滴檸檬汁，酸鹹甜層次瞬間拉滿。',
    steps: ['杯中裝滿冰塊', '倒入梅酒', '注入強氣泡水（梅酒 1：氣泡水 1.5～2）', '加分：丟一顆鹹話梅，或擠幾滴檸檬汁'],
  },
  {
    _id: 'gin_ume_sour', name: '琴酒梅香 Sour', enName: 'Gin Umeshu Sour', badge: '杜松子草本 · 重酒感',
    glass: 'rocks', glassName: '岩石杯', color: '#f0c86a', flavors: ['strong'],
    items: [{ ing: 'umeshu', ml: 45, role: 'base' }, { ing: 'gin', ml: 20, role: 'base' }, { ing: 'lemon', ml: 15, role: 'acid' }],
    fill: { ing: 'soda', ml: 60 }, garnish: '—',
    desc: '想要更微醺時的首選，琴酒的草本冷冽撐起梅酒的厚度。',
    steps: ['雪克杯加冰，倒入梅酒、琴酒、檸檬汁', '用力搖 10 秒', '濾入裝大冰塊的岩石杯，加氣泡水輕拌'],
  },
  {
    _id: 'lychee_tonic', name: '荔枝粉紅通寧', enName: 'Lychee Tonic', badge: '微苦氣泡 · 餐前酒',
    glass: 'stem', glassName: '高腳杯', color: '#ffb3cb', flavors: ['fizz', 'light'],
    items: [{ ing: 'lychee', ml: 45, role: 'base' }],
    fill: { ing: 'tonic', ml: 120 }, garnish: '檸檬角',
    desc: '通寧水的微苦和氣泡馴服荔枝的甜，微苦微甘。',
    steps: ['杯中放冰塊，倒入荔枝酒', '沿杯壁慢慢倒滿通寧水', '擠入檸檬角，輕攪半圈'],
  },
  {
    _id: 'double_grape_punch', name: '紫葡萄梅酒特調', enName: 'Double Grape Umeshu Punch', badge: '桑格利亞風 · 濃果香',
    glass: 'stem', glassName: '鬱金香杯', color: '#9b3d74', flavors: ['sweet'],
    items: [{ ing: 'umeshu', ml: 40, role: 'base' }, { ing: 'lemon', ml: 10, role: 'acid' }, { ing: 'grape', ml: 120, role: 'mixer' }],
    fill: null, garnish: '—',
    desc: '紫葡萄沙瓦的深色果香遇上梅酒的酸度，像日系 Sangria。',
    steps: ['滿杯冰塊，倒入梅酒和檸檬汁', '倒入紫葡萄沙瓦', '上下緩慢提動兩次'],
  },
  {
    _id: 'lychee_mojito', name: '荔枝莫西多', enName: 'Lychee Mojito', badge: 'Summer Mojito · 薄荷檸檬',
    glass: 'tall', glassName: '', color: '#e3f3cf', flavors: ['fizz', 'sweet'],
    items: [{ ing: 'lychee', ml: 45, role: 'base' }, { ing: 'vodka', ml: 15, role: 'base' }],
    fill: { ing: 'soda', ml: 90 }, garnish: '檸檬角 2 塊 + 薄荷葉 5–6 片（杯底壓香）', uses: ['mint', 'lemon'],
    desc: '荔枝甜香配上薄荷和檸檬，水蜜桃伏特加代替白蘭姆，夏天感的莫西多。',
    steps: ['杯底放薄荷葉 5–6 片和檸檬角 2 塊，輕壓出香氣', '加滿碎冰', '倒入荔枝酒和水蜜桃伏特加', '補氣泡水，輕拌'],
  },
  {
    _id: 'lychee_muscat_spritz', name: '白葡萄荔枝 Spritz', enName: 'Lychee Muscat Spritz', badge: '雙白果香 · 果汁感爆棚',
    glass: 'stem', glassName: '大杯（整杯約 410 ml）', color: '#eef0b5', flavors: ['sweet', 'fizz', 'light'],
    items: [{ ing: 'lychee', ml: 30, role: 'base' }, { ing: 'muscat', ml: 350, role: 'mixer' }],
    fill: { ing: 'soda', ml: 30 }, garnish: '—',
    desc: '荔枝酒加一整罐麝香葡萄沙瓦，兩種白綠色系果香疊加，香氣奢華。',
    steps: ['大杯裝滿冰塊', '倒入荔枝酒', '倒入一整罐麝香葡萄沙瓦', '覺得太甜再加氣泡水，輕拌'],
  },
  {
    _id: 'peach_vodka_lime', name: '蜜桃伏特加萊姆', enName: 'Peach Vodka Lime', badge: '高酸收甜 · 半鹽口',
    glass: 'rocks', glassName: '古典杯', color: '#ffc9a8', flavors: ['strong', 'dry'], iceball: true,
    items: [{ ing: 'vodka', ml: 45, role: 'base' }, { ing: 'lemon', ml: 20, role: 'acid' }],
    fill: { ing: 'soda', ml: 20 }, garnish: '檸檬角 1–2 瓣 + 單邊半鹽口（選配）',
    desc: '拉高檸檬酸度收住桃香的甜，一點氣泡水和鹽口讓層次更乾淨。',
    steps: ['檸檬角抹杯口，單邊輕沾海鹽做半鹽口', '放入大冰塊，倒入水蜜桃伏特加', '擠入檸檬角汁液，果角投入杯中', '加檸檬原汁和少許氣泡水', '輕攪 5～8 圈出杯'],
  },
  {
    _id: 'tropical_punch', name: '熱帶島嶼水果 Punch', enName: 'Tropical Island Punch', badge: '派對微醺 · 雙重果香',
    glass: 'tall', glassName: '', color: '#f7d58a', flavors: ['sweet'],
    items: [{ ing: 'rum', ml: 30, role: 'base' }, { ing: 'vodka', ml: 15, role: 'base' }, { ing: 'muscat', ml: 100, role: 'mixer' }],
    fill: null, garnish: '檸檬角 1 瓣（擠汁）', uses: ['lemon'],
    desc: '蘭姆酒撐起酒精度和骨架，水蜜桃和麝香葡萄雙重果香，甜美順口。',
    steps: ['滿杯冰塊', '倒入蘭姆酒和水蜜桃伏特加', '倒入麝香葡萄沙瓦', '擠入檸檬角汁液，順時針攪一圈'],
  },
  {
    _id: 'rum_umeshu_oolong', name: '南洋梅香茶割', enName: 'Rum Umeshu Oolong', badge: '甘蔗木質香 · 茶割',
    glass: 'tall', glassName: '', color: '#c48a4a', flavors: ['tea'],
    items: [{ ing: 'rum', ml: 30, role: 'base' }, { ing: 'umeshu', ml: 20, role: 'base' }],
    fill: { ing: 'oolong', ml: 100 }, garnish: '—（烏龍茶可換無糖綠茶）',
    desc: '茶香收斂梅酒的甜，蘭姆酒的甘蔗香多一層溫潤的木質甘甜。',
    steps: ['杯中裝滿冰塊', '倒入蘭姆酒和梅酒', '加入無糖烏龍茶，輕攪'],
  },
  {
    _id: 'cuba_libre', name: '自由古巴', enName: 'Cuba Libre', badge: '經典 · 一定要加檸檬',
    glass: 'tall', glassName: '', color: '#6b3424', flavors: ['fizz'],
    items: [{ ing: 'rum', ml: 45, role: 'base' }],
    fill: { ing: 'cola', ml: 120 }, garnish: '檸檬角 1–2 瓣（擠汁投入）', uses: ['lemon'],
    desc: '不只是蘭姆可樂，新鮮檸檬汁平衡可樂的甜，帶出蘭姆酒的香草香。',
    steps: ['杯中裝滿冰塊', '倒入蘭姆酒', '擠入檸檬角汁液，果角投入', '倒入可樂，輕拌一下'],
  },
];

RECIPES.push(...ADDITIONAL_RECIPES);
// 酒感和濃度不手寫，依配方用量和材料 abv 估算（不算融冰）：未滿 5% 1 顆、8% 2 顆、11% 3 顆、14% 4 顆，以上 5 顆
const ABV = Object.fromEntries(INGREDIENTS.map(i => [i._id, i.abv || 0]));
for (const r of RECIPES) {
  const lines = [...r.items, ...(r.fill ? [r.fill] : [])];
  const pct = lines.reduce((s, l) => s + l.ml * ABV[l.ing], 0) / lines.reduce((s, l) => s + l.ml, 0) * 100;
  r.strength = [5, 8, 11, 14].filter(t => pct >= t).length + 1;
  r.abvNote = `約 ${Math.round(pct)}%（估）`;
}

export const SEED_PARTY = {
  slug: 'demo-night',
  name: '週末微醺俱樂部',
  date: '2026-10-24',
  recipes: RECIPES.map(r => r._id),
  featured: ['peach_plum_fizz', 'ume_hojicha_highball', 'lychee_tonic'],
  soldOut: [],
  settings: {},
};

// 取酒位數、每人未取上限、微醺提醒門檻（標準杯）、Top 3 改人氣排名的門檻（杯）
export const DEFAULT_SETTINGS = { slots: 5, maxPending: 2, drunkUnits: 4, top3Threshold: 10 };

// 材料、酒譜每次覆蓋成最新版；Party 只在不存在時建立，不動已經在跑的場次
export async function seed(db) {
  for (const [name, list] of [['ingredients', INGREDIENTS], ['recipes', RECIPES]]) {
    await db.collection(name).bulkWrite(list.map(doc => ({ replaceOne: { filter: { _id: doc._id }, replacement: doc, upsert: true } })));
  }
  const { slug, ...party } = SEED_PARTY;
  await db.collection('parties').updateOne({ _id: slug }, { $setOnInsert: { ...party, rev: 0, createdAt: new Date() } }, { upsert: true });
}
