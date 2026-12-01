import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { RECIPES } from '../lib/catalog.js';
import { syncAdditions } from '../lib/additions-oct24.js';
import { adjust, normalizeOptions, optionsKey } from '../lib/recipe.js';
import { compute } from '../public/tools/shopping-calc.js';
let mongo, handle, db;
before(async () => {
  mongo = await MongoMemoryServer.create(); process.env.MONGODB_URI = mongo.getUri(); delete process.env.ADMIN_KEY;
  ({ handle } = await import('../lib/api.js')); db = await (await import('../lib/db.js')).getDb();
});
after(async () => { await mongo.stop(); setTimeout(() => process.exit(0), 50); });
async function call(method, path, body) {
  const r = await handle(new Request('http://x/api/' + path, { method, body: body && JSON.stringify(body) }));
  return { code: r.status, ...await r.json() };
}
const byId = Object.fromEntries(RECIPES.map(r => [r._id,r]));

test('蜜戀沙瓦保留範圍、九分滿與滿杯冰，不允許烈酒或加濃並正確備料', () => {
  const r=byId.lychee_grape_sawa, standard=adjust(r,normalizeOptions(r));
  assert.deepEqual(standard.lines.map(l=>[l.ing,l.ml]),[['lychee',20],['grape',180]]);
  assert.equal(standard.lines[0].amountText,'15～20 ml');
  assert.equal(standard.lines[1].amountText,'補到九分滿（約 150～180 ml）');
  assert.equal(standard.ice,'加滿整杯冰塊');assert.match(r.garnish,/1 角/);
  assert.throws(()=>normalizeOptions(r,{shot:true}),/不能加 Shot/);
  assert.throws(()=>normalizeOptions(r,{strength:'strong'}),/原配方/);
  const s={selected:{lychee_grape_sawa:true},total:10,weight:{},shot:1,buffer:0};
  const prep=Object.fromEntries(compute(s).rows.map(r=>[r.key,r]));
  assert.equal(prep.lychee.amt,200);assert.equal(prep.grape.amt,1800);
  assert.equal(prep.vodka,undefined);assert.equal(prep.gin,undefined);assert.match(prep.lemon.detail,/切角 10 個/);
  const mixed=compute({...s,selected:{lychee_grape_sawa:true,cuba_libre:true}});
  assert.equal(mixed.rows.find(r=>r.key==='vodka').amt,150);
});

test('蜜戀沙瓦只新增一次，斷貨可恢復且 API 拒絕加烈酒', async () => {
  const id='lychee_grape_sawa';
  await db.collection('parties').updateOne({_id:'demo-night'},{$pull:{recipes:id,catalogUpdates:'2026-10-25-lychee-grape'}});
  const before=await db.collection('parties').findOne({_id:'demo-night'});
  await syncAdditions(db,RECIPES);
  const after=await db.collection('parties').findOne({_id:'demo-night'});
  assert.deepEqual(after.recipes.filter(x=>x!==id),before.recipes);assert.ok(after.recipes.includes(id));
  assert.deepEqual(after.soldOut,before.soldOut);assert.equal(after.closed,before.closed);
  await db.collection('parties').updateOne({_id:'demo-night'},{$pull:{recipes:id}});
  await syncAdditions(db,RECIPES);
  assert.equal((await db.collection('parties').findOne({_id:'demo-night'})).recipes.includes(id),false);
  await call('POST','admin/party',{slug:'sawa-test',name:'sawa',date:'2026-10-25',recipes:[id]});
  const {guest}=await call('POST','guests',{name:'sawa-test'});
  const body={party:'sawa-test',guestId:guest.id,recipeId:id};
  for(const options of [{shot:true},{strength:'strong'}])assert.equal((await call('POST','orders',{...body,options})).code,400);
  assert.equal((await call('POST','party/sawa-test/soldout',{ing:'grape',on:true})).state.selected[id],false);
  assert.equal((await call('POST','party/sawa-test/soldout',{ing:'grape',on:false})).state.selected[id],true);
  const order=await call('POST','orders',body);assert.equal(order.code,200);assert.equal(order.order.lines.length,2);
});

