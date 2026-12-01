import { ObjectId } from 'mongodb';
import { getDb } from './db.js';
import { normalizeOptions, adjust, optionsKey, units } from './recipe.js';
import { DEFAULT_SETTINGS } from './catalog.js';
import { ensureSession, resetSession, sessionInfo } from './sessions.js';
import { summarizeHistory } from './bar-history.js';
import { shoppingView, validateShopping } from './shopping.js';

const ACTIVE = ['queued', 'making', 'ready'];
const MIN_PER_CUP = 2; // shortcut: 排隊時間用固定每杯 2 分鐘估，之後可改用實際出杯速度

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = (status, message) => { throw new HttpError(status, message); };

function oid(s) {
  if (typeof s !== 'string' || !ObjectId.isValid(s)) fail(400, 'id 格式不對');
  return new ObjectId(s);
}

async function loadParty(db, slug) {
  let party = typeof slug === 'string' && await db.collection('parties').findOne({ _id: slug });
  if (!party) fail(404, '找不到這場 Party');
  party = await ensureSession(db, party);
  party.settings = { ...DEFAULT_SETTINGS, ...party.settings };
  return party;
}

const bump = (db, slug) => db.collection('parties').updateOne({ _id: slug }, { $inc: { rev: 1 } });

// 用到斷貨材料的酒款不上酒單
const ingsOf = r => [...r.items.map(i => i.ing), ...(r.fill ? [r.fill.ing] : []), ...(r.uses || [])];

async function shoppingData(db, party) {
  const recipes = await db.collection('recipes').find().toArray();
  const view = shoppingView(party, recipes.map(r => r._id));
  for (const r of recipes) if (ingsOf(r).some(id => party.soldOut.includes(id))) view.state.selected[r._id] = false;
  return { ...view, soldOut: party.soldOut, ingredients: await ingredientNames(db),
    recipes: recipes.map(r => ({ id: r._id, name: r.name, ingredients: ingsOf(r) })) };
}

async function menu(db, party) {
  const recipes = await db.collection('recipes').find({ _id: { $in: party.recipes } }).toArray();
  const order = new Map(party.recipes.map((id, i) => [id, i]));
  return recipes
    .filter(r => !ingsOf(r).some(i => party.soldOut.includes(i)))
    .sort((a, b) => order.get(a._id) - order.get(b._id));
}

async function ingredientNames(db, field = 'name') {
  const list = await db.collection('ingredients').find().toArray();
  return Object.fromEntries(list.map(i => [i._id, i[field]]));
}

// 酒單上每款的平均星數、評價數、有文字的短評（新到舊）
async function ratingStats(db, ids) {
  const list = await db.collection('ratings').find({ recipe: { $in: ids } }).sort({ updatedAt: -1 }).toArray();
  const out = {};
  for (const r of list) {
    const s = out[r.recipe] ||= { sum: 0, count: 0, reviews: [] };
    s.sum += r.stars; s.count++;
    if (r.text && s.reviews.length < 50) s.reviews.push({ name: r.guestName, stars: r.stars, text: r.text });
  }
  return Object.fromEntries(Object.entries(out).map(([id, s]) => [id, { avg: Math.round(s.sum / s.count * 10) / 10, count: s.count, reviews: s.reviews }]));
}

// 全場滿門檻杯數前用後台勾的主打，之後改成點單數排名
async function top3(db, party, menuIds) {
  const counts = await db.collection('orders').aggregate([
    { $match: { party: party._id, status: { $ne: 'cancelled' }, createdAt: { $gte: party.sessionStartedAt } } },
    { $group: { _id: '$recipe', n: { $sum: 1 } } },
  ]).toArray();
  const total = counts.reduce((s, c) => s + c.n, 0);
  if (total < party.settings.top3Threshold) {
    return { mode: 'featured', total, threshold: party.settings.top3Threshold, ids: party.featured.filter(id => menuIds.includes(id)) };
  }
  const ids = counts.filter(c => menuIds.includes(c._id)).sort((a, b) => b.n - a.n).slice(0, 3).map(c => c._id);
  return { mode: 'popular', total, threshold: party.settings.top3Threshold, ids };
}

