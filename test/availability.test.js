import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {MongoMemoryServer} from 'mongodb-memory-server';
let mongo,handle,db;
before(async()=>{mongo=await MongoMemoryServer.create();process.env.MONGODB_URI=mongo.getUri();delete process.env.ADMIN_KEY;({handle}=await import('../lib/api.js'));db=await(await import('../lib/db.js')).getDb();});
after(async()=>{await mongo.stop();setTimeout(()=>process.exit(0),50);});
async function call(method,path,body){const r=await handle(new Request('http://x/api/'+path,{method,body:body&&JSON.stringify(body)}));return {code:r.status,...await r.json()};}
const p='demo-night';
test('打烊擋住新單但保留原單製作取酒，重新接單後恢復',async()=>{
 const {guest}=await call('POST','guests',{name:'關單測試'});
 const body={party:p,guestId:guest.id,recipeId:'lychee_sencha'};
 const {order}=await call('POST','orders',body);
 const count=await db.collection('orders').countDocuments();
 const closed=await call('POST',`party/${p}/availability`,{closed:true,expectedClosed:false});assert.equal(closed.code,200);
 for(const path of [`party/${p}/status`,`party/${p}`,'bar?party='+p]){const d=await call('GET',path);assert.equal(d.closed??d.party.closed,true);}
 const blocked=await call('POST','orders',body);assert.equal(blocked.code,409);assert.match(blocked.error,/打烊/);assert.equal(await db.collection('orders').countDocuments(),count);
 assert.equal((await call('POST',`orders/${order.id}/status`,{status:'making'})).code,200);
 assert.equal((await call('POST',`orders/${order.id}/status`,{status:'ready'})).code,200);
 assert.equal((await call('POST',`orders/${order.id}/picked`,{})).code,200);
 // 換日封存不會自行重新營業。
 await db.collection('parties').updateOne({_id:p},{$set:{sessionStartedAt:new Date(0)}});
 assert.equal((await call('GET','bar?party='+p)).party.closed,true);
 assert.equal((await call('POST',`party/${p}/availability`,{closed:false,expectedClosed:true})).code,200);
 assert.equal((await call('POST','orders',body)).code,200);
});
test('拒絕格式錯誤與另一裝置的舊開關狀態，只影響指定場次',async()=>{
 assert.equal((await call('POST',`party/${p}/availability`,{closed:'true',expectedClosed:false})).code,400);
 assert.equal((await call('POST',`party/${p}/availability`,{closed:true,expectedClosed:true})).code,409);
 await call('POST','admin/party',{slug:'other',name:'別場',date:'2026-10-24',recipes:['lychee_sencha']});
 await call('POST',`party/${p}/availability`,{closed:true,expectedClosed:false});
 assert.equal((await call('GET','party/other/status')).closed,false);
 assert.equal((await call('GET','party/missing/status')).code,404);
});
