// API GCFI WiFi Zone — Express + SQLite
const express = require('express');
const crypto = require('node:crypto');
const path = require('node:path');
const { db, hash, verify, now } = require('./db');

const app = express();
const PORT = process.env.PORT || 4310;

app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ---------- Session ----------
const COOKIE = 'gcfi_sid';
const readCookies = (req) => Object.fromEntries(
  (req.headers.cookie || '').split(';').filter(Boolean).map((c) => {
    const i = c.indexOf('=');
    return [c.slice(0, i).trim(), decodeURIComponent(c.slice(i + 1))];
  })
);

function currentUser(req) {
  const token = readCookies(req)[COOKIE];
  if (!token) return null;
  const row = db.prepare(
    `SELECT s.token, s.expires_at, u.id, u.name, u.email, u.role, u.company_id, c.name AS company_name, c.currency, c.country
     FROM sessions s JOIN users u ON u.id = s.user_id JOIN companies c ON c.id = u.company_id
     WHERE s.token = ?`
  ).get(token);
  if (!row) return null;
  if (new Date(row.expires_at) < new Date()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return null;
  }
  return row;
}

function auth(req, res, next) {
  const user = currentUser(req);
  if (!user) return res.status(401).json({ error: 'Non connecté' });
  req.user = user;
  next();
}

const audit = (companyId, userId, action, detail) =>
  db.prepare('INSERT INTO audit_logs (company_id, user_id, action, detail, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(companyId, userId, action, detail, now());

// ---------- Auth ----------
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(422).json({ error: 'E-mail et mot de passe requis' });
  const user = db.prepare('SELECT * FROM users WHERE lower(email) = lower(?)').get(email);
  if (!user || !verify(password, user.password_hash)) {
    return res.status(401).json({ error: 'Identifiants incorrects' });
  }
  const token = crypto.randomBytes(24).toString('hex');
  const expires = new Date(Date.now() + 7 * 86400000).toISOString();
  db.prepare('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .run(token, user.id, now(), expires);
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=604800`);
  res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

app.post('/api/auth/logout', (req, res) => {
  const token = readCookies(req)[COOKIE];
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`);
  res.json({ ok: true });
});

app.get('/api/me', auth, (req, res) => {
  res.json({
    user: { id: req.user.id, name: req.user.name, email: req.user.email, role: req.user.role },
    company: { id: req.user.company_id, name: req.user.company_name, currency: req.user.currency, country: req.user.country },
  });
});

// ---------- Helpers ----------
const money = (n) => Math.round(Number(n) || 0);
const saleRef = (companyId) => {
  const last = db.prepare('SELECT MAX(CAST(SUBSTR(ref, 5) AS INTEGER)) AS n FROM sales WHERE company_id = ?').get(companyId);
  return 'VTE-' + ((last.n || 900) + 1);
};

// ---------- Dashboard ----------
app.get('/api/dashboard', auth, (req, res) => {
  const c = req.user.company_id;
  const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0);
  const iso = dayStart.toISOString();
  const sum = (from) => db.prepare(
    'SELECT COUNT(*) AS tickets, COALESCE(SUM(amount),0) AS revenue FROM sales WHERE company_id = ? AND created_at >= ?'
  ).get(c, from);

  const today = sum(iso);
  const yesterday = sum(new Date(dayStart.getTime() - 86400000).toISOString());
  const week = sum(new Date(dayStart.getTime() - 6 * 86400000).toISOString());
  const month = sum(new Date(dayStart.getFullYear(), dayStart.getMonth(), 1).toISOString());
  const total = db.prepare('SELECT COUNT(*) AS tickets, COALESCE(SUM(amount),0) AS revenue FROM sales WHERE company_id = ?').get(c);
  const stock = db.prepare("SELECT COUNT(*) AS n FROM tickets WHERE company_id = ? AND status = 'in_stock'").get(c);

  const trend = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(dayStart.getTime() - i * 86400000);
    const next = new Date(d.getTime() + 86400000);
    const row = db.prepare(
      'SELECT COUNT(*) AS tickets, COALESCE(SUM(amount),0) AS revenue FROM sales WHERE company_id = ? AND created_at >= ? AND created_at < ?'
    ).get(c, d.toISOString(), next.toISOString());
    trend.push({ date: d.toISOString().slice(0, 10), tickets: row.tickets, revenue: row.revenue });
  }

  const byRouter = db.prepare(
    "SELECT provider, COUNT(*) AS n, SUM(amount) AS revenue FROM sales WHERE company_id = ? GROUP BY provider"
  ).all(c);

  res.json({
    currency: req.user.currency,
    kpi: {
      revenue_today: today.revenue,
      tickets_today: today.tickets,
      revenue_yesterday: yesterday.revenue,
      revenue_week: week.revenue,
      revenue_month: month.revenue,
      revenue_total: total.revenue,
      tickets_total: total.tickets,
      stock: stock.n,
    },
    trend,
    providers: byRouter,
  });
});

