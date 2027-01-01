/* The lane map and the lane list, joined (1 Jan 2027). On the Linehaul Board. map.js moves the map and draws its card.
   Needs fx.js and map.js. Without it every lane is a link to its own page, and the map is a picture of the same facts. */
(()=>{const map=$('.map svg'),rows=$$('.lanes .row'),lanes=rows.filter(r=>r.dataset.l),phone=matchMedia('(max-width:1000px)'),board=$('#find');if(!map)return;
const box=r=>r.nextElementSibling;let sel=null,at=null,byMap=false;
/* the town names at the two ends of an open minor lane are always there */
const cam=mover(map,{spot:[.68,.45],named:t=>!!(sel&&sel.dataset.l)&&(t.dataset.l||'').split(' ').includes(sel.dataset.l),reset:()=>{if(sel||at)pick(null)}});

/* ---- one lane open at a time, in the list and on the map, and in the address so it can be shared */
const light=ids=>{map.classList.toggle('on',!!ids);$$('.ln',map).forEach(p=>{p.classList.remove('go');p.classList.toggle('sel',!!ids&&ids.includes(p.dataset.l))});$$('[data-on]',map).forEach(p=>p.classList.toggle('of',!!ids&&p.dataset.on.split(' ').some(k=>ids.includes(k))))};
const key=r=>r.dataset.k||r.dataset.c,find=k=>rows.find(r=>key(r)===k)||lanes.find(r=>r.dataset.l===k);
/* a road is listed from both ends: a press on the map opens the line that is showing, so after From Melbourne it is the Melbourne one */
const onmap=k=>{const a=lanes.filter(r=>r.dataset.ids===k);return sel&&a.includes(sel)?sel:a.find(r=>!r.closest('li').hidden)||a[0]};
const pick=(r,o={})=>{sel=r;at=o.at||null;byMap=!!o.map;tip(map.parentElement);rows.forEach(x=>{const on=x===r;if(x.getAttribute('aria-expanded')!==String(on)){x.setAttribute('aria-expanded',on);box(x).hidden=!on}});
  const ids=r&&r.dataset.ids?r.dataset.ids.split(' '):!r&&board?some():null;light(ids);const fold=r&&r.closest('details');if(fold)only(fold);if(r&&ids&&board&&!ids.every(seen))layer('');$$('.pin,.jam,.halo',map).forEach(p=>p.classList.toggle('sel',!!at&&p.dataset.i===at.dataset.i));if(at)map.classList.add('on');
  if(board){at?cam.to(at,300):cam.go(ids?around(ids):cam.all);tell()}
  if(o.save!==false)try{history.replaceState({...history.state,lane:r?key(r):''},'',board?(r?'#'+key(r):location.pathname+location.search):undefined)}catch{}
  if(r&&o.show){if(r.closest('li').hidden)show(r);if(!(big&&big.open)&&!(byMap&&phone.matches))r.scrollIntoView({block:'center',behavior:calm?'auto':'smooth'})}};
/* a lane that is not showing yet, because the list is filtered, is brought in first */
const show=r=>{if(r.closest('li').hidden)clear()};
const around=ids=>cam.near($$('.ln',map).filter(p=>ids.includes(p.dataset.l)));
rows.forEach(r=>{r.setAttribute('role','button');r.setAttribute('aria-expanded','false');
  r.addEventListener('click',e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.button)return;e.preventDefault();pick(sel===r?null:r)});
  r.addEventListener('keydown',e=>{if(e.key===' '){e.preventDefault();r.click()}});
  if(r.dataset.ids){const ids=r.dataset.ids.split(' ');r.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&!sel&&!at)light(ids)});r.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&!sel&&!at)light(board?some():null)})}});
map.addEventListener('click',e=>{if(cam.moved)return e.preventDefault();const p=e.target.closest('.pin'),h=e.target.closest('.hit'),c=e.target.closest('.cth');if(e.metaKey||e.ctrlKey)return;
  if(c&&board){const n=c.dataset.c,was=from.value===n&&!to.value;if(sel||at)pick(null);to.value='';level='';from.value=was?'':n;return filter()}
  if(p)return spot(p);
  if(h){const r=onmap(h.dataset.l);if(r){e.preventDefault();pick(r,{show:true,map:true})}return}
  if(sel||at)pick(null);else if(!cam.whole)cam.go(cam.all)});
