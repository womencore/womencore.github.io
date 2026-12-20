import { getOrder, paidProduct, validOrderId } from '../lib/paypal.js';
import { downloadLinks } from '../lib/links.js';
import { json, readBody, fail } from '../lib/http.js';

// 다운로드 화면을 닫았을 때: 주문번호 + 페이팔 이메일이 모두 맞으면 링크를 다시 줘요.
export async function POST(request) {
  const { orderId, email } = await readBody(request);
  const id = String(orderId || '').trim().toUpperCase();
  const mail = String(email || '').trim().toLowerCase();
  if (!validOrderId(id) || !mail) return json({ error: 'not found' }, 404);
  try {
    const order = await getOrder(id);
    const payer = (order.payer?.email_address || '').toLowerCase();
    const r = paidProduct(order);
    if (!payer || payer !== mail || r.state !== 'paid') return json({ error: 'not found' }, 404);
    return json({ state: 'paid', orderId: id, links: downloadLinks(id, r.product.files) });
  } catch (e) {
    if (e.status === 404 || e.status === 422) return json({ error: 'not found' }, 404);
    return fail(e);
  }
}
