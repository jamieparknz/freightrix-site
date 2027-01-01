/* The lane map and the lane list, joined (1 Jan 2027). On the home page, the Linehaul Board and every lane page.
   Needs fx.js. Without it every lane is a link to its own page, and the map is a picture of the same facts. */
(()=>{const map=$('.map svg'),rows=$$('.lanes .row'),lanes=rows.filter(r=>r.dataset.l),phone=matchMedia('(max-width:1000px)'),board=$('#find');if(!map)return;
const box=r=>r.nextElementSibling,wide=map.viewBox.baseVal,all=[wide.x,wide.y,wide.width,wide.height];let view=[...all],frame,sel=null;

/* ---- the map moves to what was picked. --z keeps every line, mark and name the same size on the screen */
const put=v=>{view=v;map.setAttribute('viewBox',v.map(n=>n.toFixed(1)).join(' '));map.style.setProperty('--z',(all[2]/v[2]).toFixed(3));map.style.touchAction=v[2]<all[2]-1?'none':'';const w=$('#zw');if(w)w.disabled=v[2]>all[2]-1};
const fit=(x,y,w,h)=>{const r=all[3]/all[2];if(h/w>r)w=h/r;else h=w*r;return[x[0]-w/2,x[1]-h/2,w,h]};
const go=v=>{cancelAnimationFrame(frame);const a=view,t0=performance.now();if(calm)return put(v);const step=t=>{const u=Math.min(1,Math.max(0,(t-t0)/320)),e=1-(1-u)**3;put(a.map((n,i)=>n+(v[i]-n)*e));if(u<1)frame=requestAnimationFrame(step)};frame=requestAnimationFrame(step)};
const hold=v=>{let[x,y,w,h]=v;w=Math.min(all[2],Math.max(110,w));h=w*all[3]/all[2];return[Math.min(all[0]+all[2]-w,Math.max(all[0],x)),Math.min(all[1]+all[3]-h,Math.max(all[1],y)),w,h]};
const near=els=>{const b=els.map(e=>e.getBBox()),x0=Math.min(...b.map(q=>q.x)),y0=Math.min(...b.map(q=>q.y)),x1=Math.max(...b.map(q=>q.x+q.width)),y1=Math.max(...b.map(q=>q.y+q.height)),w=Math.max(260,(x1-x0)*1.35),h=Math.max(240,(y1-y0)*1.35);return hold(fit([(x0+x1)/2,(y0+y1)/2],0,w,h))};

/* ---- one lane open at a time, in the list and on the map, and in the address so it can be shared */
const light=ids=>{map.classList.toggle('on',!!ids);$$('.ln',map).forEach(p=>{p.classList.remove('go');p.classList.toggle('sel',!!ids&&ids.includes(p.dataset.l))})};
const find=k=>lanes.find(r=>r.dataset.l===k)||rows.find(r=>r.dataset.c===k);
const pick=(r,o={})=>{const was=sel;sel=r;rows.forEach(x=>{const on=x===r;if(x.getAttribute('aria-expanded')!==String(on)){x.setAttribute('aria-expanded',on);box(x).hidden=!on}});
  const ids=r&&r.dataset.ids?r.dataset.ids.split(' '):null;light(ids);$$('.pin.sel',map).forEach(p=>p.classList.remove('sel'));
  if(board)go(ids?near($$('.ln',map).filter(p=>ids.includes(p.dataset.l))):all);
  if(o.save!==false)try{history.replaceState({...history.state,lane:r?r.dataset.l||r.dataset.c:''},'',board?(r?'#'+(r.dataset.l||r.dataset.c):location.pathname+location.search):undefined)}catch{}
  if(r&&o.show){if(r.closest('li').hidden)show(r);r.scrollIntoView({block:'center',behavior:calm?'auto':'smooth'})}};
/* a lane that is not showing yet, because the list is short or filtered, is brought in first */
const show=r=>{const m=$('#lanes-more');if(m&&!m.hidden)m.click();if(r.closest('li').hidden)clear()};
rows.forEach(r=>{r.setAttribute('role','button');r.setAttribute('aria-expanded','false');
  r.addEventListener('click',e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.button)return;e.preventDefault();pick(sel===r?null:r)});
  r.addEventListener('keydown',e=>{if(e.key===' '){e.preventDefault();r.click()}});
  if(r.dataset.ids){const ids=r.dataset.ids.split(' ');r.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&!sel)light(ids)});r.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&!sel)light(null)})}});
map.addEventListener('click',e=>{if(moved)return e.preventDefault();const p=e.target.closest('.pin'),h=e.target.closest('.hit');if(e.metaKey||e.ctrlKey)return;
  if(p){const li=$$(`.det li[data-i="${p.dataset.i}"]`),l=li.find(x=>box(sel||rows[0]).contains(x)&&sel)||li[0];if(l){const r=l.closest('.det').previousElementSibling;pick(r,{show:true});$$(`.pin[data-i="${p.dataset.i}"]`,map).forEach(x=>x.classList.add('sel'))}return}
  if(h){const r=find(h.dataset.l);if(r){e.preventDefault();pick(r,{show:true})}return}
  if(sel)pick(null)});
