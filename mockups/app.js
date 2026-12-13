// Navigation entre les écrans des maquettes + petites interactions.
(function () {
  var items = document.querySelectorAll('[data-view]');
  var views = document.querySelectorAll('.view');
  var title = document.getElementById('view-title');
  var sub = document.getElementById('view-sub');

  function show(name) {
    views.forEach(function (v) { v.classList.toggle('on', v.id === 'view-' + name); });
    document.querySelectorAll('.nav-item').forEach(function (n) {
      n.classList.toggle('active', n.dataset.view === name);
    });
    var el = document.getElementById('view-' + name);
    if (el && title) {
      title.textContent = el.dataset.title || '';
      sub.textContent = el.dataset.sub || '';
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  items.forEach(function (el) {
    el.addEventListener('click', function (e) {
      e.preventDefault();
      show(el.dataset.view);
      if (el.dataset.view === 'login') document.body.classList.add('login-mode');
      else document.body.classList.remove('login-mode');
    });
  });

  // Sélecteur de profil dans l'écran de vente
  document.querySelectorAll('[data-profile]').forEach(function (card) {
    card.addEventListener('click', function () {
      document.querySelectorAll('[data-profile]').forEach(function (c) { c.classList.remove('picked'); });
      card.classList.add('picked');
      var price = card.dataset.price;
      var label = card.dataset.label;
      var amount = document.getElementById('sale-amount');
      var badge = document.getElementById('sale-profile');
      var recap = document.getElementById('sale-amount-profile');
      if (amount) amount.textContent = price;
      if (badge) badge.textContent = label;
      if (recap) recap.textContent = label;
    });
  });

  // Bascule des segments (filtres)
  document.querySelectorAll('.seg').forEach(function (seg) {
    seg.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        seg.querySelectorAll('button').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
      });
    });
  });
})();
