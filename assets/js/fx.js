/* FREIGHTIX: what every page does (1 Jan 2027). Runs after the page is drawn and before the page's own script, which can use
   API, QS, post, $, $$, esc, keep and kept. The page works without it: every control that needs it starts hidden or is a real link.
   Back and forward: anything a reader opens or picks is kept in history.state with keep(), and put back with kept(). */
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const API=document.documentElement.dataset.api||'',QS=new URLSearchParams(location.search);
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const ls=(k,v)=>{try{return v===undefined?localStorage.getItem(k):localStorage.setItem(k,v)}catch{return null}};
const ss=(k,v)=>{try{return v===undefined?sessionStorage.getItem(k):v===null?sessionStorage.removeItem(k):sessionStorage.setItem(k,v)}catch{return null}};
const keep=(k,v)=>{try{history.replaceState({...history.state,[k]:v},'')}catch{}},kept=k=>(history.state||{})[k];
/* keep a choice in the page's address, so the link opens the same view: addr({at:'Sydney'}). An empty value takes it out */
const addr=o=>{const u=new URL(location);for(const k in o)o[k]===''||o[k]==null?u.searchParams.delete(k):u.searchParams.set(k,o[k]);try{history.replaceState(history.state,'',u)}catch{}};
async function post(path,body){try{const r=await fetch(API+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});return await r.json()}catch{return{ok:false,error:'We could not reach FREIGHTIX. Check your connection and try again.'}}}
/* say what happened under a form: one line, in the same place, read out by a screen reader. good: true, false or nothing for a neutral line */
const say=(m,t,good)=>{m.textContent=t;m.classList.toggle('ok',good===true);m.classList.toggle('bad',good===false)};
const ICO={play:'<path d="M7 4.5v15l12.5-7.5z" fill="currentColor" stroke="none"/>',pause:'<path d="M6.5 5h4v14h-4zM13.5 5h4v14h-4z" fill="currentColor" stroke="none"/>'};

(()=>{for(const k of['ref','utm_source','utm_medium','utm_campaign'])if(QS.get(k))ls('fx_'+k,QS.get(k))})();
/* count the visit: the page address, the site the reader came from and the campaign tag. No cookie. Editors and automated browsers are not counted */
(()=>{if(!API||navigator.webdriver||ls('fx-editors'))return;const d=JSON.stringify({p:location.pathname,r:document.referrer.split('/').slice(0,3).join('/'),s:QS.get('utm_source')||''});
  try{if(!(navigator.sendBeacon&&navigator.sendBeacon(API+'/hit',d)))fetch(API+'/hit',{method:'POST',body:d,keepalive:true}).catch(()=>{})}catch{}})();

/* ---- layers: the menu and search. Escape and Back both close them, and a link in one takes its place in the history.
   One at a time: opening the second shuts the first and uses its place, so Back still takes one press */
let layerOn=null;
const layer=(open,close)=>{let on=false,due=0;const off=()=>{on=false;if(layerOn===me)layerOn=null;close()},shut=()=>{if(on)off()};
  addEventListener('popstate',()=>{if(due)due--;else shut()});
  const me={get on(){return on},shut,open(){if(on)return;const was=layerOn;if(was)was.shut();else history.pushState({...history.state,layer:1},'');on=true;layerOn=me;open()},close(){if(on){off();due++;history.back()}},
    go(e){const a=e.target.closest('a[href]');if(!a||!on||e.metaKey||e.ctrlKey||e.shiftKey||e.button)return;e.preventDefault();const u=new URL(a.href);off();
      if(u.href.split('#')[0]===location.href.split('#')[0]){due++;history.back();if(u.hash)setTimeout(()=>{location.hash='';location.hash=u.hash},60);else scrollTo({top:0})}else location.replace(a.href)}};return me};
