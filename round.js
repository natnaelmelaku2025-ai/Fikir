import admin from "firebase-admin";

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_KEY)),
    databaseURL: process.env.FIREBASE_DB
  });
}

const db = admin.database();
const ROUND_DURATION = 120000;
const DRAW_INTERVAL = 5000;

function drawUnique(drawn) {
  let n;
  do {
    n = Math.floor(Math.random() * 75) + 1;
  } while (drawn.includes(n));
  return n;
}

export default async function handler(req, res) {
  const ref = db.ref("currentRound");
  const snap = await ref.once("value");
  let round = snap.val();
  const now = Date.now();

  if (!round || !round.active) {
    round = {
      active: true,
      startTime: now,
      drawn: [],
      payout: 50
    };
    await ref.set(round);
    return res.json(round);
  }

  if (now - round.startTime >= ROUND_DURATION) {
    await ref.update({ active: false });
    return res.json({ status: "ended" });
  }

  const expected = Math.floor(
    (now - round.startTime) / DRAW_INTERVAL
  );

  while (round.drawn.length < expected) {
    round.drawn.push(drawUnique(round.drawn));
  }

  await ref.update({ drawn: round.drawn });

  res.json({
    drawn: round.drawn,
    remaining: ROUND_DURATION - (now - round.startTime)
  });
}