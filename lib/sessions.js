const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const ACTIVE = ['queued', 'making', 'ready'];

// 台灣 UTC+8、07:00 換日，相當於 UTC 的前一天 23:00。
export function drinkingDay(now = new Date()) {
  const start = Math.floor((now.getTime() + HOUR_MS) / DAY_MS) * DAY_MS - HOUR_MS;
  return { start: new Date(start), next: new Date(start + DAY_MS), label: new Date(start + 8 * HOUR_MS).toISOString().slice(0, 10) };
}

export function sessionInfo(party, now = new Date()) {
  const day = drinkingDay(now);
  return { startedAt: party.sessionStartedAt, day: day.label, nextResetAt: day.next, timezone: 'Asia/Taipei', resetHour: 7 };
}

async function archiveBefore(db, party) {
  // 保留配方、原狀態、出杯／取酒時間及所有評論；只讓舊活動單退出吧台。
  const result = await db.collection('orders').updateMany({
    party: party._id, createdAt: { $lt: party.sessionStartedAt }, archivedAt: { $exists: false },
  }, [{ $set: {
    previousStatus: '$status',
    status: { $cond: [{ $in: ['$status', ACTIVE] }, 'archived', '$status'] },
    archivedAt: party.sessionStartedAt,
    archiveReason: party.sessionReason || 'daily',
  } }]);
  if (result.modifiedCount) {
    await db.collection('parties').updateOne({ _id: party._id }, { $inc: { rev: 1 } });
  }
}

export async function ensureSession(db, party, now = new Date()) {
  const day = drinkingDay(now);
  if (!party.sessionStartedAt || party.sessionStartedAt < day.start) {
    await db.collection('parties').updateOne({
      _id: party._id,
      $or: [{ sessionStartedAt: { $exists: false } }, { sessionStartedAt: { $lt: day.start } }],
    }, { $set: { sessionStartedAt: day.start, sessionReason: 'daily' }, $inc: { rev: 1 } });
  }
  // 每次重讀可接住同時發生的手動重置；封存可重試，中途失敗也不會漏單。
  party = await db.collection('parties').findOne({ _id: party._id });
  await archiveBefore(db, party);
  return db.collection('parties').findOne({ _id: party._id });
}

export async function resetSession(db, party, expectedStartedAt, now = new Date()) {
  if (expectedStartedAt !== party.sessionStartedAt.toISOString()) return null;
  const start = new Date(Math.max(now.getTime(), party.sessionStartedAt.getTime() + 1));
  const changed = await db.collection('parties').findOneAndUpdate({
    _id: party._id, sessionStartedAt: party.sessionStartedAt,
  }, { $set: { sessionStartedAt: start, sessionReason: 'manual' }, $inc: { rev: 1 } }, { returnDocument: 'after' });
  if (!changed) return null;
  await archiveBefore(db, changed);
  return db.collection('parties').findOne({ _id: party._id });
}
