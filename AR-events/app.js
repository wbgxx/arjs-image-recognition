'use strict';
const byId=id=>document.getElementById(id);
const {page,kind}=document.body.dataset;
const gps=page.startsWith('gps-'),pair=kind==='pair';
const config={latitude:56.886944,longitude:60.587222,radius:100,site:'https://aframe.io/'};
const active=new Set(), actions={}, objects={};
let demo=false,scene,film,sound,navTimer,watch,legacy=false,texture,animator,paused=false;
function status(s){byId('status').textContent=s}
function sub(s){byId('sub').textContent=s}
function button(key,text,fn){
 const b=document.createElement('button');b.textContent=text;b.onclick=fn;
 byId('tools').appendChild(b);actions[key]=b;return b;
}
function script(url){
 return new Promise((ok,no)=>{
  const s=document.createElement('script');s.src=url;s.onload=ok;s.onerror=()=>no(Error(url));document.head.appendChild(s);
 });
}
async function load(url,backup){
 try{await script(url)}catch(e){if(!backup)throw e;await script(backup)}
}
function metres(lat,lon){
 const r=Math.PI/180;
 const a=Math.sin((lat-config.latitude)*r/2)**2+Math.cos(lat*r)*Math.cos(config.latitude*r)*Math.sin((lon-config.longitude)*r/2)**2;
 return 12742000*Math.asin(Math.min(1,Math.sqrt(a)));
}
function gpsUpdate(distance,accuracy){
 if(!Number.isFinite(distance))return;
 sub((demo?'Демо · ':'')+Math.round(distance)+' м до ЕАСИ'+(accuracy?' · точность ±'+Math.ceil(accuracy)+' м':''));
 const inside=distance<=config.radius;
 setActive(kind,inside);
 if(!inside)status('Вне зоны · Подойди на 100 м');
}
function register(){
 // Самостоятельная реализация пары detector / handler по примеру fcor.
 AFRAME.registerComponent('rover-detector',{
  init(){
   const scene=this.el;
   this.bind=()=>{
    const canvas=scene.canvas,points=new Map();
    const span=()=>{const [a,b]=points.values();return Math.hypot(a.x-b.x,a.y-b.y)};
    canvas.style.touchAction='none';
    canvas.addEventListener('pointerdown',e=>{
     points.set(e.pointerId,{x:e.clientX,y:e.clientY});
     canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener('pointermove',e=>{
     const old=points.get(e.pointerId);if(!old)return;
     const prev=points.size===2?span():0;
     points.set(e.pointerId,{x:e.clientX,y:e.clientY});
     if(points.size===1)scene.emit('rover-turn',{dx:e.clientX-old.x,dy:e.clientY-old.y});
     else if(points.size===2&&prev>5)scene.emit('rover-zoom',{factor:span()/prev});
    });
    for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,e=>points.delete(e.pointerId));
    canvas.addEventListener('wheel',e=>{e.preventDefault();scene.emit('rover-zoom',{factor:Math.exp(-e.deltaY*.0015)})},{passive:false});
   };
   if(scene.canvas)this.bind();else scene.addEventListener('render-target-loaded',this.bind,{once:true});
  }
 });
 AFRAME.registerComponent('rover-handler',{
  init(){
   const s=this.el.sceneEl,o=this.el.object3D;
   s.addEventListener('rover-turn',e=>{
    if(!active.has('model'))return;
    o.rotation.y+=e.detail.dx*.012;
    o.rotation.x=Math.max(-1.3,Math.min(1.3,o.rotation.x+e.detail.dy*.009));
   });
   s.addEventListener('rover-zoom',e=>{
    if(active.has('model'))o.scale.setScalar(Math.max(.25,Math.min(3,o.scale.x*e.detail.factor)));
   });
  }
 });
 AFRAME.registerComponent('tap-action',{
  schema:{type:'string'},
  init(){this.el.addEventListener('click',()=>{if(active.has(this.data))interact(this.data)})}
 });
 AFRAME.registerComponent('gps-trigger',{
  init(){
   if(demo)return;
   const update=e=>{
    const p=e.detail?.position;
    if(p&&Number.isFinite(p.latitude))gpsUpdate(metres(p.latitude,p.longitude),p.accuracy);
   };
   window.addEventListener('gps-camera-update-position',update);
   if(!navigator.geolocation){status('Геолокация недоступна');return}
   watch=navigator.geolocation.watchPosition(p=>update({detail:{position:p.coords}}),err=>{
    setActive(kind,false);status(err.code===1?'Разреши геолокацию или выбери демо':'Ожидание координат · подойди к окну');
   },{enableHighAccuracy:true,maximumAge:3000,timeout:18000});
  }
 });
}
function interact(type){
 if(!active.has(type))return;
 if(type==='image'){
  const o=objects.image.object3D;o.scale.setScalar(o.scale.x>1?1:1.35);
 }else if(type==='video'||type==='audio'){
  const m=type==='video'?film:sound;
  if(!m.paused){m.pause();actions[type].textContent='Продолжить'}
  else play(type);
 }else if(type==='gif'&&animator){
  paused=!paused;if(paused)animator.stop();else animator.start();
  actions.gif.textContent=paused?'Продолжить':'Пауза';
 }else if(type==='link')location.assign(config.site);
}
function play(type){
 const media=type==='audio'?sound:film;
 media.play().then(()=>{actions[type].textContent='Пауза'}).catch(()=>{
  if(active.has(type)){actions[type].textContent='Воспроизвести';status('Нажми «Воспроизвести»')}
 });
}
function setActive(type,on){
 if(active.has(type)===on)return;
 const obj=objects[type];if(!obj)return;
 if(on)active.add(type);else active.delete(type);
 obj.setAttribute('visible',on);
 if(actions[type])actions[type].hidden=!on;
 if(type==='audio'||type==='video'){
  const media=type==='audio'?sound:film;
  if(on){media.currentTime=0;play(type)}else media.pause();
 }
 if(type==='gif'&&animator){if(on&&!paused)animator.start();else animator.stop()}
 if(type==='link'){
  clearTimeout(navTimer);
  if(on&&!demo)navTimer=setTimeout(()=>{if(active.has(type))location.assign(config.site)},3000);
  actions.cancel.hidden=demo||!on;
 }
 const hints={model:'Вращай одним пальцем · масштабируй двумя',image:'Коснись картинки для увеличения',audio:'Сигнал запуска робота',video:'Коснись видео для паузы',gif:'Коснись анимации для паузы',link:demo?'Демо · нажми для перехода':'Через 3 секунды откроется aframe.io'};
 status(pair?(active.size===2?'Оба маркера видны':active.has('model')?'Робот · модель':active.has('video')?'Молния · видео':'Покажи робота или молнию'):on?hints[type]:'Поиск маркера…');
}
function controls(t){
 let b;
 if(t==='model')b=button(t,'Сбросить',()=>{const o=objects.model.object3D;o.rotation.set(0,.35,0);o.scale.setScalar(1)});
 else b=button(t,({image:'Изменить размер',video:'Воспроизвести',audio:'Воспроизвести',gif:'Пауза',link:'Перейти'})[t],()=>interact(t));
 b.hidden=true;
 if(t==='link')button('cancel','Отменить',()=>{clearTimeout(navTimer);status('Автопереход отменён');actions.cancel.hidden=true}).hidden=true;
}
// Разделяем локальный GIF на кадры. Применимо к spin.gif с сохранением предыдущего кадра.
function gifFrames(bytes){
 const count=flag=>(flag&128)?3*(2<<(flag&7)):0;
 const header=bytes.slice(0,13+count(bytes[10]));
 let i=header.length,control=[],frames=[];
 function blocks(){
  while(i<bytes.length){const n=bytes[i++];if(!n)return;i+=n}
  throw Error('Неполный GIF');
 }
 while(i<bytes.length){
  const first=i,tag=bytes[i++];
  if(tag===59)break;
  if(tag===33){
   const code=bytes[i++];blocks();
   if(code===249)control=bytes.slice(first,i);
  }else if(tag===44){
   i+=9+count(bytes[i+8]);i++;blocks();
   frames.push(new Blob([header,new Uint8Array(control),bytes.slice(first,i),new Uint8Array([59])],{type:'image/gif'}));
   control=[];
  }else throw Error('Неверный формат GIF');
 }
 return frames;
}
async function loadAnimation(canvas){
 const response=await fetch('assets/spin.gif');
 if(!response.ok)throw Error('GIF');
 const frames=await Promise.all(gifFrames(new Uint8Array(await response.arrayBuffer())).map(async blob=>{
  const img=new Image(),url=URL.createObjectURL(blob);
  try{img.src=url;await img.decode();return img}finally{URL.revokeObjectURL(url)}
 }));
 let timer=null,index=0;
 const next=()=>{
  canvas.getContext('2d').drawImage(frames[index],0,0);
  index=(index+1)%frames.length;
  const map=objects.gif?.getObject3D('mesh')?.material?.map;
  if(map)map.needsUpdate=true;
 };
 next();
 animator={start(){if(timer===null)timer=setInterval(next,100)},stop(){clearInterval(timer);timer=null}};
 if(active.has('gif')&&!paused)animator.start();
}

function mediaSetup(t){
 if(t==='audio'){
  sound=new Audio('assets/scan.mp3');sound.preload='auto';
  sound.onended=()=>actions.audio.textContent='Повторить';
 }
 if(t==='video'){
  film=document.createElement('video');film.id='film';film.loop=true;film.playsInline=true;film.muted=true;film.defaultMuted=true;film.setAttribute('playsinline','');film.preload='auto';
  document.body.appendChild(film);film.src='assets/spin.mp4';
 }
 if(t==='gif'){
  const canvas=document.createElement('canvas');canvas.width=360;canvas.height=270;canvas.id='anim';document.body.appendChild(canvas);
  loadAnimation(canvas).catch(()=>status('Не удалось открыть GIF'));
 }
}
function content(t){
 const attr='id="obj-'+t+'" visible="false"';
 if(t==='model')return '<a-entity '+attr+' rotation="0 20 0" '+(legacy?'gesture-handler="minScale: 0.25; maxScale: 3"':'rover-handler')+'><a-entity gltf-model="url(assets/rover.glb)" scale="0.82 0.82 0.82"></a-entity></a-entity>';
 const plane='class="interactive" tap-action="'+t+'" '+attr+' rotation="'+(demo||gps?'0 0 0':'-90 0 0')+'" position="0 '+(demo||gps?'0':'0.04')+' 0"';
 if(t==='audio'||t==='link')return '<a-circle '+plane+' radius=".62" material="shader:flat;color:#12304a;side:double"><a-text align="center" width="3" position="0 0 .025" color="#69ffe0" value="'+(t==='audio'?'PLAY':'OPEN >')+'"></a-text></a-circle>';
 const src={image:'url(assets/portrait.png)',video:'#film',gif:'#anim'}[t];
 return '<a-plane '+plane+' width="1.6" height="1.2" material="shader:flat;side:double;src:'+src+'"></a-plane>';
}
function mount(){
 const types=pair?['model','video']:[kind];
 const ar=demo?'':'arjs="sourceType: webcam; debugUIEnabled: false; detectionMode: mono; trackingMethod: best;"';
 const gestures=types.includes('model')?(legacy?'gesture-detector':'rover-detector'):'';
 let body='<a-entity light="type:ambient;intensity:1.65"></a-entity><a-entity light="type:directional;intensity:2.1" position="1 3 2"></a-entity>';
 let hud='';
 for(const t of types){
  controls(t);mediaSetup(t);
  if(demo||gps){
   const x=pair?(t==='model'?-.85:.85):0;
   hud+='<a-entity position="'+x+' '+(t==='model'?-.55:0)+' '+(pair?-5.4:-3.2)+'">'+content(t)+'</a-entity>';
  }else{
   const marker=page==='hiro'?'preset="hiro"':'type="pattern" url="markers/'+(pair&&t==='video'?'bolt':'bot')+'.patt"';
   body+='<a-marker id="target-'+t+'" '+marker+' emitevents="true">'+content(t)+'</a-marker>';
  }
 }
 if(gps&&!demo)body+='<a-entity gps-entity-place="latitude: '+config.latitude+'; longitude: '+config.longitude+'"></a-entity>';
 body+='<a-entity camera="near:0.01;far:20000" position="0 0 0" '+(gps&&!demo?'gps-camera="gpsMinDistance: 0; minDistance: 0" gps-trigger':'')+'>'+hud+'</a-entity>';
 const host=document.createElement('div');
 host.innerHTML='<a-scene embedded '+ar+' '+gestures+' vr-mode-ui="enabled:false" xr-mode-ui="enabled:false" renderer="alpha:true;antialias:true" cursor="rayOrigin:mouse;fuse:false" raycaster="objects:.interactive" '+(demo?'background="color:#142742"':'')+'>'+body+'</a-scene>';
 scene=host.firstElementChild;
 for(const t of types){
  objects[t]=scene.querySelector('#obj-'+t);
  const marker=scene.querySelector('#target-'+t);
  if(marker){
   marker.addEventListener('markerFound',()=>setActive(t,true));
   marker.addEventListener('markerLost',()=>setActive(t,false));
  }
  if(t==='model')objects[t].querySelector('[gltf-model]').addEventListener('model-error',()=>status('Ошибка загрузки rover.glb'));
 }
 scene.addEventListener('loaded',()=>{
  if(demo){
   if(gps){
    const choose=d=>gpsUpdate(d,0);
    button('near','В зоне',()=>choose(25));button('far','Вне зоны',()=>choose(150));choose(25);
   }else{
    for(const t of types){
     setActive(t,true);
     if(pair)button('toggle'+t,t==='model'?'Робот':'Молния',()=>setActive(t,!active.has(t)));
    }
   }
  }else if(!active.size)status(gps?'Ожидание геолокации…':pair?'Покажи робота или молнию':'Наведи камеру на маркер');
 });
 window.addEventListener('camera-error',()=>status('Проверь доступ к камере и открой страницу через HTTPS'));
 document.body.classList.add('live');byId('cover').hidden=true;
 byId('top').hidden=byId('panel').hidden=false;byId('mode').textContent=demo?'ДЕМО':gps?'GPS · ЕАСИ':'AR · 204';
 status('Загрузка сцены…');document.body.appendChild(scene);
}
async function start(test){
 demo=test;byId('start').disabled=byId('demo').disabled=true;
 byId('notice').textContent='Загрузка A-Frame…';
 try{
  if(!demo&&!window.isSecureContext)throw Error('Для камеры нужен HTTPS.');
  if(!document.createElement('canvas').getContext('webgl2'))throw Error('Включи WebGL 2 или открой сайт в другом браузере.');
  await load('https://aframe.io/releases/1.6.0/aframe.min.js','https://cdn.jsdelivr.net/npm/aframe@1.6.0/dist/aframe-master.min.js');
  if(!demo)await load('https://raw.githack.com/AR-js-org/AR.js/3.4.7/aframe/build/aframe-ar.js','https://cdn.jsdelivr.net/gh/AR-js-org/AR.js@3.4.7/aframe/build/aframe-ar.js');
  if(page==='hiro'&&!demo){
   try{await script('https://raw.githack.com/fcor/arjs-gestures/master/dist/gestures.js');legacy=!!(AFRAME.components['gesture-detector']&&AFRAME.components['gesture-handler'])}catch{}
  }
  register();mount();
 }catch(e){byId('notice').textContent=e.message.startsWith('http')?'Не удалось загрузить библиотеку. Проверь интернет и обнови страницу.':e.message;byId('start').disabled=byId('demo').disabled=false}
}
byId('start').onclick=()=>start(false);byId('demo').onclick=()=>start(true);
window.addEventListener('pagehide',()=>{
 clearTimeout(navTimer);if(watch!=null)navigator.geolocation.clearWatch(watch);
 sound?.pause();film?.pause();animator?.stop();
 document.querySelectorAll('video').forEach(v=>v.srcObject?.getTracks?.().forEach(t=>t.stop()));
});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