// 後台：有設 ADMIN_KEY 就要帶 x-admin-key，沒設（本機開發）就不擋
function requireAdmin(request) {
  const key = process.env.ADMIN_KEY;
  if (key && request.headers.get('x-admin-key') !== key) fail(401, '後台密碼不對');
}

const SLUG_RE = /^[a-z0-9][a-z0-9-]{2,39}$/;
const SETTING_RANGE = { slots: [1, 20], maxPending: [1, 10], drunkUnits: [1, 20], top3Threshold: [0, 500] };

const publicOrder = o => ({
  id: String(o._id), party: o.party, recipe: o.recipe, recipeName: o.recipeName, guestName: o.guestName,
  options: o.options, lines: o.lines, ice: o.ice, status: o.status, slot: o.slot ?? null, nth: o.nth,
  flag: !!o.flag, createdAt: o.createdAt, readyAt: o.readyAt ?? null, pickedAt: o.pickedAt ?? null,
  archivedAt: o.archivedAt ?? null, previousStatus: o.previousStatus ?? null,
});

const routes = {
  'GET shopping': async db => ({ parties: (await db.collection('parties').find({}, { projection: { name: 1, date: 1 } }).sort({ date: -1 }).toArray()).map(p => ({ slug: p._id, name: p.name })) }),

  'GET party/:slug/shopping': async (db, { slug }) => {
    const party = await db.collection('parties').findOne({ _id: slug }) || fail(404, '找不到這場 Party');
    return shoppingData(db, party);
  },

  'POST admin/party/:slug/shopping': async (db, { slug }, q, body, request) => {
    requireAdmin(request);
    const ids = await db.collection('recipes').distinct('_id');
    let validated;
    try { validated = validateShopping(body.state, ids, ['sencha','vodka_plain','vodka','umeshu','lychee','gin','rum','muscat','grape','soda','tonic','cola','oolong','hojicha','jasmine','lemon','mint','plum','ice','iceball','salt']); }
    catch (e) { fail(400, e.message); }
    if (!Number.isInteger(body.version) || body.version < 0) fail(400, '缺少備料版本');
    const party = await db.collection('parties').findOne({ _id: slug }) || fail(404, '找不到這場 Party');
    const selected = await db.collection('recipes').find({ _id: { $in: validated.recipes } }).toArray();
    if (selected.some(r => ingsOf(r).some(id => party.soldOut.includes(id)))) fail(409, '選到材料已用完的酒，請重新載入酒單');
    // 斷貨只是暫停：儲存其他酒款時保留原本供應、但正被斷貨遮住的選擇。
    const paused = await db.collection('recipes').find({ _id: { $in: party.recipes } }).toArray();
    validated.recipes = [...new Set([...validated.recipes, ...paused.filter(r => ingsOf(r).some(id => party.soldOut.includes(id))).map(r => r._id)])];
    const filter = { _id: slug, ...(body.version === 0 ? { $or: [{ shoppingVersion: 0 }, { shoppingVersion: { $exists: false } }] } : { shoppingVersion: body.version }) };
    const updated = await db.collection('parties').findOneAndUpdate(filter, {
      $set: { ...validated, featured: party.featured.filter(id => validated.recipes.includes(id)), shoppingUpdatedAt: new Date() },
      $inc: { shoppingVersion: 1, rev: 1 },
    }, { returnDocument: 'after' });
    if (!updated) fail(409, '另一台裝置已更新，請先載入雲端設定再修改');
    return shoppingData(db, updated);
  },

  'GET party/:slug/status': async (db, { slug }) => {
    const party = await db.collection('parties').findOne({ _id: slug }, { projection: { closed: 1 } }) || fail(404, '找不到這場 Party');
    return { closed: party.closed === true };
  },

  'POST party/:slug/availability': async (db, { slug }, q, body) => {
    if (typeof body.closed !== 'boolean' || typeof body.expectedClosed !== 'boolean') fail(400, '接單設定格式不正確');
    const party = await loadParty(db, slug);
    const changed = await db.collection('parties').findOneAndUpdate({ _id: party._id,
      closed: body.expectedClosed ? true : { $ne: true } },
      { $set: { closed: body.closed }, $inc: { rev: 1 } }, { returnDocument: 'after' });
    if (!changed) fail(409, '接單狀態已在另一台裝置更新，請重新確認');
    return { closed: changed.closed === true };
  },

  'GET party/:slug': async (db, { slug }) => {
    const party = await loadParty(db, slug);
    const list = await menu(db, party);
    const ids = list.map(r => r._id);
    const stats = await ratingStats(db, ids);
    return {
      party: { slug: party._id, name: party.name, date: party.date, closed: party.closed === true, soldOut: party.soldOut, settings: party.settings, session: sessionInfo(party) },
      menu: list.map(r => ({ ...r, rating: stats[r._id] || { avg: 0, count: 0, reviews: [] } })),
      top: await top3(db, party, ids),
      ingredients: await ingredientNames(db),
    };
  },

  'GET guests': async (db, _, q) => {
    const list = await db.collection('guests').find({ hidden: { $ne: true } }, { projection: { name: 1, lastParty: 1, lastOrderAt: 1 } }).limit(500).toArray();
    const here = q.get('party');
    const t = g => g.lastOrderAt?.getTime() || 0;
    list.sort((a, b) => (b.lastParty === here) - (a.lastParty === here) || t(b) - t(a) || a.name.localeCompare(b.name, 'zh-Hant'));
    return { guests: list.map(g => ({ id: String(g._id), name: g.name, here: g.lastParty === here })) };
  },

  'POST guests': async (db, _, q, body) => {
    const name = String(body.name ?? '').normalize('NFKC').trim().replace(/\s+/g, ' ');
    if (!name || name.length > 20) fail(400, '名字要 1–20 個字');
    const nameKey = name.toLowerCase();
    const guests = db.collection('guests');
    try {
      await guests.updateOne({ nameKey }, { $setOnInsert: { name, nameKey, createdAt: new Date() } }, { upsert: true });
    } catch (e) { if (e.code !== 11000) throw e; }
    const g = await guests.findOne({ nameKey });
    if (g.hidden) fail(409, '這個名字已從名單移除，請使用其他名字或請主理人恢復');
    return { guest: { id: String(g._id), name: g.name } };
  },

  // 名字綁在另一支手機上時先回 needConfirm，客人按「是我」才帶 force 再送一次
  'POST session': async (db, _, q, body) => {
    const deviceId = String(body.deviceId ?? '').slice(0, 64);
    if (!deviceId) fail(400, '缺少 deviceId');
    const guests = db.collection('guests');
    const g = await guests.findOne({ _id: oid(body.guestId), hidden: { $ne: true } }) || fail(404, '找不到這個名字');
    if (g.deviceId && g.deviceId !== deviceId && body.force !== true) return { needConfirm: true, name: g.name };
    await guests.updateOne({ _id: g._id }, { $set: { deviceId } });
    return { guest: { id: String(g._id), name: g.name } };
  },

  'GET mine': async (db, _, q) => {
    const party = await loadParty(db, q.get('party'));
    const rev = party.rev || 0;
    const orders = db.collection('orders');
    const guest = oid(q.get('guest'));
    if (await db.collection('guests').findOne({ _id: guest, hidden: true })) fail(404, '這個名字已從名單移除');
    if (q.get('rev') === String(rev)) return { rev, unchanged: true };
    const list = await orders.find({ guest, status: { $ne: 'cancelled' } }).sort({ createdAt: -1 }).toArray();
    const out = list.map(publicOrder);
    for (const o of out) {
      if (o.party !== party._id || !['queued', 'making'].includes(o.status)) continue;
      o.ahead = await orders.countDocuments({ party: party._id, status: { $in: ['queued', 'making'] }, createdAt: { $lt: o.createdAt } });
      o.etaMin = (o.ahead + 1) * MIN_PER_CUP;
    }
    const ratings = await db.collection('ratings').find({ guest }).toArray();
    // 本輪已出杯／已取酒才列入估算；封存的紀錄仍保留，但不累加到新一輪。
    const tonight = list.filter(o => o.party === party._id && o.createdAt >= party.sessionStartedAt && ['ready', 'picked'].includes(o.status));
    return {
      rev, orders: out, session: sessionInfo(party),
      ratings: Object.fromEntries(ratings.map(r => [r.recipe, { stars: r.stars, text: r.text }])),
      drunk: { cups: tonight.length, units: Math.round(tonight.reduce((s, o) => s + (o.units || 0), 0) * 10) / 10, limit: party.settings.drunkUnits },
    };
  },

  // 每人每款一則，可修改；要喝過（出杯或已取）才能評
  'POST ratings': async (db, _, q, body) => {
    const guest = await db.collection('guests').findOne({ _id: oid(body.guestId) }) || fail(404, '找不到這個名字');
    const stars = body.stars;
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) fail(400, '星數要 1–5');
    const text = String(body.text ?? '').trim().slice(0, 80);
    const had = await db.collection('orders').findOne({ guest: guest._id, recipe: body.recipeId, $or: [
      { status: { $in: ['ready', 'picked'] } }, { status: 'archived', previousStatus: 'ready' },
    ] });
    if (!had) fail(409, '喝過這杯才能評價');
    await db.collection('ratings').updateOne({ guest: guest._id, recipe: had.recipe },
      { $set: { guestName: guest.name, stars, text, party: had.party, updatedAt: new Date() } }, { upsert: true });
    await bump(db, had.party);
    return { ok: true };
  },

  'POST orders': async (db, _, q, body) => {
    const party = await loadParty(db, body.party);
    if (party.closed === true) fail(409, '已打烊，暫停接單');
    const guest = await db.collection('guests').findOne({ _id: oid(body.guestId), hidden: { $ne: true } }) || fail(404, '找不到這個名字');
    if (!party.recipes.includes(body.recipeId)) fail(400, '這場沒有這款酒');
    const recipe = (await menu(db, party)).find(r => r._id === body.recipeId) || fail(409, '這款酒剛賣完了');
    let options;
    try { options = normalizeOptions(recipe, body.options); } catch (e) { fail(400, e.message); }
    const { lines, ice } = adjust(recipe, options);
    const out = lines.find(l => party.soldOut.includes(l.ing));
    if (out) fail(409, `${(await ingredientNames(db))[out.ing]}斷貨了，換個選項`);

    const orders = db.collection('orders');
    // shortcut: 上限檢查和寫入不是原子操作，同一人同時連點可能多出一杯；派對規模可接受
    const pending = await orders.countDocuments({ party: party._id, guest: guest._id, status: { $in: ACTIVE } });
    if (pending >= party.settings.maxPending) fail(409, `你還有 ${pending} 杯沒拿，拿完再點`);
    const nth = await orders.countDocuments({ party: party._id, guest: guest._id, status: { $ne: 'cancelled' }, createdAt: { $gte: party.sessionStartedAt } }) + 1;
    const now = new Date();
    const doc = {
      party: party._id, guest: guest._id, guestName: guest.name, recipe: recipe._id, recipeName: recipe.name,
      options, key: optionsKey(recipe._id, options), lines, ice, units: units(lines, await ingredientNames(db, 'abv')),
      status: 'queued', nth, createdAt: now,
    };
    doc._id = (await orders.insertOne(doc)).insertedId;
    await db.collection('guests').updateOne({ _id: guest._id }, { $set: { lastParty: party._id, lastOrderAt: now } });
    await bump(db, party._id);
    return { order: publicOrder(doc) };
  },

  'POST orders/:id/cancel': async (db, { id }, q, body) => {
    const current = await db.collection('orders').findOne({ _id: oid(id) }) || fail(404, '找不到這杯');
    await loadParty(db, current.party);
    const o = await db.collection('orders').findOneAndUpdate(
      { _id: oid(id), guest: oid(body.guestId), status: 'queued' },
      { $set: { status: 'cancelled', cancelledAt: new Date() } }, { returnDocument: 'after' });
    if (!o) fail(409, '吧台已經開始做了，不能取消');
    await bump(db, o.party);
    return { order: publicOrder(o) };
  },

  // 客人按「我拿到了」帶 guestId；吧台按「已取走」不帶
  'POST orders/:id/picked': async (db, { id }, q, body) => {
    const current = await db.collection('orders').findOne({ _id: oid(id) }) || fail(404, '找不到這杯');
    await loadParty(db, current.party);
    const filter = { _id: oid(id), status: 'ready' };
    if (body.guestId) filter.guest = oid(body.guestId);
    const o = await db.collection('orders').findOneAndUpdate(filter,
      { $set: { status: 'picked', pickedAt: new Date() }, $unset: { flag: '' } }, { returnDocument: 'after' });
    if (!o) fail(409, '這杯已經被取走了');
    await bump(db, o.party);
    return { order: publicOrder(o) };
  },

  'POST orders/:id/flag': async (db, { id }, q, body) => {
    const current = await db.collection('orders').findOne({ _id: oid(id) }) || fail(404, '找不到這杯');
    await loadParty(db, current.party);
    const o = await db.collection('orders').findOneAndUpdate(
      { _id: oid(id), guest: oid(body.guestId), status: 'ready' }, { $set: { flag: true } }, { returnDocument: 'after' });
    if (!o) fail(409, '這杯不在取酒位上');
    await bump(db, o.party);
    return { order: publicOrder(o) };
  },

  'GET bar/history': async (db, _, q) => {
    const party = await loadParty(db, q.get('party'));
    const scope = q.get('scope') || 'current';
    if (!['current', 'all'].includes(scope)) fail(400, '紀錄範圍不正確');
    const rev = `${party.rev || 0}:${scope}`;
    if (q.get('rev') === rev) return { rev, unchanged: true };
    const orders = await db.collection('orders').find({ party: party._id,
      ...(scope === 'current' ? { createdAt: { $gte: party.sessionStartedAt } } : {}) },
      { projection: { guest: 1, guestName: 1, recipe: 1, recipeName: 1, status: 1, previousStatus: 1, createdAt: 1, pickedAt: 1, readyAt: 1, 'options.extraLabel': 1 } }
    ).sort({ createdAt: -1, _id: -1 }).toArray();
    return { rev, scope, session: sessionInfo(party), ...summarizeHistory(orders) };
  },

  'GET bar/recipes': async (db, _, q) => {
    const party = await loadParty(db, q.get('party'));
    const recipes = await db.collection('recipes').find().toArray();
    return { ingredients: await ingredientNames(db), recipes: recipes.map(r => {
      const selected = party.recipes.includes(r._id);
      const missing = ingsOf(r).filter(id => party.soldOut.includes(id));
      const standard = adjust(r, normalizeOptions(r));
      return { id: r._id, name: r.name, enName: r.enName, glassName: r.glassName,
        garnish: r.garnish, steps: r.steps || [], recipeNotes: r.recipeNotes,
        lines: standard.lines, ice: standard.ice, selected, missing,
        available: selected && !missing.length };
    }) };
  },

  'GET bar': async (db, _, q) => {
    const party = await loadParty(db, q.get('party'));
    const rev = party.rev || 0;
    if (q.get('rev') === String(rev)) return { rev, unchanged: true };
    const list = await db.collection('orders').find({ party: party._id, status: { $in: ACTIVE } }).sort({ createdAt: 1 }).toArray();
    const recipes = await db.collection('recipes').find({ _id: { $in: [...new Set([...party.recipes, ...list.map(o => o.recipe)])] } },
      { projection: { name: 1, glassName: 1, garnish: 1, steps: 1, items: 1, fill: 1, uses: 1, recipeNotes: 1 } }).toArray();
    return {
      rev,
      party: { slug: party._id, name: party.name, closed: party.closed === true, soldOut: party.soldOut, slots: party.settings.slots, session: sessionInfo(party) },
      orders: list.map(o => ({ ...publicOrder(o), key: o.key })),
      recipes: Object.fromEntries(recipes.map(r => [r._id, { name: r.name, glassName: r.glassName, garnish: r.garnish, steps: r.steps, recipeNotes: r.recipeNotes, ings: ingsOf(r) }])),
      ingredients: await ingredientNames(db),
    };
  },

  // 出杯沿用舊杯保留號；沒有指定時才分配最小空號。
  'POST orders/:id/status': async (db, { id }, q, body) => {
    const orders = db.collection('orders');
    const _id = oid(id);
    const cur = await orders.findOne({ _id }) || fail(404, '找不到這杯');
    const party = await loadParty(db, cur.party);
    const to = body.status;
    let o;
    if (to === 'ready') {
      for (let i = 0; i < party.settings.slots + 1 && !o; i++) {
        const used = await orders.distinct('slot', { party: party._id, status: { $in: ACTIVE } });
        const free = cur.slot ?? Array.from({ length: party.settings.slots }, (_, k) => k + 1).find(s => !used.includes(s));
        if (!free) fail(409, `${party.settings.slots} 個位置都有酒或已保留舊杯，請先清位`);
        if (free > party.settings.slots) fail(409, '舊杯號碼超出目前取酒位範圍，請先重新指定');
        try {
          o = await orders.findOneAndUpdate({ _id, status: { $in: ['queued', 'making'] }, slot: cur.slot ?? null },
            { $set: { status: 'ready', slot: free, readyAt: new Date() } }, { returnDocument: 'after' });
          if (!o) fail(409, '這杯狀態已經變了，重新整理看看');
        } catch (e) { if (e.code !== 11000) throw e; } // 另一台同時搶到同號，重抓一次空位
      }
      o || fail(409, '取酒位分配衝突，再按一次');
    } else {
      const from = { making: ['queued'], queued: ['making'], cancelled: ['queued', 'making'] }[to] || fail(400, '狀態不合法');
      o = await orders.findOneAndUpdate({ _id, status: { $in: from } },
        { $set: { status: to, ...(to === 'cancelled' && { cancelledAt: new Date() }) } }, { returnDocument: 'after' });
      if (!o) fail(409, '這杯狀態已經變了，重新整理看看');
    }
    await bump(db, party._id);
    return { order: publicOrder(o) };
  },

  'POST orders/:id/cup-slot': async (db, { id }, q, body) => {
    const orders = db.collection('orders');
    const cur = await orders.findOne({ _id: oid(id) }) || fail(404, '找不到這杯');
    const party = await loadParty(db, cur.party);
    const slot = body.slot;
    if (slot !== null && (!Number.isInteger(slot) || slot < 1 || slot > party.settings.slots)) fail(400, '號碼不合法');
    let o;
    try {
      o = await orders.findOneAndUpdate({ _id: cur._id, status: { $in: ['queued', 'making'] }, slot: cur.slot ?? null },
        slot === null ? { $unset: { slot: '' } } : { $set: { slot } }, { returnDocument: 'after' });
    } catch (e) { if (e.code === 11000) fail(409, `${slot} 號已有酒或其他人的舊杯，請換一個號碼`); throw e; }
    if (!o) fail(409, '這杯狀態或號碼已經變了，請重新確認');
    await bump(db, party._id);
    return { order: publicOrder(o) };
  },

  'POST orders/:id/slot': async (db, { id }, q, body) => {
    const orders = db.collection('orders');
    const cur = await orders.findOne({ _id: oid(id), status: 'ready' }) || fail(409, '這杯不在取酒位上');
    const party = await loadParty(db, cur.party);
    const slot = body.slot;
    if (!Number.isInteger(slot) || slot < 1 || slot > party.settings.slots) fail(400, '號碼不合法');
    let o;
    try {
      o = await orders.findOneAndUpdate({ _id: cur._id, status: 'ready' }, { $set: { slot } }, { returnDocument: 'after' });
    } catch (e) { if (e.code === 11000) fail(409, `${slot} 號已有酒或已保留舊杯`); throw e; }
    if (!o) fail(409, '這杯不在取酒位上');
    await bump(db, party._id);
    return { order: publicOrder(o) };
  },

  'GET admin': async (db, _, q, body, request) => {
    requireAdmin(request);
    const list = await db.collection('parties').find().sort({ date: -1 }).toArray();
    const parties = await Promise.all(list.map(p => loadParty(db, p._id)));
    const recipes = await db.collection('recipes').find({}, { projection: { name: 1, strength: 1 } }).toArray();
    return {
      parties: parties.map(p => ({ slug: p._id, name: p.name, date: p.date, recipes: p.recipes, featured: p.featured, settings: p.settings, session: sessionInfo(p), shoppingVersion: p.shoppingVersion || 0 })),
      recipes: recipes.map(r => ({ id: r._id, name: r.name, strength: r.strength })),
    };
  },

  'GET admin/guests': async (db, _, q, body, request) => {
    requireAdmin(request);
    const list = await db.collection('guests').find({}, { projection: { name: 1, hidden: 1 } }).sort({ name: 1 }).toArray();
    return { guests: list.map(g => ({ id: String(g._id), name: g.name, hidden: !!g.hidden })) };
  },

  'POST admin/guests/:id/visibility': async (db, { id }, q, body, request) => {
    requireAdmin(request);
    if (typeof body.hidden !== 'boolean') fail(400, '請指定是否移出名單');
    const guest = await db.collection('guests').findOne({ _id: oid(id) }) || fail(404, '找不到這個名字');
    if (body.expectedName !== guest.name) fail(409, '名字已變更，請重新載入');
    if (body.hidden && await db.collection('orders').countDocuments({ guest: guest._id, status: { $in: ACTIVE } })) fail(409, '這位客人還有未完成的酒，請先完成訂單');
    await db.collection('guests').updateOne({ _id: guest._id }, { $set: { hidden: body.hidden } });
    return { ok: true };
  },

  'POST admin/party/:slug/reset': async (db, { slug }, q, body, request) => {
    requireAdmin(request);
    if (body.confirm !== true) fail(400, '請確認封存並開始新一輪');
    const party = await loadParty(db, slug);
    const reset = await resetSession(db, party, body.expectedStartedAt);
    if (!reset) fail(409, '這場已換日或被重置，請重新整理後再確認');
    return { ok: true, session: sessionInfo(reset) };
  },

  // 建立或更新一場 Party；只改設定，不動斷貨狀態和點單
  'POST admin/party': async (db, _, q, body, request) => {
    requireAdmin(request);
    const slug = String(body.slug ?? '');
    if (!SLUG_RE.test(slug)) fail(400, '網址代號只能用小寫英文、數字、減號，3–40 字');
    const name = String(body.name ?? '').trim().slice(0, 40);
    if (!name) fail(400, '要填 Party 名稱');
    const date = String(body.date ?? '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) fail(400, '日期格式要 YYYY-MM-DD');
    const all = new Set(await db.collection('recipes').distinct('_id'));
    const recipes = [...new Set(Array.isArray(body.recipes) ? body.recipes : [])].filter(id => all.has(id));
    if (!recipes.length) fail(400, '至少勾一款酒');
    const featured = [...new Set(Array.isArray(body.featured) ? body.featured : [])].filter(id => recipes.includes(id));
    if (featured.length > 3) fail(400, '主打最多 3 款');
    const settings = {};
    for (const [k, [min, max]] of Object.entries(SETTING_RANGE)) {
      const v = body.settings?.[k] ?? DEFAULT_SETTINGS[k];
      if (!Number.isInteger(v) || v < min || v > max) fail(400, `${k} 要是 ${min}–${max} 的整數`);
      settings[k] = v;
    }
    const current = await db.collection('parties').findOne({ _id: slug });
    if (current && body.shoppingVersion !== (current.shoppingVersion || 0)) fail(409, '酒單已在其他裝置更新，請重新整理後再修改');
    const filter = { _id: slug, ...(current ? (body.shoppingVersion === 0 ? { $or: [{ shoppingVersion: 0 }, { shoppingVersion: { $exists: false } }] } : { shoppingVersion: body.shoppingVersion }) : {}) };
    const result = await db.collection('parties').updateOne(filter,
      { $set: { name, date, recipes, featured, settings, shoppingUpdatedAt: new Date() }, $inc: { rev: 1, shoppingVersion: 1 }, $setOnInsert: { soldOut: [], createdAt: new Date() } },
      { upsert: !current });
    if (current && !result.matchedCount) fail(409, '酒單已在其他裝置更新，請重新整理後再修改');
    return { ok: true, slug };
  },

  'POST party/:slug/soldout': async (db, { slug }, q, body) => {
    const party = await loadParty(db, slug);
    if (typeof body.on !== 'boolean') fail(400, '請指定材料是否用完');
    if (body.version !== undefined && body.version !== (party.shoppingVersion || 0)) fail(409, '設定已在其他裝置更新，請重新載入');
    if (!(await db.collection('ingredients').findOne({ _id: body.ing }))) fail(400, '沒有這個材料');
    const version = party.shoppingVersion || 0;
    const filter = { _id: party._id, ...(version ? { shoppingVersion: version } : { $or: [{ shoppingVersion: 0 }, { shoppingVersion: { $exists: false } }] }) };
    const updated = await db.collection('parties').findOneAndUpdate(filter, {
      ...(body.on ? { $addToSet: { soldOut: body.ing } } : { $pull: { soldOut: body.ing } }),
      $inc: { rev: 1, shoppingVersion: 1 }, $set: { shoppingUpdatedAt: new Date() },
    }, { returnDocument: 'after' });
    if (!updated) fail(409, '設定已在其他裝置更新，請重新載入');
    return shoppingData(db, updated);
  },
};