(()=>{const m=$('#menu'),bs=$$('.mo');if(!m)return;let from;
  const L=layer(()=>{m.hidden=false;m.scrollTop=0;bs.forEach(b=>b.setAttribute('aria-expanded','true'))},()=>{m.hidden=true;bs.forEach(b=>b.setAttribute('aria-expanded','false'))});
  bs.forEach(b=>b.addEventListener('click',()=>{from=b;L.on?L.close():L.open()}));m.addEventListener('click',e=>L.go(e));
  document.addEventListener('click',e=>{if(L.on&&!e.target.closest('#menu,.mo'))L.close()});
  addEventListener('keydown',e=>{if(e.key==='Escape'&&L.on){L.close();from?.focus()}});
  m.addEventListener('focusout',e=>{if(L.on&&e.relatedTarget&&!e.relatedTarget.closest('#menu,.mo'))L.close()})})();

/* ---- search: stories, lanes, cities and pages from the field in the header. It grows when it is pressed, and the results drop from it */
(()=>{const d=$('#sd'),q=$('#sq'),p=$('#slist'),res=$('#res'),none=$('#rn'),head=$('#scount'),top=$('.top'),sb=$('.sb',d);if(!d)return;let data=null,asked=null,from=null;
  const note=t=>{none.textContent=t;none.hidden=!t};
  const kind=u=>/^corridor|^linehaul|^incidents/.test(u)?'road':/^news|^brief|^weekly/.test(u)?'news':/^diesel|^fuel/.test(u)?'fuel':/^listen/.test(u)?'ear':'page';
  /* the words typed, marked in a title. Each piece is made safe by itself, so nothing typed is ever run */
  const lit=(t,w)=>w.length?t.split(new RegExp('('+w.map(v=>v.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')','i')).map((s,i)=>i%2?'<mark>'+esc(s)+'</mark>':esc(s)).join(''):esc(t);
  const draw=()=>{if(!data)return;const w=q.value.trim().toLowerCase().split(/\s+/).filter(Boolean),hit=x=>w.every(v=>x.k.includes(v));
    const all=w.length?data.filter(hit).sort((a,b)=>w.every(v=>b.t.toLowerCase().includes(v))-w.every(v=>a.t.toLowerCase().includes(v))):data.filter(x=>x.s),rows=all.slice(0,20);
    res.innerHTML=rows.map(x=>`<li><a href="${esc(d.dataset.up+x.u)}"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${kind(x.u)}"/></svg><span><b>${lit(x.t,w)}</b><span class="q s">${lit(x.n,w)}</span></span></a></li>`).join('');
    res.classList.toggle('typed',!!w.length);p.scrollTop=0;head.textContent=!rows.length?'':!w.length?'Go to':all.length>20?'First 20 of '+all.length+' results':all.length===1?'1 result':all.length+' results';
    note(rows.length?'':'Nothing found for "'+q.value.trim()+'". Try a city, a highway or a company.')};
  const load=()=>{if(data)return draw();note('Loading');asked=asked||fetch(d.dataset.src).then(r=>{if(!r.ok)throw 0;return r.json()});
    asked.then(j=>{data=j.map(x=>({...x,k:(x.t+' '+x.n+' '+(x.w||'')).toLowerCase()}));note('');draw()},()=>{asked=null;note('Search could not load. Check your connection and type again.')})};
  const show=on=>{top.classList.toggle('seek',on);const h=document.documentElement;if(on)h.classList.toggle('bar',innerWidth>h.clientWidth);h.classList.toggle('still',on);p.hidden=!on;sb.setAttribute('aria-expanded',on);q.placeholder=on?'A lane, a city, a story':'Search'};
  const L=layer(()=>{show(true);q.focus({preventScroll:true});load()},()=>{show(false);q.value='';res.innerHTML='';if(d.contains(document.activeElement))q.blur()});
  const open=()=>{if(L.on)return;const a=document.activeElement;from=a&&a!==document.body&&a!==q?a:null;L.open()};
  const leave=()=>{L.close();from?.focus({preventScroll:true})};
  $$('.sb').forEach(b=>b.addEventListener('click',open));$('#sx').addEventListener('click',leave);
  /* a Tab into the field only rings it: it opens for a press, a letter, Enter or the down arrow */
  $('.fb',d).addEventListener('click',e=>{if(!e.target.closest('#sx')){open();q.focus()}});
  q.addEventListener('input',()=>{open();data?draw():load()});res.addEventListener('click',e=>L.go(e));
  /* a press outside shuts it. A link out there still goes where it says, and Back returns to this page */
  document.addEventListener('click',e=>{if(!L.on||e.target.closest('#sd,.sb'))return;if(e.target.closest('a[href]'))L.go(e);else L.close()});
  d.addEventListener('keydown',e=>{if(!L.on){if(e.target===q&&(e.key==='ArrowDown'||e.key==='Enter')){e.preventDefault();open()}return}
    const a=$$('a',res),i=a.indexOf(document.activeElement);if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const n=i+(e.key==='ArrowDown'?1:-1);(n<0?q:a[Math.min(n,a.length-1)])?.focus()}
    else if(e.key==='Enter'&&e.target===q){e.preventDefault();if(q.value.trim())a[0]?.click()}
    else if(e.key==='Tab')setTimeout(()=>{if(L.on&&!d.contains(document.activeElement))L.close()});
    else if(i>=0&&e.key.length===1&&e.key!==' '&&!e.metaKey&&!e.ctrlKey&&!e.altKey)q.focus()});
  addEventListener('keydown',e=>{if(e.key==='Escape'&&L.on){e.preventDefault();leave()}
    if(e.key==='/'&&!L.on&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)&&!e.target.isContentEditable){e.preventDefault();open()}});
  /* the results stop above a phone's keyboard */
  const vv=window.visualViewport;if(vv){const fit=()=>d.style.setProperty('--vh',vv.height+'px');vv.addEventListener('resize',fit);fit()}})();

