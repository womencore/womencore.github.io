import { captureOrder, getOrder, paidProduct, validOrderId } from '../lib/paypal.js';
import { downloadLinks } from '../lib/links.js';
import { json, readBody, fail } from '../lib/http.js';

export async function POST(request) {
  const { orderId } = await readBody(request);
  if (!validOrderId(orderId)) return json({ error: 'bad order' }, 400);
  try {
    const before = await getOrder(orderId);
    if (['core-reset-7day','core-reset-block'].includes(before?.purchase_units?.[0]?.custom_id)) return json({ error: 'use course checkout' }, 400);
    const r = paidProduct(await captureOrder(orderId));
    if (r.state !== 'paid') return json({ state: r.state, orderId });
    return json({ state: 'paid', orderId, links: downloadLinks(orderId, r.product.files) });
  } catch (e) {
    // 카드가 거절되면 구매자가 다른 결제 수단을 고를 수 있게 알려 줘요.
    if (e.issue === 'INSTRUMENT_DECLINED') return json({ error: 'declined' }, 402);
    return fail(e);
  }
}
