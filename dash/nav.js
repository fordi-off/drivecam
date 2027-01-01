/* Navigation for C200 Dash. Map: OpenFreeMap. Search: Photon. Routes: Valhalla run by FOSSGIS. All OpenStreetMap data, no keys. */
'use strict';
const N={open:false,map:null,ready:false,fix:null,lat:null,lon:null,brg:0,acc:999,gv:0,ft:0,route:null,dest:null,go:false,along:0,off:0,last:0,follow:true,panT:0,zoom:16,watch:null,msg:'',said:{},busy:false,tryT:0,prog:-1,dirty:true};
const RAD=Math.PI/180,MPD=111320;
const dist=(a,b)=>Math.hypot((b[0]-a[0])*MPD*Math.cos((a[1]+b[1])/2*RAD),(b[1]-a[1])*MPD);
const bear=(a,b)=>(Math.atan2((b[0]-a[0])*Math.cos(a[1]*RAD),b[1]-a[1])/RAD+360)%360;
const turnBy=(a,b)=>((b-a+540)%360)-180;
const km=m=>m>=9950?Math.round(m/1000)+' km':m>=950?(m/1000).toFixed(1)+' km':m>=300?Math.round(m/50)*50+' m':Math.max(0,Math.round(m/10)*10)+' m';
const mins=s=>{const m=Math.max(1,Math.round(s/60));return m<60?m+' min':Math.floor(m/60)+' h '+two(m%60)};
const no=()=>S.lang==='nb-NO';
const carV=()=>{const v=get('speed');return v!=null&&age('speed')<4000?v/3.6:null};
function navOn(){return N.open}
function navSmall(){return N.open&&innerHeight>=innerWidth}

