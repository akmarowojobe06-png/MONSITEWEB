import { requireUser } from './_shared/auth.mjs';
import { adminDb } from './_shared/firebase-admin.mjs';
import { cleanCart } from './_shared/validation.mjs';
import { stripeRequest } from './_shared/stripe.mjs';
import { buildCheckoutForm } from './_shared/checkout-form.mjs';
import { json } from './_shared/http.mjs';

export default async function handler(request) {
  if (request.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405);
  try {
    const user = await requireUser(request, { verifiedEmail: true });
    const { items } = await request.json();
    const cart = cleanCart(items);
    const refs = cart.map(x => adminDb.collection('products').doc(x.id));
    const snaps = await adminDb.getAll(...refs);
    const line = [];
    for (let i = 0; i < cart.length; i++) {
      const p = snaps[i].data();
      const q = cart[i].quantity;
      if (!p || p.active === false) throw new Error(Produit indisponible : ${cart[i].id});
      if (!Number.isInteger(p.priceCents) || p.priceCents < 1) throw new Error('Prix produit invalide côté serveur.');
      if ((Number(p.stock) || 0) < q) throw new Error(Stock insuffisant : ${p.nameFr || cart[i].id});
      line.push({ id: cart[i].id, quantity: q, name: p.nameFr || cart[i].id, priceCents: p.priceCents });
    }
    const origin = new URL(request.url).origin;
    const form = buildCheckoutForm(origin, user, line);
    const session = await stripeRequest('checkout/sessions', { method: 'POST', form });
    return json({ url: session.url, id: session.id });
  } catch (e) {
    console.error(e);
    return json({ error: e.message || 'Erreur serveur.' }, e.status || 400);
  }
}
export const config = { path: '/api/create-checkout' };
