import { PRODUCTS, CURRENCY } from './products.js';

// PAYPAL_ENV 가 정확히 "live" 일 때만 진짜 결제예요. 그 외에는 모두 테스트(sandbox).
export const isLive = () => process.env.PAYPAL_ENV === 'live';
// 테스트 키와 실제 키는 이름을 따로 둬서 서로 섞이지 않아요. 붙여 넣을 때 섞인 앞뒤 빈칸은 무시해요.
export function keys(live = isLive()) {
  const p = live ? 'PAYPAL_LIVE_CLIENT_' : 'PAYPAL_CLIENT_';
  return { id: process.env[p + 'ID']?.trim(), secret: process.env[p + 'SECRET']?.trim() };
}
const base = (live = isLive()) => (live ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com');

export class PayPalError extends Error {
  constructor(message, status, issue) {
    super(message);
    this.status = status;
    this.issue = issue;
  }
}

async function token(live) {
  const { id, secret } = keys(live);
  if (!id || !secret) throw new PayPalError('PayPal keys are not set', 503);
  const r = await fetch(base(live) + '/v1/oauth2/token', {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(id + ':' + secret).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  if (!r.ok) {
    // 값은 남기지 않고 모양만 남겨서 무엇이 잘못됐는지 찾아요.
    const why = (await r.json().catch(() => ({}))).error;
    const shape = `id ${id.length}자, secret ${secret.length}자, 이상한 글자 ${/[^A-Za-z0-9_-]/.test(secret) ? '있음' : '없음'}, 이름과 같음 ${/^PAYPAL_/.test(secret) ? '예' : '아니오'}, Client ID와 같음 ${secret === id ? '예' : '아니오'}`;
    throw new PayPalError(`PayPal sign-in failed (${r.status} ${why}; ${shape})`, 502);
  }
  return (await r.json()).access_token;
}

async function call(method, path, body, headers = {}, live = isLive()) {
  const r = await fetch(base(live) + path, {
    method,
    headers: { Authorization: 'Bearer ' + (await token(live)), 'Content-Type': 'application/json', ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new PayPalError(data.message || 'PayPal error', r.status, data.details?.[0]?.issue);
  return data;
}

export const validOrderId = (id) => typeof id === 'string' && /^[A-Z0-9]{10,36}$/.test(id);

export function createOrder(sku) {
  const p = PRODUCTS[sku];
  return call('POST', '/v2/checkout/orders', {
    intent: 'CAPTURE',
    purchase_units: [
      {
        custom_id: sku,
        description: p.name,
        amount: { currency_code: CURRENCY, value: p.price },
      },
    ],
    application_context: { brand_name: 'WomenCore', shipping_preference: 'NO_SHIPPING', user_action: 'PAY_NOW' },
  });
}

export const getOrder = (id, live = isLive()) => call('GET', '/v2/checkout/orders/' + id, undefined, {}, live);

export async function captureOrder(id, live = isLive()) {
  try {
    // 같은 주문을 두 번 눌러도 한 번만 결제되게 하는 번호
    await call('POST', `/v2/checkout/orders/${id}/capture`, {}, { 'PayPal-Request-Id': 'capture-' + id }, live);
  } catch (e) {
    if (e.issue !== 'ORDER_ALREADY_CAPTURED') throw e;
  }
  return getOrder(id, live);
}

// 결제가 실제로 끝났고, 환불되지 않았고, 금액이 맞는 주문만 상품을 돌려줘요.
// 서버가 만든 주문(custom_id)인지, 주문 금액만큼 결제됐는지 확인해요.
export function paidProduct(order) {
  const unit = order?.purchase_units?.[0];
  const product = PRODUCTS[unit?.custom_id];
  const capture = unit?.payments?.captures?.[0];
  if (!product || !capture) return { state: 'unpaid' };
  if (capture.status === 'PENDING') return { state: 'pending' };
  if (order.status !== 'COMPLETED' || capture.status !== 'COMPLETED') return { state: 'unpaid' };
  if (capture.amount?.currency_code !== CURRENCY || capture.amount?.value !== unit.amount?.value) return { state: 'unpaid' };
  return { state: 'paid', sku: unit.custom_id, product };
}

// Used only by the course endpoint after it checks its independent launch switch.
export function createCoreResetOrder(price, live) {
  if (!/^(?:[1-9][0-9]{0,2})\.\d{2}$/.test(price)) throw new PayPalError('Course price not configured', 503);
  return call('POST', '/v2/checkout/orders', {
    intent:'CAPTURE',
    purchase_units:[{
      custom_id:'core-reset-7day',
      description:'WomenCore 7-Day Core Reset (online course)',
      amount:{currency_code:CURRENCY,value:price},
    }],
    application_context:{brand_name:'WomenCore',shipping_preference:'NO_SHIPPING',user_action:'PAY_NOW'},
  }, {}, live);
}

// Independent Block course SKU, using its own sandbox/live configuration.
export function createBlockOrder(price, live) {
  if (!/^(?:[1-9][0-9]{0,2})\.\d{2}$/.test(price)) throw new PayPalError('Course price not configured', 503);
  return call('POST', '/v2/checkout/orders', {
    intent:'CAPTURE',
    purchase_units:[{
      custom_id:'core-reset-block',
      description:'WomenCore Core Reset Block (four-week online course)',
      amount:{currency_code:CURRENCY,value:price},
    }],
    application_context:{brand_name:'WomenCore',shipping_preference:'NO_SHIPPING',user_action:'PAY_NOW'},
  }, {}, live);
}
