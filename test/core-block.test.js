import test from 'node:test';
import assert from 'node:assert/strict';
import {GET,POST} from '../api/block-course.js';
import * as routine from '../api/course.js';
import * as ebook from '../api/capture.js';
import {courseConfig,courseOrderState,signCourseToken,verifyCourseToken} from '../lib/core-block.js';
import {signCourseToken as signRoutine} from '../lib/core-reset.js';
import {lessons,groups} from '../en/courses/core-reset-block/curriculum.js';
const ID='BLOCK12345678901', fakeIds=Array.from({length:10},(_,i)=>'FAKEVIDEO'+String(i).padStart(2,'0'));
let order,captures;
test.beforeEach(()=>{
  Object.assign(process.env,{PAYPAL_CLIENT_ID:'sandbox-id',PAYPAL_CLIENT_SECRET:'sandbox-secret',PAYPAL_LIVE_CLIENT_ID:'live-id',PAYPAL_LIVE_CLIENT_SECRET:'live-secret',PAYPAL_ENV:'live',COURSE_BLOCK_PRICE:'119.00',COURSE_BLOCK_ACCESS_DAYS:'365',COURSE_BLOCK_VIDEO_IDS:fakeIds.join(',')});
  delete process.env.COURSE_BLOCK_LIVE_ENABLE;delete process.env.COURSE_BLOCK_CAPTIONS_READY;delete process.env.COURSE_CORE_RESET_LIVE_ENABLE;
  order=null;captures=0;
});
const response=(b,status=200)=>new Response(JSON.stringify(b),{status});
globalThis.fetch=async (url,opts={})=>{
  if(url.endsWith('/token'))return response({access_token:'mock'});
  if(url.endsWith('/orders')){order={id:ID,status:'CREATED',payer:{email_address:'buyer@example.com'},purchase_units:JSON.parse(opts.body).purchase_units};return response({id:ID})}
  if(!url.includes(ID)||!order)return response({},404);
  if(url.endsWith('/capture')){captures++;order.status='COMPLETED';order.purchase_units[0].payments={captures:[{status:'COMPLETED',amount:{...order.purchase_units[0].amount},create_time:new Date().toISOString()}]};return response(order)}
  return response(order);
};
const request=b=>new Request('https://shop.example/api/block-course',{method:'POST',body:JSON.stringify(b)});
const post=b=>POST(request(b));
const create=async()=>await (await post({action:'create',price:'0.01'})).json();
const capture=async c=>await (await post({action:'capture',orderId:c.id,checkoutToken:c.checkoutToken})).json();
const getToken=r=>decodeURIComponent(r.classroomUrl.split('#access=')[1]);
test('10 lesson slots + 5 groups; Block price and period and no exposed IDs',async()=>{
  assert.equal(lessons.length,10);assert.equal(groups.length,5);const r=await (await GET()).json();
  assert.equal(r.price,'119.00');assert.equal(r.days,365);assert.equal(r.live,false);assert.equal(r.demo,true);assert.ok(!JSON.stringify(r).includes('FAKEVIDEO'));
});
test('sandbox Block order is correct and cannot be used by ebooks or 7-day route; no real video',async()=>{
  const c=await create();assert.equal(order.purchase_units[0].custom_id,'core-reset-block');assert.equal(order.purchase_units[0].amount.value,'119.00');
  assert.equal((await ebook.POST(request({orderId:ID}))).status,400);
  assert.equal((await routine.POST(request({action:'capture',orderId:ID,checkoutToken:c.checkoutToken}))).status,403);
  assert.equal(captures,0);const d=await capture(c);assert.equal(d.state,'paid');const t=getToken(d);
  assert.deepEqual(await (await post({action:'lesson',token:t,lesson:0})).json(),{authorized:true,demo:true,video:null});
  assert.equal((await routine.POST(request({action:'access',token:t}))).status,403);
  assert.equal((await post({action:'access',token:signRoutine(ID,'access')})).status,403);
  assert.equal((await post({action:'recover',orderId:ID,email:'wrong@example.com'})).status,404);
});
test('captions and separate live enable required; refunds and expiration prevent access',async()=>{
  process.env.COURSE_BLOCK_LIVE_ENABLE='true';assert.equal(courseConfig().live,false);
  process.env.COURSE_BLOCK_CAPTIONS_READY='true';assert.equal(courseConfig().live,true);
  const c=await create();const t=getToken(await capture(c));const d=await (await post({action:'lesson',token:t,lesson:9})).json();
  assert.equal(d.video,fakeIds[9]);assert.equal((await post({action:'lesson',token:t,lesson:10})).status,400);
  order.purchase_units[0].payments.captures[0].status='REFUNDED';assert.equal((await post({action:'access',token:t})).status,403);
  order.purchase_units[0].payments.captures[0].status='COMPLETED';order.purchase_units[0].payments.captures[0].create_time=new Date(Date.now()-366*86400000).toISOString();assert.equal(courseOrderState(order),'expired');
});