/* ---- the player. It remembers where it was, so the next page carries on. A browser that refuses to start sound by itself shows it paused */
const player=(()=>{const p=$('#pl');if(!p)return null;const au=new Audio(),b=$('#pp'),k=$('#pk'),ps=$('#ps'),pt=$('#pt'),pr=$('#pr');au.preload='none';
  const main={src:new URL(p.dataset.src,location).href,title:p.dataset.title,day:p.dataset.day};let now=null,drag=false;
  const mins=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'),chs=()=>$$('.chs button[data-t]');
  let gone=false;const tell=()=>{if(now&&!gone)ss('fx-pl',JSON.stringify({...now,t:au.currentTime,on:!au.paused&&!au.ended,r:au.playbackRate}))};
  const set=(n,t)=>{if(!now||now.src!==n.src){au.src=n.src;now={src:n.src,title:n.title,day:n.day}}p.hidden=false;document.body.classList.add('has-pl');if(t!=null)seek(t);tick()};
  const seek=t=>{if(au.readyState>0)au.currentTime=t;else{au.addEventListener('loadedmetadata',()=>{au.currentTime=Math.min(t,au.duration||t)},{once:true});if(au.preload==='none'){au.preload='metadata';au.load()}}};
  const start=()=>au.play().catch(e=>{if(e.name==='NotAllowedError')ps.textContent='Press play to carry on';else if(e.name!=='AbortError')ps.textContent='The sound could not load. Press play to try again.'});
  function tick(){const t=au.currentTime||0,len=au.duration||0,mine=now&&now.src===main.src,c=mine?chs().filter(x=>+x.dataset.t<=t+.3).at(-1):null;
    chs().forEach(x=>x===c&&(!au.paused||t>0)?x.setAttribute('aria-current','true'):x.removeAttribute('aria-current'));
    pt.textContent=now?now.title:main.title;ps.textContent=(now?now.day:'')+(len?', '+mins(t)+' of '+mins(len):'');
    if(len){k.max=Math.floor(len);if(!drag)k.value=t}k.setAttribute('aria-valuetext',mins(t)+(len?' of '+mins(len):''));
    const s=$('svg',b),on=!au.paused;s.innerHTML=on?ICO.pause:ICO.play;b.setAttribute('aria-label',on?'Pause':'Play');
    $$('[data-play]').forEach(x=>{const w=$('.w',x);if(w)w.textContent=on&&mine?'Pause':w.dataset.w||(w.dataset.w=w.textContent);const i=$('svg',x);if(i)i.innerHTML=on&&mine?ICO.pause:ICO.play})}
  for(const x of['timeupdate','play','pause','ended','loadedmetadata','ratechange'])au.addEventListener(x,tick);for(const x of['play','pause','ended','ratechange'])au.addEventListener(x,tell);
  let last=0;au.addEventListener('timeupdate',()=>{if(Math.abs(au.currentTime-last)>2){last=au.currentTime;tell()}});au.addEventListener('error',()=>{ps.textContent='The sound could not load. Press play to try again.'});
  addEventListener('pagehide',()=>{tell();gone=true;au.pause()});addEventListener('pageshow',e=>{if(!e.persisted)return;gone=false;back()});
  b.addEventListener('click',()=>{if(!now)set(main);au.paused?start():au.pause()});
  k.addEventListener('input',()=>{drag=true;if(!now)set(main);ps.textContent=now.day+', '+mins(+k.value)});k.addEventListener('change',()=>{drag=false;seek(+k.value)});
  const R=[1,1.25,1.5,2];pr.addEventListener('click',()=>{const r=R[(R.indexOf(au.playbackRate)+1)%4];au.playbackRate=au.defaultPlaybackRate=r;pr.textContent=r+'x';pr.setAttribute('aria-label','Speed, '+r+' times')});
  $('#px').addEventListener('click',()=>{au.pause();ss('fx-pl',null);now=null;au.removeAttribute('src');p.hidden=true;document.body.classList.remove('has-pl');tick()});
  document.addEventListener('click',e=>{const a=e.target.closest('[data-play],[data-ep],.chs button[data-t]');if(!a||e.metaKey||e.ctrlKey)return;e.preventDefault();
    if(a.dataset.ep){set({src:a.href,title:a.dataset.ep,day:a.dataset.day||''},0);return start()}
    const mine=now&&now.src===main.src;if(a.dataset.t!=null){set(main,+a.dataset.t);return start()}
    if(mine&&!au.paused)return au.pause();set(main);start();window.plausible&&plausible('Audio play')});
  const show=on=>{p.hidden=!on;document.body.classList.toggle('has-pl',on)};
  function back(){let s=null;try{s=JSON.parse(ss('fx-pl')||'null')}catch{}if(s&&s.src){set(s,s.t);if(s.r>1){au.playbackRate=au.defaultPlaybackRate=s.r;pr.textContent=s.r+'x'}if(s.on)start()}else{now=null;show(false);tick()}}
  back();
  return{au,set,start}})();