/* a pin: the lane it is on opens in the list, the map flies to it, and its card opens. Some have no line in the list, because a lane's list stops at the worst few */
function spot(p){const li=$$(`.det li[data-i="${p.dataset.i}"]`),l=sel&&li.find(x=>box(sel).contains(x))||li.find(x=>!x.closest('#minor')&&!x.closest('.det').parentElement.hidden)||li.find(x=>!x.closest('.det').parentElement.hidden)||li[0];pick(l?l.closest('.det').previousElementSibling:null,{at:p,show:!!l,map:true})}
/* what the mouse is on: a lane says its name and status, a pin what it is */
map.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||!board)return;const p=e.target.closest('.pin'),h=!p&&e.target.closest('.hit'),t=map.parentElement;if(map.classList.contains('drag')||!p&&!h||p&&p===at)tip(t);
  else if(p)tip(t,`<b>${esc($('title',p).textContent)}</b>`,e);else{const r=onmap(h.dataset.l);tip(t,r&&`<b>${esc($('b',r).textContent)}</b>${esc($('.chip',r).textContent)}`,e)}
  if(!sel&&!at)light(h?[h.dataset.l]:some())});
map.addEventListener('pointerleave',()=>{tip(map.parentElement);if(!sel&&!at&&board)light(some())});

