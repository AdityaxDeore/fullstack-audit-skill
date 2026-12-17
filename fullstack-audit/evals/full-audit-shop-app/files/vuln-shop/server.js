// Corner Shop — small storefront API + static frontend.
// Run: node server.js   (Node 22+, no dependencies)
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT || 4317);
const PUBLIC_DIR = path.join(__dirname, 'public');
const UPLOAD_DIR = path.join(__dirname, 'uploads');
const ADMIN_API_KEY = 'adm_live_7f3c9a2e5b8d41f6a0c2';

// ---------------------------------------------------------------- database
const db = new DatabaseSync(':memory:');
db.exec(`
  CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT UNIQUE, password_hash TEXT, salt TEXT, name TEXT, role TEXT DEFAULT 'customer');
  CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, description TEXT, price_cents INTEGER, image TEXT);
  CREATE TABLE orders (id INTEGER PRIMARY KEY, user_id INTEGER, product_id INTEGER, quantity INTEGER, total_cents INTEGER, shipping_address TEXT);
  CREATE TABLE reviews (id INTEGER PRIMARY KEY, product_id INTEGER, user_id INTEGER, body TEXT, created_at TEXT);
  CREATE TABLE sessions (token TEXT PRIMARY KEY, user_id INTEGER);
`);

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 32).toString('hex');
}
function createUser(email, password, name, role = 'customer') {
  const salt = crypto.randomBytes(16).toString('hex');
  db.prepare('INSERT INTO users (email, password_hash, salt, name, role) VALUES (?, ?, ?, ?, ?)')
    .run(email, hashPassword(password, salt), salt, name, role);
}
createUser('alice@example.com', 'alice-pass-123', 'Alice');
createUser('bob@example.com', 'bob-pass-456', 'Bob');
createUser('carol@example.com', 'carol-admin-789', 'Carol', 'admin');

const insertProduct = db.prepare('INSERT INTO products (name, description, price_cents, image) VALUES (?, ?, ?, ?)');
insertProduct.run('Ceramic Mug', 'Hand-glazed 350ml mug', 1800, '/img/mug.svg');
insertProduct.run('Linen Tote', 'Heavy linen shopping bag', 2400, '/img/tote.svg');
insertProduct.run('Desk Plant', 'Low-light pothos in a clay pot', 3200, '/img/plant.svg');

const insertOrder = db.prepare('INSERT INTO orders (user_id, product_id, quantity, total_cents, shipping_address) VALUES (?, ?, ?, ?, ?)');
insertOrder.run(1, 1, 2, 3600, 'Alice Smith, 12 Rose Lane, Springfield');
insertOrder.run(2, 3, 1, 3200, 'Bob Jones, 99 Oak Street, Shelbyville');

db.prepare('INSERT INTO reviews (product_id, user_id, body, created_at) VALUES (?, ?, ?, ?)')
  .run(1, 2, 'Lovely mug, keeps coffee warm.', new Date().toISOString());

// ---------------------------------------------------------------- helpers
function send(res, status, body, headers = {}) {
  const isJson = typeof body !== 'string' && !Buffer.isBuffer(body);
  res.writeHead(status, { 'Content-Type': isJson ? 'application/json' : 'text/plain; charset=utf-8', ...headers });
  res.end(isJson ? JSON.stringify(body) : body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1e6) req.destroy();
    });
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}); } catch (e) { reject(e); }
    });
  });
}

function currentUser(req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return null;
  const session = db.prepare('SELECT user_id FROM sessions WHERE token = ?').get(token);
  if (!session) return null;
  return db.prepare('SELECT id, email, name, role FROM users WHERE id = ?').get(session.user_id);
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain' };

function serveStatic(res, pathname) {
  const file = path.normalize(path.join(PUBLIC_DIR, pathname === '/' ? 'index.html' : pathname));
  if (!file.startsWith(PUBLIC_DIR + path.sep)) return send(res, 403, 'Forbidden');
  fs.readFile(file, (err, data) => {
    if (err) return send(res, 404, 'Not found');
    send(res, 200, data, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  });
}

// ---------------------------------------------------------------- routes
const routes = [];
const route = (method, pattern, handler) => {
  const keys = [];
  const rx = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  routes.push({ method, rx, keys, handler });
};

route('POST', '/api/login', async (req, res) => {
  const { email, password } = await readBody(req);
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email || ''));
  if (!user) return send(res, 401, { error: 'Invalid email or password' });
  const candidate = Buffer.from(hashPassword(String(password || ''), user.salt), 'hex');
  const stored = Buffer.from(user.password_hash, 'hex');
  if (!crypto.timingSafeEqual(candidate, stored)) return send(res, 401, { error: 'Invalid email or password' });
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, user.id);
  send(res, 200, { token, user: { id: user.id, name: user.name, role: user.role } });
});

route('GET', '/logout', async (req, res, params, query) => {
  const next = query.get('next') || '/';
  send(res, 302, '', { Location: next });
});