/* ---------- map ---------- */
const load=src=>new Promise((ok,bad)=>{const e=document.createElement('script');e.src=src;e.onload=ok;e.onerror=()=>bad(Error('Could not load the map'));document.head.append(e)});
function layers(){
 const w=(...s)=>['interpolate',['exponential',1.5],['zoom'],...s],cls=(...c)=>['in',['get','class'],['literal',c]],L=(id,sl,type,o)=>({id,type,source:'openmaptiles','source-layer':sl,...o});
 const name=['coalesce',['get','name:latin'],['get','name']],font=['Noto Sans Regular'],round={'line-cap':'round','line-join':'round'},halo=c=>({'text-color':c,'text-halo-color':'#0c0c0d','text-halo-width':1.6});
 const road=(id,c,col,...wd)=>L(id,'transportation','line',{filter:cls(...c),layout:round,paint:{'line-color':col,'line-width':w(...wd),'line-opacity':['case',['==',['get','brunnel'],'tunnel'],.45,1]}});
 return[{id:'bg',type:'background',paint:{'background-color':'#0c0c0d'}},
 L('green','landcover','fill',{filter:cls('wood','grass'),paint:{'fill-color':'#101511'}}),
 L('park','park','fill',{paint:{'fill-color':'#101511'}}),
 L('water','water','fill',{paint:{'fill-color':'#16212c'}}),
 L('river','waterway','line',{paint:{'line-color':'#16212c','line-width':w(10,1,16,4)}}),
 L('house','building','fill',{minzoom:14,paint:{'fill-color':'#1b1b1f'}}),
 L('rail','transportation','line',{minzoom:12,filter:cls('rail','transit'),paint:{'line-color':'#2b2b30','line-width':1.2,'line-dasharray':[3,2]}}),
 L('ferry','transportation','line',{filter:cls('ferry'),paint:{'line-color':'#3d5874','line-width':1.5,'line-dasharray':[3,3]}}),
 road('r1',['service','track'],'#232327',13,.5,18,7),road('r2',['minor'],'#333338',12,.6,18,16),
 road('r3',['tertiary','secondary'],'#45454c',9,.6,18,20),road('r4',['primary','trunk'],'#62626b',7,.8,18,24),road('r5',['motorway'],'#83838e',5,.9,18,26),
 L('border','boundary','line',{filter:['<=',['get','admin_level'],2],paint:{'line-color':'#55555c','line-width':1,'line-dasharray':[4,3]}}),
 {id:'route0',type:'line',source:'route',layout:round,paint:{'line-color':'#000','line-width':w(8,6,18,30)}},
 {id:'route',type:'line',source:'route',layout:round,paint:{'line-width':w(8,4,18,20),'line-color':S.acc}},
 L('street','transportation_name','symbol',{minzoom:13,layout:{'symbol-placement':'line','text-pitch-alignment':'viewport','text-field':name,'text-font':font,'text-size':w(13,11,18,16)},paint:halo('#b9b8b4')}),
 L('ref','transportation_name','symbol',{minzoom:8,filter:['has','ref'],layout:{'symbol-placement':'line','symbol-spacing':350,'text-field':['get','ref'],'text-font':font,'text-size':12.5,'text-rotation-alignment':'viewport','text-pitch-alignment':'viewport'},paint:halo('#f6f5f2')}),
 L('fuel','poi','symbol',{minzoom:13,filter:['==',['get','class'],'fuel'],layout:{'text-field':['concat','● ',name],'text-font':font,'text-size':12},paint:halo('#8fc7ff')}),
 L('place','place','symbol',{filter:cls('city','town','village','suburb'),layout:{'text-field':name,'text-font':font,'text-size':['match',['get','class'],'city',19,'town',16,13]},paint:halo('#dddcd8')})];
}
async function startMap(){
 if(N.map)return;
 if(!self.maplibregl){const c=document.createElement('link');c.rel='stylesheet';c.href='lib/maplibre-gl.css';document.head.append(c);await load('lib/maplibre-gl.js')}
 const r=await fetch('https://tiles.openfreemap.org/styles/dark').catch(()=>null);if(!r?.ok)throw Error('No map. Is the phone online?');
 const base=await r.json();
 const map=N.map=new maplibregl.Map({container:'mapc',center:[N.lon??10.75,N.lat??59.91],zoom:N.lat==null?9:15,pitch:0,attributionControl:false,fadeDuration:0,maxPitch:65,pixelRatio:Math.min(2,devicePixelRatio||1),
  style:{version:8,glyphs:base.glyphs,sources:{openmaptiles:base.sources.openmaptiles,route:{type:'geojson',lineMetrics:true,data:{type:'FeatureCollection',features:[]}}},layers:layers()}});
 const hold=e=>{if(e.originalEvent){N.follow=false;N.panT=now();$('nRe').hidden=false}};
 map.on('dragstart',hold);map.on('zoomstart',hold);map.on('rotatestart',hold);
 map.on('style.load',()=>{N.ready=true;N.dirty=true;if(N.route)drawRoute()});
 map.on('error',e=>{if(!N.errs)log('Map: '+(e.error?.message||'error'));N.errs=(N.errs||0)+1});
 const el=document.createElement('div');el.className='puck';el.innerHTML='<svg viewBox="0 0 40 40"><path d="M20 3L35 36L20 28L5 36Z"/></svg>';
 N.mark=new maplibregl.Marker({element:el,rotationAlignment:'map',pitchAlignment:'map'});N.pin=new maplibregl.Marker({color:S.acc});
}
function drawRoute(){
 if(!N.ready)return;const r=N.route;
 N.map.getSource('route').setData(r?{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:r.pts}}:{type:'FeatureCollection',features:[]});
 if(N.dest)N.pin.setLngLat([N.dest.lon,N.dest.lat]).addTo(N.map);else N.pin.remove();N.prog=-1;N.dirty=true;
}
function navColor(){if(N.ready){N.prog=-1;N.dirty=true}}

