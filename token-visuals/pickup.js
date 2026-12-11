import OBR,{buildImage,isImage} from '@owlbear-rodeo/sdk';

const move='rodeo.owlbear.tool/move';
const mode='dark.token-visuals/pickup';
let held=null;
const channel='dark.token-visuals/drag';
let dragging=null, signal, heartbeat;
function drag(id){
  if(dragging===id)return;
  clearInterval(heartbeat);
  const send=(token,moving)=>{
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
  if(!held || !held.to)return;
  held.from=amount(held,performance.now());
  held.to=0;
  held.start=performance.now();
}

async function pickup(_,event){
  const token=event.target;
  if(!token || !isImage(token) || token.layer!=='CHARACTER' || token.locked || !token.visible ||
     event.transformer)return;
  pressed=token.id;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const state={from:0,to:1,start:performance.now()};
  held=state;
  const preview=buildImage(token.image,token.grid).name('Prévia ao pegar').layer(token.layer)
    .position(token.position).rotation(token.rotation).scale(token.scale).zIndex(token.zIndex+1)
    .attachedTo(token.id).disableAttachmentBehavior(['COPY','SCALE']).disableHit(true).locked(true).build();
  try{
    await OBR.scene.local.addItems([preview]);
    state.start=state.to?performance.now():state.start;
    let last=-1;
    while(held===state){
      const v=amount(state,performance.now());
      if(v===0 && !state.to)break;
      if(v!==last){
        await OBR.scene.local.updateItems([preview.id],items=>{
          for(const item of items)item.scale={x:token.scale.x*(1+.055*v),y:token.scale.y*(1+.055*v)};
        },true);
        last=v;
      }
      await new Promise(requestAnimationFrame);
    }
  }finally{
    if(held===state)held=null;
    if(await OBR.scene.isReady())await OBR.scene.local.deleteItems([preview.id]);
  }
}

export async function installPickup(onMotion){
  signal=onMotion;
  OBR.broadcast.onMessage(channel,({data})=>{if(typeof data?.token==="string" && typeof data.moving==="boolean")signal(data.token,data.moving);});
  await OBR.tool.createMode({id:mode,icons:[{icon:new URL('./icon.svg',import.meta.url).href,label:'Pegar token',filter:{activeTools:[move]}}],
    onToolDown:pickup,onToolDragStart:()=>{if(pressed)drag(pressed);},onToolUp:release,onToolDragEnd:release,onToolDragCancel:release,onDeactivate:release});
  async function activate(){
    if(await OBR.tool.getActiveTool()!==move)return;
    const current=await OBR.tool.getActiveToolMode();
    if(!current || current.startsWith('rodeo.owlbear.'))await OBR.tool.activateMode(move,mode);
  }
  OBR.tool.onToolChange(tool=>{if(tool===move)activate().catch(console.warn);else release();});
  OBR.scene.onReadyChange(ready=>{release();held=null;if(ready)activate().catch(console.warn);});
  await activate();
}