/* ---- sign up */
const EMAIL=/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i,half=em=>/@[^@\s.]+$/.test(em)?'That address is missing its ending. Add what comes after '+em.slice(em.indexOf('@'))+', like .com.au or .com.':'That address does not look complete. It should look like name@company.com.au.';
$$('form.sub').forEach(f=>f.addEventListener('submit',async e=>{e.preventDefault();const m=$('.msg',f),b=$('button',f),i=f.elements.email,em=i.value.trim(),v=n=>$$(`input[name=${n}]:checked,input[type=hidden][name=${n}]`,f).map(x=>x.value);
  if(!EMAIL.test(em)){i.setAttribute('aria-invalid','true');say(m,em?half(em):'Type your email address first.',false);return i.focus()}i.removeAttribute('aria-invalid');
  if(!v('edition').length)return say(m,'Pick at least one email.',false);
  if(!API)return say(m,'This copy of the site is not connected, so nothing was saved.');
  b.disabled=true;say(m,'Signing you up');
  const r=await post('/subscribe',{email:em,editions:v('edition'),lanes:v('lane'),website:f.elements.website.value,ref:ls('fx_ref'),utm_source:ls('fx_utm_source'),utm_medium:ls('fx_utm_medium'),utm_campaign:ls('fx_utm_campaign'),landing_path:location.pathname});
  b.disabled=false;say(m,r.ok?(r.status==='active'?'You are in. Your emails are on the way.':r.status==='waitlist'?'You are on the early access list. We will email you a link to confirm when the first editions go out.':'Nearly there. Check your inbox and press the link to confirm. It can take a minute, and it may be in spam or promotions.'):(r.error||'Something went wrong. Please try again.'),!!r.ok);
  if(r.ok){f.reset();window.plausible&&plausible('Signup')}}));