/* ---------- position: GPS, filled in with the car's own speed (also in tunnels) ---------- */
function watch(){
 if(N.watch!=null)return;if(!navigator.geolocation){N.msg='This browser gives no position';return}
 N.watch=navigator.geolocation.watchPosition(onFix,e=>{N.msg=e.code===1?'Allow location for this browser in the phone settings':'Looking for GPS…';if(e.code===1){navigator.geolocation.clearWatch(N.watch);N.watch=null}},{enableHighAccuracy:true,maximumAge:0,timeout:20000});
}
function onFix(p){
 if(demo&&N.go)return; // the demo drives the route by itself
 const c=p.coords,q=[c.longitude,c.latitude];
 if(N.go&&c.accuracy>70&&carV()!=null)return; // poor fix, for example in a tunnel: carry on with the car's speed
 const first=N.lat==null;N.msg='';N.ft=now();N.acc=c.accuracy;N.gv=Math.max(0,c.speed||0);
 const v=carV()??N.gv;if(c.heading!=null&&!Number.isNaN(c.heading)&&v>1.5)N.head=c.heading;
 N.fix=q;
 if(N.go&&N.route){
  const s=snap(q);
  if(s&&s.d<45+c.accuracy/2){N.off=0;const e=s.s-N.along;N.along=Math.abs(e)>60?s.s:N.along+e*.5}
  else if(v>2&&++N.off>=3){N.lat=q[1];N.lon=q[0];reroute()}
 }else{N.lon=q[0];N.lat=q[1];if(N.head!=null)N.brg=N.head}
 N.dirty=true;if(first&&N.map&&!N.route)N.map.jumpTo({center:q,zoom:15.5});
}
function snap(q){ // nearest point on the route: close to where we were first, anywhere if that fails
 const r=N.route;if(!r)return null;const best=(lo,hi,strict)=>{let b=null;for(let i=0;i<r.pts.length-1;i++){if(r.cum[i+1]<lo||r.cum[i]>hi)continue;
  const a=r.pts[i],c=r.pts[i+1],k=MPD*Math.cos(a[1]*RAD),dx=(c[0]-a[0])*k,dy=(c[1]-a[1])*MPD,px=(q[0]-a[0])*k,py=(q[1]-a[1])*MPD,l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,(px*dx+py*dy)/l)):0,d=Math.hypot(px-t*dx,py-t*dy);
  if(strict&&N.head!=null&&Math.abs(turnBy(N.head,bear(a,c)))>70)continue;
  if(!b||d<b.d)b={d,s:r.cum[i]+t*(r.cum[i+1]-r.cum[i])}}return b};
 const n=best(N.along-120,N.along+400);if(n&&n.d<40)return n;const g=best(0,1e9,true);return g&&(!n||g.d<n.d)?g:n;
}
function at(s){const r=N.route;let lo=0,hi=r.cum.length-1;s=Math.max(0,Math.min(r.total,s));while(hi-lo>1){const m=(lo+hi)>>1;r.cum[m]<=s?lo=m:hi=m}const a=r.pts[lo],b=r.pts[hi],t=(s-r.cum[lo])/(r.cum[hi]-r.cum[lo]||1);return{p:[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],b:bear(a,b)}}

