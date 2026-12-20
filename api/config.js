import { PRODUCTS, CURRENCY } from '../lib/products.js';
import { isLive } from '../lib/paypal.js';
import { json } from '../lib/http.js';

// 화면에 보여도 되는 값만 내보내요 (Client ID는 공개용, Secret은 절대 넣지 않기).
export function GET() {
  return json({
    clientId: process.env.PAYPAL_CLIENT_ID?.trim() || null,
    live: isLive(),
    currency: CURRENCY,
    prices: Object.fromEntries(Object.entries(PRODUCTS).map(([k, p]) => [k, p.price])),
  });
}