/* every other form that sends us a message: data-to is where it goes, data-thanks is what the reader is told */
$$('form[data-to]').forEach(f=>f.addEventListener('submit',async e=>{e.preventDefault();const m=$('.msg',f),b=$('button[type=submit]',f),bad=$$('input,textarea,select',f).filter(x=>x.willValidate&&!x.checkValidity()),em=f.elements.email;
  $$('[aria-invalid]',f).forEach(x=>x.removeAttribute('aria-invalid'));
  if(em&&em.value.trim()&&!EMAIL.test(em.value.trim())&&!bad.includes(em))bad.push(em);
  if(bad.length){bad.forEach(x=>x.setAttribute('aria-invalid','true'));const l=$('span',bad[0].closest('label'))?.firstChild.textContent.trim().toLowerCase();say(m,bad[0]===em&&em.value?half(em.value.trim()):'Fill in '+(l==='name'?'your name':l==='company'?'your company':l)+' first.',false);return bad[0].focus()}
  if(!API)return say(m,'This copy of the site is not connected, so nothing was sent.');
  const d=Object.fromEntries(new FormData(f));if(f.dataset.kind){d.kind=f.dataset.kind;d.page=document.referrer||location.pathname}
  b.disabled=true;say(m,'Sending');const r=await post(f.dataset.to,d);b.disabled=false;say(m,r.ok?f.dataset.thanks:(r.error||'Something went wrong. Please try again.'),!!r.ok);if(r.ok)f.reset()}));

/* ---- things that open in place: a fold, a short version of a story. What is open is put back when a reader returns */
const fold=(b,box,on)=>{b.setAttribute('aria-expanded',on);box.hidden=!on};
(()=>{const open=new Set(kept('open')||[]),note=()=>keep('open',[...open]);
  const at=()=>{let d;try{d=document.getElementById(decodeURIComponent(location.hash.slice(1)))}catch{}if(d&&d.tagName==='DETAILS')d.open=true};at();addEventListener('hashchange',at);
  $$('main details').forEach((d,i)=>{const k='d'+i;if(open.has(k))d.open=true;d.addEventListener('toggle',()=>{d.open?open.add(k):open.delete(k);note()})});
  $$('.gists button').forEach((b,i)=>{const k='g'+i,box=$('.gist',b.closest('li'));fold(b,box,open.has(k));b.addEventListener('click',()=>{const on=box.hidden;fold(b,box,on);on?open.add(k):open.delete(k);note()})})})();

/* ---- the billboard: the next story every seven seconds. It waits for a pointer or the keyboard on it and for a hidden tab. A reader can pause it
   or pick a story (WCAG 2.2.2), and the seven seconds start again after every change. It starts paused for a reader who asked for less motion */
(()=>{const b=$('#bb'),p=b&&$('.bbp',b);if(!p)return;const s=$$('.bbs',b),d=$$('.bbn',b);let i=0,t,over=false,key=false,off=calm;
  const show=n=>{i=n%s.length;s.forEach((x,k)=>x.classList.toggle('on',k===i));d.forEach((x,k)=>k===i?x.setAttribute('aria-current','true'):x.removeAttribute('aria-current'));clearInterval(t);t=setInterval(()=>{if(!off&&!over&&!key&&!document.hidden)show(i+1)},7000)};
  const face=()=>{p.setAttribute('aria-label',off?'Play the billboard':'Pause the billboard');$('svg',p).innerHTML=off?ICO.play:ICO.pause},note=()=>keep('bb',off?i:null);
  p.addEventListener('click',()=>{off=!off;face();if(!off)show(i+1);note()});d.forEach((x,n)=>x.addEventListener('click',()=>{off=true;face();show(n);note()}));
  b.addEventListener('pointerenter',e=>over=e.pointerType==='mouse');b.addEventListener('pointerleave',()=>over=false);
  b.addEventListener('focusin',e=>key=e.target!==p&&e.target.matches(':focus-visible'));b.addEventListener('focusout',()=>key=false);
  const was=kept('bb');if(was!=null)off=true;face();show(was||0)})();

/* ---- lists that start short: data-step is how many lines to add, data-pick picks by topic.
   Where "more" is a link the list never grows: the link goes to the page with every line, on the topic picked */