/* ---------- routes ---------- */
function shape(str){const out=[];let i=0,la=0,lo=0;const n=()=>{let r=0,s=0,b;do{b=str.charCodeAt(i++)-63;r|=(b&31)<<s;s+=5}while(b>=32);return r&1?~(r>>1):r>>1};while(i<str.length){la+=n();lo+=n();out.push([lo/1e6,la/1e6])}return out}
async function getRoute(){
 if(N.lat==null)throw Error('No position yet. Wait for GPS');
 const from={lat:N.lat,lon:N.lon};if(N.head!=null&&(carV()??N.gv)>3)Object.assign(from,{heading:Math.round(N.head),heading_tolerance:60});
 const q={locations:[from,{lat:N.dest.lat,lon:N.dest.lon}],costing:'auto',costing_options:{auto:{use_tolls:S.toll===false?0:.5}},units:'kilometers',language:S.lang||'en-US'};
 const c=new AbortController(),t=setTimeout(()=>c.abort(),15000);let r;
 try{r=await fetch('https://valhalla1.openstreetmap.de/route?json='+encodeURIComponent(JSON.stringify(q)),{signal:c.signal})}catch{throw Error('The route service did not answer')}finally{clearTimeout(t)}
 if(!r.ok)throw Error(r.status===429?'Too many route requests, wait a moment':'No route found');
 const j=await r.json(),leg=j.trip.legs[0],pts=shape(leg.shape),cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+dist(pts[i-1],pts[i]));
 return{pts,cum,total:cum.at(-1),time:j.trip.summary.time,toll:!!j.trip.summary.has_toll,ferry:!!j.trip.summary.has_ferry,mans:leg.maneuvers.map(m=>({type:m.type,text:m.instruction,alert:m.verbal_transition_alert_instruction||m.instruction,pre:m.verbal_pre_transition_instruction||m.instruction,
  street:(m.begin_street_names||m.street_names||[]).slice(0,2).join(' / '),toward:(m.sign?.exit_toward_elements||[]).slice(0,2).map(e=>e.text).join(', '),exit:m.roundabout_exit_count,at:cum[m.begin_shape_index],time:m.time}))};
}
async function plan(dest){
 N.dest=dest;N.go=false;N.route=null;N.busy=true;N.msg='Finding the route…';$('nGo').hidden=true;
 try{N.route=await getRoute();N.msg='';S.recent=[dest,...(S.recent||[]).filter(x=>x.n!==dest.n)].slice(0,6);save();N.follow=false;N.panT=1e12;drawRoute();
  const b=N.route.pts.reduce((b,p)=>[Math.min(b[0],p[0]),Math.min(b[1],p[1]),Math.max(b[2],p[0]),Math.max(b[3],p[1])],[999,999,-999,-999]);
  if(N.ready){N.map.setPadding({top:0,bottom:0,left:0,right:0});N.map.fitBounds([[b[0],b[1]],[b[2],b[3]]],{padding:40,pitch:0,bearing:0,duration:600})}$('nGo').hidden=false;
 }catch(e){N.msg=e.message;N.dest=null;drawRoute()}
 N.busy=false;buttons();
}
async function reroute(){
 if(N.busy||now()-N.tryT<10000)return;N.busy=true;N.tryT=now();N.msg=no()?'Beregner ny rute…':'Finding a new route…';
 try{const r=await getRoute();if(!N.go)return;N.route=r;N.along=0;N.said={};N.off=0;N.msg='';drawRoute();say(no()?'Ny rute.':'New route.')}catch(e){if(N.go)N.msg=e.message}finally{N.busy=false}
}
function begin_(){
 N.go=true;N.along=0;N.off=0;N.said={};N.follow=true;N.panT=0;N.zoom=16;$('nRe').hidden=true;N.dirty=true;buttons();awake();
 say(N.route.mans[0]?.pre||(no()?'Ruten starter.':'Starting the route.'));
}
function end(arrived){N.go=false;N.route=null;N.dest=null;N.msg='';N.follow=true;N.panT=0;$('nRe').hidden=true;drawRoute();buttons();if(!arrived)try{speechSynthesis.cancel()}catch{}if(N.fix){N.lon=N.fix[0];N.lat=N.fix[1]}}

/* ---------- voice ---------- */
function say(t,cut){if(S.voice===false||!t||!self.speechSynthesis)return;try{if(cut)speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t),l=S.lang||'en-US',vs=speechSynthesis.getVoices();u.lang=l;const v=vs.find(v=>v.lang.replace('_','-')===l)||vs.find(v=>v.lang.slice(0,2)===(no()?'no':l.slice(0,2)));if(v)u.voice=v;u.rate=1.02;speechSynthesis.speak(u)}catch{}}
const lower=t=>t[0].toLowerCase()+t.slice(1);
function spoken(m){const d=m>=950?(Math.round(m/500)/2).toString().replace('.',no()?',':'.')+(no()?' kilometer':m>=1250?' kilometres':' kilometre'):Math.round(m/50)*50+(no()?' meter':' metres');return(no()?'Om ':'In ')+d+', '}

