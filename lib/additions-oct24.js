// 2026-10-24 使用者提供的酒譜；鹹梅茶割已確認預設伏特加 45 ml。
export const ADDITIONAL_INGREDIENTS = [{ _id: 'cranberry', name: '蔓越莓汁', group: 'mixer' }, { _id: 'vodka_plain', name: '伏特加', group: 'base', abv: 0.4 }, { _id: 'sencha', name: '日式無糖綠茶（煎茶）', group: 'mixer' },
  { _id: 'whisky', name: '威士忌', group: 'base', abv: 0.4 }]; // 威士忌酒精濃度暫以 40% 估算，依實際瓶身為準。
export const ADDITIONAL_RECIPES = [
  {
    _id: 'salted_plum_oolong_highball', name: '鹹梅烏龍茶割 Highball', enName: 'Salted Plum Oolong Highball',
    badge: '鹹梅茶香 · 不加糖漿', glass: 'tall', glassName: '', color: '#b78342', flavors: ['tea', 'dry'], noSyrup: true,
    items: [{ ing: 'vodka_plain', ml: 45, role: 'base' }, { ing: 'oolong', ml: 90, amountText: '90～100 ml', label: '大禹嶺高山烏龍茶', role: 'mixer' }, { ing: 'soda', ml: 45, role: 'mixer' }],
    fill: null, uses: ['plum', 'lemon'], garnish: '鹹話梅（甘甜紹興梅）1 顆、新鮮檸檬角 1 角',
    desc: '無糖高山烏龍茶為主體，鹹話梅的微鹹甘甜引出酒香，檸檬角提亮；完全不加糖漿。預設伏特加 45 ml，酒感重時為 60 ml。',
    recipeNotes: '基酒原案可用威士忌、伏特加或蘭姆酒；本場預設伏特加。梅酒 15 ml 為可選風味點綴，不加時不額外補梅酒。',
    extras: [{ id: 'umeshu15', label: '梅酒點綴 15 ml', items: [{ ing: 'umeshu', ml: 15, role: 'base' }] }],
    steps: ['杯中裝滿冰塊', '加入基酒 45 ml（酒味想更濃可加到 60 ml）', '大禹嶺高山烏龍茶 90～100 ml、無糖氣泡水／蘇打水 45 ml', '放鹹話梅（甘甜紹興梅）1 顆、新鮮檸檬角 1 角', '梅酒 15 ml 為可選；完全不加糖漿'],
  },
  {
    _id: 'lychee_oolong_cooler', name: '荔枝烏龍茶割', enName: 'Lychee Oolong Cooler',
    badge: '烏龍茶韻 · 解膩耐喝', glass: 'tall', glassName: '', color: '#c8a765', flavors: ['tea', 'light'],
    items: [{ ing: 'lychee', ml: 30, role: 'base' }, { ing: 'oolong', ml: 90, label: '大禹嶺高山烏龍', role: 'mixer' }],
    fill: null, uses: ['lemon'], garnish: '新鮮檸檬角 1 角（擠汁後丟入杯中）',
    desc: '大禹嶺高山烏龍配荔枝酒，微焙茶韻收斂甜膩感。荔枝酒 30 ml、烏龍茶 90 ml，滿杯冰塊。',
    recipeNotes: '可選琴酒或伏特加 15～20 ml，想要酒感重一點時加入。',
    extras: ['gin', 'vodka_plain'].flatMap(ing => [15, 20].map(ml => ({ id: `${ing}${ml}`, label: `${ing === 'gin' ? '琴酒' : '伏特加'} ${ml} ml`, items: [{ ing, ml, role: 'base' }] }))),
    steps: ['杯中裝滿冰塊', '倒入荔枝酒 30 ml、烏龍茶 90 ml（若有烈酒也加入）', '擠入新鮮檸檬角 1 角，果角丟入杯中', '輕輕攪勻即可'],
  },
  {
    _id: 'lychee_gin_martini', name: '荔枝馬丁尼／荔枝琴蕾', enName: 'Lychee Gin Martini',
    badge: '杜松子果花香 · 搖盪純酒液', glass: 'stem', glassName: '', color: '#ede7c3', flavors: ['strong'],
    items: [{ ing: 'gin', ml: 45, role: 'base' }, { ing: 'lychee', ml: 20, role: 'base' }, { ing: 'lemon', ml: 15, role: 'acid' }],
    fill: null, garnish: '—', servingIce: '搖盪後濾出純酒液',
    desc: '琴酒 45 ml、荔枝酒 20 ml、新鮮檸檬汁 15 ml。琴酒的杜松子香與荔枝果花香相搭，檸檬汁串起香氣。',
    recipeNotes: '長飲版為「荔枝琴費士（Lychee Gin Fizz）」：滿杯冰塊與無糖氣泡水補滿；原文未指定氣泡水 ml。',
    extras: [{ id: 'fizz', label: '長飲：荔枝琴費士（滿杯冰塊、氣泡水補滿）', ice: '滿杯冰塊', items: [{ ing: 'soda', ml: 0, amountText: '補滿', role: 'mixer' }] }],
    steps: ['加冰塊用力搖勻（Shake）', '濾出純酒液飲用', '若選長飲版：加入滿杯冰塊與無糖氣泡水補滿'],
  },
  {
    _id: 'lychee_sencha', name: '荔枝綠茶割（日式煎茶版）', enName: 'Lychee Sencha Highball',
    badge: '清爽鮮脆 · 微苦回甘', glass: 'tall', glassName: '高球杯 / 玻璃杯', color: '#b8c26a', flavors: ['tea', 'light'],
    items: [{ ing: 'lychee', ml: 30, role: 'base' }, { ing: 'sencha', ml: 90, role: 'mixer' }],
    fill: null, uses: ['lemon'], garnish: '新鮮檸檬角 1 角（擠汁後丟入杯中）', servingIce: '正常冰（滿杯冰塊）',
    desc: '清爽鮮脆、微苦回甘，日式綠茶的煎茶清香包覆荔枝的甜膩感。荔枝酒 30 ml、日式無糖綠茶 90 ml。',
    recipeNotes: '想讓酒味更明顯，可額外加琴酒 15 ml。',
    extras: [{ id: 'gin15', label: '加強酒感：琴酒 15 ml', items: [{ ing: 'gin', ml: 15, role: 'base' }] }],
    steps: ['高球杯 / 玻璃杯裝滿冰塊', '加入荔枝酒 30 ml、日式無糖綠茶 90 ml', '新鮮檸檬角 1 角，擠汁後丟入杯中', '若選加強酒感，額外補琴酒 15 ml'],
  },
  {
    _id: 'kyoho_grape_sour', name: '巨峰紫沙瓦', enName: 'Kyoho Grape Sour',
    badge: '濃郁果香 · 清爽氣泡', glass: 'tall', glassName: '', color: '#8e569f', flavors: ['fizz', 'fresh'],
    items: [{ ing: 'vodka_plain', ml: 20, role: 'base' }, { ing: 'grape', ml: 30, role: 'mixer' },
      { ing: 'lemon', ml: 15, label: '新鮮檸檬汁', role: 'acid' },
      { ing: 'soda', ml: 90, amountText: '補滿（約 90～100 ml）', label: '無糖氣泡水', role: 'mixer' }],
    fill: null, garnish: '—', servingIce: '滿杯冰塊',
    desc: '紫葡萄沙瓦 30 ml、伏特加 20 ml、新鮮檸檬汁 15 ml，無糖氣泡水補滿（約 90～100 ml）。果香濃郁，帶有微微和風感。',
    recipeNotes: '新鮮檸檬汁一定要加，用酸度平衡甜味。氣泡水依杯量補滿，約 90～100 ml。',
    steps: ['杯中加滿冰塊', '加入紫葡萄沙瓦 30 ml、伏特加 20 ml、新鮮檸檬汁 15 ml', '無糖氣泡水補滿（約 90～100 ml）', '攪拌均勻'],
  },
  {
    _id: 'grape_hojicha_sour', name: '紫葡萄焙茶沙瓦', enName: 'Grape & Roasted Green Tea Sour',
    badge: '日式大人味 · 木質炭焙香', glass: 'tall', glassName: '', color: '#99657f', flavors: ['tea', 'fizz'],
    items: [{ ing: 'vodka_plain', ml: 30, role: 'base' }, { ing: 'grape', ml: 30, role: 'mixer' },
      { ing: 'hojicha', ml: 60, label: '日式無糖焙茶', role: 'mixer' }, { ing: 'lemon', ml: 10, label: '新鮮檸檬汁', role: 'acid' },
      { ing: 'soda', ml: 40, label: '無糖氣泡水', role: 'mixer' }],
    fill: null, garnish: '薄荷或檸檬角', servingIce: '滿杯冰塊',
    desc: '日式茶割結合沙瓦，焙茶或重焙烏龍的木質炭焙香中和葡萄的甜膩，帶出沈穩的大人感。',
    recipeNotes: '預設日式無糖焙茶 60 ml；原文也可用深蒸烏龍。葡萄依材料表使用紫葡萄沙瓦 30 ml。裝飾選薄荷或檸檬角。',
    steps: ['杯中加滿冰塊，倒入伏特加 30 ml、紫葡萄沙瓦 30 ml 與新鮮檸檬汁 10 ml', '倒入日式無糖焙茶 60 ml，攪拌均勻', '最後輕輕補上無糖氣泡水 40 ml，提亮氣泡感', '插上一片薄荷或檸檬角'],
  },
  {
    _id: 'smoky_salted_plum_highball', name: '煙燻鹹梅 Highball', enName: 'Smoky Salted Plum Highball',
    badge: '男子漢系 · 煙燻酸鹹', glass: 'tall', glassName: '', color: '#ae783c', flavors: ['tea', 'fizz', 'strong'],
    items: [{ ing: 'whisky', ml: 45, role: 'base' },
      { ing: 'oolong', ml: 60, label: '大禹嶺高山烏龍 / 白毫烏龍', role: 'mixer' },
      { ing: 'soda', ml: 40, amountText: '補滿（約 40～50 ml）', label: '無糖氣泡水', role: 'mixer' }],
    fill: null, uses: ['plum'], garnish: '甘甜紹興梅 1 顆（用吧叉輕壓破皮，放杯底）', servingIce: '滿杯冰塊',
    desc: '鹹甜交織，麥芽香與泥煤／木質調；話梅的鹹甘帶出威士忌的橡木香，厚實不膩。',
    recipeNotes: '需備威士忌；煙燻風味依所用威士忌而定。烏龍茶可用大禹嶺高山烏龍或白毫烏龍 60 ml。氣泡水補滿，約 40～50 ml。',
    steps: ['杯底放入甘甜紹興梅 1 顆，用吧叉輕壓破皮', '倒入威士忌 45 ml，浸泡 30 秒萃取甘味', '加入滿杯冰塊，倒入大禹嶺高山烏龍 / 白毫烏龍 60 ml', '最後輕輕注入無糖氣泡水補滿（約 40～50 ml）', '提攪一下即可飲用'],
  },
  {
    _id: 'pure_umeshu_hojicha', name: '極簡日式梅香茶割', enName: 'Umeshu Hojicha',
    badge: '男子漢系 · 零氣泡茶割', glass: 'tall', glassName: '', color: '#9d713f', flavors: ['tea'],
    items: [{ ing: 'umeshu', ml: 45, label: '梅酒', role: 'base' }, { ing: 'hojicha', ml: 90, label: '無糖焙茶', role: 'mixer' }],
    fill: null, uses: ['plum'], garnish: '甘甜紹興梅 / 鹹話梅 1 顆（用手或匙背稍微壓裂）', servingIce: '正常冰',
    desc: '無氣泡的日式傳統茶割，茶香與梅子核仁香氣醇厚回甘。梅酒 45 ml、無糖焙茶 90 ml，比例 1 : 2。',
    recipeNotes: '零氣泡，不加氣泡水。甘甜紹興梅 / 鹹話梅 1 顆，正常冰。',
    steps: ['甘甜紹興梅 / 鹹話梅 1 顆，用手或匙背稍微壓裂', '梅酒 45 ml、無糖焙茶 90 ml，比例 1 : 2', '正常冰，不加氣泡水'],
  },
  {
    _id: 'lychee_cranberry_cooler', name: '荔枝蔓越莓冰霜', enName: 'Lychee & Cranberry Cooler',
    badge: '酸甜莓果 · 搖盪果香', glass: 'tall', glassName: '', color: '#cd4268', flavors: ['fresh', 'sweet'],
    items: [{ ing: 'gin', ml: 30, role: 'base' }, { ing: 'lychee', ml: 30, role: 'base' },
      { ing: 'cranberry', ml: 60, role: 'mixer' }, { ing: 'lemon', ml: 10, label: '新鮮檸檬汁', role: 'acid' }],
    lightBaseMl: { gin: 15, lychee: 30 },
    fill: null, garnish: '—', servingIce: '滿杯冰塊',
    desc: '蔓越莓的酸澀平衡荔枝酒的甜，帶出類似紅石榴或熱帶莓果的香氣。琴酒 30 ml、荔枝酒 30 ml、蔓越莓汁 60 ml、新鮮檸檬汁 10 ml。',
    recipeNotes: '選「酒感輕」時，琴酒降至 15 ml，荔枝酒維持 30 ml。搖盪後可連同冰塊，或濾出純酒液倒入杯中。',
    steps: ['雪克杯（或保溫杯）加入滿杯冰塊與所有材料', '用力搖盪 10～15 秒', '連同冰塊或濾出純酒液倒入杯中飲用'],
  },
  {
    _id: 'cranberry_green_tea_gin', name: '蔓越莓綠茶琴割', enName: 'Cranberry Green Tea Gin',
    badge: '清爽茶酒風 · 草本果茶', glass: 'tall', glassName: '', color: '#b64b62', flavors: ['tea', 'fresh'],
    items: [{ ing: 'gin', ml: 40, role: 'base' }, { ing: 'sencha', ml: 60, label: '日式無糖綠茶', role: 'mixer' },
      { ing: 'cranberry', ml: 50, role: 'mixer' }],
    fill: null, uses: ['lemon'], garnish: '新鮮檸檬角 1 角（擠汁後丟入杯中）', servingIce: '滿杯冰塊',
    desc: '手搖飲般的果茶風味，帶有琴酒的草本酒感。琴酒 40 ml、日式無糖綠茶 60 ml、蔓越莓汁 50 ml。',
    recipeNotes: '預設日式無糖綠茶 60 ml；原文也可用高山烏龍 60 ml。新鮮檸檬角 1 角，擠汁後丟入杯中。',
    steps: ['杯中裝滿冰塊，倒入琴酒 40 ml 與蔓越莓汁 50 ml', '加入日式無糖綠茶（或高山烏龍）60 ml，擠入新鮮檸檬角 1 角的汁，再將檸檬角丟入杯中', '輕輕攪拌兩下，喝起來有茶香的回甘與蔓越莓的微酸，完全不死甜'],
  },
  {
    _id: 'lychee_grape_sawa', name: '蜜戀紫葡萄荔枝沙瓦', enName: 'Lychee Grape Sawa',
    badge: '荔枝花香 · 不加烈酒', glass: 'tall', glassName: '', color: '#a868b7', flavors: ['sweet', 'fizz'],
    noShot: true, fixedStrength: true,
    items: [{ ing: 'lychee', ml: 20, amountText: '15～20 ml', role: 'base' },
      { ing: 'grape', ml: 180, amountText: '補到九分滿（約 150～180 ml）', label: '紫葡萄罐裝沙瓦', role: 'mixer' }],
    fill: null, uses: ['lemon'], garnish: '新鮮檸檬角 1 角（輕輕擠幾滴汁）', servingIce: '加滿整杯冰塊',
    desc: '完全不加烈酒，不放琴酒。荔枝酒的甜香搭配紫葡萄沙瓦的氣泡感，檸檬角輕輕提亮，甜美好入口。',
    recipeNotes: '荔枝酒只放 15～20 ml，紫葡萄罐裝沙瓦補到九分滿，約 150～180 ml。本款不加 Shot，酒感依此配方調製；仍含荔枝酒與沙瓦的酒精。',
    steps: ['冰塊加滿整杯', '加入荔枝酒 15～20 ml', '新鮮檸檬角 1 角，輕輕擠幾滴汁提亮', '紫葡萄罐裝沙瓦直接補到九分滿（約 150～180 ml）'],
  },
];

