import { adminDb } from './_shared/firebase-admin.mjs';
import { env, json } from './_shared/http.mjs';
import { stripeRequest, verifyStripeSignature } from './_shared/stripe.mjs';

export default async function handler(request) {
  if (request.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405);
  const raw = await request.text();
  const sig = request.headers.get('stripe-signature');
  const whsec = env('STRIPE_WEBHOOK_SECRET');
  if (!verifyStripeSignature(raw, sig, whsec)) return json({ error: 'Signature Stripe invalide.' }, 400);
  let event;
  try { event = JSON.parse(raw); } catch { return json({ error: 'JSON invalide.' }, 400); }
  if (event.type !== 'checkout.session.completed') return json({ received: true });
  try {
    const sessionId = event.data.object.id;
    const session = await stripeRequest(checkout/sessions/${encodeURIComponent(sessionId)}?expand%5B%5D=line_items, {});
    if (session.payment_status !== 'paid') return json({ received: true, ignored: true });
    const uid = session.client_reference_id || session.metadata?.uid;
    if (!uid) throw new Error('UID Firebase absent de la session Stripe.');
    await adminDb.runTransaction(async tx => {
      const orderRef = adminDb.collection('orders').doc(session.id);
      const existing = await tx.get(orderRef);
      if (existing.exists()) return;
      const items = (session.line_items?.data || []).map(x => ({
        name: x.description,
        quantity: Number(x.quantity) || 0,
        amount_total: x.amount_total,
        productId: x.price?.product_data?.metadata?.product_id || x.price?.metadata?.product_id || ''
      }));
      const productRefs = items.map(x => adminDb.collection('products').doc(x.productId)).filter((_, i) => items[i].productId);
      const productSnaps = productRefs.length ? await tx.getAll(...productRefs) : [];
      let k = 0;
      for (let i = 0; i < items.length; i++) {
        if (!items[i].productId) continue;
        const snap = productSnaps[k++];
        if (!snap || !snap.exists()) continue;
        const current = Number(snap.data().stock) || 0;
        tx.update(productRefs[k - 1], { stock: Math.max(0, current - items[i].quantity), updatedAt: new Date() });
      }
      tx.create(orderRef, {
        id: session.id,
        uid,
        email: session.customer_details?.email || session.customer_email || '',
        items,
        amountTotal: session.amount_total,
        currency: session.currency,
        paymentStatus: session.payment_status,
        status: 'payee',
        createdAt: new Date()
      });
    });
    return json({ received: true });
  } catch (e) {
    console.error(e);
    return json({ error: e.message || 'Erreur webhook.' }, 500);
  }
}

export const config = { path: '/api/stripe-webhook' };