/* ---------- signs ---------- */
const flip=p=>'<g transform="translate(48 0) scale(-1 1)">'+p+'</g>',P=d=>`<path d="${d}"/>`;
const ICON={up:P('M24 43V7M11 20L24 7L37 20'),r:P('M13 43V24Q13 17 20 17H40M29 6L40 17L29 28'),sr:P('M17 43V29L35 11M19 10H36V27'),xr:P('M13 43V9L35 31M35 14V31H18'),ur:P('M12 43V18a11 11 0 0 1 22 0V34M24 24L34 34L44 24'),end:P('M14 44V6H38L31 14.500L38 23H14')};
function icon(m){const t=m.type;
 if(t===26||t===27)return`<path d="M24 45V36"/><circle cx="24" cy="23" r="13"/><text x="24" y="29.500">${m.exit||''}</text>`;
 if(t>=4&&t<=6)return ICON.end;if([9,18,20,23,37].includes(t))return ICON.sr;if([16,19,21,24,38].includes(t))return flip(ICON.sr);if(t===10)return ICON.r;if(t===15)return flip(ICON.r);
 if(t===11)return ICON.xr;if(t===14)return flip(ICON.xr);if(t===12)return ICON.ur;if(t===13)return flip(ICON.ur);return ICON.up}
const svg=m=>`<svg viewBox="0 0 48 48" aria-hidden="true">${icon(m)}</svg>`;

