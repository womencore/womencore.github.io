import { groups, lessons } from './curriculum.js';
const $=s=>document.querySelector(s);
const list=$('#curriculum-list');
for(const [index,g] of groups.entries()){
  const detail=document.createElement('details');detail.open=index===0;
  const summary=document.createElement('summary');
  const label=document.createElement('span');label.className='day-label';label.textContent=g.label;
  const title=document.createElement('span');title.className='module-title';title.textContent=g.title;
  const count=document.createElement('small');count.textContent=g.lessons.length+' lesson'+(g.lessons.length===1?'':'s');title.append(count);
  summary.append(label,title);
  const ol=document.createElement('ul');ol.className='lesson-list';
  for(const l of g.lessons){const li=document.createElement('li');li.textContent=l.title;ol.append(li);}
  if(index===0){const guide=document.createElement('li');guide.textContent='Before you start: equipment and self-check guide';ol.append(guide);} detail.append(summary,ol);list.append(detail);
}
const msg=$('#pay-msg');
async function api(body){
  const r=await fetch('/api/block-course',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'}:{cache:'no-store'});
  const d=await r.json().catch(()=>({}));return {...d,ok:r.ok};
}
function done(d){
  if(typeof d.classroomUrl!=='string'||!d.classroomUrl.startsWith('/en/classroom/core-reset-block/#access=')) throw Error('Invalid classroom link');
  $('#order-number').textContent=d.orderId;
  $('#classroom-link').href=d.classroomUrl;
  $('#pay-panel').hidden=true;$('#purchase-success').hidden=false;$('#purchase-success').focus({preventScroll:true});
}
let checkoutToken=null;
function loadPayPal(c,retry=true){
  const script=document.createElement('script');
  script.src='https://www.paypal.com/sdk/js?client-id='+encodeURIComponent(c.clientId)+'&currency='+encodeURIComponent(c.currency)+'&intent=capture&components=buttons&locale=en_US';
  script.onload=()=>{
    msg.textContent='';
    window.paypal.Buttons({
      style:{shape:'pill',label:'pay'},
      createOrder:async()=>{
        msg.textContent='';
        const d=await api({action:'create'});
        if(!d.id||!d.checkoutToken)throw Error('Could not start order');
        checkoutToken=d.checkoutToken;return d.id;
      },
      onApprove:async(data,actions)=>{
        msg.textContent='Confirming your payment…';
        try{
          const d=await api({action:'capture',orderId:data.orderID,checkoutToken});
          if(d.error==='declined'){msg.textContent='Payment method declined. Please choose another one.';return actions.restart();}
          if(d.state==='paid'){done(d);return;}
          if(d.state==='pending'){msg.textContent='Your payment is pending. Save order '+data.orderID+' and recover access once it clears.';return;}
          throw Error('Could not verify payment');
        }catch{msg.textContent='We could not confirm payment. Do not pay again. Keep order '+data.orderID+' and use My classroom or contact WomenCore.';}
      },
      onCancel(){msg.textContent='Payment cancelled.';},
      onError(){if(!msg.textContent)msg.textContent='Checkout did not start. Try again later.';}
    }).render('#paypal-buttons').catch(()=>{msg.textContent='Payment options are unavailable. Please try again later.';});
  };
  script.onerror=()=>{if(retry){script.remove();loadPayPal(c,false);}else msg.textContent='Payment options did not load. Please refresh later.';};
  document.head.append(script);
}
api().then(c=>{
  if(!c.ok)throw Error('config');
  $('#test-bar').hidden=c.live;
  $('#demo-link').hidden=!c.demo;
  $('#price').textContent=c.price?'$'+String(Number(c.price)):'Price coming soon';
  $('#access-period').textContent=c.days===0?'Ongoing access · one-time payment':c.days===365?'1 year of access · one-time payment':c.days>0?c.days+' days of access · one-time payment':'Access terms to be confirmed';
  if(!c.checkout||!c.clientId){msg.textContent='Checkout is not open yet.';return;}
  loadPayPal(c);
}).catch(()=>{msg.textContent='Checkout is not available right now.';$('#price').textContent='Price coming soon';});
