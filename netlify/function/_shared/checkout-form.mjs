export function buildCheckoutForm(origin, user, line) {
  const form = new URLSearchParams();
  form.set('mode', 'payment');
  form.set('success_url', ${origin}/success.html?session_id={CHECKOUT_SESSION_ID});
  form.set('cancel_url', ${origin}/cancel.html);
  form.set('locale', 'auto');
  form.set('customer_email', user.email);
  form.set('client_reference_id', user.uid);
  form.set('metadata[uid]', user.uid);
  form.set('metadata[email]', user.email);
  form.set('billing_address_collection', 'auto');
  form.set('payment_method_types[0]', 'card');
  ['FR', 'BE', 'DE', 'ES', 'IT', 'LU', 'NL'].forEach((c, i) => form.set(shipping_address_collection[allowed_countries][${i}], c));
  line.forEach((p, i) => {
    form.set(line_items[${i}][price_data][currency], 'eur');
    form.set(line_items[${i}][price_data][product_data][name], p.name);
    form.set(line_items[${i}][price_data][product_data][metadata][product_id], p.id);
    form.set(line_items[${i}][price_data][unit_amount], String(p.priceCents));
    form.set(line_items[${i}][quantity], String(p.quantity));
  });
  return form;
}
