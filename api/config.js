import { PRODUCTS, CURRENCY, FILES } from '../lib/products.js';
import { isLive, keys } from '../lib/paypal.js';
import { json } from '../lib/http.js';

// 화면에 보여도 되는 값만 내보내요 (Client ID는 공개용, Secret은 절대 넣지 않기).
export async function GET(request) {
  // 테스트 환경에서만: 저장소에 PDF 3개가 맞는 이름으로 있고 끝까지 읽히는지 확인 (?check)
  if (!isLive() && request && new URL(request.url).searchParams.has('check')) {
    const { get } = await import('@vercel/blob');
    const found = await Promise.all(Object.values(FILES).map(async ({ file }) => [file, await get(file, { access: 'private' }).then(async (r) => (await new Response(r.stream).arrayBuffer()).byteLength, (e) => e.name)]));
    return json({ files: Object.fromEntries(found) });
  }
  return json({
    clientId: keys().id || null,
    live: isLive(),
    currency: CURRENCY,
    prices: Object.fromEntries(Object.entries(PRODUCTS).map(([k, p]) => [k, p.price])),
  });
}
