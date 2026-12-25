'use strict';
const canvas=document.querySelector('canvas'),out=document.querySelector('output'),mode=document.querySelector('#mode'),action=document.querySelector('#action'),page=Number(document.body.dataset.page);
async function start(){
 const B=BABYLON,V=B.Vector3,C=B.Color3,M=B.MeshBuilder,engine=new B.Engine(canvas,true),scene=new B.Scene(engine);
 const colors=['#6545ee','#ff6039','#19bda5','#ffbd27','#ed5091'], white='#fcfaff',ink='#242140';
 scene.clearColor=B.Color4.FromHexString('#e7e4faff');
 const piano=page===3,center=new V(0,piano?.88:1,2),cam=new B.ArcRotateCamera('Вид',0,1,5,center,scene);
 cam.attachControl(canvas,true);cam.panningSensibility=0;cam.upperBetaLimit=1.48;cam.lowerBetaLimit=.06;cam.wheelDeltaPercentage=.025;cam.pinchDeltaPercentage=.004;
 function frame(){
  cam.alpha=-Math.PI/2+(piano?0:.38);cam.beta=piano?.64:1.16;
  const aspect=canvas.clientWidth/canvas.clientHeight;
  cam.radius=Math.max(piano?3.5:5.1,(piano?3.6:4.7)/aspect);
  cam.lowerRadiusLimit=1.6;cam.upperRadiusLimit=cam.radius*2.5;
 }
 frame();window.addEventListener('resize',()=>{engine.resize();frame()});
 const hemi=new B.HemisphericLight('Свет',new V(.2,1,-.4),scene);hemi.intensity=.61;hemi.groundColor=new C(.58,.52,.76);
 const light=new B.DirectionalLight('Солнце',new V(.45,-1,.42),scene);light.position=new V(-3,7,-1);light.intensity=.48;
 const shadows=new B.ShadowGenerator(1024,light);shadows.useBlurExponentialShadowMap=true;shadows.blurKernel=24;shadows.useKernelBlur=true;shadows.setDarkness(.38);
 function mesh(kind,options,x,y,z,color,cast=true){
  const m=M['Create'+kind](kind,options,scene);m.position.set(x,y,z);
  m.material=new B.StandardMaterial(kind,scene);m.material.diffuseColor=C.FromHexString(color);m.material.specularColor=new C(.14,.14,.18);
  if(cast)shadows.addShadowCaster(m);m.isPickable=false;return m
 }
 const ground=mesh('Ground',{width:500,height:500},0,0,2,'#dcd7f5',false);ground.receiveShadows=true;ground.isPickable=true;
 const cyl=(d,h,x,y,z,c)=>mesh('Cylinder',{diameter:d,height:h,tessellation:96},x,y,z,c);
 const ring=(d,t,x,y,z,c)=>mesh('Torus',{diameter:d,thickness:t,tessellation:96},x,y,z,c,false);
 const box=(w,h,d,x,y,z,c)=>mesh('Box',{width:w,height:h,depth:d},x,y,z,c);
 const ball=(d,x,y,z,c)=>mesh('Sphere',{diameter:d,segments:32},x,y,z,c);
 if(!piano){
  cyl(3.21,.17,0,.09,2,colors[0]);cyl(3.31,.16,0,.24,2,white).receiveShadows=true;
  ring(3.08,.012,0,.321,2,'#ac9ae0');
 }
 for(const d of [4,4.14,6,9,13])ring(d,.012,0,.006,2,white);
 const on=(m,fn,trigger=B.ActionManager.OnPickTrigger)=>{
  m.isPickable=true;m.actionManager??=new B.ActionManager(scene);
  m.actionManager.registerAction(new B.ExecuteCodeAction(trigger,fn))
 };
 let reset=()=>{};out.value='';
 if(page===0||page===2){
  const cube=box(1,1,1,0,1.15,2,colors[0]);let spinning=true,count=0,index=0;
  cube.rotation.set(.19,.28,.08);
  // Контрастные метки на каждой грани
  for(let i=0;i<6;i++){
   const axis=Math.floor(i/2),sign=i%2?1:-1;
   const dot=ball(.36,0,0,0,white);dot.parent=cube;dot.scaling[['x','y','z'][axis]]=.09;dot.position[['x','y','z'][axis]]=sign*.5;
  }
  scene.onBeforeRenderObservable.add(()=>{if(spinning)cube.rotation.y+=Math.min(.04,engine.getDeltaTime()/1000)*.62});
  const paint=()=>{index=(index+1+Math.floor(Math.random()*4))%5;cube.material.diffuseColor=C.FromHexString(colors[index])};
  function toggle(){spinning=!spinning;action.textContent=spinning?'Остановить':'Вращать'}
  if(page===0){action.onclick=toggle;on(cube,toggle)}
  else{
   action.onclick=paint;
   on(cube,()=>{
    paint();count++;out.value='Попаданий · '+count;
    cube.position.set((count%2?1:-1)*(.46+Math.random()*.38),1.08+Math.random()*.42,2+Math.random()*.48-.24);
   })
  }
  reset=()=>{index=count=0;cube.material.diffuseColor=C.FromHexString(colors[0]);cube.position.set(0,1.15,2);cube.rotation.set(.19,.28,.08);out.value='';if(!spinning)toggle()};
 }
 if(page===1){
  const pieces=[box(.78,.78,.78,-.75,.71,1.72,colors[0]),ball(.84,.55,.74,1.42,colors[1]),cyl(.68,1.27,.45,.955,2.52,white),ring(.82,.18,-.63,1.68,2.22,colors[3])];
  pieces[3].rotation.x=1.38;
  const origins=pieces.map(m=>m.position.clone());let wide=false;
  pieces.forEach((m,i)=>on(m,()=>{out.value=['Куб','Сфера','Цилиндр','Тор'][i];pieces.forEach(p=>p.material.emissiveColor=p===m?new C(.19,.14,.09):C.Black())}));
  function spread(val){wide=val;action.textContent=wide?'Собрать':'Раздвинуть';pieces.forEach((m,i)=>{const v=origins[i],s=wide?1.5:1;m.position.set(v.x*s,v.y,2+(v.z-2)*s)})}
  action.onclick=()=>spread(!wide);reset=()=>{spread(false);out.value='';pieces.forEach(p=>p.material.emissiveColor=C.Black())};
 }
 if(piano){
  let audio,muted=false,whites=0;const keys=[],timers=[],voices=new Set();
  const names=['До','До♯','Ре','Ре♯','Ми','Фа','Фа♯','Соль','Соль♯','Ля','Ля♯','Си'];
  box(2.59,.18,1.04,0,.76,2,ink);box(2.59,.18,.24,0,.92,2.4,ink);box(2.45,.02,.025,0,1.012,2.32,colors[1]);
  for(const x of [-1.12,1.12])box(.13,.7,.84,x,.35,2,ink);
  for(let i=0;i<25;i++){
   const black=[1,3,6,8,10].includes(i%12),x=(whites-(black?7.5:7))*.16;
   if(!black)whites++;
   const key=box(black?.094:.155,black?.104:.09,black?.43:.79,x,black?.98:.89,black?2.06:1.88,black?ink:white);
   keys.push({key,y:key.position.y,color:key.material.diffuseColor.clone()});
   on(key,()=>play(i),B.ActionManager.OnPickDownTrigger)
  }
  function play(i){
   const {key,y,color}=keys[i];out.value=names[i%12]+' · '+(3+Math.floor(i/12));
   key.position.y=y-.027;key.material.diffuseColor=C.FromHexString('#fe7954');
   clearTimeout(timers[i]);timers[i]=setTimeout(()=>{if(key.isDisposed())return;key.position.y=y;key.material.diffuseColor=color},220);
   if(muted)return;
   audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume();
   const t=audio.currentTime,f=440*2**((48+i-69)/12);
   for(const [k,g] of [[1,.14],[2,.043],[3,.018],[4,.01]]){
    const osc=audio.createOscillator(),gain=audio.createGain();osc.frequency.value=f*k;
    gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(g,t+.007);gain.gain.exponentialRampToValueAtTime(.00001,t+2.6/Math.sqrt(k));
    osc.connect(gain).connect(audio.destination);voices.add(osc);osc.onended=()=>voices.delete(osc);osc.start(t);osc.stop(t+2.7)
   }
  }
  window.addEventListener('keydown',e=>{if(e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;const i='AWSEDFTGYHUJKOLP'.split('').findIndex(k=>e.code==='Key'+k);if(i>=0)play(i)});
  const silence=()=>voices.forEach(v=>v.stop());
  action.onclick=()=>{muted=!muted;if(muted)silence();action.textContent=muted?'Звук выключен':'Звук включён'};
  reset=()=>{out.value='';silence();if(muted)action.click()};
 }
 document.querySelector('#reset').onclick=()=>{frame();reset()};
 engine.runRenderLoop(()=>scene.render());
 mode.textContent='Babylon.js · 3D';
 try{
  if(await navigator.xr?.isSessionSupported('immersive-vr')){
   const xr=await scene.createDefaultXRExperienceAsync({floorMeshes:[ground],uiOptions:{sessionMode:'immersive-vr'},disableNearInteraction:false});
   if(xr.pointerSelection)xr.pointerSelection.displayLaserPointer=true;
   mode.textContent='Babylon.js · WebXR';
  }
 }catch(e){console.warn(e)}
}
start().catch(e=>{console.error(e);out.value='Для сцены нужен браузер с WebGL'})
