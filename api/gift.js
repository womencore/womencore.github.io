import { FILES, PRODUCTS } from '../lib/products.js';
import { json, fail } from '../lib/http.js';
import { readGift, reviewId } from '../lib/reviews.js';
import { sendBook, text } from '../lib/send-book.js';

// 무료 전자책 링크. ?c=코드 → 받을 수 있는 책 목록, ?c=코드&f=책 → PDF 저장, &view=1 을 붙이면 저장 대신 바로 열기
export async function GET(request) {
  const q = new URL(request.url).searchParams;
  const code = (q.get('c') || '').trim().toUpperCase(), key = q.get('f');
  try {
    const gift = readGift(code);
    if (key === null) {
      if (!gift) return json({ error: 'not found' }, 404);
      if (!gift.active) return json({ error: 'expired' }, 410);
      return json({ until: gift.until, books: PRODUCTS[gift.sku].files.map((k) => ({ title: FILES[k].title, url: `/api/gift?c=${code}&f=${k}` })) });
    }
    if (!gift || !gift.active || !PRODUCTS[gift.sku].files.includes(key)) return text('This link has expired or is not valid. Please ask Hyerin for a new one.', 403);
    return await sendBook(key, `gifts/${reviewId(code)}/${key}.txt`, q.get('view') === '1');
  } catch (e) { return key === null ? fail(e) : (console.error('gift', e?.message), text('Something went wrong. Please try again in a minute.', 502)); }
}
