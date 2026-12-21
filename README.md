# Padz — site vitrine & boutique

Manettes PS5 (DualSense) à palettes et gâchettes réglables, montées à la main en Belgique.

Site statique (HTML/CSS/JS, aucun build). La 3D tourne avec Three.js, hébergé dans le repo.

## Structure

```
index.html                 page unique
assets/css/v2.css          styles (+ polices hébergées localement)
assets/js/v2.js            configurateur, mini-jeu réflexe, barre d’achat
assets/js/viewer3d.js      manette 3D interactive (Three.js + glTF)
assets/3d/                 modèles .glb + textures de la manette
assets/photos/             rendus face/dos/gâchettes/galerie
assets/fonts/              Anton, Figtree, JetBrains Mono, Dela Gothic One (OFL)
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
- Vérifier la licence CGTrader du modèle DualSense : le .glb est téléchargeable par tous une fois en ligne.
