// Base de données GCFI WiFi Zone (SQLite natif de Node)
const { DatabaseSync } = require('node:sqlite');
const crypto = require('node:crypto');
const path = require('node:path');

const db = new DatabaseSync(path.join(__dirname, 'gcfi.db'));
db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS companies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'CF',
  currency TEXT NOT NULL DEFAULT 'XAF',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL REFERENCES companies(id),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'owner',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS routers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL REFERENCES companies(id),
  name TEXT NOT NULL,
  host TEXT,
  model TEXT,
  status TEXT NOT NULL DEFAULT 'offline',
  last_seen_at TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS ticket_types (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL REFERENCES companies(id),
  name TEXT NOT NULL,
  price INTEGER NOT NULL,
  duration_min INTEGER NOT NULL,
  down_kbps INTEGER NOT NULL DEFAULT 2048,
  up_kbps INTEGER NOT NULL DEFAULT 2048,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL REFERENCES companies(id),
  ticket_type_id INTEGER NOT NULL REFERENCES ticket_types(id),
  code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'in_stock',
  created_at TEXT NOT NULL,
  sold_at TEXT,
  sale_id INTEGER,
  UNIQUE (company_id, code)
);
CREATE TABLE IF NOT EXISTS sales (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL REFERENCES companies(id),
  ref TEXT NOT NULL,
  ticket_id INTEGER,
  ticket_type_id INTEGER NOT NULL REFERENCES ticket_types(id),
  user_id INTEGER,
  channel TEXT NOT NULL DEFAULT 'cash',
  provider TEXT NOT NULL DEFAULT 'cash',
  msisdn TEXT,
  amount INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'paid',
  created_at TEXT NOT NULL,
  UNIQUE (company_id, ref)
);
CREATE TABLE IF NOT EXISTS payouts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL REFERENCES companies(id),
  amount INTEGER NOT NULL,
  account TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL,
  user_id INTEGER,
  action TEXT NOT NULL,
  detail TEXT,
  created_at TEXT NOT NULL
);
`);

const now = () => new Date().toISOString();
const hash = (password) => {
  const salt = crypto.randomBytes(16).toString('hex');
  const key = crypto.scryptSync(password, salt, 32).toString('hex');
  return 'scrypt$' + salt + '$' + key;
};
const verify = (password, stored) => {
  const [alg, salt, key] = String(stored).split('$');
  if (alg !== 'scrypt' || !salt || !key) return false;
  const test = crypto.scryptSync(password, salt, 32);
  const ref = Buffer.from(key, 'hex');
  return test.length === ref.length && crypto.timingSafeEqual(test, ref);
};

// Générateur pseudo-aléatoire déterministe (démo reproductible)
let seed = 20261213;
const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;

function seedDatabase() {
  const existing = db.prepare('SELECT COUNT(*) AS n FROM companies').get();
  if (existing.n > 0) return;

  const t = now();
  const company = db.prepare(
    'INSERT INTO companies (name, country, currency, created_at) VALUES (?, ?, ?, ?)'
  ).run('GCFI Telecom', 'CF', 'XAF', t);
  const companyId = Number(company.lastInsertRowid);

  db.prepare(
    'INSERT INTO users (company_id, name, email, phone, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(companyId, 'Nadia Bangui', 'admin@gcfi.cf', '+236 72 12 34 56', hash('Gcfi2026!'), 'owner', t);

  const routers = [
    ['GCFI-Bangui-Centre', '10.8.0.2', 'RB4011iGS+', 'online'],
    ['GCFI-Mpoko', '10.8.0.3', 'hAP ac²', 'online'],
    ['GCFI-PK5', '10.8.0.4', 'hEX S', 'online'],
    ['GCFI-Bimbo', '10.8.0.5', 'hAP lite', 'offline'],
  ];
  const insRouter = db.prepare(
    'INSERT INTO routers (company_id, name, host, model, status, last_seen_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  routers.forEach(([name, host, model, status]) =>
    insRouter.run(companyId, name, host, model, status, t, t)
  );

  const types = [
    ['Pass 1 heure', 200, 60, 2048, 2048],
    ['Pass 3 heures', 500, 180, 4096, 2048],
    ['Pass 24 heures', 1500, 1440, 4096, 4096],
    ['Pass 7 jours', 5000, 10080, 8192, 4096],
  ];
  const insType = db.prepare(
    'INSERT INTO ticket_types (company_id, name, price, duration_min, down_kbps, up_kbps, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  const typeIds = types.map(([name, price, dur, down, up]) =>
    Number(insType.run(companyId, name, price, dur, down, up, t).lastInsertRowid)
  );

  // Stock de tickets
  const insTicket = db.prepare(
    'INSERT INTO tickets (company_id, ticket_type_id, code, status, created_at) VALUES (?, ?, ?, ?, ?)'
  );
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const makeCode = () => {
    let s = 'GCFI-';
    for (let i = 0; i < 4; i++) s += alphabet[Math.floor(rand() * alphabet.length)];
    return s + '-' + String(Math.floor(rand() * 90) + 10);
  };
  const stockPlan = [[0, 96], [1, 118], [2, 42], [3, 60]];
  for (const [idx, qty] of stockPlan) {
    let made = 0;
    while (made < qty) {
      try {
        insTicket.run(companyId, typeIds[idx], makeCode(), 'in_stock', t);
        made++;
      } catch (e) { /* code déjà pris */ }
    }
  }

  // Historique de ventes sur 14 jours
  const insSale = db.prepare(
    'INSERT INTO sales (company_id, ref, ticket_type_id, channel, provider, msisdn, amount, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  let counter = 900;
  for (let d = 13; d >= 0; d--) {
    const day = new Date(Date.now() - d * 86400000);
    const count = 34 + Math.floor(rand() * 46);
    for (let i = 0; i < count; i++) {
      const typeIdx = rand() < 0.12 ? 3 : rand() < 0.45 ? 0 : rand() < 0.7 ? 1 : 2;
      const type = types[typeIdx];
      const r = rand();
      const channel = r < 0.62 ? 'online' : r < 0.9 ? 'cash' : 'reseller';
      const provider = channel === 'cash' ? 'cash' : r < 0.8 ? 'orange' : 'telecel';
      const at = new Date(day);
      at.setHours(7 + Math.floor(rand() * 13), Math.floor(rand() * 60), 0, 0);
      insSale.run(
        companyId, 'VTE-' + (++counter), typeIds[typeIdx], channel, provider,
        channel === 'cash' ? null : '+236 7' + (Math.floor(rand() * 9)) + ' ' + Math.floor(rand() * 900000 + 100000),
        type[1], 'paid', at.toISOString()
      );
    }
  }

  // Un retrait déjà versé
  db.prepare(
    'INSERT INTO payouts (company_id, amount, account, status, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(companyId, 120000, 'orange', 'done', new Date(Date.now() - 86400000).toISOString());

  console.log('[db] base initialisée pour GCFI Telecom');
}

seedDatabase();

module.exports = { db, hash, verify, now };
