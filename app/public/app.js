// Panel GCFI WiFi Zone — consomme l'API /api/*
const $ = (sel) => document.querySelector(sel);
const content = $('#content');

let state = { me: null, types: [], selectedType: null, view: 'dashboard' };

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const fmt = (n) => new Intl.NumberFormat('fr-FR').format(Math.round(Number(n) || 0)) + ' F';
const fmtDate = (iso) => {
  const d = new Date(iso);
  const p = (x) => String(x).padStart(2, '0');
  return p(d.getDate()) + '/' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
};
const dayLabel = (iso) => {
  const d = new Date(iso + 'T00:00:00');
  return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
};

async function api(path, options = {}) {
  const res = await fetch('/api' + path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (res.status === 401) {
    window.location.href = '/login';
    throw new Error('Session expirée');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Erreur ' + res.status);
  return data;
}

function toast(message, kind = 'ok') {
  const el = $('#toast');
  el.textContent = message;
  el.className = 'toast show ' + kind;
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.className = 'toast'; }, 3200);
}

function setTitle(title, sub) {
  $('#view-title').textContent = title;
  $('#view-sub').textContent = sub;
}

// ---------------- Tableau de bord ----------------
async function viewDashboard() {
  setTitle('Tableau de bord', 'Bangui · ' + new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
  const d = await api('/dashboard');
  const max = Math.max(...d.trend.map((t) => t.revenue), 1);
  const diff = d.kpi.revenue_yesterday
    ? ((d.kpi.revenue_today - d.kpi.revenue_yesterday) / d.kpi.revenue_yesterday) * 100
    : null;

  content.innerHTML = `
    <div class="grid g4">
      <div class="card kpi">
        <div class="kpi-label">Recettes du jour</div>
        <div class="kpi-value">${new Intl.NumberFormat('fr-FR').format(d.kpi.revenue_today)} <small>FCFA</small></div>
        <div class="kpi-foot">${diff === null ? 'Première journée' : `<span class="${diff >= 0 ? 'up' : 'down'}">${diff >= 0 ? '▲' : '▼'} ${Math.abs(diff).toFixed(1)} %</span> vs hier (${fmt(d.kpi.revenue_yesterday)})`}</div>
      </div>
      <div class="card kpi">
        <div class="kpi-label">Tickets vendus aujourd'hui</div>
        <div class="kpi-value">${d.kpi.tickets_today}</div>
        <div class="kpi-foot">total ${d.kpi.tickets_total} depuis l'ouverture</div>
      </div>
      <div class="card kpi">
        <div class="kpi-label">Recettes de la semaine</div>
        <div class="kpi-value">${new Intl.NumberFormat('fr-FR').format(d.kpi.revenue_week)} <small>FCFA</small></div>
        <div class="kpi-foot">mois : ${fmt(d.kpi.revenue_month)}</div>
      </div>
      <div class="card kpi">
        <div class="kpi-label">Stock de tickets</div>
        <div class="kpi-value">${d.kpi.stock}</div>
        <div class="kpi-foot">${d.kpi.stock < 50 ? '<span class="warn" style="color:#fcd34d">stock bas</span>' : 'prêt à vendre'}</div>
      </div>
    </div>

    <div class="card" style="margin-top:16px">
      <div class="card-head">
        <div class="card-title">Recettes <span>14 derniers jours</span></div>
        <span class="badge blue">${fmt(d.kpi.revenue_total)} au total</span>
      </div>
      <div class="bars">
        ${d.trend.map((t) => `<div class="bar-wrap" title="${dayLabel(t.date)} · ${fmt(t.revenue)} · ${t.tickets} tickets">
          <div class="bar" style="height:${Math.max(3, Math.round((t.revenue / max) * 100))}%"></div>
        </div>`).join('')}
      </div>
      <div class="axis">${d.trend.map((t) => `<span>${dayLabel(t.date)}</span>`).join('')}</div>
    </div>

    <div class="card" style="margin-top:16px">
      <div class="card-head">
        <div class="card-title">Dernières ventes</div>
        <button class="btn btn-sm" data-go="vente">Vendre un ticket</button>
      </div>
      <div id="recent"><div class="muted">Chargement…</div></div>
    </div>`;

  const sales = await api('/sales');
  const rows = sales.slice(0, 6);
  $('#recent').innerHTML = rows.length ? `
    <table>
      <thead><tr><th>Date</th><th>Référence</th><th>Profil</th><th>Canal</th><th class="num">Montant</th><th>Statut</th></tr></thead>
      <tbody>${rows.map((s) => `<tr>
        <td>${fmtDate(s.created_at)}</td>
        <td class="mono">${esc(s.ref)}</td>
        <td>${esc(s.type_name)}</td>
        <td>${channelBadge(s)}</td>
        <td class="num">${fmt(s.amount)}</td>
        <td><span class="badge ok">Payé</span></td>
      </tr>`).join('')}</tbody>
    </table>` : '<div class="muted">Aucune vente pour le moment.</div>';
}

const channelBadge = (s) => {
  if (s.channel === 'cash') return '<span class="badge">Espèces</span>';
  if (s.channel === 'reseller') return '<span class="badge">Revendeur</span>';
  if (s.provider === 'telecel') return '<span class="badge blue">Telecel Money</span>';
  return '<span class="badge orange">Orange Money</span>';
};

// ---------------- Vente rapide ----------------
async function viewVente() {
  setTitle('Vente rapide', 'Comptoir · moins de 30 secondes');
  state.types = await api('/ticket-types');
  if (!state.selectedType && state.types.length) state.selectedType = state.types.find((t) => t.name.includes('24')) || state.types[0];

  content.innerHTML = `
    <div class="grid split">
      <div class="card">
        <div class="card-head"><div class="card-title">1. Choisir le profil</div>
          <span class="badge blue" id="sale-profile">${esc(state.selectedType?.name || 'Aucun')}</span></div>
        <div class="grid g2" style="gap:10px" id="type-grid">
          ${state.types.map((t) => `<div class="card ${t.id === state.selectedType?.id ? 'picked' : ''}" data-type="${t.id}" style="cursor:pointer;padding:14px">
            <div class="strong">${esc(t.name)}</div>
            <div class="muted">${fmt(t.price)} · stock ${t.stock}</div>
          </div>`).join('')}
        </div>

        <div class="section-title">2. Client</div>
        <div class="grid g2">
          <div class="field"><label>Numéro de téléphone</label><input class="input" id="msisdn" placeholder="+236 72 00 00 00"></div>
          <div class="field"><label>Montant</label><input class="input" id="sale-amount" value="${fmt(state.selectedType?.price || 0)}" readonly></div>
        </div>

        <div class="section-title">3. Encaisser</div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button class="btn btn-ok" data-pay="cash">Espèces</button>
          <button class="btn" style="border-color:#7c3f12;color:#fdba74" data-pay="orange">Orange Money</button>
          <button class="btn" style="border-color:#1e3a8a;color:#93c5fd" data-pay="telecel">Telecel Money</button>
        </div>
        <div class="hint" style="margin-top:12px">Le ticket n'est créé qu'après confirmation. En espèces, la vente est immédiate.</div>
      </div>

      <div class="card">
        <div class="card-head"><div class="card-title">Récapitulatif</div><span class="badge" id="sale-state">Prêt</span></div>
        <div class="kpi-label">Montant à encaisser</div>
        <div class="kpi-value" style="font-size:34px;margin-top:6px" id="amount-big">${fmt(state.selectedType?.price || 0)}</div>
        <div class="muted" style="margin-top:14px;line-height:1.8">
          Profil : <span class="strong" style="color:var(--text)" id="recap-type">${esc(state.selectedType?.name || '—')}</span><br>
          Caissier : <span class="strong" style="color:var(--text)">${esc(state.me.user.name)}</span><br>
          Devise : <span class="strong" style="color:var(--text)">FCFA (XAF)</span>
        </div>
        <div id="ticket-out" class="card" style="margin-top:16px;background:#0b1322;border-style:dashed">
          <div class="muted" style="font-size:11.5px;text-transform:uppercase;letter-spacing:1px">Aperçu du ticket</div>
          <div class="mono" style="font-size:20px;letter-spacing:2px;margin-top:10px">— — —</div>
          <div class="muted" style="font-size:12px;margin-top:6px">Le code apparaît après la vente.</div>
        </div>
      </div>
    </div>`;

  content.querySelectorAll('[data-type]').forEach((el) => {
    el.addEventListener('click', () => {
      state.selectedType = state.types.find((t) => t.id === Number(el.dataset.type));
      content.querySelectorAll('[data-type]').forEach((c) => c.classList.remove('picked'));
      el.classList.add('picked');
      $('#sale-profile').textContent = state.selectedType.name;
      $('#recap-type').textContent = state.selectedType.name;
      $('#amount-big').textContent = fmt(state.selectedType.price);
      $('#sale-amount').value = fmt(state.selectedType.price);
      $('#sale-state').textContent = 'Prêt';
    });
  });

  content.querySelectorAll('[data-pay]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const pay = btn.dataset.pay;
      const msisdn = $('#msisdn').value.trim();
      if (pay !== 'cash' && !msisdn) {
        toast('Saisissez le numéro du client', 'bad');
        return;
      }
      btn.disabled = true;
      try {
        const r = await api('/sales', {
          method: 'POST',
          body: JSON.stringify({
            ticket_type_id: state.selectedType.id,
            channel: pay === 'cash' ? 'cash' : 'online',
            provider: pay,
            msisdn,
          }),
        });
        $('#ticket-out').innerHTML = `
          <div class="badge ok" style="margin-bottom:10px">Vente ${esc(r.sale.ref)}</div>
          <div class="mono" style="font-size:24px;letter-spacing:2px">${esc(r.code)}</div>
          <div class="muted" style="font-size:12px;margin-top:8px">${esc(r.ticket_type)} · ${fmt(r.amount)}</div>`;
        $('#sale-state').textContent = 'Encaissé';
        toast('Ticket vendu et code généré');
        state.types = await api('/ticket-types');
      } catch (e) {
        toast(e.message, 'bad');
      } finally {
        btn.disabled = false;
      }
    });
  });
}