$$('.pin',map).forEach(p=>{p.style.cursor='pointer'});

/* ---- the board only: zoom, drag, choose by city or by status */
let moved=false;
function clear(){if(!board)return;from.value=to.value='';level='';filter()}
let from=$('#from'),to=$('#to'),lvl=$('#lvl'),level='';
function filter(){const a=from.value,b=to.value,has=(r,c)=>$('b',r).textContent.replace(/, (coast|inland)$/,'').split(' to ').includes(c);let n=0;
  lanes.forEach(r=>{const li=r.closest('li'),ok=(!a||has(r,a))&&(!b||has(r,b))&&(!level||li.dataset.v===level);li.hidden=!ok;n+=ok});
  for(const id of['interstate','regional']){const s=$('#'+id);s.hidden=!$$('li[data-v]',s).some(x=>!x.hidden)}
  $('#nolane').hidden=n>0;$('#found').textContent=n+(n===1?' lane':' lanes');$$('button',lvl).forEach(x=>x.setAttribute('aria-pressed',x.dataset.v===level));keep('lf',[a,b,level]);
  const hit=lanes.filter(r=>!r.closest('li').hidden);if(sel&&sel.dataset.l&&!hit.includes(sel))pick(null);if((a&&b&&a!==b)&&hit.length===1&&sel!==hit[0])pick(hit[0]);else if(!sel)light(a||b||level?hit.flatMap(r=>r.dataset.ids.split(' ')):null)}
if(board){board.hidden=lvl.hidden=false;$('.zm').hidden=false;
  from.addEventListener('change',filter);to.addEventListener('change',filter);lvl.addEventListener('click',e=>{const b=e.target.closest('button');if(b){level=b.dataset.v;filter()}});$('#clear').addEventListener('click',()=>{clear();from.focus()});
  const zoom=(k,x=view[0]+view[2]/2,y=view[1]+view[3]/2)=>hold([x-(x-view[0])*k,y-(y-view[1])*k,view[2]*k,view[3]*k]);
  $('#zi').addEventListener('click',()=>go(zoom(.6)));$('#zo').addEventListener('click',()=>go(zoom(1.7)));$('#zw').addEventListener('click',()=>{sel?pick(null):go(all)});
  const at=e=>{const b=map.getBoundingClientRect();return[view[0]+(e.clientX-b.left)/b.width*view[2],view[1]+(e.clientY-b.top)/b.height*view[3]]},down=new Map();let gap=0;
  map.addEventListener('wheel',e=>{if(!e.ctrlKey)return;e.preventDefault();put(zoom(e.deltaY>0?1.08:.925,...at(e)))},{passive:false});
  map.addEventListener('pointerdown',e=>{moved=false;down.set(e.pointerId,[e.clientX,e.clientY]);gap=0});
  map.addEventListener('pointermove',e=>{const p=down.get(e.pointerId);if(!p||view[2]>all[2]-1&&down.size<2)return;const b=map.getBoundingClientRect(),dx=e.clientX-p[0],dy=e.clientY-p[1];if(!moved&&down.size<2&&Math.hypot(dx,dy)<5)return;
    if(!moved){moved=true;cancelAnimationFrame(frame);map.setPointerCapture(e.pointerId)}down.set(e.pointerId,[e.clientX,e.clientY]);
    if(down.size===2){const[a,c]=[...down.values()],g=Math.hypot(a[0]-c[0],a[1]-c[1]);if(gap)put(zoom(gap/g,...at({clientX:(a[0]+c[0])/2,clientY:(a[1]+c[1])/2})));gap=g}else put(hold([view[0]-dx/b.width*view[2],view[1]-dy/b.height*view[3],view[2],view[3]]))});
  for(const x of['pointerup','pointercancel'])map.addEventListener(x,e=>{down.delete(e.pointerId);gap=0;setTimeout(()=>moved=false,0)});
  const side=map.closest('.board')?.firstElementChild;if(side)new ResizeObserver(()=>side.style.setProperty('--tall',side.offsetHeight+'px')).observe(side);
  const back=kept('lf');if(back){[from.value,to.value,level]=back;filter()}put(all);
  const hash=()=>{const r=find(decodeURIComponent(location.hash.slice(1)));if(r)pick(r,{save:false,show:true});else if(sel)pick(null,{save:false})};addEventListener('hashchange',hash);if(location.hash.length>1)hash()}
else if(kept('lane')){const r=find(kept('lane'));if(r){if(r.closest('li').hidden)show(r);pick(r,{save:false})}}
})();