test('吧台酒譜無訂單也能查全部做法，分清供應、未選與斷貨', async () => {
  await call('POST','admin/party',{slug:'recipe-guide',name:'guide',date:'2026-10-25',recipes:['lychee_cranberry_cooler','cranberry_green_tea_gin','cuba_libre']});
  await call('POST','party/recipe-guide/soldout',{ing:'sencha',on:true});
  const view=await call('GET','bar/recipes?party=recipe-guide');
  assert.equal(view.code,200);assert.equal(view.recipes.length,RECIPES.length);
  assert.equal(await db.collection('orders').countDocuments({party:'recipe-guide'}),0);
  const recipes=Object.fromEntries(view.recipes.map(r=>[r.id,r]));
  assert.equal(recipes.lychee_cranberry_cooler.available,true);
  assert.equal(recipes.cranberry_green_tea_gin.selected,true);
  assert.equal(recipes.cranberry_green_tea_gin.available,false);
  assert.deepEqual(recipes.cranberry_green_tea_gin.missing,['sencha']);
  assert.equal(recipes.smoky_salted_plum_highball.selected,false);
  assert.equal(recipes.smoky_salted_plum_highball.available,false);
  for(const r of view.recipes){assert.ok(r.steps.length);assert.ok(r.lines.length);assert.ok(r.ice);}
  assert.deepEqual(recipes.lychee_cranberry_cooler.lines.map(l=>l.ml),[30,30,60,10]);
  assert.equal(recipes.kyoho_grape_sour.lines.find(l=>l.ing==='soda').amountText,'補滿（約 90～100 ml）');
  assert.ok(recipes.cuba_libre.lines.some(l=>l.role==='fill'));
  assert.match(recipes.cranberry_green_tea_gin.steps[2],/攪拌兩下/);
  await call('POST','party/recipe-guide/soldout',{ing:'sencha',on:false});
  const refreshed=await call('GET','bar/recipes?party=recipe-guide');
  assert.equal(refreshed.recipes.find(r=>r.id==='cranberry_green_tea_gin').available,true);
  assert.equal((await call('GET','bar/recipes?party=does-not-exist')).code,404);
});

test('補齊蔓越莓綠茶做法只更新步驟一次，不改配方、勾選與營業狀態', async () => {
  const id='cranberry_green_tea_gin';
  await db.collection('recipes').updateOne({_id:id},{$set:{steps:['舊步驟']},$pull:{recipeUpdates:'2026-10-25-cranberry-steps'}});
  const before=await db.collection('recipes').findOne({_id:id});
  const partyBefore=await db.collection('parties').findOne({_id:'demo-night'});
  await syncAdditions(db,RECIPES);
  const after=await db.collection('recipes').findOne({_id:id});
  assert.deepEqual(after.items,before.items);assert.equal(after.garnish,before.garnish);
  assert.deepEqual(after.steps,byId[id].steps);
  assert.match(after.steps[0],/倒入琴酒 40 ml 與蔓越莓汁 50 ml/);
  assert.match(after.steps[1],/檸檬角丟入杯中/);
  assert.match(after.steps[2],/輕輕攪拌兩下/);
  const partyAfter=await db.collection('parties').findOne({_id:'demo-night'});
  assert.deepEqual(partyAfter.recipes,partyBefore.recipes);
  assert.equal(partyAfter.shoppingVersion,partyBefore.shoppingVersion);
  assert.equal(partyAfter.closed,partyBefore.closed);
  assert.deepEqual(partyAfter.soldOut,partyBefore.soldOut);
  assert.equal(partyAfter.rev,partyBefore.rev+1);
  await syncAdditions(db,RECIPES);
  assert.deepEqual(await db.collection('parties').findOne({_id:'demo-night'}),partyAfter);
  assert.equal(await db.collection('recipes').countDocuments({_id:{$in:['lychee_cranberry_cooler',id]}}),2);
});