// ---------------- Tickets ----------------
async function viewTickets() {
  setTitle('Tickets', 'Génération locale, sans routeur connecté');
  state.types = await api('/ticket-types');
  const tickets = await api('/tickets');

  content.innerHTML = `
    <div class="grid split">
      <div class="card">
        <div class="card-head"><div class="card-title">Stock par tarif</div>
          <span class="badge">${state.types.reduce((a, t) => a + t.stock, 0)} disponibles</span></div>
        <table>
          <thead><tr><th>Tarif</th><th>Durée</th><th class="num">Prix</th><th class="num">Stock</th></tr></thead>
          <tbody>${state.types.map((t) => `<tr>
            <td class="strong">${esc(t.name)}</td>
            <td>${t.duration_min >= 1440 ? Math.round(t.duration_min / 1440) + ' jour(s)' : Math.round(t.duration_min / 60) + ' h'}</td>
            <td class="num">${fmt(t.price)}</td>
            <td class="num">${t.stock}</td>
          </tr>`).join('')}</tbody>
        </table>
      </div>

      <div class="card">
        <div class="card-head"><div class="card-title">Générer un lot</div></div>
        <div class="field"><label>Tarif</label><select class="input" id="gen-type">
          ${state.types.map((t) => `<option value="${t.id}">${esc(t.name)} — ${fmt(t.price)}</option>`).join('')}
        </select></div>
        <div class="field" style="margin-top:12px"><label>Quantité</label><input class="input" id="gen-qty" type="number" value="100" min="1" max="500"></div>
        <button class="btn btn-primary btn-block" style="margin-top:16px" id="gen-btn">Créer les tickets</button>
        <div class="hint" style="margin-top:10px">Les codes sont créés dans notre base. Ils fonctionnent dès que le routeur est relié.</div>
      </div>
    </div>

    <div class="card" style="margin-top:16px">
      <div class="card-head"><div class="card-title">Derniers tickets</div></div>
      <table>
        <thead><tr><th>Code</th><th>Tarif</th><th>Statut</th><th>Créé le</th></tr></thead>
        <tbody>${tickets.slice(0, 12).map((k) => `<tr>
          <td class="mono">${esc(k.code)}</td>
          <td>${esc(k.type_name)}</td>
          <td>${k.status === 'in_stock' ? '<span class="badge ok">En stock</span>' : '<span class="badge">Vendu</span>'}</td>
          <td>${fmtDate(k.created_at)}</td>
        </tr>`).join('') || '<tr><td colspan="4" class="muted">Aucun ticket.</td></tr>'}</tbody>
      </table>
    </div>`;

  $('#gen-btn').addEventListener('click', async () => {
    const btn = $('#gen-btn');
    btn.disabled = true;
    try {
      const r = await api('/tickets/generate', {
        method: 'POST',
        body: JSON.stringify({ ticket_type_id: Number($('#gen-type').value), quantity: Number($('#gen-qty').value) }),
      });
      toast(r.created + ' tickets créés');
      viewTickets();
    } catch (e) {
      toast(e.message, 'bad');
      btn.disabled = false;
    }
  });
}

