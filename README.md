# Padz — site vitrine & boutique

Manettes PS5 (DualSense) à palettes et gâchettes réglables, montées à la main en Belgique.

Site statique (HTML/CSS/JS, aucun build). La 3D tourne avec Three.js, hébergé dans le repo.

## Structure

```
index.html                 page unique
assets/css/style.css       styles (+ polices hébergées localement)
assets/js/app.js           configurateur, prix, panier, menu
assets/js/viewer3d.js      manette 3D interactive (Three.js + glTF)
assets/js/photos.js        photos du configurateur selon modèle/couleur
assets/js/ask.js           formulaire « Pose ta question »
assets/js/hero-video.js    vidéo d'intro du haut de page
assets/3d/                 modèles .glb + textures de la manette
assets/photos/             rendus face/dos/gâchettes/galerie
assets/video/hero.mp4      animation du haut de page
assets/fonts/              Figtree, Ubuntu, Dela Gothic One (OFL)
assets/vendor/three/       Three.js 0.187 (MIT)
vercel.json                en-têtes de sécurité + cache
```

## Lancer en local

```
python3 -m http.server 8000
```
puis ouvrir http://localhost:8000 (la 3D ne marche pas en ouvrant le fichier directement).

## Mise en ligne

Projet Vercel relié à ce repo : chaque push sur `main` publie le site.

## Reste à brancher

- `legal-v2.html` (mentions légales, CGV, rétractation…) : lié partout, absent du repo → 404.
- Paiement Mollie (bouton « Passer au paiement » = message d'attente).
- `CONTACT_EMAIL` dans `assets/js/ask.js` (vide : les questions ne partent nulle part).
- Vérifier la licence CGTrader du modèle DualSense : le .glb est téléchargeable par tous une fois en ligne.
