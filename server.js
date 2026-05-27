const express = require('express');
const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const STORAGE_DIR = process.env.STORAGE_DIR || path.join(__dirname, '.storage');
const DB_PATH = path.join(STORAGE_DIR, 'matrix.db');

fs.mkdirSync(STORAGE_DIR, { recursive: true });

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

let db;

function saveDb() {
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

async function start() {
  const SQL = await initSqlJs();

  if (fs.existsSync(DB_PATH)) {
    db = new SQL.Database(fs.readFileSync(DB_PATH));
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      label TEXT NOT NULL,
      score_x REAL NOT NULL,
      score_y REAL NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  app.get('/api/items', (req, res) => {
    const stmt = db.prepare('SELECT * FROM items ORDER BY id DESC');
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    res.json(rows);
  });

  app.post('/api/items', (req, res) => {
    const { label, score_x, score_y } = req.body;
    if (!label || score_x == null || score_y == null) {
      return res.status(400).json({ error: 'label, score_x et score_y sont requis' });
    }
    const sx = Math.min(10, Math.max(0, Number(score_x)));
    const sy = Math.min(10, Math.max(0, Number(score_y)));
    db.run('INSERT INTO items (label, score_x, score_y) VALUES (?, ?, ?)', [label, sx, sy]);
    saveDb();
    const stmt = db.prepare('SELECT * FROM items ORDER BY id DESC LIMIT 1');
    stmt.step();
    const item = stmt.getAsObject();
    stmt.free();
    res.status(201).json(item);
  });

  app.delete('/api/items/:id', (req, res) => {
    db.run('DELETE FROM items WHERE id = ?', [Number(req.params.id)]);
    saveDb();
    res.status(204).end();
  });

  app.listen(PORT, () => console.log(`Serveur démarré sur le port ${PORT}`));
}

start().catch(err => { console.error(err); process.exit(1); });