// ---------------- Routeurs ----------------
async function viewRouteurs() {
  setTitle('Routeurs', 'Parc MikroTik');
  const routers = await api('/routers');
  content.innerHTML = `
    <div class="grid split">
      <div class="card">
        <div class="card-head"><div class="card-title">Parc</div><span class="badge">${routers.length} équipements</span></div>
        <table>
          <thead><tr><th>Nom</th><th>Modèle</th><th>Adresse</th><th>Statut</th></tr></thead>
          <tbody>${routers.map((r) => `<tr>
            <td class="strong">${esc(r.name)}</td>
            <td>${esc(r.model || '—')}</td>
            <td class="mono">${esc(r.host || '—')}</td>
            <td>${r.status === 'online'
              ? '<span class="badge ok"><span class="dot"></span>En ligne</span>'
              : '<span class="badge bad"><span class="dot"></span>Hors ligne</span>'}</td>
          </tr>`).join('')}</tbody>
        </table>
      </div>

      <div class="card">
        <div class="card-head"><div class="card-title">Ajouter un routeur</div></div>
        <div class="field"><label>Nom</label><input class="input" id="r-name" placeholder="GCFI-Bimbo"></div>
        <div class="field" style="margin-top:12px"><label>Adresse (VPN ou IP)</label><input class="input" id="r-host" placeholder="10.8.0.5"></div>
        <div class="field" style="margin-top:12px"><label>Modèle</label><input class="input" id="r-model" value="hAP ac²"></div>
        <button class="btn btn-primary btn-block" style="margin-top:16px" id="r-btn">Enregistrer</button>
      </div>
    </div>`;

  $('#r-btn').addEventListener('click', async () => {
    try {
      await api('/routers', {
        method: 'POST',
        body: JSON.stringify({ name: $('#r-name').value, host: $('#r-host').value, model: $('#r-model').value }),
      });
      toast('Routeur ajouté');
      viewRouteurs();
    } catch (e) {
      toast(e.message, 'bad');
    }
  });
}

