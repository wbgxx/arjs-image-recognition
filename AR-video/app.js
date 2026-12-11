'use strict';
const $=s=>document.querySelector(s);
const camera=$('#camera'), canvas=$('canvas'), stage=$('#stage'), state=$('#state');
const ctx=canvas.getContext('2d',{willReadFrequently:true});
let worker,timer,ready=false,busy=false,active=false,stopped=false,projection,pose,last=-Infinity;
function stop(){
  stopped=true;
  clearTimeout(timer);
  worker?.terminate();
  camera.srcObject?.getTracks().forEach(t=>t.stop());
  if(active) hide();
}
function fail(msg){
  stop();
  state.textContent=msg;
}
$('#back').onclick=()=>location.reload();
window.addEventListener('pagehide',stop);
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
const media=document.createElement('video'),ratio=9/16;
media.muted=true;media.playsInline=true;media.loop=true;
function show(){
  if(!media.hasAttribute('src'))media.src='media.mp4';
  media.hidden=false;state.textContent='Маркер распознан';
  media.play().then(()=>{$('#retry').hidden=true}).catch(()=>{if(active)$('#retry').hidden=false});
}
function hide(){media.pause();media.hidden=true;$('#retry').hidden=true}
$('#retry').onclick=show;
// Матрица NFT переводит координаты маркера в координаты камеры.
// Проецируем плоскость на экран с учётом наклона и перспективы.
function position(){
  if(!pose||!projection)return;
  const p=projection,m=pose;
  const W=1243*25.4/72,H=1657*25.4/72;
  const w=W*.92,h=w*ratio,x=(W-w)/2,y=(H+h)/2;
  const sx=stage.clientWidth/2,sy=stage.clientHeight/2;
  function project(a,b,c){
    const X=m[0]*a+m[4]*b+m[12]*c,Y=m[1]*a+m[5]*b+m[13]*c,Z=m[2]*a+m[6]*b+m[14]*c;
    return [sx*(p[0]*X+(1-p[8])*Z),sy*(p[5]*Y+(1+p[9])*Z),0,Z];
  }
  const origin=project(x,y,1);
  if(origin[3]<=0)return;
  const matrix=[...project(w/600,0,0),...project(0,-w/600,0),0,0,1,0,...origin].map(n=>n/origin[3]);
  media.style.transform='matrix3d('+matrix.join(',')+')';
}
function prepare(){
  media.id='media';media.hidden=true;media.width=600;media.height=600*ratio;
  stage.append(media);
  media.onerror=()=>fail('Не удалось загрузить файл.');
}
window.addEventListener('resize',position);

async function start(demo){
  if(!/^https?:$/.test(location.protocol)){
    $('#error').textContent='Откройте проект через GitHub Pages или Live Server.';
    return;
  }
  $('main').hidden=true;
  $('section').hidden=false;
  try{
    prepare();
    if(demo) await $('#target').decode();
    else{
      if(!navigator.mediaDevices)return fail('Для камеры нужен HTTPS или localhost.');
      camera.srcObject=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
      await camera.play();
    }
    const path=new URL('.',location.href).pathname.slice(1);
    worker=new Worker('nft.worker.js');
    worker.onerror=()=>fail('Ошибка запуска AR.js');
    timer=setTimeout(()=>fail('Проверьте файлы маркера и подключение.'),45000);
    worker.onmessage=({data:m})=>{
      if(m.type==='loaded')projection=JSON.parse(m.proj);
      if(m.type==='endLoading'){ready=true;clearTimeout(timer);state.textContent='Поиск маркера…'}
      if(m.type==='found'||m.type==='not found'){
        busy=false;
        if(m.type==='found'){
          pose=JSON.parse(m.matrix);
          last=performance.now();
          if(!active){active=true;show()}
          position();
        }
      }
    };
    worker.postMessage({type:'init',pw:640,ph:480,param:path+'camera_para.dat',marker:path+'marker/marker01'});
    function draw(){
      if(stopped)return;
      ctx.fillStyle='#111216';ctx.fillRect(0,0,640,480);
      if(demo)ctx.drawImage($('#target'),170,40,300,400);
      else{
        const k=Math.min(640/camera.videoWidth,480/camera.videoHeight);
        const w=camera.videoWidth*k,h=camera.videoHeight*k;
        ctx.drawImage(camera,(640-w)/2,(480-h)/2,w,h);
      }
      if(ready&&!busy){
        busy=true;
        const imagedata=ctx.getImageData(0,0,640,480);
        worker.postMessage({type:'process',imagedata},[imagedata.data.buffer]);
      }
      if(active&&performance.now()-last>650){
        active=false;hide();state.textContent='Поиск маркера…';
      }
      requestAnimationFrame(draw);
    }
    draw();
  }catch(e){console.error(e);fail('Не удалось запустить проект. Проверьте доступ к камере или выберите проверку без камеры.')}
}
$('#start').onclick=()=>start(false);
$('#demo').onclick=()=>start(true);
