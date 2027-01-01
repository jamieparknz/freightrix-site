/* Every map you can move (2 Jan 2027): the home page's and the Linehaul Board's. Needs fx.js. lanes.js uses it on the board.
   mover() glides, zooms and drags a map. card() fills the card that opens over it. tip() names what the mouse is on. The home page's map is at the end.
   On a page, one finger still scrolls past the map and two fingers move it; on the whole screen one finger moves it. */
const mover=(map,o={})=>{const box=map.closest('.map'),wide=map.viewBox.baseVal,all=[wide.x,wide.y,wide.width,wide.height],full=()=>!!map.closest('dialog'),tw=$$('.tw',map);let view=[...all],frame,moved=false,gap=0,hid;
  /* --z keeps every line, mark and name the same size on the screen. Towns are named once the map is close enough for their names to fit */
  const names=()=>{const z=all[2]/view[2]/(innerWidth<701?1.6:1)+.01,on=map.classList.contains('towns')||view[2]<all[2]*.75;tw.forEach(t=>t.classList.toggle('in',!!(o.named&&o.named(t))||on&&+t.dataset.z<=z))};
  const put=v=>{view=v;map.setAttribute('viewBox',v.map(n=>n.toFixed(1)).join(' '));map.style.setProperty('--z',(all[2]/v[2]).toFixed(3));$('#zw').hidden=me.whole;names()};
  const fit=(x,w,h)=>{const r=all[3]/all[2];if(h/w>r)w=h/r;else h=w*r;return[x[0]-w/2,x[1]-h/2,w,h]};
  const hold=v=>{let[x,y,w]=v;w=Math.min(all[2],Math.max(110,w));const h=w*all[3]/all[2];return[Math.min(all[0]+all[2]-w,Math.max(all[0],x)),Math.min(all[1]+all[3]-h,Math.max(all[1],y)),w,h]};
  /* a glide, not a jump: the width changes by the same share each frame, so it reads as flying in */
  const go=v=>{cancelAnimationFrame(frame);const a=view,t0=performance.now(),k=v[2]/a[2];if(calm)return put(v);const step=t=>{const u=Math.min(1,Math.max(0,(t-t0)/520)),e=1-(1-u)**3,q=Math.abs(k-1)<.02?e:(k**e-1)/(k-1);put(u<1?a.map((n,i)=>n+(v[i]-n)*q):v);if(u<1)frame=requestAnimationFrame(step)};frame=requestAnimationFrame(step)};
  const near=els=>{const b=els.map(e=>e.getBBox()),x0=Math.min(...b.map(q=>q.x)),y0=Math.min(...b.map(q=>q.y)),x1=Math.max(...b.map(q=>q.x+q.width)),y1=Math.max(...b.map(q=>q.y+q.height));return hold(fit([(x0+x1)/2,(y0+y1)/2],Math.max(260,(x1-x0)*1.35),Math.max(240,(y1-y0)*1.35)))};
  /* go to a pin. o.spot is where on a wide map it should land, clear of the card */
  const to=(pin,w)=>{const m=pin.transform.baseVal.consolidate().matrix,h=w*all[3]/all[2],[x,y]=innerWidth>1000&&!full()?o.spot:[.5,.58];go(hold([m.e-w*x,m.f-h*y,w,h]))};
  const zoom=(k,x=view[0]+view[2]/2,y=view[1]+view[3]/2)=>{const q=Math.min(all[2],Math.max(110,view[2]*k))/view[2];return hold([x-(x-view[0])*q,y-(y-view[1])*q,view[2]*q])};
  const at=e=>{const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(map.getScreenCTM().inverse());return[p.x,p.y]},down=new Map();
  const hint=document.createElement('p');hint.className='hint';hint.setAttribute('aria-hidden','true');box.append(hint);
  const say=t=>{hint.textContent=t;hint.classList.add('in');clearTimeout(hid);hid=setTimeout(()=>hint.classList.remove('in'),1600)};
  $('.zm',box).hidden=false;$('#zi').addEventListener('click',()=>go(zoom(.6)));$('#zo').addEventListener('click',()=>go(zoom(1.7)));$('#zw').addEventListener('click',()=>{o.reset();go(all)});
  map.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey&&!full()){if(!me.whole)say(/Mac/.test(navigator.platform)?'Hold ⌘ and scroll to zoom':'Hold Ctrl and scroll to zoom');return}e.preventDefault();cancelAnimationFrame(frame);put(zoom(Math.exp(Math.max(-60,Math.min(60,e.deltaY))*.004),...at(e)))},{passive:false});
  map.addEventListener('dblclick',e=>{if(e.target.closest('.pin,.cth'))return;e.preventDefault();go(zoom(.5,...at(e)))});
  map.addEventListener('touchmove',e=>{if(e.touches.length>1&&e.cancelable)e.preventDefault()},{passive:false});
  map.addEventListener('pointerdown',e=>{if(e.isPrimary)down.clear();moved=false;down.set(e.pointerId,[e.clientX,e.clientY]);gap=0});
  map.addEventListener('pointermove',e=>{const p=down.get(e.pointerId);if(!p||me.whole&&down.size<2)return;const s=map.getScreenCTM().a,dx=e.clientX-p[0],dy=e.clientY-p[1];if(!moved&&down.size<2&&Math.hypot(dx,dy)<6)return;
    if(!moved){moved=true;cancelAnimationFrame(frame);map.setPointerCapture(e.pointerId);map.classList.add('drag')}down.set(e.pointerId,[e.clientX,e.clientY]);
    if(down.size===2){const[a,c]=[...down.values()],g=Math.hypot(a[0]-c[0],a[1]-c[1]),n=down.size;if(gap)put(zoom(gap/g,...at({clientX:(a[0]+c[0])/2,clientY:(a[1]+c[1])/2})));gap=g;put(hold([view[0]-dx/s/n,view[1]-dy/s/n,view[2]]))}else put(hold([view[0]-dx/s,view[1]-dy/s,view[2]]))});
  const up=e=>{if(e.type==='pointercancel'&&e.pointerType==='touch'&&!me.whole&&!full()&&down.size===1)say('Use two fingers to move the map');down.delete(e.pointerId);gap=0;map.classList.remove('drag');setTimeout(()=>moved=false,0)};
  for(const x of['pointerup','pointercancel'])map.addEventListener(x,up);
  const me={all,put,go,near,to,names,get whole(){return view[2]>all[2]-1},get moved(){return moved}};put(all);return me};

