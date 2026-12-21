/* Padz v2 : configurateur, mini-jeu réflexe, barre d'achat */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var PRICES = { '2': 159.99, '4': 169.99 };
  var NAMES = { '2': '2 palettes', '4': '4 palettes' };
  // À RÉGLER : lien de paiement Mollie quand il existe (sinon message d'attente)
  var CHECKOUT_URL = '';
  var eur = function (n) { return n.toFixed(2).replace('.', ',') + '\u00a0€'; };

  /* ---------- Configurateur ---------- */
  var form = $('#lo-form');
  function state() {
    return { model: $('input[name="model"]:checked').value, color: $('input[name="color"]:checked').value };
  }
  function sync() {
    var s = state();
    $('#product-media').setAttribute('data-color', s.color);
    $('#total').textContent = eur(PRICES[s.model]);
    $('#bb-name').textContent = NAMES[s.model];
    $('#bb-price').textContent = eur(PRICES[s.model]);
    var poster = $('.lo-poster');
    if (poster) poster.src = 'assets/photos/dos-' + s.model + '-' + s.color + '.jpg';
    document.dispatchEvent(new CustomEvent('padz:config', { detail: s }));
  }
  form.addEventListener('change', sync);
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var s = state();
    if (CHECKOUT_URL) { location.href = CHECKOUT_URL + '?model=' + s.model + '&color=' + s.color; return; }
    $('#buy-msg').textContent = 'Bien choisi : Padz ' + NAMES[s.model] + ', ' + (s.color === 'noir' ? 'full noir' : 'blanc et noir') + '. Le paiement (Bancontact ou virement, via Mollie) arrive très vite.';
  });
  sync();

  /* ---------- Barre d'achat mobile ---------- */
  var bar = $('#buybar'), hero = $('.hero'), lo = $('#loadout');
  if ('IntersectionObserver' in window) {
    var heroOut = false, loIn = false;
    var upd = function () { bar.classList.toggle('on', heroOut && !loIn); };
    new IntersectionObserver(function (en) { heroOut = !en[0].isIntersecting; upd(); }).observe(hero);
    new IntersectionObserver(function (en) { loIn = en[0].isIntersecting; upd(); }, { threshold: .15 }).observe(lo);
  }

  /* ---------- Mini-jeu réflexe ---------- */
  var arena = $('#arena'), msg = $('.arena-msg', arena), roundEl = $('#round'), bestEl = $('#best');
  var res = $('#result');
  var ROUNDS = 3, phase = 'idle', round = 0, times = [], t0 = 0, timer = null;
  var best = null;
  try { best = parseInt(localStorage.getItem('padz-best'), 10) || null; } catch (e) {}
  if (best) bestEl.textContent = best + ' ms';

  function say(b, s) { msg.innerHTML = '<b>' + b + '</b><span>' + (s || '') + '</span>'; }
  function arm() {
    phase = 'wait'; arena.className = 'arena wait';
    say('Attends le vert…', 'manche ' + (round + 1) + ' / ' + ROUNDS);
    timer = setTimeout(function () {
      phase = 'go'; arena.className = 'arena go'; t0 = performance.now();
      say('Maintenant !');
    }, 1200 + Math.random() * 2300);
  }
  function rankOf(ms) {
    if (ms < 200) return 'Niveau pro';
    if (ms < 250) return 'Diamant';
    if (ms < 300) return 'Or';
    if (ms < 360) return 'Argent';
    return 'Bronze';
  }
  function finish() {
    phase = 'done'; arena.className = 'arena';
    var avg = Math.round(times.reduce(function (a, b) { return a + b; }, 0) / times.length);
    if (!best || avg < best) { best = avg; try { localStorage.setItem('padz-best', String(avg)); } catch (e) {} }
    bestEl.textContent = best + ' ms';
    say('Terminé', 'clique pour rejouer');
    $('#avg').textContent = avg;
    $('#rank').textContent = rankOf(avg);
    $('#rtxt').textContent = 'Ça, c\u2019est ton cerveau. Ensuite il reste le doigt : une gâchette d\u2019origine s\u2019enfonce de 7 mm avant de tirer. En mode clic souris, une Padz tire à 1,5 mm.';
    res.hidden = false; res.dataset.avg = avg;
    res.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  function hit() {
    if (phase === 'idle' || phase === 'done') { round = 0; times = []; res.hidden = true; roundEl.textContent = '0'; arm(); return; }
    if (phase === 'wait') {
      clearTimeout(timer); phase = 'early'; arena.className = 'arena';
      say('Trop tôt !', 'clique pour reprendre la manche');
      return;
    }
    if (phase === 'early') { arm(); return; }
    if (phase === 'go') {
      var ms = Math.round(performance.now() - t0);
      times.push(ms); round++; roundEl.textContent = String(round);
      if (round >= ROUNDS) { finish(); return; }
      phase = 'between'; arena.className = 'arena';
      say(ms + ' ms', 'clique pour la manche suivante');
      return;
    }
    if (phase === 'between') arm();
  }
  arena.addEventListener('pointerdown', function (e) { e.preventDefault(); hit(); });
  arena.addEventListener('keydown', function (e) { if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); hit(); } });
  $('#again').addEventListener('click', function () { phase = 'idle'; hit(); arena.focus(); });
  $('#share').addEventListener('click', function () {
    var txt = 'J\u2019ai fait ' + res.dataset.avg + ' ms au test réflexe Padz (' + $('#rank').textContent + '). Bats-moi :';
    var url = location.href.split('#')[0] + '#reflexe';
    var out = $('#share-msg');
    if (navigator.share) { navigator.share({ title: 'Test réflexe Padz', text: txt, url: url }).catch(function () {}); return; }
    var full = txt + ' ' + url;
    if (navigator.clipboard) navigator.clipboard.writeText(full).then(function () { out.textContent = 'Copié ! Colle-le sur Discord ou WhatsApp.'; }, function () { out.textContent = full; });
    else out.textContent = full;
  });
})();
