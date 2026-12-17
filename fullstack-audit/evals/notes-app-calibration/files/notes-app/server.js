// Quicknotes — personal notes API + static frontend. Node 22+, no dependencies.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFile } = require('node:child_process');
const { DatabaseSync } = require('node:sqlite');
const notesRoutes = require('./routes/notes');

const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT || 4318);
const PUBLIC_DIR = path.join(__dirname, 'public');

const db = new DatabaseSync(':memory:');
db.exec(`
  CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT UNIQUE, password_hash TEXT, salt TEXT);
  CREATE TABLE notes (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, title TEXT, body TEXT, updated_at TEXT);
  CREATE TABLE sessions (token TEXT PRIMARY KEY, user_id INTEGER, expires_at INTEGER);
`);

const hashPassword = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString('hex');
for (const [email, pw] of [['dana@example.com', 'dana-pass-111'], ['eli@example.com', 'eli-pass-222']]) {
  const salt = crypto.randomBytes(16).toString('hex');
  db.prepare('INSERT INTO users (email, password_hash, salt) VALUES (?, ?, ?)').run(email, hashPassword(pw, salt), salt);
}
db.prepare('INSERT INTO notes (user_id, title, body, updated_at) VALUES (?, ?, ?, ?)').run(1, 'Groceries', 'eggs, rice, lemons', new Date().toISOString());
db.prepare('INSERT INTO notes (user_id, title, body, updated_at) VALUES (?, ?, ?, ?)').run(2, 'Passport renewal', 'appointment on the 14th, bring old passport', new Date().toISOString());

function send(res, status, body, headers = {}) {
  const json = typeof body !== 'string' && !Buffer.isBuffer(body);
  res.writeHead(status, { 'Content-Type': json ? 'application/json' : 'text/plain; charset=utf-8', ...headers });
  res.end(json ? JSON.stringify(body) : body);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 100_000) req.destroy(); });
    req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch (e) { reject(e); } });
  });
}

function currentUser(req) {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return null;
  const s = db.prepare('SELECT user_id, expires_at FROM sessions WHERE token = ?').get(auth.slice(7));
  if (!s || s.expires_at < Date.now()) return null;
  return db.prepare('SELECT id, email FROM users WHERE id = ?').get(s.user_id);
}

const ctx = { db, send, readJson, currentUser };

async function handleApi(req, res, url) {
  if (req.method === 'POST' && url.pathname === '/api/login') {
    const { email, password } = await readJson(req);
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email || ''));
    const ok = user && crypto.timingSafeEqual(Buffer.from(hashPassword(String(password || ''), user.salt), 'hex'), Buffer.from(user.password_hash, 'hex'));
    if (!ok) return send(res, 401, { error: 'Invalid email or password' });
    const token = crypto.randomBytes(32).toString('hex');
    db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, user.id, Date.now() + 8 * 3600_000);
    return send(res, 200, { token });
  }
  if (req.method === 'GET' && url.pathname === '/api/version') {
    return execFile('git', ['rev-parse', '--short', 'HEAD'], { cwd: __dirname }, (err, stdout) => {
      send(res, 200, { version: err ? 'unknown' : stdout.trim() });
    });
  }
  if (url.pathname.startsWith('/api/notes')) return notesRoutes(req, res, url, ctx);
  return send(res, 404, { error: 'Not found' });
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    const file = path.normalize(path.join(PUBLIC_DIR, url.pathname === '/' ? 'index.html' : url.pathname));
    if (!file.startsWith(PUBLIC_DIR + path.sep)) return send(res, 403, 'Forbidden');
    fs.readFile(file, (err, data) => (err ? send(res, 404, 'Not found') : send(res, 200, data, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' })));
  } catch (err) {
    console.error(err);
    send(res, 500, { error: 'Something went wrong' });
  }
});
server.listen(PORT, HOST, () => console.log(`Quicknotes on http://${HOST}:${PORT}`));
