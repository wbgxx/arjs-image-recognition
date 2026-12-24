'use strict';
const $=id=>document.getElementById(id);
const page=document.querySelector('[data-slug]').dataset.slug;
const names={rover:'Ровер',rocket:'Ракета',satellite:'Спутник',geometry:'Геометрия',planet:'Планета'};
const fleet=['rover','rocket','satellite'],works=['geometry','rover','rocket','satellite','planet'];
const viewer=fleet.includes(page), gallery=page==='gallery',mission=page==='mission',orbit=page==='orbit',geometry=page==='geometry';
const view=$('view'),stage=$('space'),flat=$('fallback'),controls=$('controls'),intro=$('desc').textContent;
const titles=['Стартовая площадка','Выход на орбиту','Посадка ровера','Экспедиция завершена'];
const labels=['Запустить ракету','Развернуть спутник','Посадить ровер','Начать заново'];
let selected=viewer?page:orbit?'planet':mission?'rocket':geometry?'geometry':'rover';
let scene,world,ready=false,rot=-.49,tilt=0,zoom=1,spin=false,spread=1,speed=1,phase=0,step=0,elapsed=0,version=0,inVR=false,prev=0;
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
const png=k=>'assets/'+k+(k==='planet'?'.webp':'.png');
const href=k=>(k==='planet'?'orbit':k)+'.html';
const fmt=n=>n.toFixed(1).replace('.',',');
function control(text,fn,sel=false){
 const b=document.createElement('button');b.textContent=text;b.onclick=fn;if(sel)b.className='selected';controls.append(b);return b;
}
function link(text,url,sel=false){
 const a=document.createElement('a');a.textContent=text;a.href=url;if(sel)a.className='selected';controls.append(a)
}
function homePose(){rot=-.49;tilt=0;zoom=1;spin=false}
function pick(k){selected=k;homePose();build()}
let launching=false,departure=0;
function advance(){
 if(launching)return;
 if(step===0){
  launching=true;departure=performance.now();
  $('desc').textContent='Старт! Ракета покидает площадку.';
  controls.firstElementChild.textContent='Взлёт…';
  controls.firstElementChild.disabled=true;
  return
 }
 nextStep()
}
function nextStep(){
 step=(step+1)%4;elapsed=0;phase=0;homePose();
 selected=['rocket','satellite','rover','rover'][step];build();
}
function reset(){
 launching=false;
 selected=viewer?page:orbit?'planet':mission?'rocket':geometry?'geometry':'rover';
 step=0;phase=0;elapsed=0;spread=1;speed=1;homePose();build()
}
$('reset').onclick=reset;
function ui(){
 controls.replaceChildren();$('desc').textContent=intro;
 if(gallery){
  works.forEach(k=>{
   const b=control(names[k],()=>pick(k),k===selected);b.classList.add('mini');
   const img=new Image();img.src=png(k);img.alt='';b.prepend(img);
  });
  link('Открыть экспонат',href(selected));
 }else if(mission){
  control(labels[step],advance,true);
  $('desc').textContent=titles[step]+' · '+[intro,'Ракета достигла орбиты. Включи спутник для передачи сигнала.','Связь установлена. Выбери момент для посадки.','Ровер на поверхности. Сигнал с планеты получен.'][step];
 }else if(geometry){
  control('Собрать',()=>{spread=.73;ui()},spread===.73);
  control('Раздвинуть',()=>{spread=1.48;ui()},spread===1.48);
 }else if(orbit){
  for(const s of [0,.5,1,2])control(s===0?'Пауза':s===.5?'0,5×':s+'×',()=>{speed=s;ui()},speed===s);
 }else if(viewer){
  fleet.forEach(k=>link(names[k],href(k),selected===k))
 }else{
  fleet.forEach(k=>control(names[k],()=>pick(k),k===selected));link('Осмотреть отдельно',href(selected))
 }
 if(!orbit&&!gallery){
  control(spin?'Остановить':'Автоповорот',()=>{spin=!spin;ui()},spin)
 }
 if(!gallery){
  const minus=control('−',()=>scale(.84)),plus=control('+',()=>scale(1.19));
  minus.setAttribute('aria-label','Отдалить');plus.setAttribute('aria-label','Приблизить')
 }
 if(gallery)$('help').textContent='Листай свайпом или стрелками клавиатуры. В VR выбери работу лучом контроллера.';
}
function scale(k){zoom=clamp(zoom*k,.48,2.4)}
function flatMode(){
 flat.replaceChildren();
 const img=(k,c)=>{const a=new Image();a.src=png(k);a.alt=names[k];a.className=c;flat.append(a);return a};
 if(selected==='planet'||mission&&step===1)img('planet','planet');
 if(selected!=='planet'){
  const tile=document.createElement('div');tile.className='sprite';
  tile.style.backgroundImage='url(assets/'+selected+'-turn.webp)';flat.append(tile)
 }
 if(orbit||mission&&step===1)img('satellite','moon');
 if(mission&&step===1)flat.querySelector('.sprite').remove();
 if(gallery)for(const d of [-1,1]){
  const k=works[(works.indexOf(selected)+d+works.length)%works.length];
  const side=img(k,'side');side.style[d<0?'left':'right']='-3%';
  side.onclick=e=>{e.stopPropagation();if(!moved)pick(k)}
 }
 if(gallery)flat.onclick=()=>{if(!moved)location.href=href(selected)};
}
function build(){
 version++;ui();flatMode();
 if(scene?.hasLoaded)populate();
}
function el(parent,tag,attrs={}){
 const x=document.createElement('a-'+tag);
 for(const [k,v] of Object.entries(attrs))x.setAttribute(k,v);
 parent.appendChild(x);return x
}
const pos=(x,y,z)=>[x,y,z].join(' ');
function obj(parent,k,xyz,size,yaw=0){
 const holder=el(parent,'entity',{position:xyz,scale:pos(size,size,size),rotation:'0 '+yaw+' 0'});
 const center={rover:.74,rocket:.91,satellite:.76}[k];
 const model=el(holder,'entity',{position:pos(0,-center,0)});
 const id=version;
 model.addEventListener('model-error',()=>{if(id===version)fallback('Модель не загрузилась')});
 model.setAttribute('gltf-model','url(assets/'+k+'.glb)');
 return holder
}
function planet(p,r){
 const ball=el(p,'sphere',{radius:r,src:'assets/clouds.jpg','segments-width':80,'segments-height':48});
 const band=el(p,'entity',{rotation:'-73 0 -18'});
 for(const [inner,outer,opacity] of [[1.14,1.3,.32],[1.32,1.52,.83],[1.55,1.58,.65],[1.64,1.76,.5]]){
  el(band,'ring',{'radius-inner':r*inner,'radius-outer':r*outer,'segments-theta':128,material:'shader:flat;side:double;color:#ffca9d;transparent:true;opacity:'+opacity})
 }
 return ball
}
let geom=[],orbiter,globe,lander,podium,signal;
function galleryWall(){
 const index=works.indexOf(selected);
 const narrow=view.clientWidth<590;
 for(let n=-2;n<=2;n++){
  const k=works[(index+n+5)%5],x=n*(narrow?1.84:2.48),z=Math.abs(n)*.42;
  const panel=el(world,'entity',{position:pos(x,0,z),rotation:pos(0,-n*13,0)});
  const width=n===0?(narrow?1.68:2.36):1.66;
  el(panel,'box',{width:width+.10,height:width+.10,depth:.065,color:n===0?'#ff814d':'#526185'});
  el(panel,'plane',{width,height:width,position:'0 0 .04',material:'shader:flat;color:#19233e'});
  const art=el(panel,'plane',{width:width*.96,height:width*(k==='planet'?.56:.96),position:'0 0 .06',material:'shader:flat;transparent:true;src:url('+png(k)+')',class:'focusable'});
  art.addEventListener('click',()=>{if(!moved||inVR){if(n===0)location.href=href(k);else pick(k)}})
 }
}
function populate(){
 if(world)world.remove();
 world=el(scene,'entity');geom=[];orbiter=globe=lander=podium=signal=null;
 if(gallery)galleryWall();
 else if(geometry){
  const items=[['box',{width:.91,height:.91,depth:.91,color:'#4158ed',rotation:'0 -14 0'},-.68,-.32,-.05],['sphere',{radius:.52,color:'#ff6533'},.36,-.37,.6],['cylinder',{radius:.36,height:1.55,color:'#ffefd4'},.65,.05,-.52],['torus',{radius:.39,'radius-tubular':.105,color:'#ffa824'},-.68,.71,0]];
  for(const [tag,attrs,x,y,z] of items)geom.push([el(world,tag,attrs),x,y,z]);
 }else if(orbit||mission&&step===1){
  globe=planet(world,.94);orbiter=obj(world,'satellite','0 0 0',.32);
 }else if(mission){
  podium=el(world,'entity',{position:'0 -1 0'});
  el(podium,'cylinder',{radius:1.28,height:.17,color:'#253659'});
  for(const r of [.88,1.16])el(podium,'torus',{radius:r,'radius-tubular':.018,rotation:'90 0 0',position:'0 .1 0',material:'shader:flat;color:#ffa264'});
  lander=obj(world,selected,'0 0 0',1);
  if(step===3)signal=el(world,'torus',{position:'0 1 0',rotation:'90 0 0',radius:.28,'radius-tubular':.025,material:'shader:flat;color:#72f3e4'});
 }else obj(world,selected,'0 0 0',selected==='satellite'?1:1.38);
 if(mission||page==='models'||geometry||orbit||viewer){
  const zone=el(world,'sphere',{radius:1.33,class:'focusable',material:'transparent:true;opacity:0;depthWrite:false;shader:flat'});
  zone.addEventListener('click',()=>{
   if(!inVR)return;
   if(viewer)spin=!spin;else if(mission)advance();else if(page==='models')pick(fleet[(fleet.indexOf(selected)+1)%3]);
   else if(geometry){spread=spread===1.48?.73:1.48;ui()}else{speed=speed?0:1;ui()}
  })
 }
}
function fallback(msg){
 ready=false;stage.classList.remove('ready');stage.hidden=true;flat.hidden=false;
 $('badge').textContent='Просмотр без WebGL';$('vr').hidden=true;
 $('help').textContent=msg+' · '+(gallery?'Выбирай работы в ленте.':'Доступен просмотр ракурсов без VR.');
}
function live(){
 if(stage.hidden)return;
 ready=true;flat.hidden=true;stage.classList.add('ready');$('badge').textContent='A-Frame · 3D';
 if(navigator.xr)navigator.xr.isSessionSupported('immersive-vr').then(ok=>{$('vr').hidden=!ok}).catch(()=>{});
}
function startVR(){
 if(!window.AFRAME||stage.hidden)return;
 try{
 scene=document.createElement('a-scene');
 for(const [k,v] of Object.entries({embedded:'',renderer:'antialias:true; colorManagement:true; alpha:true', 'xr-mode-ui':'enabled:false','vr-mode-ui':'enabled:false','loading-screen':'enabled:false',cursor:'rayOrigin:mouse;fuse:false',raycaster:'objects:.focusable'}))scene.setAttribute(k,v);
 scene.innerHTML='<a-sky src="assets/stars.png" radius="65"></a-sky><a-entity light="type:ambient;intensity:1.45"></a-entity><a-entity light="type:directional;intensity:2.2" position="-3 5 4"></a-entity><a-entity light="type:directional;intensity:1.6;color:#9ebfff" position="2 1 -3"></a-entity><a-entity camera="fov:48;near:0.03;far:150" position="0 1.6 0" look-controls="enabled:false"></a-entity>';
 for(const hand of ['left','right'])el(scene,'entity',{'laser-controls':'hand:'+hand,raycaster:'objects:.focusable;far:20'});
 scene.addEventListener('loaded',()=>{populate();live()},{once:true});
 scene.addEventListener('enter-vr',()=>{inVR=true;scene.querySelector('[camera]').setAttribute('look-controls','enabled',true)});
 scene.addEventListener('exit-vr',()=>{inVR=false;scene.querySelector('[camera]').setAttribute('look-controls','enabled',false)});
 $('vr').onclick=()=>scene.enterVR();
 stage.appendChild(scene)
 }catch(e){fallback('Ошибка запуска A-Frame')}
}
function init(){
 if(!document.createElement('canvas').getContext('webgl2'))return fallback('WebGL 2 недоступен');
 const script=document.createElement('script');script.onload=startVR;script.onerror=()=>fallback('Не удалось загрузить A-Frame');
 script.src='https://aframe.io/releases/1.7.1/aframe.min.js';document.head.appendChild(script);
 setTimeout(()=>{if(!ready&&!stage.hidden)fallback('Истекло время загрузки 3D')},18000)
}
const pts=new Map();
let moved=false,origin=0;
function cycle(dir){pick(works[(works.indexOf(selected)+dir+works.length)%works.length])}
function gap(){const [a,b]=pts.values();return Math.hypot(a.x-b.x,a.y-b.y)}
view.addEventListener('pointerdown',e=>{
 if(e.target.closest('button'))return;
 moved=false;origin=e.clientX;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(!gallery)view.setPointerCapture(e.pointerId)
});
view.addEventListener('pointermove',e=>{
 const a=pts.get(e.pointerId);if(!a)return;
 const d=pts.size===2?gap():0;
 pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(Math.abs(e.clientX-origin)>6)moved=true;
 if(gallery)return;
 if(d>5)scale(gap()/d);else if(pts.size===1){rot+=(e.clientX-a.x)*.012;tilt=clamp(tilt+(e.clientY-a.y)*.009,-1.3,1.3)}
});
for(const what of ['pointerup','pointercancel'])window.addEventListener(what,e=>{
 if(!pts.has(e.pointerId))return;pts.delete(e.pointerId);
 if(gallery&&what==='pointerup'&&Math.abs(e.clientX-origin)>40)cycle(e.clientX<origin?1:-1)
});
view.addEventListener('wheel',e=>{if(!gallery){e.preventDefault();scale(Math.exp(-e.deltaY*.0012))}},{passive:false});
view.ondblclick=()=>{if(page==='models')location.href=href(selected)};
window.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){const d=e.key==='ArrowRight'?1:-1;if(gallery)cycle(d);else rot+=d*Math.PI/8}});
window.addEventListener('resize',()=>{if(gallery&&ready)populate()});
function render(ms){
 const dt=Math.min(.09,(ms-prev)/1000);prev=ms;elapsed+=dt;phase+=dt*speed*.93;if(spin)rot+=dt*.68;
 const ratio=view.clientWidth/view.clientHeight;
 const travel=launching?Math.max(0,(ms-departure)/1600):0;
 if(launching&&travel>=1){launching=false;nextStep()}
 const rise=launching?travel*travel*4:0;
 if(ready&&world){
  const o=world.object3D;
  o.position.set(0,1.6,inVR?-4.1:gallery?-4.6:-4.65);
  const fit=inVR?1:gallery?Math.min(1.15,ratio*1.6):Math.min(1,ratio*.99);
  o.scale.setScalar(zoom*fit);
  o.rotation.set(gallery?0:tilt+((geometry||mission) ? .18 : 0),gallery?0:rot,0);
  for(const [el,x,y,z] of geom)el.object3D.position.set(x*spread,y*spread,z*spread);
  if(globe){globe.object3D.rotation.y=phase*.28;orbiter.object3D.position.set(1.66*Math.cos(phase),.62*Math.sin(phase),1.5*Math.sin(phase));orbiter.object3D.rotation.set(.15,Math.sin(phase)*.7,.32*Math.sin(phase))}
  if(lander)lander.object3D.position.y=step===0 ? .08+rise+.026*Math.sin(ms*.003) : step===2 ? .22+Math.sin(ms*.0018)*.09 : -.16+Math.max(0,.35-elapsed*.42);
  if(signal)signal.object3D.scale.setScalar(1+elapsed%2);
 }else{
  const sheet=flat.querySelector('.sprite'),moon=flat.querySelector('.moon'),planetImg=flat.querySelector('.planet');
  const i=((Math.round((rot+.49)*16/Math.PI)%32)+32)%32;
  if(sheet){
   const f=Math.min(view.clientHeight*.86,view.clientWidth*(gallery ? .55 : .91));
   sheet.style.width=sheet.style.height=f+'px';
   sheet.style.backgroundPosition=(i%8)*100/7+'% '+Math.floor(i/8)*100/3+'%';
   sheet.style.transform='translateY('+(mission&&step===2?-12+8*Math.sin(ms*.002):-rise*view.clientHeight*.35)+'px) scale('+zoom*(geometry?(.63+.37*spread):1)*(mission&&step===3 ? .85 : 1)+')';
  }
  if(planetImg&&gallery)planetImg.style.width='54%';
  if(planetImg)planetImg.style.transform='scale('+zoom+') rotate('+((rot+.49)*.3)+'rad)';
  if(moon){
   const x=Math.min(view.clientWidth*.34,view.clientHeight*.61);
   moon.style.transform='translate('+x*Math.cos(phase)*zoom+'px,'+(-x*.35*Math.cos(phase)+x*.23*Math.sin(phase))*zoom+'px) scale('+zoom*(.8+.24*Math.sin(phase))+')';
   moon.style.zIndex=Math.sin(phase)>0?2:0;planetImg.style.zIndex=1
  }
 }
 requestAnimationFrame(render)
}
build();init();requestAnimationFrame(render);
