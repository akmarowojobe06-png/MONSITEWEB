export function cleanCart(items) {
  if (!Array.isArray(items) || !items.length || items.length > 20) throw new Error('Panier invalide.');
  return items.map(x => {
    const id = String(x?.id || '').trim().toLowerCase();
    const quantity = Number(x?.quantity);
    if (!/^[a-z0-9-_]{1,49}$/i.test(id) || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) throw new Error('Article ou quantité invalide.');
    return { id, quantity };
  });
}
export function cleanProduct(p) {
  const id = String(p?.id || '').trim().toLowerCase();
  const text = (v, max) => String(v || '').trim().slice(0, max);
  const priceCents = Number(p?.priceCents);
  const stock = Number(p?.stock);
  if (!/^[a-z0-9-_]{1,49}$/i.test(id)) throw new Error('Identifiant produit invalide.');
  if (!text(p?.nameFr, 100)) throw new Error('Nom français obligatoire.');
  if (!Number.isInteger(priceCents) || priceCents < 1 || priceCents > 100000000) throw new Error('Prix invalide.');
  if (!Number.isInteger(stock) || stock < 0 || stock > 100000) throw new Error('Stock invalide.');
  const image = text(p?.image, 300);
  if (image && !/^\/assets\/[a-zA-Z0-9._-]+\.[a-z]+$/i.test(image)) throw new Error('Chemin image invalide : utilisez un fichier dans /assets/.');
  return {
    id,
    nameFr: text(p.nameFr, 100),
    nameEn: text(p.nameEn, 100),
    descriptionFr: text(p.descriptionFr, 500),
    descriptionEn: text(p.descriptionEn, 500),
    priceCents,
    stock,
    image: image || '/assets/product-bag.svg',
    active: p.active !== false,
    updatedAt: new Date()
  };
}
