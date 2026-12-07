import { configured, auth, db } from './firebase.js';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, sendEmailVerification, onAuthStateChanged, deleteUser, updatePassword } from 'https://www.gstatic.com/firebasejs/12.17.1/firebase-auth.js';
import { collection, getDocs, query, where } from 'https://www.gstatic.com/firebasejs/12.17.1/firebase-firestore.js';

const $ = id=>document.getElementById(id);
const authForms=$('authForms'), accountPanel=$('accountPanel');
if(!configured){$('firebaseStatus').textContent='Firebase n\'est pas configuré. Complétez js/firebase-config.js.';document.querySelectorAll('#authForms button').forEach(b=>b.disabled=true);}

function friendly(e){const c=e?.code||'';if(c.includes('email-already-in-use'))return 'Cette adresse possède déjà un compte.';if(c.includes('invalid-credential'))return 'Email ou mot de passe incorrect.';if(c.includes('weak-password'))return 'Le mot de passe ne respecte pas la politique Firebase.';if(c.includes('invalid-email'))return 'Adresse email invalide.';if(c.includes('requires-recent-login'))return 'Reconnectez-vous puis recommencez cette action.';return e?.message||'Une erreur est survenue.';}
function formatDate(v){if(!v)return '';const d=v.toDate?v.toDate():new Date(v);return d.toLocaleString('fr-FR');}

async function validatePassword(p){
  if(p.length<10) return false;
  if(!/[a-z]/.test(p)) return false;
  if(!/[A-Z]/.test(p)) return false;
  if(!/[0-9]/.test(p)) return false;
  if(!/[^A-Za-z0-9]/.test(p)) return false;
  try{const s=await validatePassword(auth,p);return s.isValid;}catch{return true;}
}

if(configured){
  $('registerForm').addEventListener('submit', async e=>{e.preventDefault();const m=$('registerMessage');m.textContent='';
    const email=$('registerEmail').value.trim();const p=$('registerPassword').value;const p2=$('registerPassword2').value;
    if(p!==p2){m.textContent='Les deux mots de passe sont différents.';return;}
    if(!(await validatePassword(p))){m.textContent='Utilisez au moins 10 caractères avec minuscule, majuscule, chiffre et caractère spécial.';return;}
    try{const cred=await createUserWithEmailAndPassword(auth,email,p);await sendEmailVerification(cred.user);m.textContent='Compte créé. Un email de vérification vient d\'être envoyé.';}catch(err){m.textContent=friendly(err);}
  });

  $('loginForm').addEventListener('submit', async e=>{e.preventDefault();const m=$('loginMessage');m.textContent='';
    const email=$('loginEmail').value.trim();const p=$('loginPassword').value;
    try{await signInWithEmailAndPassword(auth,email,p);m.textContent='Connecté.';}catch(err){m.textContent=friendly(err);}
  });
}
$('resetBtn').onclick=async()=>{const email=$('loginEmail').value.trim(),m=$('loginMessage');if(!email){m.textContent='Saisissez d\'abord votre email.';return;}try{await sendPasswordResetEmail(auth,email);m.textContent='Email de réinitialisation envoyé si le compte existe.';}catch(err){m.textContent=friendly(err);}};
  $('resendVerifyBtn').onclick=async()=>{const u=auth.currentUser,m=$('accountMessage');if(!u)return;try{await sendEmailVerification(u);m.textContent='Nouvel email de vérification envoyé.';}catch(err){m.textContent=friendly(err);}};
  $('logoutBtn').onclick=()=>signOut(auth);
  $('changePasswordForm').addEventListener('submit',async e=>{e.preventDefault();const m=$('passwordChangeMessage');const p=$('newPassword').value,p2=$('newPassword2').value;if(p!==p2){m.textContent='Les deux mots de passe sont différents.';return;}if(!(await validatePassword(p))){m.textContent='Utilisez au moins 10 caractères avec minuscule, majuscule, chiffre et caractère spécial.';return;}try{await updatePassword(auth.currentUser,p);m.textContent='Mot de passe modifié.';e.target.reset();}catch(err){m.textContent=friendly(err);}});
  $('deleteAccountBtn').onclick=async()=>{if(!confirm('Supprimer votre compte de connexion ? Les documents commerciaux déjà enregistrés peuvent être conservés selon les obligations applicables.'))return;try{await deleteUser(auth.currentUser);alert('Compte Firebase supprimé.');}catch(err){$('accountMessage').textContent=friendly(err);}};
  onAuthStateChanged(auth,async user=>{
    const status=$('firebaseStatus');
    if(!user){authForms.classList.remove('hidden');accountPanel.classList.add('hidden');status.textContent='Vous pouvez créer un compte ou vous connecter.';return;}
    await user.reload();authForms.classList.add('hidden');accountPanel.classList.remove('hidden');$('userEmail').textContent=user.email||'';$('emailVerified').textContent=user.emailVerified?'Oui':'Non';$('resendVerifyBtn').classList.toggle('hidden',user.emailVerified);status.textContent='Compte connecté.';await loadOrders(user.uid);await loadWithdrawals(user.uid);
  });
}