/* ---- the board's map options. An open lane is always drawn: picking one the option leaves out brings every lane back */
const pins=()=>$$('.pin',map).filter(p=>getComputedStyle(p).display!=='none').reverse();      // the worst is drawn last
function seen(k){const s=map.dataset.show;return!s||$$('.ln',map).some(p=>p.dataset.l===k&&p.dataset.g===s)}
function layer(s){if(s)map.dataset.show=s;else delete map.dataset.show;$$('#mopt [data-show]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.show===s))}
/* the card over the map. A pin says what it is. A lane's card is for the whole screen, where the list is out of sight, and for a phone, where it is below */
function tell(){const full=big.open,li=at&&sel&&$(`li[data-i="${at.dataset.i}"]`,box(sel)),all=at?pins():[],m=$('#mnow'),go=full||!sel?'':'<button type="button" class="btn" data-do="list">See the whole lane</button>';cam.names();
  if(at){const t=$('title',at).textContent;return card(m,{html:(li?li.innerHTML.replace(/<b>(.*?)<\/b>/,'<h3>$1</h3>'):`<h3>${esc(t)}</h3>`)+(sel?`<p class="q">${esc($('b',sel).textContent)}</p>`:''),go,n:all.indexOf(at),of:all.length})}
  if(!sel||!(full||byMap&&phone.matches))return card(m);
  card(m,{html:`${$('.chip',sel).outerHTML}<h3>${esc($('b',sel).textContent)}</h3>`+(full?`<div class="det">${box(sel).innerHTML}</div>`:`<p class="q">${esc($('em',sel)?.textContent||'')}</p>`),go})}

/* ---- the board only: zoom, drag, choose by city or by status */
function clear(){if(!board)return;from.value=to.value='';level='';filter()}
let from=$('#from'),to=$('#to'),lvl=$('#lvl'),level='',hits=null;const big=board&&document.createElement('dialog'),folds=$$('.fold');
/* one fold open at a time keeps the list on one screen. A choice in From, To or status opens every fold that has an answer in it */
function only(f){f.open=true;if(!hits)folds.forEach(x=>{if(x!==f)x.open=false})}
const runs=(r,a,b)=>{const[x,y]=$('b',r).textContent.replace(/, (coast|inland)$/,'').split(' to '),way=(p,q)=>(!a||p===a)&&(!b||q===b);return way(x,y)||!('two'in r.dataset)&&way(y,x)};
/* From and To only offer a trip we list: choose one, and the other keeps the places it can go with */
function offer(){for(const[s,t]of[[from,(r,n)=>runs(r,n,to.value)],[to,(r,n)=>runs(r,from.value,n)]])for(const o of s.options)o.hidden=o.disabled=!!o.value&&!o.selected&&!lanes.some(r=>t(r,o.value))}
/* the roads the filters leave, or null when nothing is chosen */
function some(){return hits&&hits.length?hits.flatMap(r=>r.dataset.ids.split(' ')):null}
function filter(){const a=from.value,b=to.value,goes=r=>runs(r,a,b);let n=0;offer();
  lanes.forEach(r=>{const li=r.closest('li'),ok=goes(r)&&(!level||li.dataset.v===level);li.hidden=!ok;n+=ok});
  const any=!!(a||b||level);for(const s of folds){s.hidden=!$$('li[data-v]',s).some(x=>!x.hidden);if(any)s.open=!s.hidden;else if(hits)s.open=!!sel&&s.contains(sel)}
  $('#nolane').hidden=n>0;$('#found').textContent=any&&n?n+(n===1?' lane':' lanes'):'';$$('button',lvl).forEach(x=>x.setAttribute('aria-pressed',x.dataset.v===level));keep('lf',[a,b,level]);
  const hit=lanes.filter(r=>!r.closest('li').hidden);hits=any?hit:null;if(any)layer('');if(sel&&sel.dataset.l&&!hit.includes(sel))pick(null);if((a&&b&&a!==b)&&hit.length===1&&sel!==hit[0])pick(hit[0]);else if(!sel){const ids=some();if(at)return;light(ids);cam.go(ids?around(ids):cam.all);tell()}}
if(board){offer();folds.forEach(f=>$('summary',f).addEventListener('click',()=>{if(f.open||hits)return;if(sel&&!f.contains(sel))pick(null);folds.forEach(x=>{if(x!==f)x.open=false})}));
  board.hidden=lvl.hidden=false;$('#mopt').hidden=false;
  from.addEventListener('change',filter);to.addEventListener('change',filter);lvl.addEventListener('click',e=>{const b=e.target.closest('button');if(b){level=b.dataset.v;filter()}});$('#clear').addEventListener('click',()=>{clear();from.focus()});
  const side=map.closest('.board')?.firstElementChild;if(side)new ResizeObserver(()=>side.style.setProperty('--tall',side.offsetHeight+'px')).observe(side);
  cardKeys($('#mnow'),d=>{if(d==='shut')return pick(null);if(d==='list'){const r=sel;if(r)r.scrollIntoView({block:'center',behavior:calm?'auto':'smooth'});return}const a=pins();spot(a[(a.indexOf(at)+d+a.length)%a.length])});
  /* the options over the map: which lanes, the towns and borders, and the whole screen */
  const mo=kept('mo')||['',false],save=()=>keep('mo',[map.dataset.show||'',map.classList.contains('towns')]);
  $('#mopt').addEventListener('click',e=>{const b=e.target.closest('[data-show]');if(b){if(sel||at)pick(null);if(hits)clear();layer(b.dataset.show);save()}});
  const towns=on=>{map.classList.toggle('towns',on);$('#mt').setAttribute('aria-pressed',on);cam.names()};$('#mt').addEventListener('click',()=>{towns(!map.classList.contains('towns'));save()});
  layer(mo[0]);towns(mo[1]);
  const mapbox=$('#mapbox'),home=mapbox.parentElement,mf=$('#mf');big.className='mbig';big.setAttribute('aria-label','Map of the freight lanes');document.body.append(big);
  mf.addEventListener('click',()=>{if(big.open)return big.close();home.style.minHeight=home.offsetHeight+'px';big.append(mapbox);big.showModal();mf.textContent='Close';mf.focus();tell()});
  big.addEventListener('close',()=>{home.prepend(mapbox);home.style.minHeight='';mf.textContent='Full screen';tell();mf.focus()});
  const back=kept('lf');if(back){[from.value,to.value,level]=back;filter()}
  const hash=()=>{const r=find(decodeURIComponent(location.hash.slice(1)));if(r)pick(r,{save:false,show:true});else if(sel)pick(null,{save:false})};addEventListener('hashchange',hash);if(location.hash.length>1)hash()}
})();
