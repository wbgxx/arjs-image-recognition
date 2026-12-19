importScripts('engine.js');
let ar,found,blank;
async function setup({nft,paths}){
 ar=await Controller.initWithDimensions(640,480,new URL('camera_para.dat',location.href).href);
 // Сбрасываем историю квадратного маркера перед новым кадром.
 if(!nft)blank={width:640,height:480,data:new Uint8ClampedArray(640*480*4).fill(255)};
 const ids=[];
 for(const path of paths){
  const url=new URL(path,location.href).href;
  const id=nft?await ar.loadNFTMarker(url):await ar.loadMarker(url);
  if(id<0)throw Error(path);
  ids.push(id);
  if(nft)ar.trackNFTMarkerId(id);else ar.trackPatternMarkerId(id,1);
 }
 ar.addEventListener(nft?'getNFTMarker':'getMarker',({data:d})=>{
  const id=ids.indexOf(nft?d.index:d.marker.idPatt);
  const confidence=nft?1:d.marker.cfPatt;
  if(id>=0 && confidence>.58 && (!found||confidence>found.confidence))
   found={id,confidence,m:Array.from(d.matrix)};
 });
 postMessage({ready:true,projection:Array.from(ar.getCameraMatrix()),ids});
}
onmessage=({data})=>{
 if(data.paths){setup(data).catch(e=>postMessage({error:String(e)}));return}
 if(blank)for(let k=0;k<4;k++)ar.process(blank);
 found=null;ar.process(data);postMessage({found});
};