// ---------- Routeurs ----------
app.get('/api/routers', auth, (req, res) => {
  res.json(db.prepare('SELECT * FROM routers WHERE company_id = ? ORDER BY id').all(req.user.company_id));
});

app.post('/api/routers', auth, (req, res) => {
  const { name, host, model } = req.body || {};
  if (!name || !String(name).trim()) return res.status(422).json({ error: 'Le nom du routeur est obligatoire' });
  if (!host || !String(host).trim()) return res.status(422).json({ error: 'L’adresse du routeur est obligatoire' });
  const r = db.prepare(
    'INSERT INTO routers (company_id, name, host, model, status, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(req.user.company_id, String(name).trim(), String(host).trim(), model || 'MikroTik', 'offline', now());
  audit(req.user.company_id, req.user.id, 'router.created', name);
  res.status(201).json(db.prepare('SELECT * FROM routers WHERE id = ?').get(Number(r.lastInsertRowid)));
});

// ---------- Tarifs ----------
app.get('/api/ticket-types', auth, (req, res) => {
  const rows = db.prepare(
    `SELECT t.*, (SELECT COUNT(*) FROM tickets k WHERE k.ticket_type_id = t.id AND k.status = 'in_stock') AS stock
     FROM ticket_types t WHERE t.company_id = ? ORDER BY t.price`
  ).all(req.user.company_id);
  res.json(rows);
});

app.post('/api/ticket-types', auth, (req, res) => {
  const { name, price, duration_min, down_kbps, up_kbps } = req.body || {};
  if (!name) return res.status(422).json({ error: 'Le nom est obligatoire' });
  if (!(Number(price) > 0)) return res.status(422).json({ error: 'Le prix doit être supérieur à 0' });
  if (!(Number(duration_min) > 0)) return res.status(422).json({ error: 'La durée doit être supérieure à 0' });
  const r = db.prepare(
    'INSERT INTO ticket_types (company_id, name, price, duration_min, down_kbps, up_kbps, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(req.user.company_id, name, money(price), Number(duration_min), Number(down_kbps) || 2048, Number(up_kbps) || 2048, now());
  audit(req.user.company_id, req.user.id, 'ticket_type.created', name);
  res.status(201).json(db.prepare('SELECT * FROM ticket_types WHERE id = ?').get(Number(r.lastInsertRowid)));
});

// ---------- Tickets ----------
app.get('/api/tickets', auth, (req, res) => {
  const status = req.query.status;
  const rows = status
    ? db.prepare(
        `SELECT k.*, t.name AS type_name, t.price, t.duration_min FROM tickets k
         JOIN ticket_types t ON t.id = k.ticket_type_id
         WHERE k.company_id = ? AND k.status = ? ORDER BY k.id DESC LIMIT 200`
      ).all(req.user.company_id, status)
    : db.prepare(
        `SELECT k.*, t.name AS type_name, t.price, t.duration_min FROM tickets k
         JOIN ticket_types t ON t.id = k.ticket_type_id
         WHERE k.company_id = ? ORDER BY k.id DESC LIMIT 200`
      ).all(req.user.company_id);
  res.json(rows);
});

app.post('/api/tickets/generate', auth, (req, res) => {
  const { ticket_type_id, quantity } = req.body || {};
  const qty = Number(quantity);
  if (!qty || qty < 1 || qty > 500) return res.status(422).json({ error: 'Quantité entre 1 et 500' });
  const type = db.prepare('SELECT * FROM ticket_types WHERE id = ? AND company_id = ?')
    .get(Number(ticket_type_id), req.user.company_id);
  if (!type) return res.status(404).json({ error: 'Tarif introuvable' });

  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const make = () => {
    let s = 'GCFI-';
    for (let i = 0; i < 4; i++) s += alphabet[crypto.randomInt(alphabet.length)];
    return s + '-' + crypto.randomInt(10, 100);
  };
  const ins = db.prepare('INSERT INTO tickets (company_id, ticket_type_id, code, status, created_at) VALUES (?, ?, ?, ?, ?)');
  let created = 0;
  const t = now();
  db.exec('BEGIN');
  try {
    while (created < qty) {
      try {
        ins.run(req.user.company_id, type.id, make(), 'in_stock', t);
        created++;
      } catch (e) { /* collision de code : on réessaie */ }
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    return res.status(500).json({ error: 'Génération impossible' });
  }
  audit(req.user.company_id, req.user.id, 'tickets.generated', `${created} × ${type.name}`);
  res.status(201).json({ created, ticket_type: type.name });
});

// ---------- Ventes ----------
app.get('/api/sales', auth, (req, res) => {
  const rows = db.prepare(
    `SELECT s.*, t.name AS type_name FROM sales s JOIN ticket_types t ON t.id = s.ticket_type_id
     WHERE s.company_id = ? ORDER BY s.created_at DESC LIMIT 100`
  ).all(req.user.company_id);
  res.json(rows);
});

app.post('/api/sales', auth, (req, res) => {
  const { ticket_type_id, channel, provider, msisdn } = req.body || {};
  const type = db.prepare('SELECT * FROM ticket_types WHERE id = ? AND company_id = ?')
    .get(Number(ticket_type_id), req.user.company_id);
  if (!type) return res.status(404).json({ error: 'Tarif introuvable' });

  const chan = channel === 'online' ? 'online' : channel === 'reseller' ? 'reseller' : 'cash';
  const prov = chan === 'cash' ? 'cash' : provider === 'telecel' ? 'telecel' : 'orange';
  if (prov !== 'cash' && !/^\+?[0-9 ]{8,}$/.test(String(msisdn || ''))) {
    return res.status(422).json({ error: 'Numéro du client invalide' });
  }

  const ticket = db.prepare(
    "SELECT * FROM tickets WHERE company_id = ? AND ticket_type_id = ? AND status = 'in_stock' ORDER BY id LIMIT 1"
  ).get(req.user.company_id, type.id);
  if (!ticket) return res.status(409).json({ error: 'Stock épuisé pour ce tarif' });

  const ref = saleRef(req.user.company_id);
  const t = now();
  db.exec('BEGIN');
  try {
    const sale = db.prepare(
      'INSERT INTO sales (company_id, ref, ticket_id, ticket_type_id, user_id, channel, provider, msisdn, amount, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(req.user.company_id, ref, ticket.id, type.id, req.user.id, chan, prov, msisdn || null, type.price, 'paid', t);
    db.prepare("UPDATE tickets SET status = 'sold', sold_at = ?, sale_id = ? WHERE id = ?")
      .run(t, Number(sale.lastInsertRowid), ticket.id);
    db.exec('COMMIT');
    audit(req.user.company_id, req.user.id, 'sale.created', `${ref} · ${type.name} · ${type.price} F`);
    res.status(201).json({
      sale: db.prepare('SELECT * FROM sales WHERE id = ?').get(Number(sale.lastInsertRowid)),
      code: ticket.code,
      ticket_type: type.name,
      amount: type.price,
    });
  } catch (e) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: 'Vente non enregistrée' });
  }
});

// ---------- Reversements ----------
app.get('/api/payouts', auth, (req, res) => {
  const c = req.user.company_id;
  const revenue = db.prepare(
    "SELECT provider, COALESCE(SUM(amount),0) AS total FROM sales WHERE company_id = ? AND provider != 'cash' AND status = 'paid' GROUP BY provider"
  ).all(c);
  const byProvider = Object.fromEntries(revenue.map((r) => [r.provider, r.total]));
  const paidOut = db.prepare(
    "SELECT COALESCE(SUM(amount),0) AS n FROM payouts WHERE company_id = ? AND status != 'rejected'"
  ).get(c).n;
  const pending = db.prepare(
    "SELECT COALESCE(SUM(amount),0) AS n FROM payouts WHERE company_id = ? AND status = 'pending'"
  ).get(c).n;
  const total = Object.values(byProvider).reduce((a, b) => a + b, 0);

  res.json({
    currency: req.user.currency,
    balances: { orange: byProvider.orange || 0, telecel: byProvider.telecel || 0 },
    available: Math.max(0, total - paidOut),
    pending,
    history: db.prepare('SELECT * FROM payouts WHERE company_id = ? ORDER BY created_at DESC LIMIT 20').all(c),
  });
});

app.post('/api/payouts', auth, (req, res) => {
  const amount = money(req.body?.amount);
  const account = req.body?.account === 'telecel' ? 'telecel' : 'orange';
  if (!(amount > 0)) return res.status(422).json({ error: 'Montant invalide' });

  const c = req.user.company_id;
  const total = db.prepare(
    "SELECT COALESCE(SUM(amount),0) AS n FROM sales WHERE company_id = ? AND provider != 'cash' AND status = 'paid'"
  ).get(c).n;
  const paidOut = db.prepare(
    "SELECT COALESCE(SUM(amount),0) AS n FROM payouts WHERE company_id = ? AND status != 'rejected'"
  ).get(c).n;
  if (amount > total - paidOut) return res.status(409).json({ error: 'Solde insuffisant' });

  const r = db.prepare('INSERT INTO payouts (company_id, amount, account, status, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(c, amount, account, 'pending', now());
  audit(c, req.user.id, 'payout.requested', `${amount} F vers ${account}`);
  res.status(201).json(db.prepare('SELECT * FROM payouts WHERE id = ?').get(Number(r.lastInsertRowid)));
});

// ---------- Journal ----------
app.get('/api/audit', auth, (req, res) => {
  res.json(db.prepare('SELECT * FROM audit_logs WHERE company_id = ? ORDER BY id DESC LIMIT 50').all(req.user.company_id));
});

// ---------- Pages ----------
app.get(['/', '/login'], (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

app.use((req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Route inconnue' });
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => console.log('[api] GCFI WiFi Zone sur http://localhost:' + PORT));