// ---------------- Reversements ----------------
async function viewReversements() {
  setTitle('Reversements', 'Recettes à retirer vers vos comptes Mobile Money');
  const p = await api('/payouts');
  content.innerHTML = `
    <div class="grid split">
      <div class="card">
        <div class="card-head"><div class="card-title">Demander un retrait</div>
          <span class="badge ok">Disponible : ${fmt(p.available)}</span></div>
        <div class="field"><label>Compte de destination</label>
          <select class="input" id="p-account">
            <option value="orange">Orange Money — 72 12 34 56</option>
            <option value="telecel">Telecel Money — 75 98 76 54</option>
          </select></div>
        <div class="field" style="margin-top:12px"><label>Montant (FCFA)</label>
          <input class="input" id="p-amount" type="number" min="1000" step="500" value="50000"></div>
        <button class="btn btn-primary btn-block" style="margin-top:16px" id="p-btn">Envoyer la demande</button>
        <div class="hint" style="margin-top:10px">Versement en 5 à 30 minutes. Code de validation envoyé par SMS.</div>
      </div>

      <div class="card">
        <div class="card-head"><div class="card-title">Soldes</div></div>
        <div style="display:flex;flex-direction:column;gap:14px">
          <div style="display:flex;justify-content:space-between"><span class="muted">Orange Money</span><span class="strong">${fmt(p.balances.orange)}</span></div>
          <div style="display:flex;justify-content:space-between"><span class="muted">Telecel Money</span><span class="strong">${fmt(p.balances.telecel)}</span></div>
          <div style="display:flex;justify-content:space-between"><span class="muted">En attente</span><span class="strong" style="color:#fcd34d">${fmt(p.pending)}</span></div>
          <div style="border-top:1px solid var(--line-soft);padding-top:14px;display:flex;justify-content:space-between">
            <span class="strong">Disponible</span><span class="strong">${fmt(p.available)}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="card" style="margin-top:16px">
      <div class="card-head"><div class="card-title">Historique</div></div>
      <table>
        <thead><tr><th>Date</th><th>Compte</th><th class="num">Montant</th><th>Statut</th></tr></thead>
        <tbody>${p.history.map((h) => `<tr>
          <td>${fmtDate(h.created_at)}</td>
          <td>${h.account === 'telecel' ? 'Telecel Money' : 'Orange Money'}</td>
          <td class="num">${fmt(h.amount)}</td>
          <td>${h.status === 'done' ? '<span class="badge ok">Versé</span>' : h.status === 'rejected' ? '<span class="badge bad">Refusé</span>' : '<span class="badge warn">En cours</span>'}</td>
        </tr>`).join('') || '<tr><td colspan="4" class="muted">Aucun retrait.</td></tr>'}</tbody>
      </table>
    </div>`;

  $('#p-btn').addEventListener('click', async () => {
    try {
      await api('/payouts', {
        method: 'POST',
        body: JSON.stringify({ amount: Number($('#p-amount').value), account: $('#p-account').value }),
      });
      toast('Demande de retrait envoyée');
      viewReversements();
    } catch (e) {
      toast(e.message, 'bad');
    }
  });
}

