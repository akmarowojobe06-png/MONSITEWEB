import crypto from 'node:crypto';
import { env } from './http.mjs';
export function stripeSecret() {
  const s = env('STRIPE_SECRET_KEY');
  if (!s) throw new Error('STRIPE_SECRET_KEY absente.');
  return s;
}
export async function stripeRequest(path, { method = 'GET', form } = {}) {
  const r = await fetch(https://api.stripe.com/v1/${path}, {
    method,
    headers: {
      authorization: Bearer ${stripeSecret()},
      ...(form ? { 'content-type': 'application/x-www-form-urlencoded' } : {})
    },
    body: form ? form.toString() : undefined
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data?.error?.message || Erreur Stripe ${r.status});
  return data;
}
export function verifyStripeSignature(raw, header, secret, tolerance = 300) {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(',').map(v => v.split('=', 2)));
  const ts = Number(parts.t);
  const sigs = header.split(',').filter(x => x.startsWith('v1=')).map(x => x.slice(3));
  if (!Number.isFinite(ts) || !sigs.length || Math.abs(Date.now() / 1000 - ts) > tolerance) return false;
  const expected = crypto.createHmac('sha256', secret).update(${ts}.${raw}, 'utf8').digest('hex');
  return sigs.some(sig => {
    try {
      return crypto.timingSafeEqual(Buffer.from(sig, 'hex'), Buffer.from(expected, 'hex'));
    } catch {
      return false;
    }
  });
}
