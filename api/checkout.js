// Padz : crée un paiement Mollie (Bancontact ou virement) et renvoie le lien de paiement.
// La clé Mollie se règle dans Vercel : Settings > Environment Variables > MOLLIE_API_KEY
// (test_... pour essayer, live_... pour vendre). Elle ne doit jamais être écrite dans le code.

const PRICES = { '2': '159.99', '4': '169.99' };          // prix décidés ici, jamais par le navigateur
const MODELS = { '2': '2 palettes', '4': '4 palettes' };
const COLORS = { blanc: 'blanc et noir', noir: 'full noir' };
const METHODS = { bancontact: 'bancontact', virement: 'banktransfer' };
const COUNTRIES = { BE: 'Belgique', FR: 'France' };

const clean = (v, max = 120) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max);

export function validate(body) {
  const b = body || {};
  const c = b.customer || {};
  const order = {
    model: String(b.model), color: String(b.color), method: String(b.method),
    name: clean(c.name, 80), email: clean(c.email, 120).toLowerCase(), phone: clean(c.phone, 30),
    street: clean(c.street, 120), postal: clean(c.postal, 10), city: clean(c.city, 60), country: String(c.country),
    terms: b.terms === true
  };
  const errors = [];
  if (!PRICES[order.model]) errors.push('model');
  if (!COLORS[order.color]) errors.push('color');
  if (!METHODS[order.method]) errors.push('method');
  if (order.name.length < 3) errors.push('name');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(order.email)) errors.push('email');
  if (order.street.length < 4) errors.push('street');
  if (!/^[0-9A-Za-z -]{4,8}$/.test(order.postal)) errors.push('postal');
  if (order.city.length < 2) errors.push('city');
  if (!COUNTRIES[order.country]) errors.push('country');
  if (!order.terms) errors.push('terms');
  return { order, errors };
}

function address(o) {
  const parts = o.name.split(/\s+/);
  const given = parts.length > 1 ? parts.slice(0, -1).join(' ') : o.name;
  const family = parts.length > 1 ? parts[parts.length - 1] : o.name;
  return { givenName: given, familyName: family, email: o.email, streetAndNumber: o.street, postalCode: o.postal, city: o.city, country: o.country };
}

export function buildPayment(order, origin) {
  const ref = 'PZ-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
  return {
    amount: { currency: 'EUR', value: PRICES[order.model] },
    description: `Padz ${MODELS[order.model]} ${COLORS[order.color]} (${ref})`,
    method: METHODS[order.method],
    locale: 'fr_BE',
    billingAddress: address(order),
    shippingAddress: address(order),
    redirectUrl: `${origin}/merci.html?ref=${encodeURIComponent(ref)}&m=${order.method}`,
    webhookUrl: `${origin}/api/webhook`,
    metadata: {
      ref, model: order.model, color: order.color,
      name: order.name, email: order.email, phone: order.phone,
      address: `${order.street}, ${order.postal} ${order.city}, ${COUNTRIES[order.country]}`
    }
  };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'method' }); }
  const key = process.env.MOLLIE_API_KEY;
  if (!key) return res.status(503).json({ error: 'not_configured', message: 'Le paiement n’est pas encore activé.' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  const { order, errors } = validate(body);
  if (errors.length) return res.status(400).json({ error: 'invalid', fields: errors });

  const proto = req.headers['x-forwarded-proto'] || 'https';
  const origin = `${proto}://${req.headers['x-forwarded-host'] || req.headers.host}`;
  try {
    const call = body => fetch('https://api.mollie.com/v2/payments', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(async r => ({ r, p: await r.json().catch(() => ({})) }));
    const payment = buildPayment(order, origin);
    let { r, p } = await call(payment);
    // Si Mollie refuse les adresses (champ ou format), on réessaie avec le strict minimum.
    if (r.status === 422 && /address/i.test(String(p?.field || p?.detail))) {
      delete payment.billingAddress; delete payment.shippingAddress;
      ({ r, p } = await call(payment));
    }
    if (!r.ok || !p._links?.checkout?.href) {
      console.error('Mollie', r.status, p?.field, p?.detail || p?.title);
      const hint = r.status === 401 ? 'Clé Mollie refusée : vérifie MOLLIE_API_KEY dans Vercel.'
        : p?.detail ? 'Mollie : ' + String(p.detail).slice(0, 200)
        : 'Le paiement n’a pas pu démarrer. Réessaie dans un instant.';
      return res.status(502).json({ error: 'mollie', status: r.status, message: hint });
    }
    return res.status(200).json({ checkoutUrl: p._links.checkout.href });
  } catch (e) {
    console.error('Mollie fetch', e);
    return res.status(502).json({ error: 'mollie', message: 'Le paiement n’a pas pu démarrer. Réessaie dans un instant.' });
  }
}
