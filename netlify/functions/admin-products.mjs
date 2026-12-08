import { requireUser, isAdmin } from './_shared/auth.mjs';
import { adminDb } from './_shared/firebase-admin.mjs';
import { cleanProduct } from './_shared/validation.mjs';
import { json } from './_shared/http.mjs';

const DEMO = [
  { id: 'tshirt', nameFr: 'T-shirt Kola', nameEn: 'Kola T-shirt', descriptionFr: 'T-shirt coton - produit de démonstration.', descriptionEn: 'Cotton T-shirt - demo product.', priceCents: 2490, stock: 12, image: '/assets/product-tshirt.svg', active: true },
  { id: 'mug', nameFr: 'Mug Kola', nameEn: 'Kola Mug', descriptionFr: 'Mug céramique - produit de démonstration.', descriptionEn: 'Ceramic mug - demo product.', priceCents: 1490, stock: 20, image: '/assets/product-mug.svg', active: true },
  { id: 'bag', nameFr: 'Sac Kola', nameEn: 'Kola Bag', descriptionFr: 'Sac léger - produit de démonstration.', descriptionEn: 'Lightweight bag - demo product.', priceCents: 2990, stock: 8, image: '/assets/product-bag.svg', active: true }
];

export default async request => {
  if (request.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405);
  try {
    const u = await requireUser(request, { verifiedEmail: true });
    if (!isAdmin(u)) return json({ error: 'Compte non autorisé comme administrateur.' }, 403);
    const body = await request.json();
    if (body.action === 'seed') {
      const batch = adminDb.batch();
      for (const p of DEMO) {
        const clean = cleanProduct(p);
        batch.set(adminDb.collection('products').doc(clean.id), clean, { merge: true });
      }
      await batch.commit();
      return json({ ok: true, count: DEMO.length });
    }
    if (body.action === 'upsert') {
      const p = cleanProduct(body.product);
      await adminDb.collection('products').doc(p.id).set(p, { merge: true });
      return json({ ok: true, id: p.id });
    }
    return json({ error: 'Action inconnue.' }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: e.message || 'Erreur serveur.' }, e.status || 400);
  }
};

export const config = { path: '/api/admin-products' };
