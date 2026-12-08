import { requireUser } from './_shared/auth.mjs';
import { adminDb } from './_shared/firebase-admin.mjs';
import { json } from './_shared/http.mjs';

export default async function handler(request) {
  if (request.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405);
  try {
    const user = await requireUser(request, { verifiedEmail: true });
    const { sessionId } = await request.json();
    if (!sessionId || typeof sessionId !== 'string') return json({ error: 'Référence de commande invalide.' }, 400);
    const order = await adminDb.collection('orders').doc(sessionId).get();
    if (!order.exists()) return json({ error: 'Commande introuvable pour ce compte.' }, 404);
    const data = order.data();
    if (data.uid !== user.uid) return json({ error: 'Commande introuvable pour ce compte.' }, 404);const id = wd_${user.uid}_${sessionId};
    const ref = adminDb.collection('withdrawals').doc(id);
    const old = await ref.get();
    let createdAt;
    if (!old.exists) {
      createdAt = new Date();
      await ref.set({ uid: user.uid, sessionId, status: 'requete', createdAt, email: user.email || null });
    } else {
      createdAt = old.data().createdAt?.toDate?.() || new Date(old.data().createdAt || Date.now());
    }
    return json({ ok: true, id, sessionId, status: 'requete', submittedAt: createdAt.toISOString(), duplicate: old.exists });
  } catch (e) {
    console.error(e);
    return json({ error: e.message || 'Erreur serveur.' }, e.status || 400);
  }
}

export const config = { path: '/api/create-withdrawal' };
