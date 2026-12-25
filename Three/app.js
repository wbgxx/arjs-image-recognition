import * as T from 'three';
import {OrbitControls} from './OrbitControls.js';
import {GLTFLoader} from './GLTFLoader.js';
import {RoundedBoxGeometry} from './RoundedBoxGeometry.js';
const $=s=>document.querySelector(s),id=document.body.dataset.id,canvas=$('canvas'),pi=Math.PI,V=T.Vector3;
const mint=0x94ffc1,blue=0x6997ff,pink=0xff6297,gold=0xffb837,white=0xf6f7ff;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(39,1,.005,1e6),root=new T.Group();
scene.add(root);
const controls=new OrbitControls(camera,canvas);
controls.enablePan=false;controls.minDistance=2;controls.maxDistance=32;
let renderer,t=.5,run=true,step=0,frame=()=>{},effect=()=>{},distance=7;
function add(o,parent=root,x=0,y=0,z=0){parent.add(o);o.position.set(x,y,z);return o}
function mat(color){return new T.MeshStandardMaterial({color,roughness:.32,metalness:.22})}
function mesh(g,c,...args){return add(new T.Mesh(g,c.isMaterial?c:mat(c)),...args)}
function sphere(r,c,...args){return mesh(new T.SphereGeometry(r,40,28),c,...args)}
function torus(r,w,c,...args){return mesh(new T.TorusGeometry(r,w,12,100),c,...args)}
function flat(color){return new T.MeshBasicMaterial({color})}
function tone(c){document.body.style.setProperty('--tone',c)}
function stars(){
 const a=[];for(let i=0;i<1650;i++){const v=new V().randomDirection().multiplyScalar(15+Math.random()*18);a.push(v)}
 add(new T.Points(new T.BufferGeometry().setFromPoints(a),new T.PointsMaterial({color:0xc2dcff,size:.049})),scene)
}
function resize(){
 let w=canvas.clientWidth,h=canvas.clientHeight;camera.aspect=w/h;
 camera.fov=2*Math.atan(Math.tan(.34)/Math.min(1,camera.aspect/1.53))*180/pi;
 camera.updateProjectionMatrix();renderer.setSize(w,h,false)
}
function reset(){camera.position.set(0,0,distance);controls.target.set(0,0,0);controls.update()}
function change(m){m.color.set([mint,pink,gold,blue][step%4])}
async function build(){
 renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,logarithmicDepthBuffer:id==='camera'});
 renderer.setPixelRatio(Math.min(1.6,devicePixelRatio));
 scene.add(new T.HemisphereLight(0xfffaff,0x9395ce,1.66));
 add(new T.DirectionalLight(0xfff4e3,2.4),scene,-3,6,5);
 add(new T.DirectionalLight(0xbde9ff,3.8),scene,3,4,-4);
 if(id==='cube'){
  tone('#193f40');
  root.scale.setScalar(.85);
  const box=mesh(new RoundedBoxGeometry(2.42,2.42,2.42,5,.11),mint);
  const edges=new T.EdgesGeometry(new T.BoxGeometry(2.76,2.76,2.76));
  root.add(new T.LineSegments(edges,new T.LineBasicMaterial({color:mint})));
  for(let x of [-1,1])for(let y of [-1,1])for(let z of [-1,1])sphere(.052,flat(white),root,x*1.38,y*1.38,z*1.38);
  frame=t=>root.rotation.set(.41+t*.14,.55+t*.33,.08);
  effect=()=>change(box.material)
 }
 if(id==='lines'){
  tone('#202654');
  const curves=[mint,pink].map((c,i)=>{
   const arr=Array.from({length:220},()=>new V());
   const line=add(new T.Line(new T.BufferGeometry().setFromPoints(arr),new T.LineBasicMaterial({color:c})));
   const dots=arr.filter((_,k)=>k%9===0).map(()=>sphere(.054,flat(c)));
   return {line,arr,dots,i}
  });
  frame=t=>curves.forEach(({line,arr,dots,i})=>{
   arr.forEach((v,k)=>{let u=k/219,a=u*(2+step%3)*pi*2+t+i*pi;
    v.set(6.6*u-3.3,1.14*Math.sin(a)+.39*Math.sin(6*u),Math.cos(a));if(k%9===0)dots[k/9].position.copy(v)});
   line.geometry.setFromPoints(arr);line.frustumCulled=false
  })
 }
 if(id==='text'||id==='logo'){
  tone(id==='text'?'#392764':'#123f45');
  const front=mat(id==='text'?0xffa4c7:mint),side=mat(id==='text'?0x9b52e8:0x0d979b);
  function extrude(points,x){
   let s=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
   let g=new T.ExtrudeGeometry(s,{depth:.38,bevelThickness:.045,bevelSize:.038,bevelSegments:4});
   add(new T.Mesh(g,[front,side]),root,x,-1,-.19)
  }
  if(id==='text'){
   // М, И, Р. Буквы построены по контурам.
   extrude([[0,0],[0,2],[.4,2],[.91,1.15],[1.42,2],[1.82,2],[1.82,0],[1.4,0],[1.4,1.22],[.91,.43],[.42,1.22],[.42,0]],-2.68);
   extrude([[0,0],[0,2],[.42,2],[.42,.75],[1.17,2],[1.61,2],[1.61,0],[1.19,0],[1.19,1.26],[.44,0]],-.59);
   const p=new T.Shape();p.moveTo(0,0);p.lineTo(.43,0);p.lineTo(.43,.69);p.lineTo(.86,.69);p.bezierCurveTo(1.8,.69,1.8,2,.86,2);p.lineTo(0,2);p.closePath();
   const hole=new T.Path();hole.moveTo(.43,1.08);hole.lineTo(.43,1.61);hole.lineTo(.83,1.61);hole.bezierCurveTo(1.2,1.61,1.2,1.08,.83,1.08);hole.closePath();p.holes.push(hole);
   add(new T.Mesh(new T.ExtrudeGeometry(p,{depth:.38,bevelSize:.038,bevelThickness:.045,bevelSegments:4}),[front,side]),root,1.29,-1,-.19);
   frame=t=>root.rotation.set(.18,.36*Math.sin(t+.5),.09);
  }else{
   extrude([[0,0],[0,2],[.4,2],[1.5,1.08],[2.6,2],[3,2],[3,0],[2.56,0],[2.56,1.38],[1.85,.78],[2.54,.12],[2.54,0],[2.04,0],[1.5,.51],[.96,0],[.46,0],[.46,.12],[1.15,.78],[.44,1.38],[.44,0]],-1.5);
   torus(2.03,.026,front).rotation.x=.12;
   frame=t=>root.rotation.set(-.15,.24+t*.61,.06)
  }
  effect=()=>change(front)
 }
 if(id==='model'||id==='flight'){
  stars();tone('#253758');
  const fly=id==='flight',g=(await new GLTFLoader().loadAsync(fly?'rocket.glb':'rover.glb')).scene;
  const bounds=new T.Box3().setFromObject(g),size=bounds.getSize(new V());
  const s=fly?2.8/size.y:3.55/Math.max(...size.toArray());
  const group=add(new T.Group());group.add(g);g.scale.setScalar(s);g.position.copy(bounds.getCenter(new V())).multiplyScalar(-s);
  if(!fly){
   frame=t=>group.rotation.set(.22,.58+t*.28,0);
   effect=()=>g.traverse(m=>{if(m.isMesh)m.material.wireframe=!!(step%2)})
  }else{
   const flame=mesh(new T.ConeGeometry(.26,.87,32),flat(gold),group,0,-1.73);flame.rotation.z=pi;
   const glow=mesh(new T.ConeGeometry(.16,.66,32),flat(white),group,0,-1.69,.13);glow.rotation.z=pi;
   let mixer=new T.AnimationMixer(group);
   mixer.clipAction(new T.AnimationClip('Полёт',4,[
    new T.VectorKeyframeTrack('.position',[0,1,2,3,4],[-.65,.08,0,0,.49,0,.65,.16,0,0,-.08,0,-.65,.08,0],T.InterpolateSmooth),
    new T.NumberKeyframeTrack('.rotation[z]',[0,2,4],[-.5,-.14,-.5],T.InterpolateSmooth)
   ])).play();
   frame=t=>{mixer.setTime(t*(step%2?2:1));flame.scale.y=1+.22*Math.sin(25*t);group.rotation.y=.4*Math.sin(t)};
   effect=()=>$('#effect').textContent=step%2?'Замедлить':'Ускорить'
  }
 }
 if(id==='pattern'){
  tone('#302053');const pieces=[];
  for(let i=-6;i<=6;i++)for(let j=-3;j<=3;j++){
   let l=(i+j+12)%3;
   let m=torus(.197,.068,[mint,pink,gold][l],root,i*.5,j*.52,0);
   m.layers.set(l);pieces.push(m)
  }
  scene.children.filter(o=>o.isLight).forEach(o=>o.layers.enableAll());
  camera.layers.enableAll();
  effect=()=>{if(step%4)camera.layers.set(step%4-1);else camera.layers.enableAll()};
  frame=t=>pieces.forEach(m=>{m.rotation.y=.96*Math.sin(t+m.position.x+m.position.y);m.rotation.x=.45;m.position.z=.2*Math.cos(t+m.position.x)})
 }
 if(id==='camera'){
  stars();tone('#472846');
  let planet=add(new T.Group());planet.rotation.z=.33;
  const map=document.createElement('canvas');map.width=512;map.height=512;const ctx=map.getContext('2d');
  for(let y=0;y<512;y++){ctx.fillStyle='hsl('+(15+12*Math.sin(y*.08))+',88%,'+(62+10*Math.sin(y*.12)+7*Math.cos(y*.28)+Math.random()*7)+'%)';ctx.fillRect(0,y,512,1)}
  const tex=new T.CanvasTexture(map);tex.colorSpace=T.SRGBColorSpace;sphere(1.23,white,planet).material.map=tex;
  for(let i=0;i<34;i++)if(i<20||i>23)torus(1.57+i*.034,.014,i%4?0xffca8b:white,planet).rotation.x=1.28;
  const moon=sphere(.27,0xd1c9ff);sphere(1010,0x596ab4,root,-4600,2050,-10800);
  frame=t=>{moon.position.set(2.86*Math.cos(t*.55),1.2*Math.sin(t*.55)-1.04,1.25*Math.sin(t*.55));planet.rotation.y=.13*Math.sin(t)};
  effect=()=>{camera.position.fromArray([[0,0,7],[1,1,3.8],[-4,7,6],[0,0,13]][step%4]);controls.update()}
 }
 if(id==='waves'){
  tone('#173b53');
  const g=new T.BufferGeometry(),pts=[],rgb=[];
  for(let x=-42;x<=42;x++)for(let z=-24;z<=24;z++){
   pts.push(x*.08,0,z*.08);rgb.push(...new T.Color(mint).lerp(new T.Color(blue),(z+24)/48).toArray())
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  const dots=add(new T.Points(g,new T.PointsMaterial({vertexColors:true,size:.039})));dots.rotation.x=.52;
  frame=t=>{const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,.6*Math.sin(p.getX(i)*(1.7+step%3)+t)+.32*Math.cos(p.getZ(i)*3+t*1.6));p.needsUpdate=true}
 }
 if(id==='ribbon'){
  tone('#41214f');
  const band=new T.Shape();band.moveTo(-.25,-.07);band.lineTo(.25,-.07);band.lineTo(.25,.07);band.lineTo(-.25,.07);band.closePath();
  const loop=mesh(new T.BufferGeometry(),pink);
  effect=()=>{
   const pts=Array.from({length:140},(_,i)=>{let a=2*pi*i/140,r=1.28+.58*Math.cos((3+step%2*2)*a);return new V(r*Math.cos(2*a),r*Math.sin(2*a),.63*Math.sin((3+step%2*2)*a))});
   loop.geometry.dispose();loop.geometry=new T.ExtrudeGeometry(band,{steps:420,bevelEnabled:false,extrudePath:new T.CatmullRomCurve3(pts,true)})
  };effect();frame=t=>root.rotation.set(.24*Math.sin(t),.4*Math.cos(t),t*.28)
 }
 resize();reset();window.addEventListener('resize',resize);
 $('#pause').onclick=()=>{run=!run;$('#pause').textContent=run?'Ⅱ　Пауза':'▷　Пуск'};
 $('#effect').onclick=()=>{step++;effect()};
 $('#home').onclick=()=>{step=0;t=.5;reset();if(id==='text'||id==='logo'||id==='cube')root.traverse(o=>{if(o.isMesh&&Array.isArray(o.material))o.material[0].color.set(id==='text'?0xffa4c7:mint);else if(o.geometry instanceof RoundedBoxGeometry)o.material.color.set(mint)});else effect();if(!run)$('#pause').click()};
 let clock=new T.Clock();
 function draw(){let dt=clock.getDelta();if(run)t+=Math.min(.045,dt);frame(t);controls.update();renderer.render(scene,camera);requestAnimationFrame(draw)}
 draw();$('output').remove();document.body.dataset.ready='1'
}
build().catch(e=>{console.error(e);$('output').textContent='Ошибка загрузки. Открой страницу через HTTP или HTTPS в браузере с WebGL 2.'})
