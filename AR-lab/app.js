'use strict';
const $=id=>document.getElementById(id);
const task=Number(document.body.dataset.task),gps=task===7,nft=task===6;
const labels=gps?['ЕАСИ','Восток','Запад']:nft?['Клавиатура','Пинбол','Динозавр']:['A','B','C'];
const formats=['MP3','WebP','MP4'];
const points=[[56.886944,60.587222],[56.886944,60.590222],[56.886944,60.584222]];
const radius=60, workers=[], buttons=[], photos=Array.from(document.querySelectorAll('.cards img'));
const camera=$('camera'),frame=$('frame'),ctx=frame.getContext('2d',{willReadFrequently:true});
const layer=$('overlay'),drawLayer=layer.getContext('2d'),retry=$('retry');
const audio=new Audio(),image=new Image(),film=document.createElement('video');
film.muted=true;film.defaultMuted=true;film.playsInline=true;film.loop=true;
film.setAttribute('playsinline','');
let demo=false,selected=0,current=-1,closed=false,watch=null,stale,stream,ready=false,
    busy=false,turn=0,lastSeen=0,nextScan=0,lastTime=-1,changed=0,token=0,stamp=0;
function note(s){if($('note').textContent!==s)$('note').textContent=s}
function stop(){
 closed=true;clearTimeout(stale);
 if(watch!==null)navigator.geolocation.clearWatch(watch);
 workers.forEach(w=>w.terminate());
 stream?.getTracks().forEach(t=>t.stop());
 audio.pause();film.pause();
}
function fail(s){
 if(closed)return;
 stop();$('intro').hidden=false;$('screen').hidden=true;$('alert').textContent=s;
 $('go').textContent='Перезапустить';$('go').onclick=()=>location.reload();
 $('demo').onclick=()=>{location.hash='demo';location.reload()};
}
window.addEventListener('pagehide',stop);
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
$('back').onclick=()=>location.reload();
photos.forEach(img=>img.parentElement.onclick=e=>{
 e.preventDefault();$('expand').querySelector('img').src=img.src;$('expand').hidden=false;
});
$('dismiss').onclick=()=>$('expand').hidden=true;
window.addEventListener('keydown',e=>{if(e.key==='Escape')$('expand').hidden=true});
function manual(text){
 $('playState').textContent=text;retry.hidden=false;
}
function play(){
 const item=current===0?audio:film,k=++token;
 retry.hidden=true;changed=performance.now();lastTime=-1;
 if(item.error)item.load();
 item.play().then(()=>{
  if(k===token)$('playState').textContent=current===0?'Звучит аудио':'Воспроизведение';
 }).catch(e=>{if(k===token)manual(e.name==='NotAllowedError'?'Нажми для запуска':'Проверь файл '+formats[current])});
}
retry.onclick=()=>{if(current===0||current===2)play()};
audio.onended=()=>{if(current===0)manual('Аудио завершено')};
image.onerror=()=>{if(current===1)$('playState').textContent='Ошибка загрузки WebP'};
function activate(id){
 if(current===id)return;
 ++token;audio.pause();film.pause();
 current=id;layer.hidden=true;retry.hidden=true;$('playState').textContent='';
 if(id<0)return;
 note(labels[id]+' · '+formats[id]);
 if(id===0||id===2){
  const item=id===0?audio:film;
  if(!item.hasAttribute('src'))item.src=id===0?'../media/media.mp3':'../media/media.mp4';
  if(item.readyState>0)item.currentTime=0;
  play();
 }else if(!image.hasAttribute('src'))image.src='../media/media.webp';
 if(id!==0){
  layer.width=600;layer.height=id===1?800:338;
  if(gps){
   layer.style.width=id===1?'48%':'90%';layer.style.height='auto';
   layer.style.left='50%';layer.style.top='50%';layer.style.transform='translate(-50%,-50%)';
  }
 }
}
function content(now){
 if(current===1&&image.naturalWidth&&layer.hidden){
  drawLayer.drawImage(image,0,0,600,800);layer.hidden=false;
 }
 if(current===2){
  if(film.readyState>=2&&film.currentTime!==lastTime){
   drawLayer.drawImage(film,0,0,600,338);layer.hidden=false;
   changed=now;lastTime=film.currentTime;
   if(!film.paused){retry.hidden=true;$('playState').textContent='Видео · '+lastTime.toFixed(1)+' с'}
  }
  if(now-changed>2200&&retry.hidden)manual('Видео на паузе');
 }
}
// Смещение координат в метрах и расстояние по дуге Земли.
function distance(lat,lon,[a,b]){
 const r=Math.PI/180;
 const h=Math.sin((lat-a)*r/2)**2+Math.cos(lat*r)*Math.cos(a*r)*Math.sin((lon-b)*r/2)**2;
 return 12742000*Math.asin(Math.min(1,Math.sqrt(h)));
}
function updateGPS(lat,lon,accuracy){
 const ds=points.map(p=>distance(lat,lon,p)),min=Math.min(...ds);
 const id=min<=radius+1e-6?ds.indexOf(min):-1;
 activate(id);
 if(id<0)note('Вне зоны · Подойди ближе к точке');
 $('meter').hidden=false;
 $('meter').innerHTML=ds.map((d,i)=>'<span class="'+(id===i?'near':'')+'">'+labels[i]+'<br>'+Math.round(d)+' м</span>').join('');
 $('detail').textContent=demo?'Условные координаты · Радиус 60 м':'Точность ±'+Math.ceil(accuracy)+' м · Радиус 60 м'+(accuracy>60?' · Сигнал слабый':'');
}
function lostGPS(){
 activate(-1);$('meter').hidden=true;note('Ждём координаты…');$('detail').textContent='Проверь геолокацию или подойди к окну.';
}
function locate(){
 if(!navigator.geolocation)return fail('Геолокация недоступна. Выбери демо.');
 note('Определяем местоположение…');
 watch=navigator.geolocation.watchPosition(pos=>{
  if(closed)return;
  const c=pos.coords;updateGPS(c.latitude,c.longitude,c.accuracy);
  clearTimeout(stale);stale=setTimeout(lostGPS,60000);
 },e=>{if(e.code===1)fail('Разреши доступ к геолокации или выбери демо.');else lostGPS()},
 {enableHighAccuracy:true,maximumAge:3000,timeout:20000});
}
// Плоскость медиа в системе координат распознанного маркера.
function align(id,m,p){
 if(id===0)return;
 const [W,H]=nft?[[1243*25.4/72,1657*25.4/72],[893*25.4/120,1117*25.4/120],[1984*25.4/144,1264*25.4/144]][id]:[1,1];
 const ratio=layer.height/600,w=.92*Math.min(W,H/ratio),x=(nft?W:0)/2-w/2,y=(nft?H:0)/2+w*ratio/2;
 const sx=frame.clientWidth/2,sy=frame.clientHeight/2;
 function project(a,b,c){
  const X=m[0]*a+m[4]*b+m[12]*c,Y=m[1]*a+m[5]*b+m[13]*c,Z=m[2]*a+m[6]*b+m[14]*c;
  return [sx*(p[0]*X+(1-p[8])*Z),sy*(p[5]*Y+(1+p[9])*Z),0,Z];
 }
 const origin=project(x,y,1);
 if(origin[3]<=0)return;
 const matrix=[...project(w/600,0,0),...project(0,-w/600,0),0,0,1,0,...origin].map(n=>n/origin[3]);
 layer.style.transform='matrix3d('+matrix.join(',')+')';
}
function tracking(){
 const sets=nft?[['6/marker01'],['6/pinball'],['6/trex']]:[['5/A.patt','5/B.patt','5/C.patt']];
 let count=0;
 const timeout=setTimeout(()=>{if(!ready)fail('Не загрузились маркеры. Проверь подключение и папки проекта.')},60000);
 sets.forEach((paths,index)=>{
  const w=new Worker('../tracker.js');workers.push(w);
  let p,sent;
  w.onerror=()=>fail('Не удалось запустить распознавание. Открой проект через HTTPS.');
  w.onmessage=({data})=>{
   if(closed)return;
   if(data.error)return fail('Ошибка загрузки маркера. Проверь папку '+task+'.');
   if(data.ready){
    p=data.projection;count++;note('Загрузка маркеров · '+count+' / '+sets.length);
    if(count===sets.length){clearTimeout(timeout);ready=true;note('Поиск маркера…')}
    return;
   }
   busy=false;
   if(sent!==stamp)return;
   if(data.found){
    const id=nft?index:data.found.id;
    lastSeen=performance.now();activate(id);align(id,data.found.m,p);
   }else if(nft)turn=(index+1)%3;
  };
  w.scan=img=>{sent=stamp;w.postMessage(img,[img.data.buffer])};
  w.postMessage({nft,paths});
 });
}
function choose(i){
 stamp++;selected=i;turn=i%3;activate(-1);
 buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
 if(gps)updateGPS(...(points[i]||[56.89,60.587222]),0);
 else if(ready)note('Поиск маркера…');
}
function simulation(){
 [...labels,gps?'Вне зоны':'Без маркера'].forEach((s,i)=>{
  const b=document.createElement('button');b.textContent=s;b.onclick=()=>choose(i);
  $('choices').append(b);buttons.push(b);
 });
 choose(0);
}
function draw(now){
 if(closed)return;
 ctx.fillStyle=demo&&!gps?'white':'#152529';ctx.fillRect(0,0,640,480);
 const src=demo?(gps?null:photos[selected]):camera;
 if(src){
  const w=demo?src.naturalWidth:src.videoWidth,h=demo?src.naturalHeight:src.videoHeight;
  const k=demo?Math.min(500/w,400/h):Math.min(640/w,480/h);
  if(w&&h)ctx.drawImage(src,(640-w*k)/2,(480-h*k)/2,w*k,h*k);
 }
 if(!gps&&ready){
  if(!busy&&now>=nextScan){
   busy=true;nextScan=now+95;
   const index=nft?(current>=0?current:turn):0;
   workers[index].scan(ctx.getImageData(0,0,640,480));
  }
  if(current>=0&&now-lastSeen>1050){activate(-1);note('Поиск маркера…')}
 }
 if(gps&&demo&&current<0){
  ctx.fillStyle='#c1fc75';ctx.textAlign='center';ctx.font='bold 27px system-ui';
  ctx.fillText('Вне зоны маркеров',320,232);
  ctx.fillStyle='white';ctx.font='19px system-ui';ctx.fillText('Выбери одну из трёх точек',320,270);
 }
 if(current===0){
  ctx.fillStyle='#122016eb';ctx.fillRect(158,174,324,132);
  ctx.fillStyle='#c1fc75';ctx.textAlign='center';ctx.font='bold 22px system-ui';ctx.fillText('Звук победы',320,220);
  for(let i=0;i<31;i++){
   const h=audio.paused?5:10+32*Math.abs(Math.sin(now*.006+i*.53));
   ctx.fillRect(197+8*i,264-h/2,5,h);
  }
 }
 content(now);requestAnimationFrame(draw);
}
async function start(test){
 demo=test;$('intro').hidden=true;$('screen').hidden=false;
 $('mode').textContent=(demo?'ДЕМО':'КАМЕРА')+' / 0'+task;
 note('Загрузка…');
 try{
  if(demo){
   await Promise.all(photos.map(img=>img.decode()));simulation();
  }else{
   if(!navigator.mediaDevices?.getUserMedia)return fail('Для камеры нужен HTTPS. Открой GitHub Pages.');
   stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
   if(closed){stream.getTracks().forEach(t=>t.stop());return}
   camera.srcObject=stream;await camera.play();
  }
  if(gps){if(!demo)locate()}
  else{
   $('detail').textContent=demo?'Выбери изображение для распознавания.':'Держи маркер целиком в кадре. Для смены убери его на секунду.';
   tracking();
  }
  requestAnimationFrame(draw);
 }catch(e){fail(demo?'Не удалось открыть маркеры. Проверь файлы проекта.':'Проверь разрешение на камеру или выбери демо.')}
}
$('go').onclick=()=>start(false);$('demo').onclick=()=>start(true);
if(location.hash==='#demo'){history.replaceState(null,'',location.pathname);start(true)}
