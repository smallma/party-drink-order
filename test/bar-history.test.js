import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { ObjectId } from 'mongodb';
let mongo, handle, db;
before(async()=>{
  mongo=await MongoMemoryServer.create(); process.env.MONGODB_URI=mongo.getUri(); delete process.env.ADMIN_KEY;
  ({handle}=await import('../lib/api.js')); db=await(await import('../lib/db.js')).getDb();
});
after(async()=>{await mongo.stop();setTimeout(()=>process.exit(0),50);});
async function get(path){const r=await handle(new Request('http://x/api/'+path));return {code:r.status,...await r.json()};}

test('吧台紀錄以已取計杯數，待取、取消、封存與其他場次分開',async()=>{
  await get('bar?party=demo-night');
  const p=await db.collection('parties').findOne({_id:'demo-night'});
  const a=new ObjectId(),b=new ObjectId(),now=new Date(),old=new Date(p.sessionStartedAt.getTime()-1000);
  const order=(guest,guestName,recipe,status,createdAt=now)=>({party:p._id,guest,guestName,recipe,recipeName:recipe,status,createdAt,...(status==='picked'?{pickedAt:createdAt}:{})});
  await db.collection('orders').insertMany([
    order(a,'Guest A','煎茶','picked'),order(a,'Guest A','煎茶','picked'),order(a,'Guest A','烏龍','ready'),order(a,'Guest A','烏龍','cancelled'),
    order(b,'Guest B','烏龍','making'),order(b,'Guest B','煎茶','queued'),order(a,'Guest A','梅酒','picked',old),
    {...order(b,'Guest B','梅酒','archived',old),previousStatus:'ready',archivedAt:p.sessionStartedAt},
    {...order(a,'Guest A','別場','picked'),party:'another-party'},
  ]);
  const current=await get('bar/history?party=demo-night');
  assert.equal(current.code,200);assert.deepEqual(current.totals,{people:2,picked:2,ready:1,pending:2});
  assert.deepEqual(current.guests[0].recipes,[{id:'煎茶',name:'煎茶',cups:2}]);
  assert.equal(current.guests[0].orders.length,4);
  const all=await get('bar/history?party=demo-night&scope=all');
  assert.equal(all.totals.picked,3);assert.equal(all.guests.flatMap(g=>g.orders).length,8);
  assert.ok(all.guests.find(g=>g.name==='Guest B').orders.some(o=>o.status==='archived'&&o.previousStatus==='ready'));
  assert.notEqual(current.rev,all.rev);
  assert.equal((await get('bar/history?party=demo-night&scope=all&rev='+encodeURIComponent(all.rev))).unchanged,true);
  assert.equal((await get('bar/history?party=demo-night&scope=wrong')).code,400);
  assert.equal((await get('bar/history?party=missing')).code,404);
});

test('手動封存後本輪歸零，歷史已取杯數仍可查閱',async()=>{
  const p=await db.collection('parties').findOne({_id:'demo-night'});
  const r=await handle(new Request('http://x/api/admin/party/demo-night/reset',{method:'POST',body:JSON.stringify({confirm:true,expectedStartedAt:p.sessionStartedAt.toISOString()})}));
  assert.equal(r.status,200);
  assert.equal((await get('bar/history?party=demo-night')).totals.picked,0);
  const all=await get('bar/history?party=demo-night&scope=all');
  assert.equal(all.totals.picked,3);assert.equal(all.totals.ready,0);assert.equal(all.totals.pending,0);
});