route('GET', '/api/products', async (req, res, params, query) => {
  const search = query.get('search') || '';
  const rows = db.prepare(`SELECT id, name, description, price_cents, image FROM products WHERE name LIKE '%${search}%' ORDER BY id`).all();
  send(res, 200, rows);
});

route('GET', '/api/products/:id', async (req, res, { id }) => {
  const product = db.prepare('SELECT id, name, description, price_cents, image FROM products WHERE id = ?').get(Number(id));
  if (!product) return send(res, 404, { error: 'Not found' });
  send(res, 200, product);
});

route('GET', '/api/products/:id/reviews', async (req, res, { id }) => {
  const rows = db.prepare(`SELECT r.id, r.body, r.created_at, u.name AS author FROM reviews r JOIN users u ON u.id = r.user_id WHERE r.product_id = ? ORDER BY r.id DESC`).all(Number(id));
  send(res, 200, rows);
});

route('POST', '/api/products/:id/reviews', async (req, res, { id }) => {
  const user = currentUser(req);
  if (!user) return send(res, 401, { error: 'Login required' });
  const { body } = await readBody(req);
  if (!body || String(body).length > 2000) return send(res, 400, { error: 'Review must be 1-2000 characters' });
  db.prepare('INSERT INTO reviews (product_id, user_id, body, created_at) VALUES (?, ?, ?, ?)')
    .run(Number(id), user.id, String(body), new Date().toISOString());
  send(res, 201, { ok: true });
});

route('GET', '/api/orders', async (req, res) => {
  const user = currentUser(req);
  if (!user) return send(res, 401, { error: 'Login required' });
  send(res, 200, db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC').all(user.id));
});

route('GET', '/api/orders/:id', async (req, res, { id }) => {
  const user = currentUser(req);
  if (!user) return send(res, 401, { error: 'Login required' });
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(id));
  if (!order) return send(res, 404, { error: 'Not found' });
  send(res, 200, order);
});

route('POST', '/api/orders', async (req, res) => {
  const user = currentUser(req);
  if (!user) return send(res, 401, { error: 'Login required' });
  const { productId, quantity, shippingAddress } = await readBody(req);
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty < 1 || qty > 20) return send(res, 400, { error: 'Quantity must be 1-20' });
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(Number(productId));
  if (!product) return send(res, 404, { error: 'Unknown product' });
  const info = insertOrder.run(user.id, product.id, qty, product.price_cents * qty, String(shippingAddress || ''));
  send(res, 201, { id: Number(info.lastInsertRowid), total_cents: product.price_cents * qty });
});

route('PATCH', '/api/me', async (req, res) => {
  const user = currentUser(req);
  if (!user) return send(res, 401, { error: 'Login required' });
  const body = await readBody(req);
  const columns = ['email', 'name', 'role'];
  const updates = Object.keys(body).filter((k) => columns.includes(k));
  for (const key of updates) {
    db.prepare(`UPDATE users SET ${key} = ? WHERE id = ?`).run(String(body[key]), user.id);
  }
  send(res, 200, db.prepare('SELECT id, email, name, role FROM users WHERE id = ?').get(user.id));
});

route('GET', '/api/admin/users', async (req, res) => {
  const user = currentUser(req);
  const keyOk = req.headers['x-api-key'] === ADMIN_API_KEY;
  if (!keyOk && (!user || user.role !== 'admin')) return send(res, 403, { error: 'Admins only' });
  send(res, 200, db.prepare('SELECT id, email, name, role FROM users ORDER BY id').all());
});

route('POST', '/api/admin/users/:id/role', async (req, res, { id }) => {
  const user = currentUser(req);
  if (!user) return send(res, 401, { error: 'Login required' });
  const { role } = await readBody(req);
  if (!['customer', 'admin'].includes(role)) return send(res, 400, { error: 'Unknown role' });
  db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, Number(id));
  send(res, 200, { ok: true });
});

route('GET', '/files', async (req, res, params, query) => {
  const name = query.get('name');
  if (!name) return send(res, 400, { error: 'name required' });
  fs.readFile(path.join(UPLOAD_DIR, name), (err, data) => {
    if (err) return send(res, 404, { error: 'File not found' });
    send(res, 200, data, { 'Content-Type': 'application/octet-stream' });
  });
});

// ---------------------------------------------------------------- server
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  for (const r of routes) {
    const m = r.method === req.method && url.pathname.match(r.rx);
    if (!m) continue;
    const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
    try {
      return await r.handler(req, res, params, url.searchParams);
    } catch (err) {
      console.error(err);
      return send(res, 500, { error: 'Something went wrong' });
    }
  }
  if (url.pathname.startsWith('/api/')) return send(res, 404, { error: 'Not found' });
  serveStatic(res, url.pathname);
});

server.listen(PORT, HOST, () => console.log(`Corner Shop running at http://${HOST}:${PORT}`));
