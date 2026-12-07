import { configured, auth, db } from './firebase.js';
import { onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/12.17.1/firebase-auth.js';
import { collection, getDocs } from 'https://www.gstatic.com/firebasejs/12.17.1/firebase-firestore.js';

const FALLBACK_PRODUCTS = [
  {id:'tshirt',nameFr:'T-shirt Kola',nameEn:'Kola T-shirt',descriptionFr:'T-shirt coton - produit de démonstration.',descriptionEn:'Cotton T-shirt - demo product.',priceCents:2490,stock:12,image:'/assets/product-tshirt.svg',active:true},
  {id:'mug',nameFr:'Mug Kola',nameEn:'Kola Mug',descriptionFr:'Mug céramique - produit de démonstration.',descriptionEn:'Ceramic mug - demo product.',priceCents:1490,stock:20,image:'/assets/product-mug.svg',active:true},
  {id:'bag',nameFr:'Sac Kola',nameEn:'Kola Bag',descriptionFr:'Sac léger - produit de démonstration.',descriptionEn:'Lightweight bag - demo product.',priceCents:2990,stock:8,image:'/assets/product-bag.svg',active:true}
];

const tr = {
  fr:{products:'Produits',account:'Mon compte',admin:'Administration',cart:'Panier',install:'Installer',offline:'Mode hors ligne : catalogue en cache disponible, mais compte et paiement nécessitent Internet.',hero:'Une boutique e-commerce complète et sécurisée',sub:'Catalogue Firebase, panier, compte client, paiement Stripe Checkout, commandes serveur, PWA et référencement.',discover:'Voir les produits',add:'Ajouter au panier',out:'Rupture de stock',total:'Total',checkout:'Commande avec obligation de paiement',login:'Se connecter',empty:'Votre panier est vide.',remove:'Retirer',needLogin:'Connectez-vous à votre compte pour payer.',needVerify:'Vérifiez votre adresse email avant de payer.',network:'Le paiement nécessite Internet.',error:'Le paiement ne peut pas démarrer. Vérifiez la configuration.',privacyTitle:'Informations de confidentialité',privacyText:'Cette boutique de formation n\'active aucun traceur publicitaire ou analytique. Le panier et la langue sont conservés localement pour fournir le service demandé.',understood:'J\'ai compris'},
  en:{products:'Products',account:'My account',admin:'Administration',cart:'Cart',install:'Install',offline:'Offline mode: cached catalog remains available, but account and payment require Internet.',hero:'A complete and secure e-commerce shop',sub:'Firebase catalog, cart, customer account, Stripe Checkout, server-side orders, PWA and SEO.',discover:'Browse products',add:'Add to cart',out:'Out of stock',total:'Total',checkout:'Order and pay',login:'Sign in',empty:'Your cart is empty.',remove:'Remove',needLogin:'Sign in to pay.',needVerify:'Verify your email address before paying.',network:'Payment requires Internet.',error:'Payment cannot start. Check the configuration.',privacyTitle:'Privacy information',privacyText:'This training shop enables no advertising or analytics tracker. Cart and language are stored locally to provide the requested service.',understood:'Got it'}
};
let lang = localStorage.getItem('lang') || 'fr';
let products = [];
let cart = safeParse(localStorage.getItem('cart'), {});
let currentUser = null;
let installPrompt = null;

const $ = id => document.getElementById(id);
const t = key => tr[lang][key] || key;
const money = cents => new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-GB', {style:'currency',currency:'EUR'}).format(cents / 100);
function safeParse(text, fallback){ try { return JSON.parse(text) ?? fallback; } catch { return fallback; } }
function saveCart(){ localStorage.setItem('cart', JSON.stringify(cart)); }
function cartQty(){ return Object.values(cart).reduce((a,b) => a + Number(b || 0), 0); }
function productById(id){ return products.find(p => p.id === id); }

async function loadProducts(){
  if (configured && navigator.onLine) {
    try {
      const snap = await getDocs(collection(db, 'products'));
      const fromDb = snap.docs.map(d => ({id:d.id, ...d.data()})).filter(p => p.active !== false);
      if (fromDb.length) {
        products = fromDb;
        localStorage.setItem('cachedProducts', JSON.stringify(fromDb));
        renderProducts(); renderCart(); return;
      }
    } catch (e) { console.warn('Firestore products unavailable', e); }
  }
  products = safeParse(localStorage.getItem('cachedProducts'), []);
  if (!products.length) products = FALLBACK_PRODUCTS;
  renderProducts(); renderCart();
}

function applyLanguage(){
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  renderProducts(); renderCart();
}

function renderProducts(){
  const grid = $('productGrid'); if (!grid) return;
  grid.innerHTML = products.map(p => {
    const name = lang === 'fr' ? (p.nameFr || p.nameEn || p.name) : (p.nameEn || p.nameFr || p.name);
    const desc = lang === 'fr' ? (p.descriptionFr || '') : (p.descriptionEn || p.descriptionFr || '');
    const stock = Number(p.stock ?? 0);
    return <article class="product-card"><img src="${escapeAttr(p.image || '/assets/product-bag.svg')}" alt="${escapeAttr(name)}" width="320" height="220"><div class="product-body"><h3>${escapeHtml(name)}</h3><p>${escapeHtml(desc)}</p><p class="small muted">Stock : ${stock}</p><div class="product-bottom"><strong>${money(Number(p.priceCents || 0))}</strong><button type="button" data-add="${escapeAttr(p.id)}" ${stock < 1 ? 'disabled' : ''}>${stock < 1 ? t('out') : t('add')}</button></div></div></article>;
  }).join('');
  grid.querySelectorAll('[data-add]').forEach(btn => btn.addEventListener('click', () => {
    const p = productById(btn.dataset.add); if (!p) return;
    const max = Math.max(0, Number(p.stock || 0)); const cur = Number(cart[p.id] || 0);
    if (cur >= max) return; cart[p.id] = cur + 1; saveCart(); renderCart();
  }));
}

function renderCart(){
  if (!$('cartItems')) return;
  $('cartCount').textContent = cartQty();
  let total = 0;
  const lines = [];
  for (const [id, qtyRaw] of Object.entries(cart)){
    const p = productById(id); if (!p) { delete cart[id]; continue; }
    const qty = Math.max(1, Number(qtyRaw || 1)); total += Number(p.priceCents || 0) * qty;
    const name = lang === 'fr' ? (p.nameFr || p.nameEn || p.name) : (p.nameEn || p.nameFr || p.name);
    lines.push(<div class="cart-line"><div><strong>${escapeHtml(name)}</strong><div class="small">${money(Number(p.priceCents || 0))} x ${qty}</div></div><div><button type="button" data-dec="${escapeAttr(id)}">-</button><span>${qty}</span><button type="button" data-inc="${escapeAttr(id)}">+</button><button type="button" data-remove="${escapeAttr(id)}">${t('remove')}</button></div></div>);
  }
  saveCart(); $('cartItems').innerHTML = lines.length ? lines.join('') : <p class="muted">${t('empty')}</p>;
  $('cartTotal').textContent = money(total);
  $('cartItems').querySelectorAll('[data-inc]').forEach(b => b.onclick = () => { const p = productById(b.dataset.inc); const max = Number(p?.stock || 0); if (Number(cart[b.dataset.inc]) < max) cart[b.dataset.inc]++; saveCart(); renderCart(); });
  $('cartItems').querySelectorAll('[data-dec]').forEach(b => b.onclick = () => { const id = b.dataset.dec; if (cart[id]) cart[id]--; if (cart[id] <= 0) delete cart[id]; saveCart(); renderCart(); });
  $('cartItems').querySelectorAll('[data-remove]').forEach(b => b.onclick = () => { delete cart[b.dataset.remove]; saveCart(); renderCart(); });
}

function escapeHtml(v){ return String(v).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function escapeAttr(v){ return escapeHtml(v).replace(/'/g, '&#39;'); }
function openCart(){ $('cartPanel').classList.add('open'); $('cartPanel').setAttribute('aria-hidden', 'false'); $('cartBackdrop').classList.remove('hidden'); }
function closeCart(){ $('cartPanel').classList.remove('open'); $('cartPanel').setAttribute('aria-hidden', 'true'); $('cartBackdrop').classList.add('hidden'); }

async function startCheckout(){
  const msg = $('checkoutMessage'); msg.textContent = '';
  if(!navigator.onLine){msg.textContent=t('network');return;}
  if(!cartQty()){msg.textContent=t('empty');return;}
  if(!currentUser){msg.textContent=t('needLogin');return;}
  await currentUser.reload();
  if(!currentUser.emailVerified){msg.textContent=t('needVerify');return;}
  try{
    const idToken=await currentUser.getIdToken(true);
    const items=Object.entries(cart).map(([id,quantity])=>({id,quantity}));
    const r=await fetch('/api/create-checkout',{method:'POST',headers:{'content-type':'application/json','authorization':Bearer ${idToken}},body:JSON.stringify({items})});
    const data=await r.json();
    if(!r.ok||!data.url) throw new Error(data.error||'Checkout error');
    location.href=data.url;
  }catch(e){console.error(e);msg.textContent=t('error');}
}

$('cartBtn').onclick=openCart; $('closeCartBtn').onclick=closeCart; $('cartBackdrop').onclick=closeCart;
$('langBtn').onclick=()=>{lang=lang==='fr'?'en':'fr';localStorage.setItem('lang',lang);applyLanguage();}
$('checkoutBtn').onclick=startCheckout;
function updateOnline(){ $('offlineBanner').classList.toggle('hidden',navigator.onLine); }
window.addEventListener('online',updateOnline); window.addEventListener('offline',updateOnline); updateOnline();

const privacy=$('privacyBanner');
if(!localStorage.getItem('privacyInfoSeen')){privacy.classList.remove('hidden');}
$('privacyOk').onclick=()=>{localStorage.setItem('privacyInfoSeen','1');privacy.classList.add('hidden');};

window.addEventListener('beforeinstallprompt', e=>{e.preventDefault();installPrompt=e; $('installBtn').classList.remove('hidden');});
$('installBtn').onclick=async()=>{if(!installPrompt)return;installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$('installBtn').classList.add('hidden');};
if('serviceWorker' in navigator) window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(e=>console.error(e)));
if(configured) onAuthStateChanged(auth,user=>{currentUser=user; applyLanguage(); loadProducts();
