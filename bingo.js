import admin from "firebase-admin";

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_KEY)),
    databaseURL: process.env.FIREBASE_DB
  });
}

const db = admin.database();

export default async function handler(req, res) {
  const { uid, card, marked } = req.body;

  const roundSnap = await db.ref("currentRound").once("value");
  const round = roundSnap.val();

  if (!round || !round.active)
    return res.status(400).json({ error: "No active round" });

  if (!marked.every(n => round.drawn.includes(n)))
    return res.status(403).json({ error: "Invalid numbers" });

  const cardSnap = await db
    .ref("cardReservations/" + card)
    .once("value");

  if (cardSnap.val() !== uid)
    return res.status(403).json({ error: "Card not yours" });

  if (round.winner)
    return res.json({ msg: "Winner already declared" });

  await db.ref("currentRound").update({ winner: uid });

  await db.ref("users/" + uid + "/balance")
    .transaction(b => (b || 0) + round.payout);

  res.json({ win: true, payout: round.payout });
}