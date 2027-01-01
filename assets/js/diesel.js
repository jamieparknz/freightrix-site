/* Fuel updates, the price board (20 Dec 2026, redrawn 1 Jan 2027). The page carries two lines of data:
     F  terminal gate price (wholesale), each business day:  F.daily[city] = [[YYYY-MM-DD, c/L]...]
     R  pump price (retail):  R.weekly[city] = [[week ending, c/L]...]  AIP's weekly average
                              R.daily[city]  = [[day, c/L]...]          a daily average, where a state feed is on
                              R.now[city]    = what the city leads with: kind 'weekly' or 'daily', and for the national
                                               figure method 'weighted' (our weighted average of the seven capitals) or 'aip'
   Every pump price is written with the week or the day it is for: a weekly average must never read as today's price.
   The price, the city and the day are kept in the address (?price=tgp&at=Sydney&on=2026-12-01), so a link opens the same view. */
(()=>{const box=$('#dp');if(!box||typeof F==='undefined')return;
  const RR=typeof R!=='undefined'&&R&&R.cities&&R.cities.length?R:null,NOW=RR?(RR.now||RR.latest||{}):{},id=k=>$('#dp'+k);
  const iso=t=>new Date(t).toISOString().slice(0,10),DAYS=864e5,cap=t=>t[0].toUpperCase()+t.slice(1);
  const arrow=(v,u='c')=>Math.abs(v)<.05?'no change':`<span class="${v>0?'up':'dn'}"><span aria-hidden="true">${v>0?'▲':'▼'}</span><span class="sr">${v>0?'up':'down'}</span> ${Math.abs(v).toFixed(1)}${u}</span>`;
  const S={mode:RR?'pump':'tgp',city:'National',range:kept('dp-r')||365,pick:null};
  if(QS.get('price')==='tgp')S.mode='tgp';S.city=QS.get('at')||QS.get('city')||S.city;if(/^\d{4}-\d\d-\d\d$/.test(QS.get('on')))S.pick=QS.get('on');
  const cities=()=>S.mode==='pump'?RR.cities:F.cities;
  const isDaily=c=>!!(RR&&NOW[c]&&NOW[c].kind==='daily'&&RR.daily&&RR.daily[c]&&RR.daily[c].length),weekly=(c,m=S.mode)=>m==='pump'&&!isDaily(c);
  const weighted=(m=S.mode)=>m==='pump'?!!(NOW.National&&NOW.National.method==='weighted'):!!F.national_method;
  const pumps=c=>!RR?[]:isDaily(c)?RR.daily[c]:c==='National'&&weighted('pump')&&RR.national_weekly?RR.national_weekly:(RR.weekly&&RR.weekly[c])||[];
  const series=(c,m=S.mode)=>(m==='pump'?pumps(c):F.daily[c])||[];
  /* the price on a day. A daily series: the last price on or before it. A weekly average: the week that holds the day (weeks end on Sunday), or the newest week if that one is not out yet */
  const at=(s,day,m=S.mode,c=S.city)=>{const n=s.length;if(weekly(c,m)){const i=s.findIndex(p=>p[0]>=day);return i<0?n-1:i}const i=s.findLastIndex(p=>p[0]<=day);return n?Math.max(i,0):-1};
  const when=(p,c,m)=>weekly(c,m)?'week ending '+dmy(p[0]):dmy(p[0],1),NAME={pump:'Pump price',tgp:'Terminal gate price'};
  const back=(s,i,days)=>{const t=iso(Date.parse(s[i][0])-days*DAYS);return s.slice(0,i+1).findLastIndex(p=>p[0]<=t)};

  function draw(){if(!cities().includes(S.city))S.city='National';const s=series(S.city),last=s.length-1;if(last<0)return;
    const i=S.pick?at(s,S.pick):last,p=s[i],pump=S.mode==='pump',nat=S.city==='National',wk=weekly(S.city),om=pump?'tgp':pumps(S.city).length?'pump':null,os=om?series(S.city,om):[];
    $$('#dpMode button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===S.mode));
    $$('#dpRange button').forEach(b=>{const r=+b.dataset.r;b.setAttribute('aria-pressed',r===S.range);b.hidden=r>400&&Date.parse(s[last][0])-Date.parse(s[0][0])<420*DAYS});
    const order=['National','Sydney','Melbourne','Brisbane','Adelaide','Perth','Canberra','Darwin','Hobart'].filter(c=>cities().includes(c)),cb=id('Cities');
    if(cb.dataset.for!==S.mode){cb.dataset.for=S.mode;cb.innerHTML=order.map(c=>`<button type="button" data-city="${c}">${c}</button>`).join('')}
    $$('button',cb).forEach(b=>b.setAttribute('aria-pressed',b.dataset.city===S.city));
    id('Where').textContent=(nat?'National average':S.city)+', '+NAME[S.mode].toLowerCase();id('Price').textContent=p[1].toFixed(1);
    const on=S.pick&&S.pick!==p[0]?dmy(S.pick,1)+': ':'';
    id('When').textContent=wk?(on&&S.pick>s[last][0]?on+'that week is not published yet. This is the average':on?on+'the average':'Average')+' for the week ending '+dmy(p[0]):pump?(on?on+'the last daily average we hold, ':'Daily average, ')+dmy(p[0],1):(on?on+'the last published price, ':i===last?'Latest price, ':'Price on ')+dmy(p[0],1);
    id('Unit').textContent='Cents a litre, inc GST. '+(wk?'A weekly average, not a daily price.':pump?'The average for that day.':'Published each business day.')+(nat&&weighted()?' Weighted average of the seven capitals.':'');
    const mv=[[i>0?i-1:-1,wk?'on the week':'on the day before'],[back(s,i,30),'in a month'],[back(s,i,365),'in a year']].filter(x=>x[0]>=0&&x[0]<i);
    id('Head').innerHTML=mv.length?mv.map(x=>arrow(p[1]-s[x[0]][1])+' '+x[1]).join(', '):'First price we hold';
    let say='';
    if(!nat&&(!pump||isDaily(S.city)===isDaily('National'))){const ns=series('National'),k=ns.length?at(ns,p[0],S.mode,'National'):-1;if(k>=0){const d=p[1]-ns[k][1];say=Math.abs(d)<.05?'The same as the national average. ':Math.abs(d).toFixed(1)+' c/L '+(d>0?'above':'below')+' the national average. '}}
    if(pumps(S.city).length&&F.daily[S.city]){const a=pumps(S.city),b=F.daily[S.city],ia=pump?i:at(a,p[0],'pump'),ib=pump?at(b,a[ia][0],'tgp'):i;
      say+=pump?'The terminal gate price, the wholesale price behind it, was '+b[ib][1].toFixed(1)+' c/L on '+dmy(b[ib][0],1)+'.':'The pump price '+(weekly(S.city,'pump')?'for the ':'on ')+when(a[ia],S.city,'pump')+' was '+a[ia][1].toFixed(1)+' c/L.'}
    id('Say').textContent=say;
    const from=iso(Date.parse(s[last][0])-S.range*DAYS);let pts=s.filter(x=>x[0]>=from);if(pts.length<2)pts=s.slice(-2);
    priceChart(id('Chart'),pts,{line:os,at:S.pick?p[0]:null,name:'Diesel, '+(nat?'national average':S.city)+', '+NAME[S.mode].toLowerCase(),say:id('Read'),note:(a,q)=>NAME[S.mode]+', '+when(a,S.city)+': '+a[1].toFixed(1)+' c/L.'+(q?' Grey line, '+NAME[om].toLowerCase()+': '+q[1].toFixed(1)+' c/L.':'')});
    const d=id('Day');d.min=s[0][0];d.max=iso(Date.now()+10*36e5);if(document.activeElement!==d)d.value=S.pick||'';id('Now').hidden=!S.pick;
    /* the last seven prices, newest first */
    id('Strip').innerHTML=`<table class="tbl"><thead><tr><th scope="col">${wk?'Week ending':'Day'}</th><th scope="col">c/L</th><th scope="col" class="e">Change</th></tr></thead><tbody>${s.slice(-7).map((x,k,a)=>{const j=last-a.length+1+k;return`<tr><td>${dmy(x[0],!wk)}</td><td>${x[1].toFixed(1)}</td><td class="e">${j>0?arrow(x[1]-s[j-1][1],''):''}</td></tr>`}).reverse().join('')}</tbody></table>`;
    $('#dpWeek h3').textContent='The last '+Math.min(7,s.length)+(wk?' weekly averages':pump?' daily averages':' published prices');
    /* every city on the same day, lowest first. Each row says which week or day it is for unless they all share one */
    const rows=cities().filter(c=>c!=='National').map(c=>{const cs=series(c),k=cs.length?(S.pick?at(cs,S.pick,S.mode,c):cs.length-1):-1;return k<0?null:{c,v:cs[k][1],d:cs[k][0],ch:k>0?cs[k][1]-cs[k-1][1]:0,w:weekly(c)}}).filter(Boolean).sort((a,b)=>a.v-b.v),same=rows.every(r=>r.w===rows[0].w&&r.d===rows[0].d);
    id('ListH').textContent=NAME[S.mode]+', lowest first';
    id('List').innerHTML=rows.map((r,k)=>`<li><button type="button" data-city="${r.c}" aria-pressed="${r.c===S.city}"><span>${r.c}${k?'':'<span class="tag">Lowest</span>'}${same?'':`<small>${r.w?'Week to ':''}${dmy(r.d)}</small>`}</span></button><b>${r.v.toFixed(1)}c</b><span class="e">${arrow(r.ch,'')}</span></li>`).join('');
    let n=!rows.length?'':same?(rows[0].w?'Averages for the week ending '+dmy(rows[0].d)+'.':pump?'Daily averages for '+dmy(rows[0].d,1)+'.':'Prices published for '+dmy(rows[0].d,1)+'.'):pump?'Not every city has a daily price yet. Each city shows the day or the week its price is for.':'Each city shows the day its price was published.';
    const ns=series('National'),nk=ns.length&&rows.length?at(ns,rows[0].d,S.mode,'National'):-1,df=nk>=0&&rows[0].w===weekly('National')?ns[nk][1]-rows[0].v:0;
    if(df>=.05)n+=' '+rows[0].c+' is '+df.toFixed(1)+' c/L under the national average, which is $'+Math.round(df*10)+' on 1,000 litres.';id('ListNote').textContent=n}
  const go=()=>{draw();addr({price:S.mode==='tgp'&&RR?'tgp':'',at:S.city==='National'?'':S.city,on:S.pick||''});keep('dp-r',S.range)};
  box.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
    if(d.mode)S.mode=d.mode;else if(d.city){S.city=d.city;const c=$(`#dpCities [data-city="${d.city}"]`),up=!!b.closest('#dpList');go();if(up){$(`#dpList [data-city="${d.city}"]`).focus({preventScroll:true});if(innerWidth<1001)id('Where').scrollIntoView({block:'center'})}c?.scrollIntoView({block:'nearest',inline:'center'});return}
    else if(d.r)S.range=+d.r;else if(b.id==='dpNow'){S.pick=null;go();return id('Day').focus()}else return;go()});
  id('Day').addEventListener('change',e=>{const v=e.target.value;if(v&&(v<e.target.min||v>e.target.max))return;S.pick=v||null;if(v){const s=series(S.city),span=(Date.parse(s.at(-1)[0])-Date.parse(v))/DAYS;if(span>S.range)S.range=span>365?1095:365}go()});
  id('Range').hidden=id('Pick').hidden=false;draw();onWidth(id('Chart'),draw)})();
