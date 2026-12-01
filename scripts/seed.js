// 用法：MONGODB_URI="..." npm run seed
import { getDb } from '../lib/db.js';
import { seed, SEED_PARTY } from '../lib/catalog.js';

await seed(await getDb());
console.log(`seed 完成，Party：/p/${SEED_PARTY.slug}`);
process.exit(0);