export async function syncAdditions(db, catalog) {
  await db.collection('ingredients').bulkWrite(ADDITIONAL_INGREDIENTS.map(i => ({ updateOne: { filter: { _id: i._id }, update: { $setOnInsert: i }, upsert: true } })));
  const ids = ADDITIONAL_RECIPES.map(r => r._id);
  await db.collection('recipes').bulkWrite(catalog.filter(r => ids.includes(r._id)).map(r => ({ updateOne: { filter: { _id: r._id }, update: { $setOnInsert: r }, upsert: true } })));
  // 使用者補齊做法：只更新這款的步驟一次，不覆蓋配方或重新勾選酒單。
  const tea = catalog.find(r => r._id === 'cranberry_green_tea_gin');
  const stepsUpdate = await db.collection('recipes').updateOne(
    { _id: tea._id, recipeUpdates: { $ne: '2026-10-25-cranberry-steps' } },
    { $set: { steps: tea.steps }, $addToSet: { recipeUpdates: '2026-10-25-cranberry-steps' } },
  );
  if (stepsUpdate.modifiedCount) await db.collection('parties').updateMany({ recipes: tea._id }, { $inc: { rev: 1 } });
  // 各批次只加入一次；不重選先前取消的酒，斷貨由供應過濾處理。
  for (const [marker, batchIds] of [
    ['2026-10-24', ['salted_plum_oolong_highball', 'lychee_oolong_cooler', 'lychee_gin_martini']],
    ['2026-10-24-sencha', ['lychee_sencha']],
    ['2026-10-24-grape', ['kyoho_grape_sour', 'grape_hojicha_sour']],
    ['2026-10-25-plum', ['smoky_salted_plum_highball', 'pure_umeshu_hojicha']],
    ['2026-10-25-cranberry', ['lychee_cranberry_cooler', 'cranberry_green_tea_gin']],
    ['2026-10-25-lychee-grape', ['lychee_grape_sawa']],
  ]) {
    while (true) {
      const party = await db.collection('parties').findOne({ _id: 'demo-night' });
      if (!party || party.catalogUpdates?.includes(marker)) break;
      const version = party.shoppingVersion || 0;
      const result = await db.collection('parties').updateOne({ _id: party._id, catalogUpdates: { $ne: marker },
        ...(version ? { shoppingVersion: version } : { $or: [{ shoppingVersion: 0 }, { shoppingVersion: { $exists: false } }] }),
      }, { $addToSet: { recipes: { $each: batchIds }, catalogUpdates: marker }, $inc: { shoppingVersion: 1, rev: 1 } });
      if (result.matchedCount) break;
    }
  }
}
