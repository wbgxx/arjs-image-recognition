const $ = s => document.querySelector(s);
const video = $('video'), frame = $('#frame'), statusBox = $('#status');
function fail(message) {
  video.srcObject?.getTracks().forEach(t => t.stop());
  $('section').hidden = true;
  $('main').hidden = false;
  $('#error').textContent = message;
  document.querySelectorAll('main button').forEach(b => b.onclick = () => location.reload());
  $('main button').textContent = 'Перезагрузить страницу';
  $('main button:last-of-type').hidden = true;
}
async function start(demo) {
  if (!/^https?:$/.test(location.protocol)) {
    $('#error').textContent = 'Откройте index.html через Live Server в VS Code.';
    return;
  }
  $('main').hidden = true;
  $('section').hidden = false;
  try {
    if (demo) await $('img').decode();
    else {
      if (!navigator.mediaDevices) return fail('Для камеры нужен HTTPS или localhost.');
      video.srcObject = await navigator.mediaDevices.getUserMedia({
        video:{facingMode:{ideal:'environment'}},audio:false
      });
      await video.play();
    }
    const model = (await new THREE.GLTFLoader().loadAsync('trex/scene.gltf')).scene;
    track(model,demo);
  } catch(e) {
    console.error(e);
    fail(['NotAllowedError','NotFoundError','NotReadableError'].includes(e.name)
      ? 'Камера недоступна. Проверьте разрешение или выберите проверку без камеры.'
      : 'Ошибка загрузки. Проверьте файлы проекта и поддержку WebGL.');
  }
}
function track(model,demo) {
  const w = frame.width = 640;
  const h = frame.height = 480;
  const ctx = frame.getContext('2d',{willReadFrequently:true});
  const renderer = new THREE.WebGLRenderer({alpha:true,antialias:true});
  renderer.setSize(w,h);
  renderer.outputEncoding = THREE.sRGBEncoding;
  const scene = new THREE.Scene(), camera = new THREE.Camera(), anchor = new THREE.Group();
  scene.add(anchor,new THREE.HemisphereLight(0xffffff,0xaaaacc,1.8));
  const light = new THREE.DirectionalLight(0xffffff,2);
  light.position.set(1,2,3);
  scene.add(light);
  anchor.matrixAutoUpdate=false;
  anchor.visible=false;
  anchor.add(model);
  model.rotation.y = -1.15;
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const scale = 310/Math.max(size.x,size.y,size.z);
  model.scale.setScalar(scale);
  model.position.copy(box.getCenter(new THREE.Vector3())).multiplyScalar(-scale);
  // Центр изображения в миллиметрах при 72 dpi.
  model.position.add(new THREE.Vector3(1243*25.4/144,1657*25.4/144,0));
  const worker = new Worker('lib/nft.worker.js');
  const path = new URL('.',location.href).pathname.slice(1);
  worker.postMessage({type:'init',pw:w,ph:h,param:path+'lib/camera_para.dat',marker:path+'marker/marker01'});
  const timer = setTimeout(()=>fail('Не удалось загрузить маркер. Проверьте папку marker.'),30000);
  worker.onerror = () => {clearTimeout(timer);fail('Не удалось запустить распознавание.')};
  let ready=false,busy=false,lastSeen=-Infinity;
  worker.onmessage = ({data:m}) => {
    if(m.type==='loaded'){
      camera.projectionMatrix.fromArray(JSON.parse(m.proj));
      // Диапазон глубины в миллиметрах для точного отображения модели.
      const near=10, far=20000;
      camera.projectionMatrix.elements[10]=-(far+near)/(far-near);
      camera.projectionMatrix.elements[14]=-2*far*near/(far-near);
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    }
    if(m.type==='endLoading'){clearTimeout(timer);ready=true}
    if(m.type==='found'||m.type==='not found'){
      busy=false;
      if(m.type==='found'){
        anchor.matrix.fromArray(JSON.parse(m.matrix)).premultiply(new THREE.Matrix4().makeScale(1,-1,-1));
        anchor.matrixWorldNeedsUpdate=true;
        lastSeen=performance.now();
      }
    }
  };
  function draw(){
    ctx.fillStyle='#111216';
    ctx.fillRect(0,0,w,h);
    if(demo) ctx.drawImage($('img'),170,40,300,400);
    else {
      const ratio=Math.min(w/video.videoWidth,h/video.videoHeight);
      const vw=video.videoWidth*ratio,vh=video.videoHeight*ratio;
      ctx.drawImage(video,(w-vw)/2,(h-vh)/2,vw,vh);
    }
    if(ready&&!busy){
      busy=true;
      const imagedata=ctx.getImageData(0,0,w,h);
      worker.postMessage({type:'process',imagedata},[imagedata.data.buffer]);
    }
    anchor.visible=performance.now()-lastSeen<250;
    if(anchor.visible){
      renderer.render(scene,camera);
      ctx.drawImage(renderer.domElement,0,0);
    }
    const msg=anchor.visible?'Маркер распознан':ready?'Поиск картинки…':'Загрузка маркера…';
    if(statusBox.textContent!==msg)statusBox.textContent=msg;
    requestAnimationFrame(draw);
  }
  draw();
}