// ---------------- Navigation ----------------
const views = { dashboard: viewDashboard, vente: viewVente, tickets: viewTickets, routeurs: viewRouteurs, reversements: viewReversements };

async function show(name) {
  state.view = name;
  document.querySelectorAll('.nav-item[data-view]').forEach((n) =>
    n.classList.toggle('active', n.dataset.view === name));
  content.innerHTML = '<div class="muted">Chargement…</div>';
  try {
    await views[name]();
  } catch (e) {
    content.innerHTML = '<div class="card"><div class="muted">' + esc(e.message) + '</div></div>';
  }
}

document.querySelectorAll('.nav-item[data-view]').forEach((el) => {
  el.addEventListener('click', () => show(el.dataset.view));
});

document.addEventListener('click', (e) => {
  const go = e.target.closest('[data-go]');
  if (go) show(go.dataset.go);
});

$('#logout').addEventListener('click', async () => {
  await fetch('/api/auth/logout', { method: 'POST' });
  window.location.href = '/login';
});

(async function boot() {
  try {
    state.me = await api('/me');
  } catch (e) {
    return;
  }
  $('#company-name').textContent = state.me.company.name;
  $('#currency-badge').textContent = state.me.company.currency;
  $('#user-name').textContent = state.me.user.name;
  $('#avatar').textContent = state.me.user.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();

  const routers = await api('/routers');
  $('#router-count').textContent = routers.length;
  const types = await api('/ticket-types');
  state.types = types;
  $('#stock-count').textContent = types.reduce((a, t) => a + t.stock, 0);

  show('dashboard');
})();
