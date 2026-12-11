import OBR,{buildImage,isImage} from '@owlbear-rodeo/sdk';

const move='rodeo.owlbear.tool/move';
const mode='dark.token-visuals/pickup';
const previews=new Map();
const observed=new Map();
const explicit=new Set();
let held=null;
function stopPreview(state){
  if(!state?.to)return;
  state.from=amount(state,performance.now());
  state.to=0;
  state.start=performance.now();
}
export function observeMovement(token){
  if(token.locked || !token.visible || explicit.has(token.id))return;
  const id=token.id;
  let state=previews.get(id);
  if(!state && !matchMedia('(prefers-reduced-motion: reduce)').matches){
    state={from:0,to:1,start:performance.now()};
    animate(token,state).catch(console.warn);
  }else if(state && !state.to){
    state.from=amount(state,performance.now());state.start=performance.now();state.to=1;
  }
  signal?.(id,true);
  clearTimeout(observed.get(id));
  observed.set(id,setTimeout(()=>{
    observed.delete(id);
    if(!explicit.has(id)){stopPreview(previews.get(id));signal?.(id,false);}
  },260));
}
const channel='dark.token-visuals/drag';
let dragging=null, signal, heartbeat;
function drag(id){
  if(dragging===id)return;
  clearInterval(heartbeat);
  const send=(token,moving)=>{
    if(moving)explicit.add(token);else explicit.delete(token);
    signal(token,moving);
    OBR.broadcast.sendMessage(channel,{token,moving},{destination:'REMOTE'}).catch(console.warn);
  };
  if(dragging)send(dragging,false);
  dragging=id;
  if(id){send(id,true);heartbeat=setInterval(()=>send(id,true),2000);}
}
let pressed=null;

function amount(state,now){
  const t=Math.min(1,(now-state.start)/(state.to?165:195));
  return state.from+(state.to-state.from)*(t*t*(3-2*t));
}

function release(){
  drag(null); pressed=null;
  stopPreview(held);held=null;
}

async function pickup(_,event){
  const token=event.target;
  if(!token || !isImage(token) || token.layer!=='CHARACTER' || token.locked || !token.visible ||
     event.transformer)return;
  pressed=token.id;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const state={from:0,to:1,start:performance.now()};
  held=state;
  await animate(token,state);
}

async function animate(token,state){
  previews.set(token.id,state);
  const preview=buildImage(token.image,token.grid).name('Prévia ao pegar').layer(token.layer)
    .position(token.position).rotation(token.rotation).scale(token.scale).zIndex(token.zIndex+1)
    .attachedTo(token.id).disableAttachmentBehavior(['COPY','SCALE']).disableHit(true).locked(true).build();
  try{
    await OBR.scene.local.addItems([preview]);
    state.start=state.to?performance.now():state.start;
    let last=-1;
    while(previews.get(token.id)===state){
      const v=amount(state,performance.now());
      if(v===0 && !state.to)break;
      if(v!==last){
        await OBR.scene.local.updateItems([preview.id],items=>{
          for(const item of items)item.scale={x:token.scale.x*(1+.055*v),y:token.scale.y*(1+.055*v)};
        });
        last=v;
      }
      await new Promise(resolve=>setTimeout(resolve,16));
    }
  }finally{
    if(previews.get(token.id)===state)previews.delete(token.id);
    if(held===state)held=null;
    if(await OBR.scene.isReady())await OBR.scene.local.deleteItems([preview.id]);
  }
}

export async function installPickup(onMotion){
  signal=onMotion;
  OBR.broadcast.onMessage(channel,({data})=>{if(typeof data?.token==="string" && typeof data.moving==="boolean"){if(data.moving)explicit.add(data.token);else explicit.delete(data.token);signal(data.token,data.moving);setTimeout(()=>{if(!observed.has(data.token))explicit.delete(data.token);},6100);}});
  await OBR.tool.createMode({id:mode,icons:[{icon:new URL('./icon.svg',import.meta.url).href,label:'Pegar token',filter:{activeTools:[move]}}],
    onToolDown:pickup,onToolDragStart:()=>{if(pressed)drag(pressed);},onToolUp:release,onToolDragEnd:release,onToolDragCancel:release,onDeactivate:release});
  async function activate(){
    if(await OBR.tool.getActiveTool()!==move)return;
    const current=await OBR.tool.getActiveToolMode();
    if(!current || current.startsWith('rodeo.owlbear.'))await OBR.tool.activateMode(move,mode);
  }
  OBR.tool.onToolChange(tool=>{if(tool===move)activate().catch(console.warn);else release();});
  OBR.scene.onReadyChange(ready=>{release();previews.clear();explicit.clear();for(const timer of observed.values())clearTimeout(timer);observed.clear();if(ready)activate().catch(console.warn);});
  await activate();
}
