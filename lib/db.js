import { MongoClient } from 'mongodb';
import { seed, RECIPES } from './catalog.js';
import { syncAdditions } from './additions-oct24.js';

let ready;

// 同一個 function instance 重用連線；連線失敗時清掉，下次請求再試
export function getDb() {
  ready ||= (async () => {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error('MONGODB_URI 沒有設定');
    const client = await new MongoClient(uri, { maxPoolSize: 10 }).connect();
    const db = client.db(process.env.MONGODB_DB || 'party');
    const orders = db.collection('orders');
    await Promise.all([
      // 同一場、狀態是 ready 的杯子不能放在同一號，防止取酒位重複分配
      orders.createIndex({ party: 1, slot: 1 }, { unique: true, partialFilterExpression: { status: 'ready' } }),
      // 舊杯可在待製作／調製中先占位，與出杯共用唯一號碼；取消、取走、封存後自動釋放。
      orders.createIndex({ party: 1, slot: 1 }, { name: 'active_slot_unique', unique: true,
        partialFilterExpression: { status: { $in: ['queued', 'making', 'ready'] }, slot: { $type: 'number' } } }),
      orders.createIndex({ party: 1, status: 1, createdAt: 1 }),
      orders.createIndex({ guest: 1, createdAt: -1 }),
      db.collection('guests').createIndex({ nameKey: 1 }, { unique: true }),
      db.collection('ratings').createIndex({ guest: 1, recipe: 1 }, { unique: true }),
    ]);
    // 新的資料庫第一次連上時自動寫入酒譜和第一場 Party，不用另外跑 seed
    if (!(await db.collection('recipes').estimatedDocumentCount())) await seed(db);
    await syncAdditions(db, RECIPES);
    return db;
  })().catch(e => { ready = null; throw e; });
  return ready;
}
