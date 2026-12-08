import { getApps, initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { env } from './http.mjs';
function ensure() {
  if (!getApps().length) {
    const projectId = env('FIREBASE_PROJECT_ID');
    const clientEmail = env('FIREBASE_CLIENT_EMAIL');
    const privateKey = env('FIREBASE_PRIVATE_KEY').replace(/\\n/g, '\n');
    if (!projectId || !clientEmail || !privateKey) throw new Error('Variables Firebase Admin absentes dans Netlify.');
    initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
  }
}
ensure();
export const adminAuth = getAuth();
export const adminDb = getFirestore();
