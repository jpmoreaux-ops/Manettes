/* Padz — vraies photos : dépose tes photos dans le dossier « photos » à côté de ce fichier.
   Noms attendus (en .jpg) : face-blanc, face-noir, dos-4-blanc, dos-4-noir, dos-2-blanc, dos-2-noir,
   gachette, atelier, galerie-1 à galerie-6. Si une photo manque, le dessin reste affiché. */
(function () {
  'use strict';
  var PHOTOS = {"atelier": "assets/photos/atelier.jpg", "dos-2-blanc": "assets/photos/dos-2-blanc.jpg", "dos-2-noir": "assets/photos/dos-2-noir.jpg", "dos-4-blanc": "assets/photos/dos-4-blanc.jpg", "dos-4-noir": "assets/photos/dos-4-noir.jpg", "face-blanc": "assets/photos/face-blanc.jpg", "face-noir": "assets/photos/face-noir.jpg", "gachette-noir": "assets/photos/gachette-noir.jpg", "gachette": "assets/photos/gachette.jpg", "galerie-1": "assets/photos/galerie-1.jpg", "galerie-2": "assets/photos/galerie-2.jpg", "galerie-3": "assets/photos/galerie-3.jpg", "galerie-4": "assets/photos/galerie-4.jpg", "galerie-5": "assets/photos/galerie-5.jpg", "galerie-6": "assets/photos/galerie-6.jpg"};  // v26 : photos intégrées dans la page (marche même ouverte seule)
  var DIR = 'assets/photos/';   // v24 : face, dos et schéma des gâchettes faits depuis notre modèle Blender   // v22 : photos du configurateur envoyées par Olivier (provisoires, voir photos-v22/A-LIRE.md)
  function model() {
    var m = document.querySelector('input[name="model"]:checked');
    return m ? m.value : '4';
  }
  function update(svg) {
    var holder = svg.closest('[data-color]');
    var color = holder ? holder.getAttribute('data-color') || 'blanc' : 'blanc';
    var name = svg.getAttribute('data-photo').replace('{color}', color).replace('{model}', model());
    if (color === 'noir' && PHOTOS[name + '-noir']) name += '-noir';  // v31 : image des gâchettes en version full noire
    var src = PHOTOS[name] || (DIR + name + '.jpg');
    if (svg._photoSrc === src) return;
    svg._photoSrc = src;
    var img = svg._photo;
    if (!img) {
      img = svg._photo = document.createElement('img');
      img.className = 'photo' + (svg.classList.contains('hero-pad') ? ' photo--hero' : '');
      img.alt = svg.getAttribute('aria-label') || '';
      if (!img.alt) img.setAttribute('aria-hidden', 'true');
      img.decoding = 'async';
    }
    img.onload = function () {
      if (svg._photoSrc !== src) return;
      if (!img.parentNode) svg.parentNode.insertBefore(img, svg.nextSibling);
      svg.classList.add('has-photo');
    };
    img.onerror = function () {
      if (svg._photoSrc !== src) return;
      if (img.parentNode) img.parentNode.removeChild(img);
      svg.classList.remove('has-photo');
    };
    img.src = src;
  }
  function scan() { Array.prototype.forEach.call(document.querySelectorAll('svg[data-photo]'), update); }
  scan();
  document.addEventListener('padz:config', function () { setTimeout(scan, 0); });
  // Le panier ajoute des vignettes : on les met à jour aussi
  var cartList = document.querySelector('.cart-items');
  if (cartList && 'MutationObserver' in window) new MutationObserver(scan).observe(cartList, { childList: true });
})();
