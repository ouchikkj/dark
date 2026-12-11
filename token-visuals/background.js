import {installTweaks} from './tweaks.js';
import {getContour} from './contour.js';
import OBR,{buildPath,isImage} from '@owlbear-rodeo/sdk';
const shadows=new Map();
const contact = [[0,-76,0],[4,-76,-23,0,-23,.7071],[4,76,-23,76,0,.7071],
 [4,76,23,0,23,.7071],[4,-76,23,-76,0,.7071],[5]];
let needsCleanup=true;
let running=false,again=false,epoch=0;
async function sync(){
 if(running){again=true;return;}running=true;
 try{do{again=false;const generation=epoch;if(!await OBR.scene.isReady())return;
 const [all,dpi]=await Promise.all([OBR.scene.items.getItems(),OBR.scene.grid.getDpi()]);
 if(generation!==epoch)return;
 if(needsCleanup){
  const local=await OBR.scene.local.getItems();
  const obsolete=local.filter(i=>i.attachedTo && i.layer==='DRAWING' && i.locked && i.disableHit &&
    (i.name==='Sombra do token' || i.name==='Contorno do token'));
  if(obsolete.length)await OBR.scene.local.deleteItems(obsolete.map(i=>i.id));
  needsCleanup=false;
 }
 const tokens=all.filter(i=>isImage(i)&&i.visible&&i.layer==='CHARACTER');
 for(const [id,s] of shadows)if(!tokens.some(t=>t.id===id)){await OBR.scene.local.deleteItems([s.id,...(s.outlines??[])]);shadows.delete(id);}
 for(const t of tokens){
 const ratio=dpi/t.grid.dpi,w=t.image.width*ratio*Math.abs(t.scale.x);
 const dx=(t.image.width*.52-t.grid.offset.x)*ratio*t.scale.x,dy=(t.image.height*.95-t.grid.offset.y)*ratio*t.scale.y,angle=t.rotation*Math.PI/180;
 const position={x:t.position.x+dx*Math.cos(angle)-dy*Math.sin(angle),y:t.position.y+dx*Math.sin(angle)+dy*Math.cos(angle)};
 let s=shadows.get(t.id);
 const contour=getContour(t.image.url,sync);
 const contactOpacity=contour?.bands.length ? 0 : .085;

 const scale={x:w/160*.85,y:w/160*.65};
 const signature=JSON.stringify([position,scale,t.rotation,contactOpacity]);
 if(s){if(s.signature!==signature)await OBR.scene.local.updateItems([s.id],ds=>{for(const d of ds){Object.assign(d,{position,scale,rotation:t.rotation});d.style.fillOpacity=contactOpacity;}});}
 else{const shadow=buildPath().commands(contact).fillColor('#0b0910').fillOpacity(contactOpacity).strokeOpacity(0).strokeWidth(1.3).name('Sombra do token').layer('DRAWING').attachedTo(t.id).disableAttachmentBehavior(['COPY','SCALE']).locked(true).disableHit(true).position(position).scale(scale).rotation(t.rotation).build();await OBR.scene.local.addItems([shadow]);s={id:shadow.id};shadows.set(t.id,s);}
 const shapeKey=JSON.stringify([t.image,t.grid,dpi,t.scale,Boolean(contour)]);
 if(s.shapeKey!==shapeKey){
  if(s.outlines?.length)await OBR.scene.local.deleteItems(s.outlines);
  s.outlines=[];
  if(contour?.bands.length){
   const makeShadow=(band,opacity)=>{
    const commands=band.map(([op,x,y])=>op===5?[5]:[op,
      (x*t.image.width/contour.w-t.grid.offset.x)*ratio*t.scale.x,
      (y*t.image.height/contour.h-t.grid.offset.y)*ratio*t.scale.y]);
    return buildPath().commands(commands).fillRule('evenodd').fillColor('#161417').fillOpacity(opacity)
      .strokeWidth(0).strokeOpacity(0).layer('DRAWING').name('Contorno do token')
      .position(t.position).rotation(t.rotation).attachedTo(t.id)
      .disableAttachmentBehavior(['COPY','SCALE']).locked(true).disableHit(true).build();
   };
   const outlines=[
    ...contour.bands.map(band=>makeShadow(band,.041)),
    ...contour.back.map(band=>makeShadow(band,.014))
   ];
   if(outlines.length)await OBR.scene.local.addItems(outlines);
   s.outlines=outlines.map(item=>item.id);
  }
  s.shapeKey=shapeKey;
 }
 s.signature=signature;
 }
 }while(again);}catch(e){console.warn('DARK · Sombras',e);}finally{running=false;if(again)queueMicrotask(sync);}
}
OBR.onReady(()=>{
 installTweaks(shadows);
 OBR.scene.items.onChange(sync);
 OBR.scene.onReadyChange(ready=>{
  epoch++;
  needsCleanup=true;
  shadows.clear();
  if(ready)sync();
 });
 sync();
});
