import { configured, auth, db } from './firebase.js';
import { onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/12.17.1/firebase-auth.js';
import { collection, getDocs } from 'https://www.gstatic.com/firebasejs/12.17.1/firebase-firestore.js';

const $ = id => document.getElementById(id);
let user = null;
let products = [];
if(!configured){
  $('adminStatus').textContent = 'Firebase n\'est pas configuré.';
} else {
  onAuthStateChanged(auth, async u => {
    user = u;
    $('adminPanel').classList.add('hidden');
    if(!u){
      $('adminStatus').textContent = 'Connectez-vous d\'abord sur Mon compte.';
      return;
    }
    try{
      const data = await adminOrders('GET');
      $('adminStatus').textContent = Administrateur autorisé : ${u.email}.;
      $('adminPanel').classList.remove('hidden');
      await loadProducts();
      renderOrders(data);
    } catch(e){
      $('adminStatus').textContent = Accès refusé : ${e.message};
    }
  });
}

async function token(){
  return user.getIdToken(true);
}

async function productApi(payload){
  const r = await fetch('/api/admin-products', {
    method: 'POST',
    headers: {'content-type':'application/json', 'authorization':Bearer ${await token()}},
    body: JSON.stringify(payload)
  });
  const d = await r.json();
  if(!r.ok) throw new Error(d.error || 'Erreur serveur');
  return d;
}

async function adminOrders(method = 'GET', payload = null){
  const options = { method, headers: { 'authorization':Bearer ${await token()} } };
  if(payload){
    options.headers['content-type'] = 'application/json';
    options.body = JSON.stringify(payload);
  }
  const r = await fetch('/api/admin-orders', options);
  const d = await r.json();
  if(!r.ok) throw new Error(d.error || 'Erreur serveur');
  return d;
}

async function loadProducts(){
  const snap = await getDocs(collection(db, 'products'));
  products = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  renderList();
}

function renderList(){
  const out = $('productList');
  out.innerHTML = products.length ? products.map(p => `
    <article class="order">
      <strong>${esc(p.nameFr || p.id)}</strong> - ${ (Number(p.priceCents || 0) / 100).toFixed(2) } € - stock ${Number(p.stock || 0)} - ${p.active === false ? 'inactif' : 'actif'}<br>
      <button type="button" class="secondary edit" data-id="${esc(p.id)}">Modifier</button>
      <button type="button" class="secondary toggle" data-id="${esc(p.id)}">${p.active === false ? 'Activer' : 'Désactiver'}</button>
    </article>`).join('') : '<p class="muted">Aucun produit. Utilisez le bouton de création des produits de démonstration.</p>';
  out.querySelectorAll('.edit').forEach(b => b.onclick = () => fill(products.find(p => p.id === b.dataset.id)));
  out.querySelectorAll('.toggle').forEach(b => b.onclick = async () => {
    const p = products.find(x => x.id === b.dataset.id);
    try{
      await productApi({ action: 'upsert', product: { ...p, active: p.active === false } });
      await loadProducts();
    } catch(e){ $('adminMessage').textContent = e.message; }
  });
}

function fill(p){
  $('productId').value = p.id;
  $('nameFr').value = p.nameFr || '';
  $('nameEn').value = p.nameEn || '';
  $('descFr').value = p.descriptionFr || '';
  $('descEn').value = p.descriptionEn || '';
  $('priceEuros').value = (Number(p.priceCents || 0) / 100).toFixed(2);
  $('stock').value = Number(p.stock || 0);
}
$('image').value = p.image || '';
  $('active').checked = p.active !== false;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

$('productForm').onsubmit = async e => {
  e.preventDefault();
  const p = {
    id: $('productId').value.trim(),
    nameFr: $('nameFr').value.trim(),
    nameEn: $('nameEn').value.trim(),
    descriptionFr: $('descFr').value.trim(),
    descriptionEn: $('descEn').value.trim(),
    priceCents: Math.round(Number($('priceEuros').value.replace(',', '.')) * 100),
    stock: Number($('stock').value),
    image: $('image').value.trim(),
    active: $('active').checked
  };
  try {
    await productApi({ action: 'upsert', product: p });
    $('adminMessage').textContent = 'Produit enregistré.';
    e.target.reset(); $('active').checked = true;
    await loadProducts();
  } catch (err) { $('adminMessage').textContent = err.message; }
};

$('seedBtn').onclick = async () => {
  try {
    await productApi({ action: 'seed' });
    $('adminMessage').textContent = '3 produits de démonstration créés/mis à jour.';
    await loadProducts();
  } catch (e) { $('adminMessage').textContent = e.message; }
};

function renderOrders(data) {
  const orders = Array.isArray(data.orders) ? data.orders : [];
  const withdrawals = Array.isArray(data.withdrawals) ? data.withdrawals : [];
  const out = $('ordersAdminList');
  out.innerHTML = orders.length ? orders.map(o => `
    <article class="order">
      <strong>${esc(o.customerEmail || 'Client')}</strong> - ${money(o.amountTotal, o.currency)}<br>
      <span class="small">${esc(o.sessionId)} - ${dateText(o.createdAt)}</span><br>
      <label>Statut
        <select class="order-status" data-session="${esc(o.sessionId)}">
          ${['Payée','Préparation','Expédiée','Livrée','Annulée'].map(s => <option ${s === o.status ? 'selected' : ''}>${s}</option>).join('')}
        </select>
      </label>
      <button type="button" class="secondary save-status" data-session="${esc(o.sessionId)}">Enregistrer le statut</button>
    </article>`).join('') : '<p class="muted">Aucune commande.</p>';
  out.querySelectorAll('.save-status').forEach(b => b.onclick = async () => {
    const select = out.querySelector(select[data-session="${cssEsc(b.dataset.session)}"]);
    try {
      await adminOrders('POST', { action: 'set-status', sessionId: b.dataset.session, status: select.value });
      $('adminMessage').textContent = 'Statut de commande mis à jour.';
    } catch (e) { $('adminMessage').textContent = e.message; }
  });
  $('withdrawalsAdminList').innerHTML = withdrawals.length ? withdrawals.map(w => <div class="order"><strong>${esc(w.email || 'Client')}</strong><br><span class="small">Commande : ${esc(w.sessionId)} - ${dateText(w.createdAt)} - statut : ${esc(w.status)}</span></div>).join('') : '<p class="muted">Aucune demande reçue.</p>';
}

function money(cents, currency = 'eur') {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: String(currency).toUpperCase() }).format((Number(cents || 0) / 100));
}
function dateText(v) { return v ? new Date(v).toLocaleString('fr-FR') : ''; }
function cssEsc(v) { return globalThis.CSS?.escape ? CSS.escape(v) : String(v).replace(/"/g, '\\"'); }
function esc(v = '') { return String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
