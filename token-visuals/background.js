import {getContour} from './contour.js';
import OBR,{buildImage,buildPath,isImage} from '@owlbear-rodeo/sdk';
const shadows=new Map();
const image={url:new URL('./contact.svg',import.meta.url).href,mime:'image/svg+xml',width:160,height:56};
const selectedImage={...image,url:new URL('./selected.svg',import.meta.url).href};
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let selected=new Set();
let running=false,again=false,epoch=0,timer;
async function sync(){
 if(running){again=true;return;}running=true;
 try{do{again=false;const generation=epoch;if(!await OBR.scene.isReady())return;
 const [all,dpi]=await Promise.all([OBR.scene.items.getItems(),OBR.scene.grid.getDpi()]);
 if(generation!==epoch)return;
 const tokens=all.filter(i=>isImage(i)&&i.visible&&i.layer==='CHARACTER');
 for(const [id,s] of shadows)if(!tokens.some(t=>t.id===id)){await OBR.scene.local.deleteItems([s.id,...(s.outlines??[])]);shadows.delete(id);}
 for(const t of tokens){
 const ratio=dpi/t.grid.dpi,w=t.image.width*ratio*Math.abs(t.scale.x);
 const dx=(t.image.width*.52-t.grid.offset.x)*ratio*t.scale.x,dy=(t.image.height*.95-t.grid.offset.y)*ratio*t.scale.y,angle=t.rotation*Math.PI/180;
 const position={x:t.position.x+dx*Math.cos(angle)-dy*Math.sin(angle),y:t.position.y+dx*Math.sin(angle)+dy*Math.cos(angle)};
 let s=shadows.get(t.id);const posKey=JSON.stringify(t.position);
 const now=performance.now();
 if(s&&s.posKey!==posKey){
  const vx=t.position.x-s.lastX,vy=t.position.y-s.lastY;
  const distance=Math.hypot(vx,vy);
  // Keep a small contact offset during ordinary moves; skip teleports.
  const lag=distance>dpi*3?0:Math.min(w*.065,distance*.35);
  s.lagX=distance?lag*vx/distance:0;
  s.lagY=distance?lag*vy/distance:0;
  s.start=now;
 }
 const fade=reduced.matches?0:Math.max(0,1-(now-(s?.start??-10000))/240);
 const lift=fade*fade;
 position.x-=(s?.lagX??0)*lift;
 position.y-=(s?.lagY??0)*lift;
 const highlighted=selected.has(t.id);
 const texture=highlighted?selectedImage:image;
 const scale={x:w/160*(.85+.12*lift),y:w/160*(.65+.12*lift)};
 const signature=JSON.stringify([position,scale,t.rotation,highlighted]);
 if(s){if(s.signature!==signature)await OBR.scene.local.updateItems([s.id],ds=>{for(const d of ds){Object.assign(d,{position,scale,rotation:t.rotation});if(s.highlighted!==highlighted)d.image=texture;}});}
 else{const shadow=buildImage(texture,{dpi,offset:{x:80,y:28}}).name('Sombra do token').layer('DRAWING').attachedTo(t.id).disableAttachmentBehavior(['COPY','SCALE']).locked(true).disableHit(true).position(position).scale(scale).rotation(t.rotation).build();await OBR.scene.local.addItems([shadow]);s={id:shadow.id,start:-10000};shadows.set(t.id,s);}
 const contour=getContour(t.image.url,sync);
 const shapeKey=JSON.stringify([t.image,t.grid,dpi,t.scale,Boolean(contour)]);
 if(s.shapeKey!==shapeKey){
  if(s.outlines?.length)await OBR.scene.local.deleteItems(s.outlines);
  s.outlines=[];
  if(contour){
   const outlines=contour.bands.flatMap((band,index)=>{
    if(!band.length)return [];
    const commands=band.map(([op,x,y])=>op===5?[5]:[op,
      (x*t.image.width/contour.w-t.grid.offset.x)*ratio*t.scale.x,
      (y*t.image.height/contour.h-t.grid.offset.y+t.image.height*.008)*ratio*t.scale.y]);
    return [buildPath().commands(commands).fillColor('#100e13').fillOpacity(index?.13:.38)
      .strokeWidth(0).strokeOpacity(0).layer('DRAWING').name('Contorno do token')
      .position(t.position).rotation(t.rotation).attachedTo(t.id)
      .disableAttachmentBehavior(['COPY','SCALE']).locked(true).disableHit(true).build()];
   });
   if(outlines.length)await OBR.scene.local.addItems(outlines);
   s.outlines=outlines.map(item=>item.id);
  }
  s.shapeKey=shapeKey;
 }
 Object.assign(s,{signature,posKey,highlighted,lastX:t.position.x,lastY:t.position.y});if(lift>0){clearTimeout(timer);timer=setTimeout(sync,35);}
 }
 }while(again);}catch(e){console.warn('DARK · Sombras',e);}finally{running=false;if(again)queueMicrotask(sync);}
}
OBR.onReady(async()=>{selected=new Set(await OBR.player.getSelection()??[]);OBR.player.onChange(p=>{selected=new Set(p.selection??[]);sync();});reduced.addEventListener('change',sync);OBR.scene.items.onChange(sync);OBR.scene.onReadyChange(ready=>{epoch++;shadows.clear();clearTimeout(timer);if(ready)sync();});sync();});
