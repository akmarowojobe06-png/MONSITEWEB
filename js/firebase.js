import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.17.1/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/12.17.1/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/12.17.1/firebase-firestore.js';
import { firebaseConfig } from './firebas './firebase-config.js';

const configured = Boolean (firebaseConfig.apiKey) && !firebaseConfig.apiKey.startsWith('VOTRE_');
let app = null;
let auth= null;
let db = null;
if (configured) {
  app = initializeApp (firebaseConfig);
  auth = getAuth(app);
  auth.languageCode = 'fr';
  db = getFirestore(app);
}
export { configured, app, auth, db };