/* the words beside the mouse. tip() with nothing puts them away */
const tip=(box,html,e)=>{let t=$('.tip',box);if(!html){if(t)t.hidden=true;return}if(!t){t=document.createElement('div');t.className='tip';t.setAttribute('aria-hidden','true');box.append(t)}
  t.hidden=false;if(t.w!==html){t.innerHTML=html;t.w=html}const a=box.getBoundingClientRect(),w=t.offsetWidth,h=t.offsetHeight,x=e.clientX-a.left,y=e.clientY-a.top;t.style.left=Math.max(8,Math.min(a.width-w-8,x-w/2))+'px';t.style.top=(y>h+24?y-h-18:y+24)+'px'};

/* the card for one delay: what it is, the way on, and the one before and after it. go is a link or the words of a button */
const card=(el,c)=>{el.hidden=!c;if(!c){el.innerHTML='';return}
  el.innerHTML=`<button type="button" class="x" data-do="shut" aria-label="Close"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div class="tx">${c.html}</div><div class="do">${c.go||''}`+
    (c.of>1?`<div class="nx"><button type="button" data-do="-1" aria-label="Previous delay"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><span>${c.n+1} of ${c.of}</span><button type="button" data-do="1" aria-label="Next delay"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></div>`:'')+'</div>'};
/* its buttons, and Escape. f gets 'shut', 'list', 1 or -1. The focus stays on the button that was pressed, although the card is written again */
const cardKeys=(el,f)=>{el.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(!b)return;const d=b.dataset.do;f(+d||d);if(+d)$(`[data-do="${d}"]`,el)?.focus({preventScroll:true})});
  addEventListener('keydown',e=>{if(e.key==='Escape'&&!el.hidden&&!el.closest('dialog')&&!layerOn)f('shut')})};

/* ---- the home page: Critical and Major delays. A pin and its line in the list light up together. A press on a pin flies to it and opens its card;
   the card's button, the line in the list and a press anywhere else on the whole map lead to the Linehaul Board */
(()=>{const box=$('.roads .nmap');if(!box)return;const map=$('svg',box),el=$('#mnow'),pins=$$('.pin',map),list=$$('.roads li[data-i]'),more=$('.roads template'),rows=[...list,...(more?$$('li[data-i]',more.content):[])],row=i=>rows.find(r=>r.dataset.i===i),pin=i=>pins.find(p=>p.dataset.i===i);let sel=null;
  const order=rows.map(r=>r.dataset.i).filter(pin);
  const light=i=>{map.classList.toggle('on',i!=null);for(const e of[...pins,...list,...$$('.halo,.jam',map)])e.classList.toggle('sel',i!=null&&e.dataset.i===i);$$('.hot',map).forEach(e=>e.classList.toggle('sel',i!=null&&e.dataset.on.split(' ').includes(i)))};
  const open=(i,still)=>{sel=i;light(i);tip(box);keep('pin',i);if(i==null)return card(el);const r=row(i),a=$('a',r),b=$('span',a).cloneNode(true);$('b',b).outerHTML=`<h3>${esc($('b',b).textContent)}</h3>`;
    card(el,{html:$('.chip',r).outerHTML+b.innerHTML,go:`<a class="btn" href="${esc(a.getAttribute('href'))}">Open on the board</a>`,n:order.indexOf(i),of:order.length});if(!still)cam.to(pin(i),440)};
  const shut=()=>{open(null);cam.go(cam.all)},cam=mover(map,{spot:[.5,.4],reset:()=>open(null)});
  for(const e of[...pins,...list]){const i=e.dataset.i;e.addEventListener('pointerenter',v=>{if(v.pointerType!=='mouse'||map.classList.contains('drag'))return;light(i);const p=pin(i);if(p&&i!==sel){const r=$('.body',p).getBoundingClientRect();tip(box,`<b>${esc($('b',row(i)).textContent)}</b>${esc($('em',row(i)).textContent)}`,{clientX:r.left+r.width/2,clientY:r.top+6})}});
    e.addEventListener('pointerleave',()=>{light(sel);tip(box)});e.addEventListener('focusin',()=>light(i));e.addEventListener('focusout',()=>light(sel))}
  map.addEventListener('click',e=>{if(cam.moved)return e.preventDefault();const p=e.target.closest('.pin');if(p){if(e.metaKey||e.ctrlKey||e.shiftKey)return;e.preventDefault();return p.dataset.i===sel?shut():open(p.dataset.i)}
    if(sel!=null||!cam.whole)return shut();$('.all',box).dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,ctrlKey:e.ctrlKey,metaKey:e.metaKey}))});
  cardKeys(el,d=>{if(d==='shut')return shut();open(order[(order.indexOf(sel)+d+order.length)%order.length])});
  const was=kept('pin');if(was!=null&&order.includes(was))open(was)})();
