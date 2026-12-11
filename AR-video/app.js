'use strict';
const $=s=>document.querySelector(s);
const camera=$('#camera'), canvas=$('canvas'), stage=$('#stage'), state=$('#state');
const ctx=canvas.getContext('2d',{willReadFrequently:true});
let nextScan=0,worker,timer,ready=false,busy=false,active=false,stopped=false,projection,pose,last=-Infinity;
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
const ratio=9/16,media=document.createElement('canvas'),film=document.createElement('video');
const layer=media.getContext('2d'),retry=$('#retry');
let changed=0,previous=-1,lastFrame=-1,attempt=0;
function prepare(){
  media.id='media';media.width=960;media.height=540;
  Object.assign(media.style,{width:'600px',height:'337.5px',display:'none'});
  stage.append(media);
  film.muted=true;film.defaultMuted=true;film.playsInline=true;film.loop=true;
  film.preload='auto';
  film.setAttribute('playsinline','');
  film.setAttribute('webkit-playsinline','');
  film.onerror=()=>{if(active)manual('Ошибка чтения видео')};
}
function manual(message){
  retry.hidden=false;state.textContent=message;
}
function show(){
  const id=++attempt;
  if(!film.hasAttribute('src')||film.error){
    film.src='media.mp4?v=2';
    film.load();
  }
  retry.hidden=true;
  state.textContent='Маркер распознан · Загрузка видео…';
  changed=performance.now();previous=film.currentTime;lastFrame=-1;
  film.play().catch(()=>{
    if(active&&attempt===id)manual('Нажмите «Воспроизвести»');
  });
}
function renderVideo(){
  const now=performance.now(),t=film.currentTime;
  if(film.readyState>=2 && !film.seeking && t!==lastFrame){
    layer.drawImage(film,0,0,960,540);
    media.style.display='block';lastFrame=t;
    if(t!==previous){
      previous=t;changed=now;retry.hidden=true;
      const label='Видео · '+t.toFixed(1)+' / 10 с';
      if(state.textContent!==label)state.textContent=label;
    }
  }
  if(now-changed>1800&&retry.hidden)manual('Нажмите «Воспроизвести»');
}
retry.onclick=()=>{
  if(!active)return;
  film.pause();
  if(film.readyState<2||film.error)film.load();
  show();
};
function hide(){
  attempt++;film.pause();media.style.display='none';retry.hidden=true;
}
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
      if(ready&&!busy&&performance.now()>=nextScan){
        nextScan=performance.now()+85;
        busy=true;
        const imagedata=ctx.getImageData(0,0,640,480);
        worker.postMessage({type:'process',imagedata},[imagedata.data.buffer]);
      }
      if(active)renderVideo();
      if(active&&performance.now()-last>1600){
        active=false;hide();state.textContent='Поиск маркера…';
      }
      requestAnimationFrame(draw);
    }
    draw();
  }catch(e){console.error(e);fail('Не удалось запустить проект. Проверьте доступ к камере или выберите проверку без камеры.')}
}
$('#start').onclick=()=>start(false);
$('#demo').onclick=()=>start(true);
