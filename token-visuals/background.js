import {installPickup,observeMovement} from './pickup.js';
import {getContour} from './contour.js';
import OBR,{buildPath,isImage} from '@owlbear-rodeo/sdk';
const shadows=new Map();
function shadowMotion(id,moving){
 const s=shadows.get(id);
 if(!s)return;
 clearTimeout(s.expiry);
 if(moving)s.expiry=setTimeout(()=>shadowMotion(id,false),6000);
 const target=moving?0:1;
 if((s.target??1)===target)return;
 s.target=target;
 s.from=s.opacity??1;
 s.changed=performance.now();
 if(s.animating)return;
 s.animating=true;
 async function frame(){
  try{
   while(shadows.get(id)===s){
    const t=Math.min(1,(performance.now()-s.changed)/(s.target?200:125));
    s.opacity=s.from+(s.target-s.from)*t*t*(3-2*t);
    const ids=[s.id,...(s.outlines??[])];
    await OBR.scene.local.updateItems(ids,items=>{
     for(const item of items)item.style.fillOpacity=(item.id===s.id?(s.contactOpacity??0):.048)*s.opacity;
    });
    if(t===1 && s.opacity===s.target)break;
    await new Promise(resolve=>setTimeout(resolve,16));
   }
  }finally{s.animating=false;}
 }
 frame().catch(console.warn);
}
const contact = [[0,-76,0],[4,-76,-23,0,-23,.7071],[4,76,-23,76,0,.7071],
 [4,76,23,0,23,.7071],[4,-76,23,-76,0,.7071],[5]];
let needsCleanup=true;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let running=false,again=false,epoch=0,timer;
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
 const contour=getContour(t.image.url,sync);
 const contactOpacity=contour?.bands.length ? 0 : .085;

 const scale={x:w/160*(.85+.12*lift),y:w/160*(.65+.12*lift)};
 const signature=JSON.stringify([position,scale,t.rotation,contactOpacity]);
 if(s){if(s.signature!==signature)await OBR.scene.local.updateItems([s.id],ds=>{for(const d of ds){Object.assign(d,{position,scale,rotation:t.rotation});d.style.fillOpacity=contactOpacity*(s.opacity??1);}});}
 else{const shadow=buildPath().commands(contact).fillColor('#0b0910').fillOpacity(contactOpacity).strokeOpacity(0).strokeWidth(1.3).name('Sombra do token').layer('DRAWING').attachedTo(t.id).disableAttachmentBehavior(['COPY','SCALE']).locked(true).disableHit(true).position(position).scale(scale).rotation(t.rotation).build();await OBR.scene.local.addItems([shadow]);s={id:shadow.id,start:-10000};shadows.set(t.id,s);}
 const shapeKey=JSON.stringify([t.image,t.grid,dpi,t.scale,Boolean(contour)]);
 if(s.shapeKey!==shapeKey){
  if(s.outlines?.length)await OBR.scene.local.deleteItems(s.outlines);
  s.outlines=[];
  if(contour?.bands.length){
   const outlines=contour.bands.filter(band=>band.length).map(band=>{
    const commands=band.map(([op,x,y])=>op===5?[5]:[op,
      (x*t.image.width/contour.w-t.grid.offset.x)*ratio*t.scale.x,
      (y*t.image.height/contour.h-t.grid.offset.y)*ratio*t.scale.y]);
    return buildPath().commands(commands).fillRule('evenodd').fillColor('#161417').fillOpacity(.048*(s.opacity??1))
      .strokeWidth(0).strokeOpacity(0).layer('DRAWING').name('Contorno do token')
      .position(t.position).rotation(t.rotation).attachedTo(t.id)
      .disableAttachmentBehavior(['COPY','SCALE']).locked(true).disableHit(true).build();
   });
   if(outlines.length)await OBR.scene.local.addItems(outlines);
   s.outlines=outlines.map(item=>item.id);
  }
  s.shapeKey=shapeKey;
 }
 Object.assign(s,{signature,posKey,contactOpacity,lastX:t.position.x,lastY:t.position.y});if(lift>0){clearTimeout(timer);timer=setTimeout(sync,35);}
 }
 }while(again);}catch(e){console.warn('DARK · Sombras',e);}finally{running=false;if(again)queueMicrotask(sync);}
}
OBR.onReady(async()=>{installPickup(shadowMotion).catch(console.warn);reduced.addEventListener('change',sync);let previous=new Map();
 OBR.scene.items.onChange(items=>{
   const positions=new Map();
   for(const token of items){
     if(!isImage(token)||token.layer!=='CHARACTER'||!token.visible)continue;
     const old=previous.get(token.id);
     if(old && (old.x!==token.position.x || old.y!==token.position.y))observeMovement(token);
     positions.set(token.id,{...token.position});
   }
   previous=positions;
   sync();
 });
 const initial=await OBR.scene.isReady()?await OBR.scene.items.getItems():[];
 if(!previous.size)previous=new Map(initial.map(item=>[item.id,{...item.position}]));
 OBR.scene.onReadyChange(ready=>{previous.clear();epoch++;needsCleanup=true;shadows.clear();clearTimeout(timer);if(ready)sync();});sync();});
