require('dotenv').config();

const express = require('express');
const { DatabaseSync } = require('node:sqlite');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'media.db');
const UPLOADS_DIR = path.join(__dirname, 'public', 'uploads');

// Ensure directories exist
if (!fs.existsSync(path.dirname(DB_PATH))) fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// Database setup
const db = new DatabaseSync(DB_PATH);
db.exec(`
  CREATE TABLE IF NOT EXISTS media (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    cover_url TEXT,
    thoughts TEXT,
    rating REAL,
    creator TEXT,
    year INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

const VALID_CATEGORIES = ['Movies', 'TV Shows', 'Books', 'Video Games', 'Music'];

// File upload config
const storage = multer.diskStorage({
  destination: UPLOADS_DIR,
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, crypto.randomUUID() + ext);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.avif'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (file.mimetype.startsWith('image/') && allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only image files (jpg, png, gif, webp, avif) are allowed'));
    }
  }
});

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Admin auth middleware
function adminToken() {
  return crypto.createHmac('sha256', ADMIN_PASSWORD).update('media-shelf-admin').digest('hex');
}

function requireAdmin(req, res, next) {
  const token = req.headers['x-admin-token'];
  if (!token || token !== adminToken()) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

// POST /api/auth — verify password, return token
app.post('/api/auth', (req, res) => {
  const { password } = req.body;
  if (!password || password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'Wrong password' });
  }
  res.json({ token: adminToken() });
});

// GET /api/media — list all media
app.get('/api/media', (req, res) => {
  const rows = db.prepare('SELECT * FROM media ORDER BY created_at DESC').all();
  res.json(rows);
});

// GET /api/media/:id — get single item
app.get('/api/media/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM media WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Not found' });
  res.json(row);
});

// POST /api/media — create item
app.post('/api/media', requireAdmin, (req, res) => {
  const { title, category, cover_url, thoughts, rating, creator, year } = req.body;
  if (!title || !title.trim()) return res.status(400).json({ error: 'Title is required' });
  if (!VALID_CATEGORIES.includes(category)) return res.status(400).json({ error: 'Invalid category' });

  const parsedRating = rating != null && rating !== '' ? parseFloat(rating) : null;
  const parsedYear = year != null && year !== '' ? parseInt(year) : null;
  if (parsedRating != null && (isNaN(parsedRating) || parsedRating < 0 || parsedRating > 10)) {
    return res.status(400).json({ error: 'Rating must be between 0 and 10' });
  }

  const result = db.prepare(`
    INSERT INTO media (title, category, cover_url, thoughts, rating, creator, year)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(title.trim(), category, cover_url || null, thoughts || null, parsedRating, creator?.trim() || null, parsedYear);

  const row = db.prepare('SELECT * FROM media WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(row);
});

// PUT /api/media/:id — update item
app.put('/api/media/:id', requireAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM media WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Not found' });

  const { title, category, cover_url, thoughts, rating, creator, year } = req.body;
  if (!title || !title.trim()) return res.status(400).json({ error: 'Title is required' });
  if (!VALID_CATEGORIES.includes(category)) return res.status(400).json({ error: 'Invalid category' });

  const parsedRating = rating != null && rating !== '' ? parseFloat(rating) : null;
  const parsedYear = year != null && year !== '' ? parseInt(year) : null;
  if (parsedRating != null && (isNaN(parsedRating) || parsedRating < 0 || parsedRating > 10)) {
    return res.status(400).json({ error: 'Rating must be between 0 and 10' });
  }

  db.prepare(`
    UPDATE media SET title=?, category=?, cover_url=?, thoughts=?, rating=?, creator=?, year=?,
    updated_at=CURRENT_TIMESTAMP WHERE id=?
  `).run(title.trim(), category, cover_url || null, thoughts || null, parsedRating, creator?.trim() || null, parsedYear, req.params.id);

  const row = db.prepare('SELECT * FROM media WHERE id = ?').get(req.params.id);
  res.json(row);
});

