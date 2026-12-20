import { createCoreResetOrder, captureOrder, getOrder, validOrderId } from '../lib/paypal.js';
import { COURSE_SKU, LESSON_COUNT, courseConfig, publicCourseConfig, courseOrderState,
  signCourseToken, verifyCourseToken, classroomUrl } from '../lib/core-reset.js';
import { json, readBody } from '../lib/http.js';

export async function GET() {
  return json(publicCourseConfig());
}
const denied = () => json({error:'not authorized'},403);
const checkoutClosed = () => json({error:'checkout unavailable'},503);
const notFound = () => json({error:'not found'},404);

export async function POST(request) {
  const body = await readBody(request);
  try {
    const cfg = courseConfig();
    switch(body.action) {
      case 'create': {
        if (!cfg.checkout) return checkoutClosed();
        const order = await createCoreResetOrder(cfg.price,cfg.live);
        return json({id:order.id, checkoutToken:signCourseToken(order.id,'checkout')});
      }
      case 'capture': {
        if (!cfg.checkout) return checkoutClosed();
        const id = verifyCourseToken(body.checkoutToken,'checkout');
        if (!id || body.orderId !== id) return denied();
        const original = await getOrder(id,cfg.live);
        // Never use this endpoint to capture an e-book or other unrelated order.
        if (original?.purchase_units?.length !== 1 || original.purchase_units[0].custom_id !== COURSE_SKU) return denied();
        if (original.purchase_units[0].amount?.value !== cfg.price) return json({error:'price changed'},409);
        const state = courseOrderState(await captureOrder(id,cfg.live));
        if (state !== 'paid') return json({state,orderId:id});
        return json({state,orderId:id,classroomUrl:classroomUrl(id)});
      }
      case 'recover': {
        const id = typeof body.orderId === 'string' ? body.orderId.trim().toUpperCase() : '';
        const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
        if (!validOrderId(id) || !email || email.length > 254) return notFound();
        const order = await getOrder(id,cfg.live);
        if (order?.payer?.email_address?.toLowerCase() !== email) return notFound();
        if (courseOrderState(order) !== 'paid') return notFound();
        return json({state:'paid',orderId:id,classroomUrl:classroomUrl(id)});
      }
      case 'access':
      case 'lesson': {
        const id = verifyCourseToken(body.token,'access');
        if (!id || courseOrderState(await getOrder(id,cfg.live)) !== 'paid') return denied();
        if (!cfg.live) return json({authorized:true,demo:true,video:null});
        // Real lesson URLs never appear in source code, static HTML or sandbox responses.
        if (!cfg.validVideos) return checkoutClosed();
        if (body.action === 'access') return json({authorized:true,demo:false});
        const index = body.lesson;
        if (!Number.isInteger(index) || index < 0 || index >= LESSON_COUNT) return json({error:'unknown lesson'},400);
        return json({authorized:true,demo:false,video:cfg.ids[index]});
      }
      default: return json({error:'bad action'},400);
    }
  } catch(e) {
    if (e?.issue === 'INSTRUMENT_DECLINED') return json({error:'declined'},402);
    if (e?.status === 404 || e?.status === 422) return notFound();
    // Log only error metadata, never email, tokens, PayPal credentials, or video IDs.
    console.error('course error', e?.status || '', e?.issue || '', e?.name || '');
    return json({error:'server'},e?.status === 503 ? 503 : 502);
  }
}
