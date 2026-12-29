import { FILES } from '../lib/products.js';
import { getOrder, paidProduct, validOrderId } from '../lib/paypal.js';
import { checkLink } from '../lib/links.js';
import { sendBook, text } from '../lib/send-book.js';

export async function GET(request) {
  const q = new URL(request.url).searchParams;
  const orderId = q.get('o');
  const key = q.get('f');
  try {
    if (!validOrderId(orderId) || !checkLink(orderId, key, q.get('e'), q.get('s'))) {
      return text('This download link has expired. Go back to the e-books page and use "Already bought?" to get a new one.', 403);
    }
    // 링크를 받은 뒤 환불됐으면 더는 받을 수 없어요.
    const r = paidProduct(await getOrder(orderId));
    if (r.state !== 'paid' || !r.product.files.includes(key)) return text('This order is not active.', 403);

    return await sendBook(key, `downloads/${orderId}/${key}.txt`);
  } catch (e) {
    console.error('shop download', e?.status || '', e?.message);
    return text('Something went wrong. Please try again in a minute.', 502);
  }
}
