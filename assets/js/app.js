/* Padz — interactions de la page d'accueil (prototype, sans paiement branché) */
(function () {
  'use strict';

  /* ---------- Réglages du lancement (à modifier ici) ---------- */
  var LAUNCH_DATE = new Date('2026-12-01T10:00:00+01:00'); // plus utilisé (précommande retirée)
  var PREORDER_DISCOUNT = 0;

  // 2 modèles : 4 palettes (kit eXtremeRate RISE4 Plus MAX) et 2 palettes
  var PRICES = { '2': 159.99, '4': 169.99 };
  var STAGE_LABELS = { '2': '2 palettes. Prix de joueur.', '4': '4 palettes. Prix de joueur.' };
  var LEADS = {
    '2': "L'essentiel des palettes, à moins de 200 €.",
    '4': 'Le setup complet. Pour ceux qui jouent pour gagner.'
  };
  var COLOR_NAMES = { blanc: 'Blanc et noir', noir: 'Full noir' };
  var MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

  var state = { model: '4', color: 'blanc' };
  var cart = [];

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function euro(n) {
    var opts = n % 1 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : {};
    return n.toLocaleString('fr-BE', opts) + ' €';
  }

  function isPrelaunch() { return false; } // précommande retirée

  function finalPrice(model) {
    var base = PRICES[model];
    return isPrelaunch() ? Math.round((base - PREORDER_DISCOUNT) * 100) / 100 : base;
  }

  function priceHTML(model) {
    if (!isPrelaunch()) return euro(PRICES[model]);
    return '<s>' + euro(PRICES[model]) + '</s> <span class="now">' + euro(finalPrice(model)) + '</span>';
  }

  function launchDateText() {
    var d = LAUNCH_DATE.getDate();
    return (d === 1 ? '1er' : d) + ' ' + MONTHS[LAUNCH_DATE.getMonth()];
  }

  /* ---------- Mode précommande / ventes ouvertes ---------- */
  function applyMode() {
    document.body.classList.toggle('is-live', !isPrelaunch());
    $$('[data-bind="launch-date"]').forEach(function (el) { el.textContent = launchDateText(); });
  }

  /* ---------- Compte à rebours ---------- */
  var timer = null;

  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function tick() {
    var left = LAUNCH_DATE.getTime() - Date.now();
    if (left <= 0) {
      clearInterval(timer);
      applyMode();
      render();
      renderCart();
      return;
    }
    var s = Math.floor(left / 1000);
    var parts = {
      d: Math.floor(s / 86400),
      h: Math.floor((s % 86400) / 3600),
      m: Math.floor((s % 3600) / 60),
      s: s % 60
    };
    $$('[data-countdown]').forEach(function (box) {
      ['d', 'h', 'm', 's'].forEach(function (u) {
        var el = $('[data-u="' + u + '"]', box);
        if (el) el.textContent = u === 'd' ? String(parts.d) : pad(parts[u]);
      });
    });
    // Badge J-x, aligné sur les jours du compte à rebours
    $$('[data-bind="badge-days"]').forEach(function (el) { el.textContent = parts.d > 0 ? 'J-' + parts.d : 'H-' + (parts.h + 1); });
  }

  /* ---------- Configurateur ---------- */
  function render() {
    var model = state.model;
    var cheapest = Object.keys(PRICES).sort(function (a, b) { return PRICES[a] - PRICES[b]; })[0];
    $$('[data-bind="model-name"]').forEach(function (el) { el.textContent = model + ' palettes'; });
    $$('[data-bind="color-name"]').forEach(function (el) { el.textContent = COLOR_NAMES[state.color]; });
    $$('[data-bind="stage-label"]').forEach(function (el) { el.textContent = STAGE_LABELS[model]; });
    $$('[data-bind="lead"]').forEach(function (el) { el.textContent = LEADS[model]; });
    $$('[data-only]').forEach(function (el) { el.hidden = el.getAttribute('data-only') !== model; });
    $$('.js-price').forEach(function (el) {
      var m = el.getAttribute('data-model');
      el.innerHTML = priceHTML(m === 'current' ? model : m);
    });
    $$('[data-bind="base-price-min"]').forEach(function (el) { el.textContent = euro(PRICES[cheapest]); });
    $$('[data-bind="pre-price-min"]').forEach(function (el) { el.textContent = euro(finalPrice(cheapest)); });
    $$('[data-bind="cta"]').forEach(function (el) {
      el.textContent = isPrelaunch() ? 'Précommander à ' + euro(finalPrice(model)) : 'Ajouter au panier';
    });
    $('#product-media').setAttribute('data-color', state.color);
    $$('.js-back').forEach(function (u) { u.setAttribute('href', '#pad-back-' + model); });
    ['model', 'color'].forEach(function (name) {
      $$('input[name="' + name + '"]').forEach(function (input) { input.checked = input.value === state[name]; });
    });
    document.dispatchEvent(new CustomEvent('padz:config', { detail: { model: state.model, color: state.color } }));
  }

  $$('input[name="model"], input[name="color"]').forEach(function (input) {
    input.addEventListener('change', function () {
      state[input.name] = input.value;
      render();
    });
  });

  // Liens et tuiles qui présélectionnent un modèle et/ou une couleur
  $$('[data-pick-model], [data-pick-color]').forEach(function (link) {
    link.addEventListener('click', function () {
      if (link.hasAttribute('data-pick-model')) state.model = link.getAttribute('data-pick-model');
      if (link.hasAttribute('data-pick-color')) state.color = link.getAttribute('data-pick-color');
      render();
    });
  });

  /* ---------- Galerie produit ---------- */
  var thumbs = $$('.thumb');
  thumbs.forEach(function (thumb) {
    thumb.addEventListener('click', function () {
      var view = thumb.getAttribute('data-view');
      thumbs.forEach(function (t) {
        var on = t === thumb;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      $$('.view').forEach(function (v) { v.classList.toggle('is-active', v.getAttribute('data-view') === view); });
    });
  });

  /* ---------- Barre de navigation ---------- */
  var header = $('.site-header');
  function onScroll() { header.classList.toggle('is-scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Menu plein écran (téléphone)
  var menuBtn = $('.menu-btn');
  var menu = $('#mobile-menu');

  function openMenu() {
    menu.hidden = false;
    document.body.classList.add('menu-open');
    menuBtn.setAttribute('aria-expanded', 'true');
    $('.mm-close').focus();
  }

  function closeMenu(restoreFocus) {
    if (menu.hidden) return;
    menu.hidden = true;
    document.body.classList.remove('menu-open');
    menuBtn.setAttribute('aria-expanded', 'false');
    if (restoreFocus) menuBtn.focus();
  }

  menuBtn.addEventListener('click', openMenu);
  $('.mm-close').addEventListener('click', function () { closeMenu(true); });
  $$('#mobile-menu a').forEach(function (a) { a.addEventListener('click', function () { closeMenu(false); }); });

  // Section en cours surlignée dans le menu
  var spyLinks = $$('[data-spy]');
  var visible = {};
  if ('IntersectionObserver' in window) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) { visible[entry.target.id] = entry.isIntersecting; });
      spyLinks.forEach(function (link) {
        var on = link.getAttribute('data-spy').split(' ').some(function (id) { return visible[id]; });
        link.classList.toggle('is-current', on);
        if (on) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    ['produit', 'setup', 'comparer', 'lancement', 'histoire', 'questions'].forEach(function (id) {
      var section = document.getElementById(id);
      if (section) observer.observe(section);
    });
  }

  /* ---------- Panier ---------- */
  var cartEl = $('#cart');
  var cartBtn = $('.cart-btn');
  var lastFocus = null;

  function openCart() {
    lastFocus = document.activeElement;
    document.body.classList.add('cart-open');
    cartEl.setAttribute('aria-hidden', 'false');
    $('.cart-head .icon-btn').focus();
  }

  function closeCart() {
    if (!document.body.classList.contains('cart-open')) return;
    document.body.classList.remove('cart-open');
    cartEl.setAttribute('aria-hidden', 'true');
    $('.cart-msg').textContent = '';
    if (lastFocus) lastFocus.focus();
  }

  function renderCart() {
    var list = $('.cart-items');
    var count = 0;
    var total = 0;
    list.innerHTML = '';

    cart.forEach(function (item, index) {
      var unit = finalPrice(item.model);
      count += item.qty;
      total += item.qty * unit;

      var details = COLOR_NAMES[item.color] + (item.qty > 1 ? ', x' + item.qty : '');
      var li = document.createElement('li');
      li.className = 'cart-item';
      li.innerHTML =
        '<div class="cart-thumb" data-color="' + item.color + '"><svg data-photo="face-{color}" viewBox="0 0 640 420" aria-hidden="true"><use href="#pad-front"/></svg></div>' +
        '<div><h3>Manette PS5 ' + item.model + ' palettes</h3>' +
        '<p>' + details + '</p>' +
        (isPrelaunch() ? '<p class="cart-pre">Précommande -10&nbsp;€</p>' : '') +
        '<button class="cart-remove" type="button" data-index="' + index + '">Retirer</button></div>' +
        '<p class="price">' + (isPrelaunch() ? '<s>' + euro(item.qty * PRICES[item.model]) + '</s>' : '') + euro(Math.round(item.qty * unit * 100) / 100) + '</p>';
      list.appendChild(li);
    });

    $('.cart-empty').hidden = cart.length > 0;
    $('.cart-foot').hidden = cart.length === 0;
    $('[data-bind="cart-total"]').textContent = euro(Math.round(total * 100) / 100);

    var badge = $('.cart-count');
    badge.hidden = count === 0;
    badge.textContent = count;
    cartBtn.setAttribute('aria-label', count === 0 ? 'Ouvrir le panier, vide' : 'Ouvrir le panier, ' + count + (count > 1 ? ' articles' : ' article'));
  }

  $('.add-to-cart').addEventListener('click', function () {
    var existing = cart.filter(function (i) {
      return i.model === state.model && i.color === state.color;
    })[0];
    if (existing) {
      existing.qty += 1;
    } else {
      cart.push({ model: state.model, color: state.color, qty: 1 });
    }
    renderCart();
    openCart();
  });

  $('.cart-items').addEventListener('click', function (e) {
    var btn = e.target.closest('.cart-remove');
    if (!btn) return;
    cart.splice(Number(btn.getAttribute('data-index')), 1);
    renderCart();
    $('.cart-head .icon-btn').focus();
  });

  cartBtn.addEventListener('click', openCart);
  $$('[data-close-cart]').forEach(function (el) { el.addEventListener('click', closeCart); });

  $$('.checkout').forEach(function (btn) {
    btn.addEventListener('click', function () {
      $('.cart-msg').textContent = 'Le paiement (Bancontact ou virement, via Mollie) sera branché à la mise en ligne.';
    });
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    closeMenu(true);
    closeCart();
  });

  /* ---------- Être prévenu du lancement ---------- */
  var form = $('.waitlist');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var input = $('#wl-email');
      var msg = $('.form-msg');
      if (!input.value.trim() || !input.checkValidity()) {
        input.setAttribute('aria-invalid', 'true');
        msg.textContent = 'Il manque ton e-mail, ou il y a une faute de frappe.';
        input.focus();
        return;
      }
      input.removeAttribute('aria-invalid');
      msg.textContent = "C'est noté. On te prévient le " + launchDateText() + ', jour du drop.';
      form.reset();
    });
  }

  applyMode();
  render();
  renderCart();
  if (isPrelaunch()) {
    tick();
    timer = setInterval(tick, 1000);
  }
})();
