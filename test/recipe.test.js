import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeOptions, adjust } from '../lib/recipe.js';
import { RECIPES } from '../lib/catalog.js';

const R = Object.fromEntries(RECIPES.map(r => [r._id, r]));
const ml = (res, ing) => res.lines.find(l => l.ing === ing)?.ml;

test('標準選項維持原配方', () => {
  const r = adjust(R.peach_plum_fizz, normalizeOptions(R.peach_plum_fizz, {}));
  assert.deepEqual([ml(r, 'vodka'), ml(r, 'umeshu'), ml(r, 'lemon'), ml(r, 'soda')], [30, 30, 15, 110]);
  assert.equal(r.ice, '正常冰');
});

test('酒感輕：基酒 ×0.7，檸檬汁不動', () => {
  const r = adjust(R.peach_plum_fizz, normalizeOptions(R.peach_plum_fizz, { strength: 'light' }));
  assert.deepEqual([ml(r, 'vodka'), ml(r, 'umeshu'), ml(r, 'lemon')], [21, 21, 15]);
});

test('酒感重 + Shot：主基酒 +15、伏特加再 +30', () => {
  const r = adjust(R.gin_ume_sour, normalizeOptions(R.gin_ume_sour, { strength: 'strong', shot: true }));
  assert.deepEqual([ml(r, 'umeshu'), ml(r, 'gin'), ml(r, 'vodka')], [60, 20, 30]);
  const p = adjust(R.peach_plum_fizz, normalizeOptions(R.peach_plum_fizz, { strength: 'strong', shot: true }));
  assert.equal(ml(p, 'vodka'), 75);
});

test('甜度與補滿液', () => {
  const r = adjust(R.lychee_tonic, normalizeOptions(R.lychee_tonic, { sweet: 'less', fill: 'less' }));
  assert.deepEqual([ml(r, 'lemon'), ml(r, 'tonic')], [5, 90]);
  const m = adjust(R.lychee_tonic, normalizeOptions(R.lychee_tonic, { sweet: 'more', fill: 'more' }));
  assert.deepEqual([ml(m, 'syrup'), ml(m, 'tonic')], [10, 150]);
});

test('冰球款與沒有補滿液的酒款', () => {
  assert.throws(() => normalizeOptions(R.peach_vodka_lime, { ice: 'less' }));
  assert.equal(adjust(R.peach_vodka_lime, normalizeOptions(R.peach_vodka_lime, {})).ice, '大冰球');
  const g = normalizeOptions(R.double_grape_punch, { fill: 'more' });
  assert.equal(g.fill, 'std');
  assert.equal(adjust(R.double_grape_punch, g).lines.some(l => l.role === 'fill'), false);
});

test('不合法的選項會被擋', () => {
  assert.throws(() => normalizeOptions(R.lychee_tonic, { strength: 'x' }));
  assert.equal(normalizeOptions(R.lychee_tonic, { note: 'a'.repeat(200) }).note.length, 100);
});

test('標準杯換算：30 ml 35% 伏特加 + 30 ml 12% 梅酒 ≈ 1.1 杯', async () => {
  const { units } = await import('../lib/recipe.js');
  assert.equal(units([{ ing: 'vodka', ml: 30 }, { ing: 'umeshu', ml: 30 }, { ing: 'soda', ml: 110 }], { vodka: 0.35, umeshu: 0.12 }), 1.1);
});

test('清單版用量：新增 3 款、改 4 款', () => {
  const std = id => Object.fromEntries(adjust(R[id], normalizeOptions(R[id], {})).lines.map(l => [l.ing, l.ml]));
  assert.deepEqual(std('gin_ume_sour'), { umeshu: 45, gin: 20, lemon: 15, soda: 60 });
  assert.deepEqual(std('lychee_jasmine_cooler'), { lychee: 45, jasmine: 100 });
  assert.deepEqual(std('ume_hojicha_highball'), { umeshu: 45, hojicha: 90 });
  assert.equal(std('double_grape_punch').grape, 120);
  assert.deepEqual(std('lychee_mojito'), { lychee: 45, vodka: 15, soda: 90 });
  assert.deepEqual(std('lychee_muscat_spritz'), { lychee: 30, muscat: 350, soda: 30 });
  assert.deepEqual(std('peach_vodka_lime'), { vodka: 45, lemon: 20, soda: 20 });
  // 莫西多的伏特加不是主基酒，酒感重加在荔枝酒上
  const strong = adjust(R.lychee_mojito, normalizeOptions(R.lychee_mojito, { strength: 'strong' })).lines;
  assert.equal(strong.find(l => l.ing === 'lychee').ml, 60);
});

test('蘭姆酒 3 款', () => {
  const std = id => Object.fromEntries(adjust(R[id], normalizeOptions(R[id], {})).lines.map(l => [l.ing, l.ml]));
  assert.deepEqual(std('tropical_punch'), { rum: 30, vodka: 15, muscat: 100 });
  assert.deepEqual(std('rum_umeshu_oolong'), { rum: 30, umeshu: 20, oolong: 100 });
  assert.deepEqual(std('cuba_libre'), { rum: 45, cola: 120 });
  assert.equal(RECIPES.length, 27);
});
