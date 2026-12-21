// Vidéo du haut de page : si site/video/hero.mp4 existe, elle remplace la manette 3D
(function () {
  // v44 : la vidéo démarre quand le haut de page est vraiment à l'écran (pas avant), passe une fois,
  // puis la manette 3D prend le relais de face. Bouton « Revoir l'animation » pour la relancer.
  var v = document.querySelector('.hero-video');
  if (!v) return;
  var hv = v.closest('.hero-visual');
  v.muted = true; v.defaultMuted = true; v.setAttribute('muted', ''); v.playsInline = true;
  var ready = false, seen = false, started = false, dead = false;
  var replay = document.createElement('button');
  replay.type = 'button'; replay.className = 'hero-replay'; replay.textContent = '\u25B6 Revoir l\u2019animation';
  hv.appendChild(replay);
  function off() {
    if (dead) return; dead = true;
    hv.classList.remove('has-video'); if (v.parentNode) v.parentNode.removeChild(v);
    var c = hv.querySelector('.hero-caption'); if (c) c.remove(); replay.remove();
  }
  function start() {
    if (dead || !ready || !seen || started) return;
    started = true; hv.classList.add('has-video'); hv.classList.remove('video-done');
    try { v.currentTime = 0; } catch (e) {}
    var pr = v.play();
    if (pr && pr.catch) pr.catch(function () { off(); });   // lecture bloquée : on garde la 3D
  }
  v.addEventListener('loadeddata', function () { ready = true; hv.classList.add('has-video'); start(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { seen = true; start(); } }); }, { threshold: 0.45 }).observe(hv);
  } else { seen = true; }
  var cap = hv.querySelector('.hero-caption'), CAPS = [
    [1.6, 3.2, 'Grips antidérapants.', 'Ta prise ne glisse plus.'],
    [3.3, 5.8, "Jusqu'à 4 palettes.", 'Saute, recharge, vise sans lâcher les sticks.'],
    [5.95, 7.7, 'Gâchettes réglables.', 'Course longue : pour la conduite.'],
    [7.7, 8.55, 'Un curseur à glisser.', 'Et la course devient courte.'],
    [8.55, 9.6, 'Clic court.', 'Comme une souris, pour les FPS.']
  ], shown = -1;
  v.addEventListener('timeupdate', function () {
    if (!cap) return;
    var t = v.currentTime, k = -1;
    for (var i = 0; i < CAPS.length; i++) if (t >= CAPS[i][0] && t < CAPS[i][1]) k = i;
    if (k === shown) return; shown = k;
    if (k < 0) { cap.classList.remove('is-on'); return; }
    cap.querySelector('b').textContent = CAPS[k][2]; cap.querySelector('span').textContent = CAPS[k][3]; cap.classList.add('is-on');
  });
  v.addEventListener('ended', function () {
    var h = window.padz3dHero;
    if (h && h.rot && h.goal) { h.rot.yaw = h.goal.yaw = 0; h.rot.pitch = h.goal.pitch = 1.28; if (h.render) h.render(); }
    hv.classList.remove('has-video'); hv.classList.add('video-done'); started = false; shown = -1;
    if (cap) cap.classList.remove('is-on');
  });
  replay.addEventListener('click', function () { seen = true; start(); });
  var srcs = v.querySelectorAll('source');
  srcs[srcs.length - 1].addEventListener('error', off);
  v.addEventListener('error', off);
  if (v.readyState >= 2) { ready = true; hv.classList.add('has-video'); start(); } else if (v.networkState === 3) off();
})();
