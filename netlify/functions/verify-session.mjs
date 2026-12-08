import { requireUser } from './_shared/auth.mjs';
import { stripeRequest } from './_shared/stripe.mjs';
import { json } from './_shared/http.mjs';

export default async function handler(request) {
  if (request.method !== 'GET') return json({ error: 'Méthode non autorisée.' }, 405);
  try {
    const user = await requireUser(request);
    const id = new URL(request.url).searchParams.get('session_id');
    if (!id || !id.startsWith('cs_')) return json({ error: 'Session invalide.' }, 400);
    const s = await stripeRequest(checkout/sessions/${encodeURIComponent(id)}?expand%5B%5D=line_items, {});
    if (s.client_reference_id !== user.uid) return json({ error: 'Cette session ne correspond pas à votre compte.' }, 403);
    return json({
      id: s.id,
      payment_status: s.payment_status,
      amount_total: s.amount_total,
      currency: s.currency,
      customer_email: s.customer_details?.email || s.customer_email || null,
      items: (s.line_items?.data || []).map(x => ({ description: x.description, quantity: x.quantity, amount_total: x.amount_total }))
    });
  } catch (e) {
    console.error(e);
    return json({ error: e.message || 'Erreur de vérification.' }, e.status || 500);
  }
}

export const config = { path: '/api/verify-session' };