$$('[data-list]').forEach(box=>{const id=box.dataset.list,step=+box.dataset.step,rows=[...box.children],more=$('#'+id+'-more'),count=$('#'+id+'-count'),pick=$('#'+id+'-pick'),bs=pick?$$('button',pick):[],all=more.getAttribute('href');
  const slug=t=>t.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),hash=()=>bs.find(b=>b.dataset.v&&slug(b.dataset.v)===location.hash.slice(1))?.dataset.v||'';
  let st=kept(id)||{v:'',n:step};if(all)st.n=step;if(box.dataset.hash!=null)st={v:hash(),n:st.v===hash()?st.n:step};
  const hits=()=>rows.filter(r=>!st.v||r.dataset.v===st.v),draw=()=>{const h=hits();rows[0]?.parentElement.classList.add('on');rows.forEach(r=>r.hidden=true);h.slice(0,st.n).forEach(r=>r.hidden=false);if(all)more.href=all+(st.v?'#'+slug(st.v):'');else more.hidden=h.length<=st.n;
    if(count)count.textContent=Math.min(st.n,h.length)+' of '+h.length;bs.forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===st.v))};
  const save=()=>{if(box.dataset.hash!=null)try{history.replaceState({...history.state,[id]:st},'',st.v?'#'+slug(st.v):location.pathname+location.search)}catch{}else keep(id,st)};
  bs.forEach(b=>b.addEventListener('click',()=>{st={v:b.dataset.v,n:step};draw();save();b.scrollIntoView({block:'nearest',inline:'center'})}));
  if(!all)more.addEventListener('click',()=>{const k=st.n;st={...st,n:box.dataset.all!=null?rows.length:k+step};draw();save();(hits()[k]?.matches('a,button')?hits()[k]:$('a,button',hits()[k]))?.focus()});
  if(box.dataset.hash!=null)addEventListener('hashchange',()=>{if(hash()!==st.v){st={v:hash(),n:step};draw()}});
  if(pick)pick.hidden=false;draw()});

/* ---- a story: how far through, the text size, and its link */
(()=>{const b=$('.body[data-z]'),p=$('.prg');if(!b)return;
  if(p){const go=()=>{const r=b.getBoundingClientRect();p.style.transform=`scaleX(${Math.max(0,Math.min(1,(innerHeight*.6-r.top)/r.height))})`};addEventListener('scroll',go,{passive:true});addEventListener('resize',go);go()}
  const Z=[['1','Text size'],['1.15','Large text'],['1.32','Largest text']],zb=$('#zb');let z=+ls('fx-z')||0;if(!Z[z])z=0;const zoom=()=>{b.style.setProperty('--z',Z[z][0]);if(zb)zb.lastElementChild.textContent=Z[z][1]};zoom();
  zb?.addEventListener('click',()=>{z=(z+1)%3;zoom();ls('fx-z',z)});if(zb)zb.hidden=false;
  const cl=$('#cl');if(cl){cl.hidden=false;let t;cl.addEventListener('click',()=>{const u=location.origin+location.pathname,done=w=>{cl.textContent=w;clearTimeout(t);t=setTimeout(()=>cl.textContent='Copy link',2500)};
    (navigator.clipboard?navigator.clipboard.writeText(u):Promise.reject()).then(()=>done('Link copied'),()=>done('Could not copy'))})}})();

