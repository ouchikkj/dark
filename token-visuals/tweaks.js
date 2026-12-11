import OBR,{buildImage,isImage} from '@owlbear-rodeo/sdk';

const masks=new Map();
async function alphaAt(image,u,v){
 let pending=masks.get(image.url);
 if(!pending){
  pending=(async()=>{
   const img=new Image();img.crossOrigin='anonymous';img.src=image.url;
   await img.decode();
   const size=Math.min(1,320/Math.max(img.naturalWidth,img.naturalHeight));
   const canvas=document.createElement('canvas');
   canvas.width=Math.max(1,Math.round(img.naturalWidth*size));canvas.height=Math.max(1,Math.round(img.naturalHeight*size));
   const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,canvas.width,canvas.height);
   return ctx.getImageData(0,0,canvas.width,canvas.height);
  })().catch(()=>null);
  if(masks.size>=64)masks.delete(masks.keys().next().value);
  masks.set(image.url,pending);
 }
 const mask=await pending;
 return !!mask && mask.data[(Math.floor(v*mask.height)*mask.width+Math.floor(u*mask.width))*4+3]>80;
}
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export function installTweaks(shadows){
 let serial=0,active,animation=Promise.resolve();
 function release(){
  serial++;
  if(active && !active.released)active.released=performance.now();
 }
 OBR.scene.onReadyChange(release);
 window.addEventListener('message',event=>{
  if(event.origin!==location.origin||event.source!==window||event.data?.source!=='dark-tweaks-local-v1')return;
  const msg=event.data.data;
  if(msg?.kind==='up'){release();return;}
  if(msg?.kind!=='down'||![msg.x,msg.y,msg.width,msg.height].every(Number.isFinite)||msg.width<=0||msg.height<=0)return;
  release();
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  pick(msg,serial).catch(console.warn);
 });
 async function pick(msg,ticket){
  const [tool,width,height,dpi,items]=await Promise.all([OBR.tool.getActiveTool(),OBR.viewport.getWidth(),OBR.viewport.getHeight(),OBR.scene.grid.getDpi(),OBR.scene.items.getItems()]);
  if(!['rodeo.owlbear.tool/move','rodeo.owlbear.tools/move','rodeo.owlbear.tools/pointer','rodeo.owlbear.tool/pointer'].includes(tool))return;
  const p=await OBR.viewport.inverseTransformPoint({x:msg.x*width/msg.width,y:msg.y*height/msg.height});
  const candidates=items.filter(t=>isImage(t)&&t.visible&&t.layer==='CHARACTER').sort((a,b)=>b.zIndex-a.zIndex);
  for(const token of candidates){
   if(ticket!==serial)return;
   const a=token.rotation*Math.PI/180,dx=p.x-token.position.x,dy=p.y-token.position.y,k=dpi/token.grid.dpi;
   const u=((dx*Math.cos(a)+dy*Math.sin(a))/(k*token.scale.x)+token.grid.offset.x)/token.image.width;
   const v=((-dx*Math.sin(a)+dy*Math.cos(a))/(k*token.scale.y)+token.grid.offset.y)/token.image.height;
   if(!(u>=0&&u<1&&v>=0&&v<1)||!await alphaAt(token.image,u,v))continue;
   if(token.locked)return;
   // Require confirmation from the native selection after the press.
   for(let n=0;n<4;n++){
    const selected=await OBR.player.getSelection();
    if(ticket!==serial)return;
    if(selected?.length===1&&selected[0]===token.id){
      // Transformation handles sit on the edge/corners of the selected bounds.
      if((u<.055||u>.945)&&(v<.055||v>.945||Math.abs(v-.5)<.055))return;
      animation=animation.catch(console.warn).then(()=>lift(token,ticket));
      await animation;return;
    }
    await sleep(35);
   }
   return;
  }
 }
 async function lift(token,ticket){
  if(ticket!==serial)return;
  const state={released:0};active=state;
  const preview=buildImage(token.image,token.grid).name('DARK Tweaks · gesto local')
    .position(token.position).scale(token.scale).rotation(token.rotation).layer(token.layer)
    .zIndex(token.zIndex+1).disableAutoZIndex(true).attachedTo(token.id).disableAttachmentBehavior(['COPY','SCALE'])
    .locked(true).disableHit(true).build();
  const s=shadows.get(token.id);
  const ids=s?[s.id,...(s.outlines??[])]:[];
  const local=ids.length?await OBR.scene.local.getItems(ids):[];
  const opacity=new Map(local.map(i=>[i.id,i.style.fillOpacity]));
  if(ticket!==serial)return;
  await OBR.scene.local.addItems([preview]);
  const start=performance.now();let last=-1,downLevel=0;
  try{
   while(active===state){
    const now=performance.now(),rise=Math.min(1,Math.max(0,((state.released||now)-start)/155));
    downLevel=rise*rise*(3-2*rise);
    const fall=state.released?Math.min(1,(now-state.released)/150):0;
    const v=downLevel*(1-fall*fall*(3-2*fall));
    if(v!==last){
     await OBR.scene.local.updateItems([preview.id,...ids],items=>{
      for(const i of items){
       if(i.id===preview.id){
        i.scale={x:token.scale.x*(1+.045*v),y:token.scale.y*(1+.045*v)};
        i.grid={...token.grid,offset:{x:token.grid.offset.x,y:token.grid.offset.y+token.image.height*.008*v}};
       }else if(opacity.has(i.id))i.style.fillOpacity=opacity.get(i.id)*(1-v*.8);
      }
     });
     last=v;
    }
    if(fall===1)break;
    await sleep(last===1?32:16);
   }
  }finally{
   if(active===state)active=null;
   await OBR.scene.local.deleteItems([preview.id]).catch(()=>{});
   if(ids.length)await OBR.scene.local.updateItems(ids,items=>{for(const i of items)if(opacity.has(i.id))i.style.fillOpacity=opacity.get(i.id);}).catch(()=>{});
  }
 }
}