test('蔓越莓酒標準與微醺比例、檸檬形式與備料保留原文', () => {
  const a=byId.lychee_cranberry_cooler,b=byId.cranberry_green_tea_gin;
  const std=r=>adjust(r,normalizeOptions(r));
  assert.deepEqual(std(a).lines.map(i=>[i.ing,i.ml]),[['gin',30],['lychee',30],['cranberry',60],['lemon',10]]);
  const light=adjust(a,normalizeOptions(a,{strength:'light'}));
  assert.deepEqual(light.lines.map(i=>[i.ing,i.ml]),[['gin',15],['lychee',30],['cranberry',60],['lemon',10]]);
  assert.deepEqual(std(b).lines.map(i=>[i.ing,i.ml]),[['gin',40],['sencha',60],['cranberry',50]]);
  assert.match(b.garnish,/1 角/);assert.ok(b.uses.includes('lemon'));
  assert.ok(a.steps.some(s=>s.includes('10～15 秒')));
  for(const r of [a,b])assert.equal(std(r).ice,'滿杯冰塊');
  const calc=id=>Object.fromEntries(compute({selected:{[id]:true},total:10,weight:{},shot:0,buffer:0}).rows.map(r=>[r.key,r]));
  const ap=calc(a._id),bp=calc(b._id);
  assert.equal(ap.gin.amt,300);assert.equal(ap.lychee.amt,300);assert.equal(ap.cranberry.amt,600);
  assert.equal(bp.gin.amt,400);assert.equal(bp.sencha.amt,600);assert.equal(bp.cranberry.amt,500);
  assert.match(bp.lemon.detail,/切角 10 個/);assert.equal(bp.soda,undefined);
});

test('蔓越莓批次只加入一次，保留選擇與營業設定並支援斷貨恢復與微醺訂單', async () => {
  const ids=['lychee_cranberry_cooler','cranberry_green_tea_gin'];
  await db.collection('parties').updateOne({_id:'demo-night'},{$pull:{recipes:{$in:ids},catalogUpdates:'2026-10-25-cranberry'}});
  const before=await db.collection('parties').findOne({_id:'demo-night'});
  await syncAdditions(db,RECIPES);
  const after=await db.collection('parties').findOne({_id:'demo-night'});
  assert.deepEqual(after.recipes.filter(id=>!ids.includes(id)),before.recipes);
  assert.ok(ids.every(id=>after.recipes.includes(id)));
  assert.deepEqual(after.soldOut,before.soldOut);assert.equal(after.closed,before.closed);
  await db.collection('parties').updateOne({_id:'demo-night'},{$pull:{recipes:ids[0]}});
  await syncAdditions(db,RECIPES);
  assert.equal((await db.collection('parties').findOne({_id:'demo-night'})).recipes.includes(ids[0]),false);
  await call('POST','admin/party',{slug:'cranberry-test',name:'cranberry',date:'2026-10-25',recipes:ids});
  const {guest}=await call('POST','guests',{name:'cranberry-test'});
  let view=await call('POST','party/cranberry-test/soldout',{ing:'cranberry',on:true});
  for(const id of ids){assert.equal(view.state.selected[id],false);assert.equal((await call('POST','orders',{party:'cranberry-test',guestId:guest.id,recipeId:id})).code,409);}
  view=await call('POST','party/cranberry-test/soldout',{ing:'cranberry',on:false});
  for(const id of ids)assert.equal(view.state.selected[id],true);
  const result=await call('POST','orders',{party:'cranberry-test',guestId:guest.id,recipeId:ids[0],options:{strength:'light'}});
  assert.equal(result.code,200);assert.equal(result.order.lines.find(i=>i.ing==='gin').ml,15);assert.equal(result.order.lines.find(i=>i.ing==='lychee').ml,30);
});

