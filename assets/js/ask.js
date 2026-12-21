/* FAQ : « Pose ta question ». Pas encore de serveur : on ouvre l'appli e-mail de la personne.
   À RÉGLER : l'adresse qui reçoit les questions. */
(function () {
  'use strict';
  var CONTACT_EMAIL = '';   // ex. 'contact@tondomaine.be'
  var form = document.querySelector('.ask-form');
  if (!form) return;
  var email = form.querySelector('#ask-email'), q = form.querySelector('#ask-msg'), msg = form.querySelector('.ask-msg');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var okMail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());
    var okQ = q.value.trim().length > 3;
    email.setAttribute('aria-invalid', okMail ? 'false' : 'true');
    q.setAttribute('aria-invalid', okQ ? 'false' : 'true');
    if (!okMail) { msg.textContent = 'Il manque ton e-mail, ou il n\u2019est pas complet.'; email.focus(); return; }
    if (!okQ) { msg.textContent = '\u00c9cris ta question.'; q.focus(); return; }
    if (!CONTACT_EMAIL) { msg.textContent = 'Merci ! (Bient\u00f4t branch\u00e9 : on n\u2019a pas encore d\u2019adresse de contact.)'; return; }
    var body = q.value.trim() + '\n\n\u2014 ' + email.value.trim();
    window.location.href = 'mailto:' + CONTACT_EMAIL + '?subject=' + encodeURIComponent('Question sur padz') + '&body=' + encodeURIComponent(body);
    msg.textContent = 'Ton appli e-mail s\u2019ouvre avec ta question. Il ne reste qu\u2019\u00e0 l\u2019envoyer.';
  });
})();