// DELETE /api/media/:id — delete item
app.delete('/api/media/:id', requireAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM media WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Not found' });
  db.prepare('DELETE FROM media WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

// POST /api/upload — upload cover image
app.post('/api/upload', requireAdmin, upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  res.json({ url: `/uploads/${req.file.filename}` });
});

// GET /api/lookup?title=...&category=...
app.get('/api/lookup', async (req, res) => {
  const { title, category } = req.query;
  if (!title || !category) return res.status(400).json({ error: 'title and category required' });

  const TMDB_KEY = process.env.TMDB_API_KEY;
  const RAWG_KEY = process.env.RAWG_API_KEY;
  const jsonHeaders = { 'User-Agent': 'media-shelf/1.0', 'Accept': 'application/json' };

  try {
    let results = [];

    if (category === 'Movies') {
      if (!TMDB_KEY) return res.json({ no_key: true, provider: 'TMDB', results: [] });
      const data = await fetch(
        `https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(title)}&api_key=${TMDB_KEY}&language=en-US&include_adult=false`,
        { headers: jsonHeaders }
      ).then(r => r.json());
      results = (data.results || []).slice(0, 8).map(i => ({
        title: i.title,
        creator: null,
        year: i.release_date ? new Date(i.release_date).getFullYear() : null,
        cover_url: i.poster_path ? `https://image.tmdb.org/t/p/w500${i.poster_path}` : null,
      })).filter(i => i.title);
    }

    else if (category === 'TV Shows') {
      if (!TMDB_KEY) return res.json({ no_key: true, provider: 'TMDB', results: [] });
      const data = await fetch(
        `https://api.themoviedb.org/3/search/tv?query=${encodeURIComponent(title)}&api_key=${TMDB_KEY}&language=en-US`,
        { headers: jsonHeaders }
      ).then(r => r.json());
      results = (data.results || []).slice(0, 8).map(i => ({
        title: i.name,
        creator: null,
        year: i.first_air_date ? new Date(i.first_air_date).getFullYear() : null,
        cover_url: i.poster_path ? `https://image.tmdb.org/t/p/w500${i.poster_path}` : null,
      })).filter(i => i.title);
    }

    else if (category === 'Books') {
      const data = await fetch(
        `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(title)}&maxResults=8`,
        { headers: jsonHeaders }
      ).then(r => r.json());
      if (data.error) throw new Error(data.error.message);
      results = (data.items || []).slice(0, 8).map(i => {
        const info = i.volumeInfo || {};
        let cover = null;
        if (info.imageLinks?.thumbnail) {
          cover = info.imageLinks.thumbnail
            .replace('http://', 'https://')
            .replace('&edge=curl', '')
            .replace('zoom=1', 'zoom=3');
        }
        return {
          title: info.title,
          creator: info.authors?.[0] || null,
          year: info.publishedDate ? parseInt(info.publishedDate) : null,
          cover_url: cover,
        };
      }).filter(i => i.title);
    }

    else if (category === 'Music') {
      const data = await fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(title)}&media=music&entity=album&limit=8`,
        { headers: jsonHeaders }
      ).then(r => r.json());
      results = (data.results || []).map(i => ({
        title: i.collectionName,
        creator: i.artistName || null,
        year: i.releaseDate ? new Date(i.releaseDate).getFullYear() : null,
        cover_url: i.artworkUrl100 ? i.artworkUrl100.replace('100x100bb', '600x600bb') : null,
      })).filter(i => i.title);
    }

    else if (category === 'Video Games') {
      if (!RAWG_KEY) return res.json({ no_key: true, provider: 'RAWG', results: [] });
      const data = await fetch(
        `https://api.rawg.io/api/games?search=${encodeURIComponent(title)}&key=${RAWG_KEY}&page_size=8`,
        { headers: jsonHeaders }
      ).then(r => r.json());
      results = (data.results || []).map(i => ({
        title: i.name,
        creator: null,
        year: i.released ? new Date(i.released).getFullYear() : null,
        cover_url: i.background_image || null,
      })).filter(i => i.title);
    }

    res.json(results);
  } catch (err) {
    console.error('Lookup error:', err.message);
    res.status(500).json({ error: 'Lookup failed' });
  }
});

// Global error handler
app.use((err, req, res, next) => {
  console.error(err.message);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`\n  The Black Library running at http://localhost:${PORT}`);
  console.log(`  Admin panel:          http://localhost:${PORT}/admin.html`);
  console.log(`  Admin password:       ${ADMIN_PASSWORD}\n`);
});