/* ---------- every frame ---------- */
let nT=0,nTxt=0,nIcon='';
function navFrame(){
 if(!N.open)return;const t=now(),dt=Math.min(1,(t-nT)/1000);nT=t;
 const cv=carV(),v=cv??(t-N.ft<4000?N.gv:0);
 if(N.go&&N.route){
  N.along=Math.min(N.route.total,N.along+v*dt);const a=at(N.along),b=at(Math.min(N.route.total,N.along+14));N.lon=a.p[0];N.lat=a.p[1];
  const want=dist(a.p,b.p)>3?bear(a.p,b.p):a.b;N.brg=(N.brg+turnBy(N.brg,want)*Math.min(1,dt*4)+360)%360;if(v>0)N.dirty=true;
 }else if(v>1&&N.lat!=null&&t-N.ft<3000){const d=v*dt;N.lat+=d*Math.cos(N.brg*RAD)/MPD;N.lon+=d*Math.sin(N.brg*RAD)/(MPD*Math.cos(N.lat*RAD));N.dirty=true}
 if(!N.follow&&N.go&&t-N.panT>12000){N.follow=true;$('nRe').hidden=true;N.dirty=true}
 if(N.ready&&N.lat!=null&&N.dirty){
  N.mark.setLngLat([N.lon,N.lat]).setRotation(N.brg);if(!N.on){N.mark.addTo(N.map);N.on=1}
  if(N.follow){
   const nx=N.go?nextMan():null,near=nx&&nx.m.at-N.along<250,z=near?17:Math.max(14.6,17-v*3.6/50),h=$('mapc').clientHeight;N.zoom+=(z-N.zoom)*Math.min(1,dt*1.2);
   N.map.jumpTo({center:[N.lon,N.lat],bearing:N.brg,pitch:N.go?52:35,zoom:N.zoom,padding:{top:h*.42,bottom:0,left:0,right:0}});
   if(Math.abs(z-N.zoom)<.01&&v===0)N.dirty=false;
  }else N.dirty=false;
 }
 if(t-nTxt<250)return;nTxt=t;
 if(N.ready){const p=N.go&&N.route?Math.max(.00001,Math.min(.99999,N.along/N.route.total)):.00001;if(Math.abs(p-N.prog)>.0005){N.prog=p;N.map.setPaintProperty('route','line-gradient',['step',['line-progress'],'#4b4b52',p,S.acc])}}
 words(v,cv,t);
}
function nextMan(){const ms=N.route.mans;for(let i=1;i<ms.length;i++)if(ms[i].at>N.along+(ms[i].type>=4&&ms[i].type<=6?0:8)||i===ms.length-1)return{m:ms[i],i,then:ms[i+1]};return null}
function words(v,cv,t){
 const r=N.route,T=$('turn');let eta='',big='',small='';
 txt($('nV'),String(Math.round((cv??v)*3.6)));txt($('nG'),fmt('gear',get('gear')));
 const rp=get('rpm')||0;$('nR').style.transform=`scaleX(${Math.min(1,rp/S.rmax)})`;$('nR').style.background=rp>=S.red?'var(--hot)':'';
 if(N.go&&r){
  const x=nextMan(),m=x.m,d=Math.max(0,m.at-N.along),prev=r.mans[x.i-1],span=m.at-prev.at||1;
  const left=r.total-N.along,sec=r.mans.slice(x.i).reduce((a,b)=>a+b.time,0)+prev.time*Math.min(1,d/span),last=m.type>=4&&m.type<=6;
  if(left<25){if(!N.said['p'+x.i])say(no()?'Du er framme.':'You have arrived.');const n=N.dest.n;end(true);N.msg=(no()?'Framme: ':'Arrived: ')+n;return}
  T.hidden=false;const ic=svg(m)+m.exit;if(ic!==nIcon){$('tI').innerHTML=svg(m);nIcon=ic}
  txt($('tD'),km(d));txt($('tS'),last?N.dest.n:(m.toward?(m.street?m.street+' → ':'→ ')+m.toward:m.street||m.text));
  const th=x.then&&x.then.at-m.at<250?svg(x.then):'';if($('tN').dataset.k!==String(th.length+(x.then?.type||0))){$('tN').dataset.k=String(th.length+(x.then?.type||0));$('tN').innerHTML=th&&'<small>'+(no()?'så':'then')+'</small>'+th}
  T.classList.toggle('near',d<Math.max(60,v*7));
  // early call, then the real one just before the turn
  const far=Math.max(300,v*28),pre=Math.max(45,v*7),k=x.i;
  if(d<=pre&&!N.said['p'+k]){N.said['p'+k]=N.said['f'+k]=1;say(m.pre,true)}else if(d<=far&&d>pre*1.6&&!N.said['f'+k]){N.said['f'+k]=1;say(spoken(d)+lower(m.alert))}
  const e=new Date(Date.now()+sec*1000);eta=e.getHours()+':'+two(e.getMinutes());small=km(left)+' · '+mins(sec);
  if(!N.busy&&t-N.ft>5000&&!demo)N.msg=cv!=null?(no()?'Uten GPS, følger bilens fart':'No GPS, following the car\'s speed'):'Looking for GPS…';
 }else{T.hidden=true;nIcon='';if(r){const e=new Date(Date.now()+r.time*1000);eta=mins(r.time);small=km(r.total)+(r.toll?' · tolls':'')+(r.ferry?' · ferry':'')+' · '+e.getHours()+':'+two(e.getMinutes())}}
 txt($('nE'),eta);txt($('nL'),small);txt($('nM'),N.msg);$('nM').hidden=!N.msg;$('navb').classList.toggle('none',!eta);
}
function buttons(){$('nGo').hidden=N.go||!N.route;$('nEnd').hidden=!N.dest;$('nFind').hidden=N.go;$('nEnd').textContent=N.go?'End':'Cancel';$('navb').classList.toggle('plan',!N.go&&!!N.route)}

