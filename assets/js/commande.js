/* Padz : page de commande (choix, coordonnées, envoi vers Mollie) */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var PRICES = { '2': 159.99, '4': 169.99 };
  var NAMES = { '2': '2 palettes', '4': '4 palettes' };
  var COLORS = { blanc: 'blanc et noir', noir: 'full noir' };
  var eur = function (n) { return n.toFixed(2).replace('.', ',') + '\u00a0€'; };

  // Choix venant de la page d'accueil (?model=4&color=noir)
  var q = new URLSearchParams(location.search);
  if (PRICES[q.get('model')]) $('input[name="model"][value="' + q.get('model') + '"]').checked = true;
  if (COLORS[q.get('color')]) $('input[name="color"][value="' + q.get('color') + '"]').checked = true;

  function state() {
    return { model: $('input[name="model"]:checked').value, color: $('input[name="color"]:checked').value };
  }
  function sync() {
    var s = state(), p = eur(PRICES[s.model]);
    $('#co-item').textContent = 'Padz ' + NAMES[s.model] + ', ' + COLORS[s.color];
    $('#co-sub').textContent = p; $('#co-price').textContent = p; $('#co-pay-amt').textContent = p;
    $('#co-img').src = 'assets/photos/dos-' + s.model + '-' + s.color + '.jpg';
  }
  document.querySelectorAll('.co-choice input').forEach(function (i) { i.addEventListener('change', sync); });
  sync();

  var form = $('#co-form'), msg = $('#co-msg'), btn = $('#co-pay');
  var LABELS = { name: 'ton nom', email: 'ton e-mail', street: 'ta rue', postal: 'ton code postal', city: 'ta ville', country: 'ton pays', terms: 'l\u2019acceptation des conditions' };
  function fail(text) { btn.disabled = false; msg.classList.add('err'); msg.textContent = text; }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var s = state(), v = function (id) { return $('#co-' + id).value.trim(); };
    var payload = {
      model: s.model, color: s.color, method: $('input[name="method"]:checked', form).value, terms: $('#co-terms').checked,
      customer: { name: v('name'), email: v('email'), phone: v('phone'), street: v('street'), postal: v('postal'), city: v('city'), country: $('#co-country').value }
    };
    form.querySelectorAll('[aria-invalid]').forEach(function (el) { el.removeAttribute('aria-invalid'); });
    btn.disabled = true; msg.classList.remove('err'); msg.textContent = 'On prépare ton paiement…';
    fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, status: r.status, d: d }; }); })
      .then(function (x) {
        if (x.ok && x.d.checkoutUrl) { msg.textContent = 'Redirection vers Mollie…'; location.href = x.d.checkoutUrl; return; }
        if (x.d.error === 'invalid') {
          x.d.fields.forEach(function (f) { var el = $(f === 'terms' ? '#co-terms' : '#co-' + f); if (el) el.setAttribute('aria-invalid', 'true'); });
          fail('Vérifie ' + x.d.fields.map(function (f) { return LABELS[f] || f; }).join(', ') + '.');
          var first = form.querySelector('[aria-invalid="true"]'); if (first) first.focus();
          return;
        }
        fail(x.d.message || ('Le paiement n\u2019a pas pu démarrer (erreur ' + x.status + '). Réessaie dans un instant.'));
      })
      .catch(function () { fail('Pas de connexion. Réessaie dans un instant.'); });
  });
})();
