import { FILES } from '../lib/products.js';
import { getOrder, paidProduct, validOrderId, isLive } from '../lib/paypal.js';
import { checkLink } from '../lib/links.js';
import { samplePdf } from '../lib/sample-pdf.js';

const text = (msg, status) => new Response(msg, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });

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

    const headers = {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${FILES[key].file}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    };
    // 테스트 결제(가짜 돈)로는 진짜 전자책을 내주지 않고 견본 PDF만 줘요.
    if (!isLive()) return new Response(samplePdf(FILES[key].title), { headers });

    const { get, put } = await import('@vercel/blob');
    const file = await get(FILES[key].file, { access: 'private' });
    if (file?.statusCode !== 200) {
      console.error('shop: PDF missing in Blob store', FILES[key].file);
      return text('We could not open the file. Please message us on KakaoTalk: pf.kakao.com/_NVxkxcj', 500);
    }
    // 환불 기준(내려받기 전인지)을 확인할 수 있게 처음 내려받은 시각을 남겨요. 실패해도 다운로드는 그대로 돼요.
    await put(`downloads/${orderId}/${key}.txt`, new Date().toISOString(), { access: 'private', addRandomSuffix: false, allowOverwrite: false }).catch(() => {});
    return new Response(file.stream, { headers });
  } catch (e) {
    console.error('shop download', e?.status || '', e?.message);
    return text('Something went wrong. Please try again in a minute.', 502);
  }
}
