import admin from "firebase-admin";

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(
      JSON.parse(process.env.FIREBASE_KEY)
    ),
    databaseURL: process.env.FIREBASE_DB
  });
}

const db = admin.database();
const ADMIN_ID = Number(process.env.ADMIN_ID); // your Telegram ID

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { adminId, requestId, action } = req.body;

  // 🔐 Admin check
  if (Number(adminId) !== ADMIN_ID) {
    return res.status(403).json({ error: "Not authorized" });
  }

  const reqRef = db.ref("withdrawRequests/" + requestId);
  const snap = await reqRef.once("value");

  if (!snap.exists()) {
    return res.status(404).json({ error: "Request not found" });
  }

  const data = snap.val();

  if (data.status !== "pending") {
    return res.json({ msg: "Already processed" });
  }

  if (action === "approve") {
    // 💰 Deduct balance safely
    await db.ref("users/" + data.uid + "/balance")
      .transaction(b => {
        if ((b || 0) < data.amount) return b;
        return b - data.amount;
      });

    await reqRef