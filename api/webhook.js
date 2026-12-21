// Padz : Mollie appelle cette adresse à chaque changement de statut d'un paiement.
// On ne croit jamais ce que dit l'appel : on relit le paiement chez Mollie avec notre clé.
// Les commandes payées se retrouvent dans le tableau de bord Mollie (description + coordonnées
// dans les métadonnées) et dans les logs Vercel.

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const key = process.env.MOLLIE_API_KEY;
  const id = String((req.body && req.body.id) || '');
  if (!key || !/^tr_[A-Za-z0-9]+$/.test(id)) return res.status(200).end();   // 200 : Mollie n'a pas à réessayer
  try {
    const r = await fetch(`https://api.mollie.com/v2/payments/${id}`, { headers: { Authorization: `Bearer ${key}` } });
    if (!r.ok) return res.status(500).end();                                    // Mollie réessaiera plus tard
    const p = await r.json();
    const m = p.metadata || {};
    console.log('Padz paiement', JSON.stringify({ id: p.id, status: p.status, ref: m.ref, montant: p.amount?.value, modele: m.model, coloris: m.color }));
    // À brancher plus tard : e-mail de confirmation au client et à l'atelier quand p.status === 'paid'.
    return res.status(200).end();
  } catch (e) {
    console.error('Webhook Mollie', e);
    return res.status(500).end();
  }
}
