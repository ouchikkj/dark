import OBR,{buildImage,isImage} from '@owlbear-rodeo/sdk';

const move='rodeo.owlbear.tool/move';
const mode='dark.token-visuals/pickup';
let held=null;

function amount(state,now){
  const t=Math.min(1,(now-state.start)/145);
  return state.from+(state.to-state.from)*(1-(1-t)**3);
}

function release(){
  if(!held || !held.to)return;
  held.from=amount(held,performance.now());
  held.to=0;
  held.start=performance.now();
}

async function pickup(_,event){
  const token=event.target;
  if(!token || !isImage(token) || token.layer!=='CHARACTER' || token.locked || !token.visible ||
     event.transformer || matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const state={from:0,to:1,start:performance.now()};
  held=state;
  const preview=buildImage(token.image,token.grid).name('Prévia ao pegar').layer(token.layer)
    .position(token.position).rotation(token.rotation).scale(token.scale).zIndex(token.zIndex+1)
    .attachedTo(token.id).disableAttachmentBehavior(['COPY','SCALE']).disableHit(true).locked(true).build();
  try{
    await OBR.scene.local.addItems([preview]);
    let last=-1;
    while(held===state){
      const v=amount(state,performance.now());
      if(v===0 && !state.to)break;
      if(v!==last){
        await OBR.scene.local.updateItems([preview.id],items=>{
          for(const item of items)item.scale={x:token.scale.x*(1+.028*v),y:token.scale.y*(1+.028*v)};
        });
        last=v;
      }
      await new Promise(requestAnimationFrame);
    }
  }finally{
    if(held===state)held=null;
    if(await OBR.scene.isReady())await OBR.scene.local.deleteItems([preview.id]);
  }
}

export async function installPickup(){
  await OBR.tool.createMode({id:mode,icons:[{icon:new URL('./icon.svg',import.meta.url).href,label:'Pegar token',filter:{activeTools:[move]}}],
    onToolDown:pickup,onToolUp:release,onToolDragEnd:release,onToolDragCancel:release,onDeactivate:release});
  const current=await OBR.tool.getActiveToolMode();
  if(await OBR.tool.getActiveTool()===move && (!current || current.startsWith('rodeo.owlbear.')))await OBR.tool.activateMode(move,mode);
  OBR.scene.onReadyChange(()=>{held=null;});
}
