const express = require('express');
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const app = express();
const port = process.env.PORT || 3000;
const dataDir = path.join(__dirname, 'data');
const dbPath = path.join(dataDir, 'quotes.db');

fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(dbPath);
db.prepare(`
  CREATE TABLE IF NOT EXISTS quote_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    content TEXT NOT NULL,
    author TEXT NOT NULL,
    tags TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
`).run();

app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/quote', async (req, res) => {
  try {
    const response = await fetch('https://api.quotable.io/random?maxLength=140');

    if (!response.ok) {
      throw new Error(`Quote API returned ${response.status}`);
    }

    const data = await response.json();
    const quote = {
      content: data.content,
      author: data.author,
      tags: data.tags || []
    };

    const insert = db.prepare(
      'INSERT INTO quote_history (content, author, tags, created_at) VALUES (?, ?, ?, ?)'
    );
    insert.run(quote.content, quote.author, JSON.stringify(quote.tags), new Date().toISOString());

    res.json(quote);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to fetch a quote right now.' });
  }
});

app.get('/api/history', (req, res) => {
  const rows = db.prepare(
    'SELECT id, content, author, tags, created_at FROM quote_history ORDER BY id DESC LIMIT 10'
  ).all();

  const history = rows.map((row) => ({
    ...row,
    tags: JSON.parse(row.tags || '[]')
  }));

  res.json(history);
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(port, () => {
  console.log(`Quote app listening on http://localhost:${port}`);
});
