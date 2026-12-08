import { requireUser, isAdmin } from './_shared/auth.mjs';
import { adminDb } from './_shared/firebase-admin.mjs';
import { json } from './_shared/http.mjs';

const ALLOWED = ['Payée', 'Préparation', 'Expédiée', 'Livrée', 'Annulée'];
const asIso = value => {
  if (!value) return null;
  const d = value.toDate ? value.toDate() : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

export default async request => {
  try {
    const user = await requireUser(request, { verifiedEmail: true });
    if (!isAdmin(user)) return json({ error: 'Compte non autorisé comme administrateur.' }, 403);
    if (request.method === 'GET') {
      const [ordersSnap, withdrawalsSnap] = await Promise.all([
        adminDb.collection('orders').orderBy('createdAt', 'desc').limit(100).get(),
        adminDb.collection('withdrawals').orderBy('createdAt', 'desc').limit(100).get()
      ]);
      const orders = ordersSnap.docs.map(d => {
        const x = d.data();
        return {
          id: d.id,
          uid: x.uid || '',
          sessionId: x.sessionId || d.id,
          amountTotal: Number(x.amountTotal || 0),
          currency: x.currency || 'eur',
          customerEmail: x.customerEmail || '',
          status: x.status || 'Payée',
          createdAt: asIso(x.createdAt),
          items: Array.isArray(x.items) ? x.items : []
        };
      });
      const withdrawals = withdrawalsSnap.docs.map(d => {
        const x = d.data();
        return {
          id: d.id,
