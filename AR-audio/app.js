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
let audio,clip,source;
function prepare(){
  audio=new (window.AudioContext||window.webkitAudioContext)();
  audio.resume().catch(()=>{});
}
function position(){}
function hide(){
  $('#retry').hidden=true;
  if(source){source.onended=null;source.stop();source=null}
}
async function show(){
  state.textContent='Маркер распознан · Загрузка звука…';
  try{
    if(!clip)clip=fetch('media.mp3').then(r=>r.arrayBuffer()).then(b=>audio.decodeAudioData(b));
    const buffer=await clip;
    if(!active||stopped||source)return;
    if(audio.state!=='running'){
      $('#retry').hidden=false;state.textContent='Нажмите «Воспроизвести»';return;
    }
    $('#retry').hidden=true;
    source=audio.createBufferSource();source.buffer=buffer;source.connect(audio.destination);
    source.onended=()=>{source=null;state.textContent='Звук завершён';$('#retry').hidden=false};
    source.start();state.textContent='Маркер распознан · Звучит аудио';
  }catch(e){clip=null;state.textContent='Ошибка загрузки MP3';$('#retry').hidden=false}
}
$('#retry').onclick=()=>audio.resume().then(show);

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