test('三款新酒保留原文份量與可選變化，不替氣泡水補滿捏造 ml', () => {
  const salt = byId.salted_plum_oolong_highball;
  const standard = adjust(salt, normalizeOptions(salt));
  assert.equal(standard.lines.find(l => l.ing === 'vodka_plain').ml, 45);
  assert.equal(standard.lines.find(l => l.ing === 'oolong').amountText, '90～100 ml');
  assert.equal(standard.lines.find(l => l.ing === 'soda').ml, 45);
  assert.equal(standard.lines.some(l => l.ing === 'umeshu'), false);
  assert.equal(adjust(salt, normalizeOptions(salt, { extra: 'umeshu15' })).lines.find(l => l.ing === 'umeshu').ml, 15);
  assert.equal(adjust(salt, normalizeOptions(salt, { strength: 'strong' })).lines.find(l => l.ing === 'vodka_plain').ml, 60);
  assert.throws(() => normalizeOptions(salt, { sweet: 'more' }));
  const tea = byId.lychee_oolong_cooler;
  for (const ing of ['gin','vodka_plain']) for (const ml of [15,20]) assert.equal(adjust(tea, normalizeOptions(tea, { extra: `${ing}${ml}` })).lines.find(l => l.ing === ing).ml, ml);
  const martini = byId.lychee_gin_martini, opts = normalizeOptions(martini, { extra: 'fizz' });
  assert.deepEqual(adjust(martini, normalizeOptions(martini)).lines.map(l => l.ml), [45,20,15]);
  assert.equal(adjust(martini, opts).lines.find(l => l.ing === 'soda').amountText, '補滿');
  assert.equal(adjust(martini, opts).ice, '滿杯冰塊');
  assert.notEqual(optionsKey(martini._id, opts), optionsKey(martini._id, normalizeOptions(martini)));
});

test('新酒備料計算標準版，茶取上限且不混入可選梅酒', () => {
  const result = compute({ selected: { salted_plum_oolong_highball: true }, total: 10, weight: {}, shot: 0, buffer: 0 });
  assert.equal(result.rows.find(r => r.key === 'vodka_plain').amt, 450);
  assert.equal(result.rows.find(r => r.key === 'oolong').amt, 1000);
  assert.equal(result.rows.some(r => r.key === 'umeshu'), false);
});

test('新增酒譜同步可重跑，保留舊酒修改與既有取消勾選', async () => {
  await db.collection('recipes').updateOne({ _id: 'cuba_libre' }, { $set: { desc: '已存在的原文' } });
  await db.collection('parties').updateOne({ _id: 'demo-night' }, { $pull: { recipes: 'lychee_oolong_cooler' } });
  await syncAdditions(db, RECIPES);
  assert.equal((await db.collection('recipes').findOne({ _id: 'cuba_libre' })).desc, '已存在的原文');
  assert.equal((await db.collection('parties').findOne({ _id: 'demo-night' })).recipes.includes('lychee_oolong_cooler'), false);
  const view = await call('GET', 'party/demo-night/shopping');
  assert.equal(view.recipes.length, 27);
  assert.equal(view.state.weight.lychee_oolong_cooler, 1);
});

test('材料用完自動取消酒單並更新版本，保留未完成訂單的酒譜', async () => {
  await call('POST','admin/party',{slug:'stock-test',name:'stock',date:'2026-10-24',recipes:['cuba_libre','lychee_oolong_cooler']});
  const { guest } = await call('POST','guests',{name:'stock-test'});
  const { order } = await call('POST','orders',{party:'stock-test',guestId:guest.id,recipeId:'cuba_libre'});
  const before = await call('GET','party/stock-test/shopping');
  const saved = await call('POST','party/stock-test/soldout',{ing:'cola',on:true,version:before.version});
  assert.equal(saved.code,200); assert.equal(saved.state.selected.cuba_libre,false); assert.equal(saved.state.selected.lychee_oolong_cooler,true);
  assert.equal((await call('GET','party/stock-test')).menu.some(r=>r._id==='cuba_libre'),false);
  const bar = await call('GET','bar?party=stock-test');
  assert.equal(bar.orders[0].id,order.id); assert.ok(bar.recipes.cuba_libre.steps.length);
  assert.equal((await call('POST','admin/party/stock-test/shopping',{state:before.state,version:before.version})).code,409);
  const restocked = await call('POST','party/stock-test/soldout',{ing:'cola',on:false,version:saved.version});
  assert.equal(restocked.state.selected.cuba_libre,true);
  assert.equal(restocked.soldOut.includes('cola'),false);
});