const table = Object.entries(routes).map(([k, fn]) => {
  const [method, path] = k.split(' ');
  const names = [];
  const re = new RegExp('^' + path.replace(/:(\w+)/g, (_, n) => { names.push(n); return '([^/]+)'; }) + '$');
  return { method, re, names, fn };
});

const json = (status, data) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

// Web 標準 Request → Response；Vercel 和本機 dev server 共用
export async function handle(request) {
  const url = new URL(request.url);
  const route = url.searchParams.get('route') ?? url.pathname.replace(/^\/api\/?/, '');
  url.searchParams.delete('route');
  for (const r of table) {
    const m = r.method === request.method && route.match(r.re);
    if (!m) continue;
    try {
      let body = {};
      if (request.method === 'POST') {
        try { body = await request.json(); } catch { fail(400, '內容不是 JSON'); }
        if (!body || typeof body !== 'object') fail(400, '內容不是 JSON');
      }
      const params = Object.fromEntries(r.names.map((n, i) => [n, decodeURIComponent(m[i + 1])]));
      return json(200, await r.fn(await getDb(), params, url.searchParams, body, request));
    } catch (e) {
      if (e instanceof HttpError) return json(e.status, { error: e.message });
      console.error(e);
      return json(500, { error: '伺服器出錯了，再試一次' });
    }
  }
  return json(404, { error: '沒有這個 API' });
}