/* ---------- open, search ---------- */
async function navToggle(){
 N.open=!N.open;document.body.classList.toggle('nav',N.open);$('nav').hidden=!N.open;$('mapB').classList.toggle('on',N.open);$('mapB').textContent=N.open?'Gauges':'Map';
 if(!N.open){if(!N.go&&N.watch!=null){navigator.geolocation.clearWatch(N.watch);N.watch=null}return}
 if(editing)$('editB').click();watch();awake();buttons();nT=now();
 try{await startMap();requestAnimationFrame(()=>N.map.resize())}catch(e){N.msg=e.message;N.map=null}
}
let qT,qN=0;
function findSheet(){
 const fav=[['home','Home'],['work','Work']],it=(d,i)=>`<button class="hit" data-h="${i}"><b>${esc(d.n)}</b><small>${esc(d.a||'')}</small></button>`;
 const quick=[...fav.filter(([k])=>S[k]).map(([k,n])=>({...S[k],n,a:S[k].n})),...(S.recent||[])];
 show(`<h2>Where to?</h2><input id="q" type="search" placeholder="Address or place" autocomplete="off" enterkeyhint="search" aria-label="Address or place"><div id="hits"></div>
 <h3>Route</h3><div class="row"><button id="nt" class="${S.toll===false?'on':''}">Avoid tolls</button><button id="nv" class="${S.voice===false?'':'on'}">Voice</button><button id="nl">${no()?'Norsk':'English'}</button></div>
 <p class="hint">Your position and destination are sent to the free OpenStreetMap services that find places and routes. No live traffic or road closures.</p>`);
 const list=a=>{$('hits').innerHTML=a.map(it).join('')||'<p class="hint">Nothing found. Try the street and town.</p>';$('hits').querySelectorAll('button').forEach(b=>b.onclick=()=>{const d=a[b.dataset.h];shut();plan({n:d.n,a:d.a,lat:d.lat,lon:d.lon})})};
 if(quick.length)list(quick);
 const go=async()=>{const q=$('q')?.value.trim();if(!q||q.length<3)return;const id=++qN;
  try{const a=await places(q);if(id===qN&&$('hits'))list(a)}catch(e){if(id===qN&&$('hits'))$('hits').innerHTML='<p class="hint">'+esc(e.message)+'</p>'}};
 $('q').oninput=()=>{clearTimeout(qT);qT=setTimeout(go,600)};$('q').onkeydown=e=>{if(e.key==='Enter'){clearTimeout(qT);go();e.target.blur()}};
 $('nt').onclick=()=>{S.toll=S.toll===false;save();$('nt').classList.toggle('on',S.toll===false)};
 $('nv').onclick=()=>{S.voice=S.voice===false;save();$('nv').classList.toggle('on',S.voice!==false)};
 $('nl').onclick=()=>{S.lang=no()?'en-US':'nb-NO';save();$('nl').textContent=no()?'Norsk':'English';say(no()?'Norsk stemme.':'English voice.')};
}
async function places(q){
 const near=N.lat!=null?`&lat=${N.lat.toFixed(3)}&lon=${N.lon.toFixed(3)}`:'';
 try{const r=await fetch('https://photon.komoot.io/api/?limit=7&q='+encodeURIComponent(q)+near);if(!r.ok)throw 0;
  return(await r.json()).features.map(f=>{const p=f.properties,st=[p.street||(p.osm_key==='highway'?p.name:''),p.housenumber].filter(Boolean).join(' '),n=p.name&&!p.housenumber?p.name:st||p.name||p.city||'Place';return{n,a:[st!==n&&st,[p.postcode,p.city||p.county].filter(Boolean).join(' '),p.countrycode!=='NO'&&p.country].filter(Boolean).join(', '),lon:f.geometry.coordinates[0],lat:f.geometry.coordinates[1]}})
 }catch{throw Error('The place search did not answer. Try again in a moment')}
}
function keepSheet(){const d=N.dest;show(`<h2>${esc(d.n)}</h2><p class="hint">${esc(d.a||'')}</p><div class="row"><button id="kh">Save as Home</button><button id="kw">Save as Work</button></div><button id="sx" style="width:100%">Close</button>`);
 $('kh').onclick=()=>{S.home=d;save();shut()};$('kw').onclick=()=>{S.work=d;save();shut()};$('sx').onclick=shut}
$('mapB').onclick=navToggle;$('nFind').onclick=findSheet;$('nGo').onclick=begin_;$('nEnd').onclick=()=>end();$('nL').onclick=$('nE').onclick=e=>{if(N.dest&&!N.go){e.stopPropagation();keepSheet()}};
$('nRe').onclick=()=>{N.follow=true;N.panT=0;N.dirty=true;$('nRe').hidden=true};