test('全部材料用完可清空供應並儲存；補貨不誤開原本未選酒款', async () => {
  const before = await call('GET','party/stock-test/shopping');
  const empty = await call('POST','party/stock-test/soldout',{ing:'lemon',on:true,version:before.version});
  assert.equal(Object.values(empty.state.selected).some(Boolean),false);
  assert.equal((await call('POST','admin/party/stock-test/shopping',{state:empty.state,version:empty.version})).code,200);
  assert.equal((await call('GET','party/stock-test')).menu.length,0);
});

test('舊版只標示斷貨的資料，補貨立即恢復原供應酒款', async () => {
  await db.collection('parties').updateOne({ _id: 'stock-test' }, { $set: { recipes: ['cuba_libre'], soldOut: ['cola'] } });
  const view = await call('GET', 'party/stock-test/shopping');
  assert.equal(view.state.selected.cuba_libre, false);
  const saved = await call('POST', 'party/stock-test/soldout', { ing: 'cola', on: false, version: view.version });
  assert.equal(saved.state.selected.cuba_libre, true);
  assert.equal((await call('GET', 'party/stock-test')).menu.length, 1);
});


test('多種斷貨需全部補齊才恢復，儲存與重複切換不遺失原酒單', async () => {
  await call('POST','admin/party',{slug:'toggle-test',name:'toggle',date:'2026-10-24',recipes:['cuba_libre']});
  let view = await call('POST','party/toggle-test/soldout',{ing:'cola',on:true});
  assert.ok(view.recipes.some(r => r.id === 'cuba_libre'));
  view = await call('POST','party/toggle-test/soldout',{ing:'lemon',on:true});
  assert.equal((await call('POST','admin/party/toggle-test/shopping',{state:view.state,version:view.version})).code,200);
  view = await call('POST','party/toggle-test/soldout',{ing:'cola',on:false});
  assert.equal(view.state.selected.cuba_libre,false);
  view = await call('POST','party/toggle-test/soldout',{ing:'lemon',on:false});
  assert.equal(view.state.selected.cuba_libre,true);
  assert.equal(view.state.selected.lychee_oolong_cooler,false);
  for (let i=0;i<2;i++) {
    await call('POST','party/toggle-test/soldout',{ing:'cola',on:true});
    view = await call('POST','party/toggle-test/soldout',{ing:'cola',on:false});
    assert.equal(view.state.selected.cuba_libre,true);
  }
});


test('煎茶版保留原文配方、冰塊、杯型與可選琴酒，備料不混入加選', () => {
  const r = byId.lychee_sencha;
  const standard = adjust(r, normalizeOptions(r));
  assert.deepEqual(standard.lines.map(i => [i.ing,i.ml]), [['lychee',30],['sencha',90]]);
  assert.equal(standard.ice, '正常冰（滿杯冰塊）');
  assert.equal(r.glassName, '高球杯 / 玻璃杯');
  assert.equal(r.garnish, '新鮮檸檬角 1 角（擠汁後丟入杯中）');
  assert.equal(adjust(r, normalizeOptions(r, {extra:'gin15'})).lines.find(i=>i.ing==='gin').ml,15);
  const prep = compute({selected:{lychee_sencha:true},total:10,weight:{},shot:0,buffer:0});
  assert.equal(prep.rows.find(r=>r.key==='sencha').amt,900);
  assert.equal(prep.rows.find(r=>r.key==='lychee').amt,300);
  assert.equal(prep.rows.some(r=>r.key==='gin'),false);
});