/* ---- an edition: the section you are in is marked */
(()=>{const j=$('.jump');if(!j)return;const as=$$('a',j),ps=as.map(a=>$(a.getAttribute('href'))),box=$('.tabs',j);let cur;
  const spy=()=>{let i=ps.findLastIndex(p=>p&&p.getBoundingClientRect().top<innerHeight*.28);if(i<0)i=0;if(innerHeight+scrollY>=document.documentElement.scrollHeight-4)i=ps.length-1;if(i===cur)return;cur=i;as.forEach((a,n)=>n===i?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current'));box.scrollTo({left:as[i].offsetLeft-20,behavior:calm?'auto':'smooth'})};
  addEventListener('scroll',spy,{passive:true});spy()})();

/* ---- a chart of figures by day. s: [[day,figure],...] oldest first. o: {line: a second series, mark: a level, at: a day to rest on, name, tick: how an axis figure is written, say: where the reading is written, note(day,second)} */
const MON='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '),WD='Sun Mon Tue Wed Thu Fri Sat'.split(' '),dmy=(d,w)=>(w?WD[new Date(d).getUTCDay()]+' ':'')+ +d.slice(8,10)+' '+MON[d.slice(5,7)-1]+' '+d.slice(0,4);
function priceChart(el,s,o={}){const w=el.clientWidth;if(!w||!s.length)return;const h=o.h||Math.max(220,Math.min(300,w*.42)),pr=46,base=h-30,t0=Date.parse(s[0][0]),t1=Date.parse(s.at(-1)[0])||t0+1,l2=(o.line||[]).filter(p=>p[0]>=s[0][0]&&p[0]<=s.at(-1)[0]),tick=o.tick||(c=>c+'c');
  /* the scale runs from one labelled line to another, three to five of them */
  const all=[...s,...l2].map(p=>p[1]).concat(o.mark!=null?[o.mark]:[],o.zero?[0]:[]),top=Math.max(...all),bot=Math.min(...all),raw=Math.max(top-bot,o.least||6)/4.2,mag=10**Math.floor(Math.log10(raw)),step=[1,2,5,10].map(x=>x*mag).find(x=>x>=raw-1e-9),lo=Math.floor(bot/step+1e-9)*step,hi=Math.max(Math.ceil(top/step-1e-9)*step,lo+step);
  const X=d=>(Date.parse(d)-t0)/(t1-t0||1)*(w-pr),Y=c=>14+(hi-c)/(hi-lo)*(base-14);let g='';
  for(let c=lo;c<=hi+1e-9;c=+(c+step).toFixed(6))g+=`<line class="g${o.zero&&c===0?' z':''}" x1="0" x2="${w-pr}" y1="${Y(c).toFixed(1)}" y2="${Y(c).toFixed(1)}"/><text class="yt" x="${w}" y="${(Y(c)+5).toFixed(1)}" text-anchor="end">${tick(c)}</text>`;
  const path=a=>a.map((p,i)=>(i?'L':'M')+X(p[0]).toFixed(1)+' '+Y(p[1]).toFixed(1)).join('');
  el.innerHTML=`<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(o.name||'Price by day')}">${g}${o.mark!=null?`<line class="bl" x1="0" x2="${w-pr}" y1="${Y(o.mark).toFixed(1)}" y2="${Y(o.mark).toFixed(1)}"/>`:''}${l2.length>1?`<path class="l2" d="${path(l2)}"/>`:''}<path class="l" d="${path(s)}"/><line class="x" y1="8" y2="${base}" hidden/><circle class="d2" r="6" hidden/><circle class="d" r="7"/><text class="xt" x="0" y="${h-6}">${dmy(s[0][0])}</text><text class="xt" x="${w-pr}" y="${h-6}" text-anchor="end">${dmy(s.at(-1)[0])}</text></svg>`;
  const svg=el.firstChild,c=$('.d',svg),c2=$('.d2',svg),x=$('.x',svg),near=(a,t)=>{let b=0;for(let i=1;i<a.length;i++)if(Math.abs(Date.parse(a[i][0])-t)<Math.abs(Date.parse(a[b][0])-t))b=i;return b};
  const rest=o.at?near(s,Date.parse(o.at)):s.length-1;
  const put=(i,line)=>{const p=s[i];el.dataset.i=i;c.setAttribute('cx',X(p[0]));c.setAttribute('cy',Y(p[1]));x.toggleAttribute('hidden',!line);x.setAttribute('x1',X(p[0]));x.setAttribute('x2',X(p[0]));
    const q=l2.length>1?l2[near(l2,Date.parse(p[0]))]:null;c2.toggleAttribute('hidden',!q||!line);if(q){c2.setAttribute('cx',X(q[0]));c2.setAttribute('cy',Y(q[1]))}
    if(o.say)o.say.textContent=o.note?o.note(p,q):dmy(p[0])+': '+p[1].toFixed(1)+' cents a litre'};
  const at=e=>{const b=svg.getBoundingClientRect();put(near(s,t0+(e.clientX-b.left)/(b.width-pr*b.width/w)*(t1-t0)),true)};
  svg.addEventListener('pointermove',at);svg.addEventListener('pointerdown',at);svg.addEventListener('pointerleave',()=>put(rest,!!o.at));
  el.tabIndex=0;el.setAttribute('role','group');el.setAttribute('aria-label',(o.name||'Price by day')+'. The left and right arrow keys move day by day.');
  el.onkeydown=e=>{const m={ArrowLeft:-1,ArrowRight:1,PageUp:-20,PageDown:20}[e.key];if(e.key==='Home'||e.key==='End'||m){e.preventDefault();put(e.key==='Home'?0:e.key==='End'?s.length-1:Math.max(0,Math.min(s.length-1,+el.dataset.i+m)),true)}};el.onblur=()=>put(rest,!!o.at);put(rest,!!o.at)}
/* draw again when the box changes width, and not otherwise */
const onWidth=(el,f)=>{let w=el.clientWidth;new ResizeObserver(()=>{if(el.clientWidth!==w){w=el.clientWidth;f()}}).observe(el)};
/* a chart with period buttons above it: <div class="chart" data-chart="id"> and a <script type="application/json" id="id"> with the days */
$$('[data-chart]').forEach(el=>{const s=JSON.parse($('#'+el.dataset.chart).textContent),seg=$('#'+el.dataset.chart+'-seg'),say=$('#'+el.dataset.chart+'-say'),name=el.dataset.name;let r=kept(el.dataset.chart)||+el.dataset.r||66;
  const before=el.dataset.before,draw=()=>priceChart(el,s.slice(-r),{say,name,...(before&&{note:p=>before+dmy(p[0])+': '+p[1].toFixed(1)+' cents a litre'})});if(seg){seg.hidden=false;$$('button',seg).forEach(b=>{const on=()=>b.setAttribute('aria-pressed',+b.dataset.r===r);on();b.addEventListener('click',()=>{r=+b.dataset.r;keep(el.dataset.chart,r);$$('button',seg).forEach(x=>x.setAttribute('aria-pressed',x===b));draw()})})}
  draw();onWidth(el,draw)});
/* a pressed button in a group of them */
const press=(box,b)=>$$('button',box).forEach(x=>x.setAttribute('aria-pressed',x===b));
/* copy words, and say so on the button that was pressed */
const copy=(b,text)=>{const was=b.dataset.w||(b.dataset.w=b.textContent),done=w=>{b.textContent=w;clearTimeout(b.t);b.t=setTimeout(()=>b.textContent=was,2500)};(navigator.clipboard?navigator.clipboard.writeText(text):Promise.reject()).then(()=>done('Copied'),()=>done('Could not copy'))};
/* ---- the home page's map: point at a delay in the list or at its pin, and both light up with their road. Both are plain links to the board */
(()=>{const box=$('.nmap');if(!box)return;const tip=$('.tip',box),pins=$$('.pin',box),rows=$$('.roads li[data-i]');
  const on=i=>{box.classList.toggle('on',i!=null);for(const e of[...pins,...rows])e.classList.toggle('sel',e.dataset.i===i);$$('[data-on]',box).forEach(e=>e.classList.toggle('sel',i!=null&&e.dataset.on.split(' ').includes(i)));
    const r=rows.find(x=>x.dataset.i===i),p=pins.find(x=>x.dataset.i===i);tip.hidden=!(r&&p);if(tip.hidden)return;tip.innerHTML=`<b>${esc($('b',r).textContent)}</b>${esc($('em',r).textContent)}`;
    const a=box.getBoundingClientRect(),b=$('.body',p).getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight,top=b.top-a.top-h-10;tip.style.left=Math.max(8,Math.min(a.width-w-8,b.left+b.width/2-a.left-w/2))+'px';tip.style.top=(top>8?top:b.bottom-a.top+10)+'px'};
  for(const e of[...pins,...rows]){e.addEventListener('pointerenter',v=>{if(v.pointerType==='mouse')on(e.dataset.i)});e.addEventListener('pointerleave',()=>on(null));e.addEventListener('focusin',()=>on(e.dataset.i));e.addEventListener('focusout',()=>on(null))}})();
