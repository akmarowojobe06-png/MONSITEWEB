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
