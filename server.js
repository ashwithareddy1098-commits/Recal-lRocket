const express = require("express");
const fs = require("fs");
const path = require("path");
const sm2 = require("./public/sm2");
const { buildSeedState } = require("./public/seedData");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "public")));

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function loadDB() {
  if (!fs.existsSync(DB_FILE)) {
    const seed = buildSeedState();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2));
    return seed;
  }
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
  } catch (_err) {
    const seed = buildSeedState();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2));
    return seed;
  }
}

function saveDB(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, utcDate: sm2.getTodayUTC() });
});

app.get("/api/state", (_req, res) => {
  const db = loadDB();
  db.user.streak = sm2.computeStreak(db.user.studyDates);
  res.json(db);
});

app.post("/api/state/sync", (req, res) => {
  const payload = req.body;
  if (!payload || !Array.isArray(payload.cards) || !Array.isArray(payload.decks)) {
    return res.status(400).json({ error: "Invalid state payload" });
  }
  saveDB(payload);
  res.json({ ok: true, state: payload });
});

app.post("/api/decks", (req, res) => {
  const name = String(req.body?.name || "").trim();
  if (!name) return res.status(400).json({ error: "Deck name is required" });
  const db = loadDB();
  if (!db.decks.includes(name)) db.decks.push(name);
  saveDB(db);
  res.json({ ok: true, decks: db.decks });
});

app.put("/api/decks/:name", (req, res) => {
  const oldName = decodeURIComponent(req.params.name);
  const newName = String(req.body?.name || "").trim();
  if (!newName) return res.status(400).json({ error: "New deck name is required" });
  const db = loadDB();
  db.decks = db.decks.map(d => (d === oldName ? newName : d));
  db.cards.forEach(c => {
    if (c.deck === oldName) c.deck = newName;
  });
  saveDB(db);
  res.json({ ok: true, decks: db.decks });
});

app.delete("/api/decks/:name", (req, res) => {
  const name = decodeURIComponent(req.params.name);
  const db = loadDB();
  db.decks = db.decks.filter(d => d !== name);
  db.cards = db.cards.filter(c => c.deck !== name);
  saveDB(db);
  res.json({ ok: true, decks: db.decks, cards: db.cards });
});

app.post("/api/cards", (req, res) => {
  const { deck, q, a } = req.body || {};
  if (!deck || !q || !a) return res.status(400).json({ error: "deck, q, and a are required" });
  const db = loadDB();
  const deckName = String(deck).trim();
  if (!db.decks.includes(deckName)) db.decks.push(deckName);
  const card = {
    id: "card-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
    deck: deckName,
    q: String(q).trim(),
    a: String(a).trim(),
    repetitions: 0,
    interval: 1,
    easeFactor: 2.5,
    nextReviewDate: sm2.getTodayUTC(),
    lastReviewedAt: null
  };
  db.cards.push(card);
  saveDB(db);
  res.json({ ok: true, card });
});

app.put("/api/cards/:id", (req, res) => {
  const db = loadDB();
  const card = db.cards.find(c => c.id === req.params.id);
  if (!card) return res.status(404).json({ error: "Card not found" });
  if (req.body.q !== undefined) card.q = String(req.body.q).trim();
  if (req.body.a !== undefined) card.a = String(req.body.a).trim();
  if (req.body.deck !== undefined) {
    card.deck = String(req.body.deck).trim();
    if (!db.decks.includes(card.deck)) db.decks.push(card.deck);
  }
  saveDB(db);
  res.json({ ok: true, card });
});

app.delete("/api/cards/:id", (req, res) => {
  const db = loadDB();
  db.cards = db.cards.filter(c => c.id !== req.params.id);
  saveDB(db);
  res.json({ ok: true });
});

app.post("/api/review", (req, res) => {
  const { cardId, grade, sessionCompleted } = req.body || {};
  const db = loadDB();
  const card = db.cards.find(c => c.id === cardId);
  if (!card) return res.status(404).json({ error: "Card not found" });

  const today = sm2.getTodayUTC();
  const result = sm2.calculateSM2(card, grade, today);
  card.easeFactor = result.easeFactor;
  card.repetitions = result.repetitions;
  card.interval = result.interval;
  card.nextReviewDate = result.nextReviewDate;
  card.lastReviewedAt = new Date().toISOString();

  if (!db.user.studyDates.includes(today)) {
    db.user.studyDates.push(today);
  }
  if (db.user.lastSessionDateUTC !== today) {
    db.user.reviewedToday = 0;
    db.user.lastSessionDateUTC = today;
  }

  const g = Math.max(0, Math.min(5, Number(grade)));
  const earnedPts = (g >= 3 ? 10 + g : 4) + (sessionCompleted ? 25 : 0);
  db.user.points += earnedPts;
  db.user.totalReviewed += 1;
  db.user.reviewedToday += 1;
  db.user.streak = sm2.computeStreak(db.user.studyDates, today);

  const me = db.leaders.find(l => l.isCurrentUser);
  if (me) {
    me.pts = db.user.points;
    me.streak = db.user.streak;
    me.reviewed = db.user.totalReviewed;
  }

  db.reviewLogs.push({
    cardId: card.id,
    deck: card.deck,
    grade: g,
    interval: card.interval,
    easeFactor: card.easeFactor,
    dateUTC: today,
    timestamp: card.lastReviewedAt
  });

  saveDB(db);
  res.json({ ok: true, card, user: db.user, leaders: db.leaders, earnedPts });
});

app.get("/api/leaderboard", (req, res) => {
  const db = loadDB();
  const sortBy = req.query.sortBy || "pts";
  const sorted = [...db.leaders].sort((a, b) => {
    if (sortBy === "streak") return b.streak - a.streak || b.pts - a.pts;
    if (sortBy === "reviewed") return b.reviewed - a.reviewed || b.pts - a.pts;
    return b.pts - a.pts || b.streak - a.streak || b.reviewed - a.reviewed;
  });
  res.json({ leaders: sorted });
});

app.post("/api/reset", (_req, res) => {
  const seed = buildSeedState();
  saveDB(seed);
  res.json({ ok: true, state: seed });
});

app.listen(PORT, () => {
  console.log(`RecallRocket server running at http://localhost:${PORT}`);
});
