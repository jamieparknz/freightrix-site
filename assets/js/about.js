/* The top of the About page (2 Jan 2027): figures and freight codes fall over the photo and pick it out. A figure is as bright as the photo
   is behind it, so the truck and its lights come through. Lime is only the figure that is landing. It stops off screen and in a hidden
   tab, a reader can stop it (WCAG 2.2.2), and a reader who asked for less motion gets one still picture and no button. */
(()=>{const box=$('.ah'),im=box&&$('img',box),b=box&&$('button',box);if(!im)return;
  const cv=document.createElement('canvas');cv.setAttribute('aria-hidden','true');im.after(cv);const c=cv.getContext('2d'),CW=15,CH=19;
  const CODES=box.dataset.codes.split(' ');let W,H,nx,ny,lum,cell,drop,off=calm,seen=true,t=0,last=0;
  const pick=a=>a[Math.random()*a.length|0],fill=x=>{let s='';while(s.length<ny)s+=(Math.random()<.45?pick(CODES):String(Math.random()*1e4|0))+' ';cell[x]=s};
  const size=()=>{const r=box.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);W=r.width;H=r.height;cv.width=W*d;cv.height=H*d;c.setTransform(d,0,0,d,0,0);nx=Math.ceil(W/CW);ny=Math.ceil(H/CH);
    /* the photo, one pixel to a figure, cut the way CSS cuts it (object-fit: cover, 70% 62%) */
    const s=document.createElement('canvas');s.width=nx;s.height=ny;const q=s.getContext('2d',{willReadFrequently:true}),k=Math.max(W/im.naturalWidth,H/im.naturalHeight),w=W/k,h=H/k;
    q.drawImage(im,(im.naturalWidth-w)*.7,(im.naturalHeight-h)*.62,w,h,0,0,nx,ny);const p=q.getImageData(0,0,nx,ny).data;lum=Array.from({length:nx*ny},(_,i)=>p[i*4+1]/255);
    cell=[];drop=[];for(let x=0;x<nx;x++){fill(x);drop[x]={y:Math.random()*ny*1.6-ny*.3,v:.16+Math.random()*.3,n:10+Math.random()*18}}draw()};
  const draw=()=>{c.clearRect(0,0,W,H);c.font='500 13px "Schibsted Grotesk",sans-serif';c.textAlign='center';
    for(let x=0;x<nx;x++){const d=drop[x],side=W<700?.6:Math.min(1,Math.max(.22,(x/nx-.25)*2.6));for(let y=0;y<ny;y++){const g=cell[x][y];if(g===' ')continue;const k=d.y-y,l=lum[y*nx+x],tail=k>=0&&k<d.n?1-k/d.n:0,a=(l*.42+tail*(.42+l*.7))*side;if(a<.035)continue;
      c.fillStyle=k>=0&&k<1&&side>.5?`rgba(185,242,60,${Math.min(.95,a+.25)})`:`rgba(200,218,248,${Math.min(.85,a)})`;c.fillText(g,x*CW+CW/2,y*CH+14)}}};
  const step=n=>{t=0;if(off||!seen||document.hidden)return;if(n-last>55){last=n;for(let x=0;x<nx;x++){const d=drop[x];d.y+=d.v;if(d.y-d.n>ny){d.y=-Math.random()*12;fill(x)}}draw()}t=requestAnimationFrame(step)},go=()=>{if(!t)t=requestAnimationFrame(step)};
  const face=()=>{b.setAttribute('aria-label',off?'Play the background':'Pause the background');$('svg',b).innerHTML=off?ICO.play:ICO.pause};
  const start=()=>{size();let w=innerWidth,z;addEventListener('resize',()=>{clearTimeout(z);z=setTimeout(()=>{if(innerWidth!==w){w=innerWidth;size()}},150)});
    if(calm)return;b.hidden=false;face();b.addEventListener('click',()=>{off=!off;face();go()});document.addEventListener('visibilitychange',go);new IntersectionObserver(e=>{seen=e[0].isIntersecting;go()}).observe(box);go()};
  const ready=()=>document.fonts.ready.then(start);im.complete&&im.naturalWidth?ready():im.addEventListener('load',ready,{once:true})})();
