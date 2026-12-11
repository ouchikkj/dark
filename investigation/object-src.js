import OBR from '@owlbear-rodeo/sdk';
import {illuminated} from './uv.js';
const key='io.ouchikkj.investigation/object';
const query=new URLSearchParams(location.search),id=query.get('item'),editing=query.has('edit');
const $=id=>document.getElementById(id);
const fields=['name','front','frontUrl','back','backUrl','uv'];
let item,reverse=false,generation=0,checking=false;
function status(msg){$('notice').textContent=msg;$('notice').hidden=!msg;}
function close(){return OBR.modal.close(key);}
$('close').onclick=close;
function hideUV(){ $('inscription').hidden=true;$('inscription').textContent=''; }
function render(){
 const data=item.metadata[key];
 if(!data.back&&!data.backUrl)reverse=false;
 const src=reverse?data.backUrl:data.frontUrl||item.image.url;
 $('heading').textContent=data.name;
 $('side').textContent=reverse?'Verso':'Frente';
 $('text').textContent=(reverse?data.back:data.front)||'';
 $('art').hidden=!src;
 if(src && $('art').getAttribute('src')!==src)$('art').src=src;
 if(!src)$('art').removeAttribute('src');
 $('art').alt=reverse?'Verso de '+data.name:data.name;
 $('flip').hidden=!data.back&&!data.backUrl;
 $('flip').textContent=reverse?'Ver frente':'Virar objeto';
 $('reader').hidden=false;
}
$('art').onerror=()=>{status('A imagem não carregou. Confira o endereço com o mestre.');};
$('art').onload=()=>status('');
$('flip').onclick=()=>{reverse=!reverse;render();};
async function checkUV(){
 if(checking||editing||!item?.visible||!item.metadata[key]?.uv)return;
 const revision=generation;
 checking=true;
 try{
  const lit=await illuminated(OBR,item);
  if(revision!==generation)return;
  if(lit){$('inscription').textContent=item.metadata[key].uv;$('inscription').hidden=false;}
  else hideUV();
 }catch{hideUV();}finally{checking=false;}
}
function show(current){
 generation++;item=current;hideUV();
 if(!item || (!editing && (!item.visible || !item.metadata[key]))){
  $('reader').hidden=true;$('editor').hidden=true;status('Este objeto não está disponível.');return;
 }
 status('');
 if(!editing){render();checkUV();return;}
 const data=item.metadata[key]||{};
 for(const f of fields)$(f).value=data[f]||(f==='name'?item.name:'');
 $('reverse').open=Boolean(data.back||data.backUrl);$('secret').open=Boolean(data.uv);
 $('remove').hidden=!item.metadata[key];$('editor').hidden=false;
}
async function persist(remove){
 if(await OBR.player.getRole()!=='GM')throw Error('Apenas o mestre pode editar.');
 const data=Object.fromEntries(fields.map(f=>[f,$(f).value.trim()]));
 if(!remove){
  if(!data.name)throw Error('Dê um nome ao objeto.');
  for(const f of ['frontUrl','backUrl'])if(data[f] && new URL(data[f]).protocol!=='https:')throw Error('Use um endereço HTTPS para a imagem.');
 }
 const [current]=await OBR.scene.items.getItems([id]);
 if(!current)throw Error('O objeto foi removido da cena.');
 await OBR.scene.items.updateItems([id],draft=>{
  for(const obj of draft){if(remove)delete obj.metadata[key];else obj.metadata[key]=data;}
 });
 await close();
}
async function save(remove){
 $('save').disabled=$('remove').disabled=true;
 try{await persist(remove);}catch(e){status(e.message||'Não foi possível salvar.');}
 finally{$('save').disabled=$('remove').disabled=false;}
}
$('editor').onsubmit=e=>{e.preventDefault();save(false);};
$('remove').onclick=()=>{if(confirm('Remover os dados de investigação deste objeto?'))save(true);};
OBR.onReady(async()=>{
 try{
  if(editing && await OBR.player.getRole()!=='GM'){status('Apenas o mestre pode preparar este objeto.');return;}
  show((await OBR.scene.items.getItems([id]))[0]);
  if(!editing){
   OBR.scene.items.onChange(all=>{
    const current=all.find(i=>i.id===id);
    if(current?.lastModified!==item?.lastModified||current?.visible!==item?.visible)show(current);
   });
   setInterval(checkUV,500);
  }
  OBR.scene.onReadyChange(ready=>{if(!ready){show(undefined);close();}});
 }catch{status('Não foi possível abrir o objeto nesta cena.');}
});
