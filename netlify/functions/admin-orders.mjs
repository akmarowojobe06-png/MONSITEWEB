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
          sessionId: x.sessionId || '',
          email: x.email || '',
          status: x.status || 'requete',
          createdAt: asIso(x.createdAt)
        };
      });
      return json({ orders, withdrawals });
    }
    if (request.method === 'POST') {
      const body = await request.json();
      if (body.action !== 'set-status') return json({ error: 'Action inconnue.' }, 400);
      const sessionId = String(body.sessionId || '');
      const status = String(body.status || '');
      if (!sessionId.startsWith('cs_')) return json({ error: 'Commande invalide.' }, 400);
      if (!ALLOWED.includes(status)) return json({ error: 'Statut invalide.' }, 400);
      const ref = adminDb.collection('orders').doc(sessionId);
      const snap = await ref.get();
      if (!snap.exists()) return json({ error: 'Commande introuvable.' }, 404);
      await ref.update({ status, statusUpdatedAt: new Date() });
      return json({ ok: true, sessionId, status });
    }
    return json({ error: 'Méthode non autorisée.' }, 405);
  } catch (e) {
    console.error(e);
    return json({ error: e.message || 'Erreur serveur.' }, e.status || 500);
  }
};

export const config = { path: '/api/admin-orders' };
