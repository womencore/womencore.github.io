import test from 'node:test';
import assert from 'node:assert/strict';
import {GET,POST} from '../api/course.js';
import * as ebook from '../api/capture.js';
import {courseConfig,courseOrderState,signCourseToken,verifyCourseToken} from '../lib/core-reset.js';
import {lessons} from '../en/courses/7-day-core-reset/curriculum.js';
const ID='TST1234567890123', fakeIds=Array.from({length:19},(_,i)=>'TESTVIDEO'+String(i).padStart(2,'0'));
let order, captures;
const env={PAYPAL_CLIENT_ID:'sandbox-id',PAYPAL_CLIENT_SECRET:'sandbox-secret',PAYPAL_LIVE_CLIENT_ID:'live-id',PAYPAL_LIVE_CLIENT_SECRET:'live-secret',COURSE_CORE_RESET_PRICE:'69.00',COURSE_CORE_RESET_ACCESS_DAYS:'365',COURSE_CORE_RESET_VIDEO_IDS:fakeIds.join(',')};
test.beforeEach(()=>{Object.assign(process.env,env);delete process.env.PAYPAL_ENV;delete process.env.COURSE_CORE_RESET_LIVE_ENABLE;order=null;captures=0});
const res=(b,status=200)=>new Response(JSON.stringify(b),{status});
globalThis.fetch=async (url,opts={})=>{
  if(url.endsWith('/token'))return res({access_token:'mock'});
  if(url.endsWith('/orders')){
    order={id:ID,status:'CREATED',payer:{email_address:'buyer@example.com'},purchase_units:JSON.parse(opts.body).purchase_units};return res({id:ID});
  }
  if(!url.includes(ID)||!order)return res({},404);
  if(url.endsWith('/capture')){captures++;order.status='COMPLETED';order.purchase_units[0].payments={captures:[{status:'COMPLETED',amount:{...order.purchase_units[0].amount},create_time:new Date().toISOString()}]};return res(order)}
  return res(order);
};
const request=b=>new Request('https://shop.example/api/course',{method:'POST',body:JSON.stringify(b)});
const post=b=>POST(request(b));
const create=async()=>await (await post({action:'create',price:'0.01'})).json();
const capture=async c=>await (await post({action:'capture',orderId:c.id,checkoutToken:c.checkoutToken})).json();
const getToken=r=>decodeURIComponent(r.classroomUrl.split('#access=')[1]);
test('19 lessons, only approved checkout configuration is public',async()=>{
  assert.equal(lessons.length,19);const result=await (await GET()).json();
  assert.equal(result.price,'69.00');assert.equal(result.days,365);assert.equal(result.demo,true);assert.equal(result.checkout,true);
  assert.equal(result.ids,undefined);assert.ok(!JSON.stringify(result).includes('TESTVIDEO'));
});
test('sandbox checkout uses server price and cannot reveal videos',async()=>{
  const c=await create();assert.equal(order.purchase_units[0].amount.value,'69.00');
  assert.equal((await post({action:'capture',orderId:'OTHER1234567',checkoutToken:c.checkoutToken})).status,403);
  assert.equal((await ebook.POST(request({orderId:ID}))).status,400);assert.equal(captures,0);
  const d=await capture(c);assert.equal(d.state,'paid');const t=getToken(d);
  assert.deepEqual(await (await post({action:'lesson',token:t,lesson:0})).json(),{authorized:true,demo:true,video:null});
  assert.equal((await post({action:'recover',orderId:ID,email:'other@example.com'})).status,404);
  assert.equal((await (await post({action:'recover',orderId:ID,email:' BUYER@example.com '})).json()).state,'paid');
});
test('tokens are scoped to purpose, expiry and signature',()=>{
  const now=Date.now(), c=signCourseToken(ID,'checkout',now);
  assert.equal(verifyCourseToken(c,'checkout',now),ID);
  assert.equal(verifyCourseToken(c,'access',now),null);
  assert.equal(verifyCourseToken(c,'checkout',now+3600000),null);
  assert.equal(verifyCourseToken(c.replace(ID,'OTHER1234567'),'checkout',now),null);
  assert.equal(verifyCourseToken('abc','access',now),null);
});
test('unpaid, wrong products, wrong currency, partial payments and refunded are denied',async()=>{
  const c=await create();const t=signCourseToken(ID,'access');
  assert.equal((await post({action:'access',token:t})).status,403);
  await capture(c);
  const u=order.purchase_units[0], p=u.payments.captures[0];
  p.status='REFUNDED';assert.equal((await post({action:'lesson',token:t,lesson:0})).status,403);
  p.status='COMPLETED';p.amount.currency_code='EUR';assert.equal(courseOrderState(order),'unpaid');
  p.amount.currency_code='USD';p.amount.value='0.01';assert.equal(courseOrderState(order),'unpaid');
  p.amount.value='69.00';u.custom_id='bundle';assert.equal((await post({action:'access',token:t})).status,403);
});
test('live checkout separately locked; approved paid order unlocks only one lesson and expires at one year',async()=>{
  process.env.PAYPAL_ENV='live';
  assert.equal(courseConfig().live,false);
  assert.equal(courseConfig().checkout,true); // course remains sandbox while e-books are live
  process.env.COURSE_CORE_RESET_LIVE_ENABLE='true';assert.equal(courseConfig().checkout,true);
  const c=await create();const d=await capture(c);const t=getToken(d);
  assert.deepEqual(await (await post({action:'lesson',token:t,lesson:7})).json(),{authorized:true,demo:false,video:fakeIds[7]});
  assert.equal((await post({action:'lesson',token:t,lesson:19})).status,400);
  order.purchase_units[0].payments.captures[0].create_time=new Date(Date.now()-366*86400000).toISOString();
  assert.equal((await post({action:'access',token:t})).status,403);
});
