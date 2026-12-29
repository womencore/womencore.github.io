import { getOrder, paidProduct, validOrderId, isLive } from '../lib/paypal.js';
import { json, readBody, fail } from '../lib/http.js';
import { store, allReviews, validCode, readGift, reviewId, BOOKS } from '../lib/reviews.js';

// 승인된 후기만, 공개해도 되는 항목만 보여 줘요.
export async function GET() {
  try {
    const rows = (await allReviews()).filter((r) => r.status === 'approved');
    return json({ reviews: rows.map(({ name, rating, text, book, free, at }) => ({ name, rating, text, book: BOOKS[book], free, date: at.slice(0, 10) })) });
  } catch (e) { return fail(e); }
}

export async function POST(request) {
  const b = await readBody(request);
  const s = (v) => (typeof v === 'string' ? v.trim() : '');
  const name = s(b.name), text = s(b.text), code = s(b.code).toUpperCase(), orderId = s(b.orderId).toUpperCase(), mail = s(b.email).toLowerCase();
  if (!name || name.length > 40 || text.length < 10 || text.length > 1500 || ![1, 2, 3, 4, 5].includes(b.rating) || b.agree !== true) return json({ error: 'input' }, 400);
  try {
    let source, book, free = false;
    if (code) {
      const gift = readGift(code);
      if (!gift && !validCode(code)) return json({ error: 'not found' }, 404);
      book = gift ? gift.sku : s(b.book);
      if (!Object.hasOwn(BOOKS, book)) return json({ error: 'input' }, 400);
      source = code; free = true;
    } else {
      if (!validOrderId(orderId) || !mail) return json({ error: 'not found' }, 404);
      const order = await getOrder(orderId);
      const r = paidProduct(order);
      if ((order.payer?.email_address || '').toLowerCase() !== mail || r.state !== 'paid') return json({ error: 'not found' }, 404);
      source = orderId; book = r.sku;
    }
    const id = reviewId(source);
    if (await store.read(id)) return json({ error: 'already' }, 409);
    await store.write({ id, name, rating: b.rating, text, book, free, test: !free && !isLive(), status: 'pending', at: new Date().toISOString() }, false);
    return json({ ok: true });
  } catch (e) {
    if (e.status === 404 || e.status === 422) return json({ error: 'not found' }, 404);
    return fail(e);
  }
}
