import { adminAuth } from './firebase-admin.mjs';
import { bearer, env } from './http.mjs';
export async function requireUser(request, { verifiedEmail = false } = {}) {
  const token = bearer(request);
  if (!token) throw Object.assign(new Error('Authentication requise.'), { status: 401 });
  const decoded = await adminAuth.verifyIdToken(token);
  if (verifiedEmail && !decoded.email_verified) throw Object.assign(new Error('Adresse email non vérifiée.'), { status: 403 });
  return decoded;
}
export function isAdmin(decoded) {
  const allowed = env('ADMIN_EMAILS').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
  return allowed.includes(decoded.email.toLowerCase());
}
export async function requireAdmin(request) {
  const decoded = await requireUser(request, { verifiedEmail: false });
  if (!isAdmin(decoded)) throw Object.assign(new Error('Accès administrateur refusé.'), { status: 403 });
  return decoded;
}
