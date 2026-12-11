import OBR from '@owlbear-rodeo/sdk';
const root=new URL('.',import.meta.url);
const key='io.ouchikkj.investigation/object';
const icon=new URL('icon.svg',root).href;
const images={key:'type',value:'IMAGE'};
function menu(edit){
 const id=edit?'prepare':'examine';
 return OBR.contextMenu.create({id:'io.ouchikkj.investigation/'+id,icons:[{icon,label:edit?'Preparar objeto investigável':'Examinar objeto',filter:{
   min:1,max:1,...(edit?{roles:['GM']} :{}),every:edit?[images]:[images,{key:['metadata',key],value:undefined,operator:'!='},{key:'visible',value:true}]
 }}],onClick:async({items})=>{
   const item=items[0];
   if(!item || (edit && await OBR.player.getRole()!=='GM'))return;
   const url=new URL('object.html',root);
   url.searchParams.set('item',item.id);
   if(edit)url.searchParams.set('edit','1');
   await OBR.modal.open({id:'io.ouchikkj.investigation/object',url:url.href,width:560,height:640});
 }});
}
OBR.onReady(()=>Promise.all([menu(true),menu(false)]).catch(console.error));
