import {groups,lessons} from '../../courses/core-reset-block/curriculum.js';
const $=s=>document.querySelector(s);
const storageKey='womencore-block-access';
let token=null, demo=false, active=0, requestSequence=0, scope='demo', completed=new Set(), practice=new Set(), rows=[];
const safeStorage=(storage,op,...args)=>{try{return window[storage][op](...args)}catch{return null}};
const api=async body=>{
  const r=await fetch('/api/block-course',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'}:{cache:'no-store'});
  return {...await r.json().catch(()=>({})),ok:r.ok,status:r.status};
};
const validToken=s=>typeof s==='string'&&/^[A-Z0-9]{10,36}\.\d{10}\.[A-Za-z0-9_-]{43}$/.test(s);
function readProgress(key,max){
  try {return new Set(JSON.parse(safeStorage('localStorage','getItem',key)||'[]').filter(i=>Number.isInteger(i)&&i>=0&&i<max));}catch{return new Set()}
}
function save(){
  safeStorage('localStorage','setItem','womencore-block:' +scope+':lessons',JSON.stringify([...completed]));
  safeStorage('localStorage','setItem','womencore-block:' +scope+':practice',JSON.stringify([...practice]));
}
function setToken(t){token=t;if(t)safeStorage('sessionStorage','setItem',storageKey,t);else safeStorage('sessionStorage','removeItem',storageKey)}
function lock(message=''){
  requestSequence++;
  $('#player').replaceChildren();
  $('#loading').hidden=true;$('#learning').hidden=true;$('#locked').hidden=false;$('#sign-out').hidden=true;
  $('#recover-message').textContent=message;
  setToken(null);
}
function playerNotice(title,copy, retry=false){
  const root=$('#player');root.replaceChildren();
  const box=document.createElement('div');
  const icon=document.createElement('div');icon.className='preview-play';icon.textContent='▶';
  const h=document.createElement('strong');h.textContent=title;
  const p=document.createElement('p');p.textContent=copy;
  box.append(icon,h,p);
  if(retry){const b=document.createElement('button');b.className='btn btn-yellow';b.textContent='Try again';b.onclick=()=>select(active);box.append(b);}
  root.append(box);
}
function update(){
  $('#progress').value=completed.size;$('#progress-label').textContent=completed.size+' of '+lessons.length+' lessons completed';
  $('#complete').setAttribute('aria-pressed',String(completed.has(active)));$('#complete').textContent=completed.has(active)?'✓ Lesson completed — undo':'Mark lesson complete';
  $('#previous').disabled=active===0;$('#next').disabled=active===lessons.length-1;
  rows.forEach((row,i)=>{row.setAttribute('aria-current',String(i===active));const status=row.querySelector('.lesson-status');status.textContent=completed.has(i)?'✓':'›';status.classList.toggle('done',completed.has(i));});
  $('#routine-label').textContent=practice.size+' practice day'+(practice.size===1?'':'s')+' recorded';
  document.querySelectorAll('.practice-day').forEach(b=>{const done=practice.has(Number(b.dataset.index));b.setAttribute('aria-pressed',String(done));b.textContent=done?'✓':String(Number(b.dataset.index)%7+1);});
}
async function select(i){
  if(!Number.isInteger(i)||i<0||i>=lessons.length)return;
  const sequence=++requestSequence;active=i;const l=lessons[i];
  $('#lesson-day').textContent=l.day+' · '+l.module;$('#lesson-title').textContent=l.title;$('#lesson-tip').textContent=l.tip;
  rows[i]?.closest('details')?.setAttribute('open','');update();
  if(demo){playerNotice('Lesson preview', 'Paid lesson videos are not shown in the preview.');return}
  playerNotice('Loading your lesson…','');
  try{
    const d=await api({action:'lesson',token,lesson:i});if(sequence!==requestSequence)return;
    if(d.status===403){lock('Your session has expired. Enter your order details again.');return}
    if(!d.ok||!d.authorized||d.demo||!(/^[A-Za-z0-9_-]{11}$/.test(d.video||'')))throw Error('unavailable');
    const f=document.createElement('iframe');f.title=l.title;f.src='https://www.youtube-nocookie.com/embed/'+d.video+'?cc_load_policy=1&cc_lang_pref=en&rel=0';
    f.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';$('#player').replaceChildren(f);
  }catch{if(sequence===requestSequence)playerNotice('This lesson could not load','Check your connection and try again.',true)}
}
function build(){
  const list=$('#lesson-list');list.replaceChildren();rows=[];let i=0;
  for(const g of groups){
    const detail=document.createElement('details');detail.className='lesson-group';
    const summary=document.createElement('summary');const title=document.createElement('div');
    const label=document.createElement('span');label.textContent=g.label;title.append(label,document.createTextNode(g.title));summary.append(title);detail.append(summary);
    for(const l of g.lessons){const index=i++;const b=document.createElement('button');b.className='lesson-row';const status=document.createElement('span');status.className='lesson-status';status.setAttribute('aria-hidden','true');b.append(status,document.createTextNode(l.title));b.onclick=()=>select(index);detail.append(b);rows.push(b);}
    if(g.label==='Orientation'){const guide=document.createElement('button');guide.id='guide-open';guide.type='button';guide.className='lesson-row guide-row';const icon=document.createElement('span');icon.className='lesson-status';icon.textContent='≡';icon.setAttribute('aria-hidden','true');guide.append(icon,document.createTextNode('Before you start: equipment and self-check guide'));guide.onclick=()=>{const panel=$('#block-guide');panel.hidden=false;panel.focus();panel.scrollIntoView({behavior:'smooth',block:'start'});};detail.append(guide);}
    list.append(detail);
  }
  const grid=$('#routine-grid');grid.replaceChildren();
  for(let week=0;week<4;week++){const row=document.createElement('div');row.className='week-row';const label=document.createElement('span');label.textContent='Week '+(week+1);row.append(label);
    for(let day=0;day<7;day++){const index=week*7+day,b=document.createElement('button');b.className='practice-day';b.dataset.index=index;b.setAttribute('aria-label','Week '+(week+1)+', day '+(day+1));b.onclick=()=>{practice.has(index)?practice.delete(index):practice.add(index);save();update()};row.append(b)}
    grid.append(row);
  }
}
function openClassroom(isDemo){
  demo=isDemo;scope=demo?'demo':token.split('.')[0];
  completed=readProgress('womencore-block:'+scope+':lessons',10);practice=readProgress('womencore-block:'+scope+':practice',28);build();
  $('#locked').hidden=true;$('#loading').hidden=true;$('#learning').hidden=false;$('#sign-out').hidden=false;$('#demo-notice').hidden=!demo;
  select(lessons.findIndex((_,i)=>!completed.has(i))<0?0:lessons.findIndex((_,i)=>!completed.has(i)));
}
async function authenticate(t){
  if(!validToken(t))return false;
  const d=await api({action:'access',token:t});
  if(!d.ok||!d.authorized)return false;
  setToken(t);openClassroom(Boolean(d.demo));return true;
}
$('#recovery').addEventListener('submit',async e=>{
  e.preventDefault();const b=e.currentTarget.querySelector('button');b.disabled=true;$('#recover-message').textContent='Checking your order…';
  try{
    const d=await api({action:'recover',orderId:$('#order-id').value,email:$('#payer-email').value});
    if(!d.ok||d.state!=='paid'||typeof d.classroomUrl!=='string'||!d.classroomUrl.startsWith('/en/classroom/core-reset-block/#access='))throw Error('not found');
    const t=decodeURIComponent(d.classroomUrl.split('#access=')[1]);if(!await authenticate(t))throw Error('access denied');
  }catch{$('#recover-message').textContent='We could not verify access. Check your order number and email, or contact WomenCore.'}finally{b.disabled=false}
});
$('#complete').onclick=()=>{completed.has(active)?completed.delete(active):completed.add(active);save();update()};
$('#previous').onclick=()=>select(active-1);$('#next').onclick=()=>select(active+1);
$('#sign-out').onclick=()=>{history.replaceState(null,'',location.pathname);lock('You are signed out.');};
(async()=>{
  const fragment=new URLSearchParams(location.hash.slice(1)).get('access');if(location.hash)history.replaceState(null,'',location.pathname+location.search);
  try{
    const c=await api();$('#preview-link').hidden=!c.demo;
    if(fragment&&await authenticate(fragment))return;
    const cached=safeStorage('sessionStorage','getItem',storageKey);
    if(cached&&await authenticate(cached))return;
    if(c.demo&&new URLSearchParams(location.search).get('demo')==='1'){openClassroom(true);return;}
    lock(fragment?'This access link is no longer valid. Recover your access below.':'');
  }catch{lock('Could not check access. Refresh or enter your order details.');}
})();

$('#guide-close').onclick=()=>{ $('#block-guide').hidden=true;$('#guide-open').focus() };
