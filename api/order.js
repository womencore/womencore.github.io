import { PRODUCTS } from '../lib/products.js';
import { createOrder } from '../lib/paypal.js';
import { json, readBody, fail } from '../lib/http.js';

export async function POST(request) {
  const { sku } = await readBody(request);
  if (!Object.hasOwn(PRODUCTS, sku ?? '')) return json({ error: 'unknown product' }, 400);
  try {
    return json({ id: (await createOrder(sku)).id });
  } catch (e) { return fail(e); }
}