async function loadOrders(uid){const out=$('ordersList');out.innerHTML='<p class="muted">Chargement...</p>';try{const snap=await getDocs(query(collection(db,'orders'),where('uid','==',uid)));const rows=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0));if(!rows.length){out.innerHTML='<p class="muted">Aucune commande enregistrée.</p>';return;}out.innerHTML=rows.map(o=><article class="order"><strong>${new Intl.NumberFormat('fr-FR',{style:'currency',currency:(o.currency||'eur').toUpperCase()}).format((o.amountTotal||0)/100)}</strong><br><span class="small">Commande : ${escapeHtml(o.sessionId||o.id)} - ${escapeHtml(formatDate(o.createdAt))}</span><br><span class="badge">${escapeHtml(o.status||'Payée')}</span><br><button type="button" class="secondary withdraw-btn" data-session="${escapeHtml(o.sessionId||o.id)}">Demander une rétractation</button></article>).join('');out.querySelectorAll('.withdraw-btn').forEach(b=>b.onclick=()=>requestWithdrawal(b.dataset.session));}catch(e){console.error(e);out.innerHTML='<p class="muted">Historique indisponible. Vérifiez les règles Firestore.</p>';}}

async function loadWithdrawals(uid){const out=$('withdrawalsList');try{const snap=await getDocs(query(collection(db,'withdrawals'),where('uid','==',uid)));const rows=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0));out.innerHTML=rows.length?rows.map(x=><div class="order"><strong>Rétractation ${escapeHtml(x.status||'reçue')}</strong><br><span class="small">Commande : ${escapeHtml(x.sessionId||'')} - ${escapeHtml(formatDate(x.createdAt))}</span></div>).join(''):'<p class="muted">Aucune demande.</p>';}catch(e){console.error(e);out.innerHTML='<p class="muted">Impossible de charger les demandes.</p>';}}

async function requestWithdrawal(sessionId){const m=$('accountMessage');if(!confirm('Confirmer la demande de rétractation pour cette commande ? Aucun motif n\'est obligatoire.'))return;try{const token=await auth.currentUser.getIdToken(true);const r=await fetch('/api/create-withdrawal',{method:'POST',headers:{'content-type':'application/json','authorization':Bearer ${token}},body:JSON.stringify({sessionId})});const data=await r.json();if(!r.ok)throw new Error(data.error||'Erreur');m.textContent='Demande enregistrée. Le fichier d\'accusé de réception va être téléchargé.';downloadReceipt(data);await loadWithdrawals(auth.currentUser.uid);}catch(e){console.error(e);m.textContent=e.message||'Impossible d\'enregistrer la demande.';}}

function downloadReceipt(data){const text=ACCUSÉ DE RÉCEPTION - DEMANDE DE RÉTRACTATION\nProjet pédagogique Kola Boutique\nRéférence : ${data.id}\nCommande : ${data.sessionId}\nDate et heure : ${data.submittedAt}\nStatut : ${data.status}\n\nConservez ce fichier. Pour une boutique réelle, le professionnel doit adapter ce traitement aux obligations légales et à son activité.;const blob=new Blob([text],{type:'text/plain;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=retractation-${data.sessionId}.txt;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}

function escapeHtml(v=''){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));}