test('已有首批新酒的場次只新增煎茶一次，煎茶斷貨可立即恢復', async () => {
  await db.collection('parties').updateOne({_id:'demo-night'},{$pull:{recipes:'lychee_sencha',catalogUpdates:'2026-10-24-sencha'}});
  const before = await db.collection('parties').findOne({_id:'demo-night'});
  await syncAdditions(db,RECIPES);
  const after = await db.collection('parties').findOne({_id:'demo-night'});
  assert.deepEqual(after.recipes.filter(id=>id!=='lychee_sencha'),before.recipes);
  assert.ok(after.recipes.includes('lychee_sencha'));
  await call('POST','party/demo-night/soldout',{ing:'sencha',on:true});
  assert.equal((await call('GET','party/demo-night')).menu.some(r=>r._id==='lychee_sencha'),false);
  await call('POST','party/demo-night/soldout',{ing:'sencha',on:false});
  assert.equal((await call('GET','party/demo-night')).menu.some(r=>r._id==='lychee_sencha'),true);
  await db.collection('parties').updateOne({_id:'demo-night'},{$pull:{recipes:'lychee_sencha'}});
  await syncAdditions(db,RECIPES);
  assert.equal((await db.collection('parties').findOne({_id:'demo-night'})).recipes.includes('lychee_sencha'),false);
});


test('兩款葡萄新酒符合材料比例，補滿範圍與裝飾保留原文', () => {
 const a=byId.kyoho_grape_sour,b=byId.grape_hojicha_sour;
 const lines=r=>adjust(r,normalizeOptions(r)).lines;
 assert.deepEqual(lines(a).map(i=>[i.ing,i.ml]),[['vodka_plain',20],['grape',30],['lemon',15],['soda',90]]);
 assert.equal(lines(a).find(i=>i.ing==='soda').amountText,'補滿（約 90～100 ml）');
 assert.deepEqual(lines(b).map(i=>[i.ing,i.ml]),[['vodka_plain',30],['grape',30],['hojicha',60],['lemon',10],['soda',40]]);
 assert.equal(b.garnish,'薄荷或檸檬角');
 for(const r of [a,b])assert.equal(adjust(r,normalizeOptions(r)).ice,'滿杯冰塊');
 const calc=id=>compute({selected:{[id]:true},total:10,weight:{},shot:0,buffer:0});
 assert.equal(calc(a._id).rows.find(r=>r.key==='soda').amt,1000);
 assert.equal(calc(b._id).rows.find(r=>r.key==='hojicha').amt,600);
 assert.equal(calc(b._id).rows.some(r=>r.key==='mint'),false);
});

test('葡萄批次只加入兩款一次，保留既有選擇、斷貨與打烊狀態', async()=>{
 const ids=['kyoho_grape_sour','grape_hojicha_sour'];
 await db.collection('parties').updateOne({_id:'demo-night'},{$pull:{recipes:{$in:ids},catalogUpdates:'2026-10-24-grape'},$set:{closed:true,soldOut:['mint','umeshu']}});
 const before=await db.collection('parties').findOne({_id:'demo-night'});
 await syncAdditions(db,RECIPES);
 const after=await db.collection('parties').findOne({_id:'demo-night'});
 assert.deepEqual(after.recipes.filter(id=>!ids.includes(id)),before.recipes);
 assert.equal(ids.every(id=>after.recipes.includes(id)),true);
 assert.equal(after.closed,true);assert.deepEqual(after.soldOut,before.soldOut);
 await call('POST','party/demo-night/soldout',{ing:'grape',on:true});
 const off=await call('GET','party/demo-night/shopping');for(const id of ids)assert.equal(off.state.selected[id],false);
 await call('POST','party/demo-night/soldout',{ing:'grape',on:false});
 const on=await call('GET','party/demo-night/shopping');for(const id of ids)assert.equal(on.state.selected[id],true);
 await db.collection('parties').updateOne({_id:'demo-night'},{$pull:{recipes:ids[0]}});
 await syncAdditions(db,RECIPES);
 assert.equal((await db.collection('parties').findOne({_id:'demo-night'})).recipes.includes(ids[0]),false);
});

