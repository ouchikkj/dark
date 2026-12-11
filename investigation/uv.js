import {beamOrigin,lightDirection} from '../dark-lantern/src/lighting';
import {LIGHT,PREVIEW,session,readSettings,visibleLight,power} from '../dark-lantern/src/session';
import {footprint} from '../dark-lantern/src/uvGeometry';

export function inside(p,poly){
 let hit=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const a=poly[i],b=poly[j];
  if((a.y>p.y)!==(b.y>p.y) && p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit;
 }
 return hit;
}
function world(item,p){
 const a=item.rotation*Math.PI/180,x=p.x*item.scale.x,y=p.y*item.scale.y;
 return {x:item.position.x+x*Math.cos(a)-y*Math.sin(a),y:item.position.y+x*Math.sin(a)+y*Math.cos(a)};
}
export async function illuminated(obr,item){
 const [items,local,dpi,settings,role,player]=await Promise.all([obr.scene.items.getItems(),obr.scene.local.getItems(),obr.scene.grid.getDpi(),obr.scene.getMetadata(),obr.player.getRole(),obr.player.getMetadata()]);
 Object.assign(session,{dpi,settings:readSettings(settings),role,playerId:obr.player.id,previewId:role==='GM'?String(player[PREVIEW]??''):''});
 const active=new Set(local.filter(i=>i.type==='LIGHT' && i.visible).map(i=>i.attachedTo));
 const beams=items.filter(i=>active.has(i.id) && i.metadata[LIGHT]?.beam==='UV' && visibleLight(i));
 if(!beams.length)return false;
 const edges=[];
 for(const wall of [...items,...local]){
  if(wall.type!=='WALL'||wall.blocking===false)continue;
  const points=wall.points.map(p=>world(wall,p));
  for(let i=1;i<points.length;i++)edges.push([points[i-1],points[i]]);
 }
 const center=world(item,{x:(item.image.width/2-item.grid.offset.x)*dpi/item.grid.dpi,y:(item.image.height/2-item.grid.offset.y)*dpi/item.grid.dpi});
 return beams.some(i=>{
  const c=i.metadata[LIGHT],origin=beamOrigin(i,c,dpi),angle=(i.rotation+lightDirection(c)-90)*Math.PI/180;
  return inside(center,footprint(origin,angle,(c.attenuationRadius??900)*power(c),edges));
 });
}
