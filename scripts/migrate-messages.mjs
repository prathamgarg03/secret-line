// One-off migration: move notes from the embedded `users.messages` array into the
// `messages` collection, keeping each note's _id and createdAt.
//
//   MONGODB_URI="mongodb+srv://..." node scripts/migrate-messages.mjs           # dry run
//   MONGODB_URI="mongodb+srv://..." node scripts/migrate-messages.mjs --apply
//
// Safe to re-run: notes are upserted by _id, and a user's array is only removed after
// all of its notes are confirmed in the new collection. Run it once before deploying,
// then once more right after, to catch notes sent to the old code in between.
import { MongoClient } from 'mongodb';

const uri = process.env.MONGODB_URI;
if (!uri) throw new Error('Set MONGODB_URI');
const apply = process.argv.includes('--apply');

const client = await MongoClient.connect(uri);
const db = client.db();
const users = db.collection('users');
const messages = db.collection('messages');

if (apply) await messages.createIndex({ userId: 1, createdAt: -1, _id: -1 });

let movedUsers = 0, movedNotes = 0;
const cursor = users.find({ 'messages.0': { $exists: true } }, { projection: { messages: 1 } });
for await (const user of cursor) {
  const notes = user.messages.map((m) => ({ _id: m._id, userId: user._id, content: m.content, createdAt: m.createdAt, __v: 0 }));
  movedUsers++; movedNotes += notes.length;
  if (!apply) continue;
  for (let i = 0; i < notes.length; i += 1000) {
    await messages.bulkWrite(notes.slice(i, i + 1000).map((n) => ({ updateOne: { filter: { _id: n._id }, update: { $setOnInsert: n }, upsert: true } })), { ordered: false });
  }
  const copied = await messages.countDocuments({ _id: { $in: notes.map((n) => n._id) } });
  if (copied !== notes.length) throw new Error(`user ${user._id}: copied ${copied}/${notes.length}, leaving the array in place`);
  // Pull only the notes we copied, so anything that arrived mid-run stays for the next run.
  await users.updateOne({ _id: user._id }, { $pull: { messages: { _id: { $in: notes.map((n) => n._id) } } } });
  await users.updateOne({ _id: user._id, messages: { $size: 0 } }, { $unset: { messages: '' } });
}
console.log(`${apply ? 'Moved' : 'Would move'} ${movedNotes} notes from ${movedUsers} users.${apply ? '' : ' Re-run with --apply to do it.'}`);
await client.close();