test('男子漢系保留威士忌與茶酒比例、梅子顆數、冰量及零氣泡配方', () => {
  const smoky = byId.smoky_salted_plum_highball, tea = byId.pure_umeshu_hojicha;
  const a = adjust(smoky, normalizeOptions(smoky)), b = adjust(tea, normalizeOptions(tea));
  assert.deepEqual(a.lines.map(i => [i.ing, i.ml]), [['whisky',45],['oolong',60],['soda',40]]);
  assert.equal(a.lines.find(i => i.ing === 'soda').amountText, '補滿（約 40～50 ml）');
  assert.equal(a.ice, '滿杯冰塊');
  assert.ok(smoky.steps.some(s => s.includes('30 秒')));
  assert.deepEqual(b.lines.map(i => [i.ing, i.ml]), [['umeshu',45],['hojicha',90]]);
  assert.equal(b.ice, '正常冰');
  for (const r of [smoky,tea]) {
    assert.match(r.garnish, /1 顆/);
    assert.ok(r.uses.includes('plum'));
    assert.equal(r.glassName, '');
  }
  const calc = id => compute({selected:{[id]:true},total:10,weight:{},shot:0,buffer:0});
  const smokePrep = calc(smoky._id), teaPrep = calc(tea._id);
  assert.equal(smokePrep.rows.find(r => r.key === 'whisky').amt, 450);
  assert.equal(smokePrep.rows.find(r => r.key === 'oolong').amt, 600);
  assert.equal(smokePrep.rows.find(r => r.key === 'soda').amt, 500);
  assert.equal(teaPrep.rows.find(r => r.key === 'umeshu').amt, 450);
  assert.equal(teaPrep.rows.find(r => r.key === 'hojicha').amt, 900);
  assert.equal(teaPrep.rows.some(r => r.key === 'soda'), false);
  for (const prep of [smokePrep,teaPrep]) assert.equal(prep.rows.find(r => r.key === 'plum').amt, 10);
});

test('梅子批次不重設舊設定，威士忌或話梅斷貨會停供對應酒並可恢復點單', async () => {
  const ids = ['smoky_salted_plum_highball','pure_umeshu_hojicha'];
  await db.collection('parties').updateOne({_id:'demo-night'}, {$pull:{recipes:{$in:ids},catalogUpdates:'2026-10-25-plum'}});
  const before = await db.collection('parties').findOne({_id:'demo-night'});
  await syncAdditions(db,RECIPES);
  const after = await db.collection('parties').findOne({_id:'demo-night'});
  assert.deepEqual(after.recipes.filter(id => !ids.includes(id)),before.recipes);
  assert.ok(ids.every(id => after.recipes.includes(id)));
  assert.deepEqual(after.soldOut,before.soldOut);
  assert.equal(after.closed,before.closed);
  await db.collection('parties').updateOne({_id:'demo-night'},{$pull:{recipes:ids[0]}});
  await syncAdditions(db,RECIPES);
  assert.equal((await db.collection('parties').findOne({_id:'demo-night'})).recipes.includes(ids[0]),false);
  await call('POST','admin/party',{slug:'plum-test',name:'plum',date:'2026-10-25',recipes:ids});
  const {guest} = await call('POST','guests',{name:'plum-test'});
  let view = await call('POST','party/plum-test/soldout',{ing:'whisky',on:true});
  assert.equal(view.state.selected[ids[0]],false);
  assert.equal(view.state.selected[ids[1]],true);
  assert.equal((await call('POST','orders',{party:'plum-test',guestId:guest.id,recipeId:ids[0]})).code,409);
  await call('POST','party/plum-test/soldout',{ing:'plum',on:true});
  view = await call('POST','party/plum-test/soldout',{ing:'whisky',on:false});
  for (const id of ids) assert.equal(view.state.selected[id],false);
  view = await call('POST','party/plum-test/soldout',{ing:'plum',on:false});
  for (const id of ids) {
    assert.equal(view.state.selected[id],true);
    const result = await call('POST','orders',{party:'plum-test',guestId:guest.id,recipeId:id});
    assert.equal(result.code,200);
    assert.deepEqual(result.order.lines,adjust(byId[id],normalizeOptions(byId[id])).lines);
  }
});
