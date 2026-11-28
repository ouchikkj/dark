'use strict';
window.mountInventoryTrial=function(parent,profile,save,node,button){
 const host=node('div',null,'pack-trial');parent.prepend(host);
 const launcher=button(host,'Abrir maleta · teste',open);
 function open(){
  const looks={bolsa:'Bolsa',luz:'Lanterna',radio:'Rádio',socorro:'Primeiros socorros'};
  const appearance=it=>Object.hasOwn(looks,it.look)?it.look:/lanterna/i.test(it.name)?'luz':/r[aá]dio/i.test(it.name)?'radio':/socorro|m[eé]dico/i.test(it.name)?'socorro':'bolsa';
  const cols=8,rows=6,items=profile.packTrial||[];
  const inventory=()=>[...document.querySelectorAll('#inventoryList .inventory-item')];
  const itemName=row=>row.querySelector('.item-name').textContent;
  const available=row=>Number(row.dataset.quantity)-items.filter(it=>it.itemId===row.id).length;
  const addStock=(name,quantity)=>adicionarItem({nome:name,quantity,peso:voidSpaces(name),favorite:false},null,null,true);
  const legacy=new Map();
  for(const it of items)if(!it.itemId){const group=legacy.get(it.name)||[];group.push(it);legacy.set(it.name,group);}
  for(const [name,group] of legacy){const row=addStock(name,group.length);group.forEach(it=>it.itemId=row.id);}
  let changed=legacy.size>0;const counts=new Map();
  for(let i=0;i<items.length;i++){const it=items[i],row=inventory().find(r=>r.id===it.itemId),count=counts.get(it.itemId)||0;
   if(!row||count>=Number(row.dataset.quantity)){items.splice(i--,1);changed=true;continue;}
   counts.set(it.itemId,count+1);it.name=itemName(row);
  }
  if(changed)persist();
  let stock=null;
  let landed=null;
  let form=false,selected=null,pending=null;
  const dlg=node('dialog',null,'pack-dialog');dlg.setAttribute('aria-label','Maleta de equipamentos');
  document.body.append(dlg);
  dlg.addEventListener('close',()=>{dlg.remove();launcher.focus();},{once:true});
  const head=node('header');head.append(node('h2','Maleta'));button(head,'Fechar',closeCase);dlg.append(head);
  const controls=node('section'),grid=node('div',null,'pack-grid'),status=node('p');status.setAttribute('role','status');const tray=node('div',null,'pack-tray');tray.append(grid);dlg.append(controls,tray,status);
  function closeCase(){
   if(dlg.classList.contains('leaving'))return;
   if(matchMedia('(prefers-reduced-motion:reduce)').matches){dlg.close();return;}
   dlg.classList.add('leaving');dlg.animate([{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(8px)'}],{duration:130,fill:'forwards'}).finished.then(()=>dlg.close());
  }
  dlg.oncancel=e=>{e.preventDefault();closeCase();};
  function persist(){profile.packTrial=items;atualizarCarga();save(false);}
  function covered(item,x,y){return item.shape.some(([dx,dy])=>item.x+dx===x&&item.y+dy===y);}
  function fits(shape,x,y){return shape.every(([dx,dy])=>x+dx<cols&&y+dy<rows&&!items.some(it=>it!==selected&&covered(it,x+dx,y+dy)));}
  function draw(){
   controls.replaceChildren();grid.replaceChildren();tray.hidden=form;
   if(form){editor();return;}
   if(pending||selected){
    const obj=pending||selected;
    controls.append(node('strong',obj.name),node('p',pending?'Escolha onde colocar. Unidades restantes: '+pending.qty:'Escolha uma nova posição para este item.'));
    button(controls,pending?'Terminar colocação':'Cancelar movimento',()=>{pending=selected=null;status.textContent='';draw();});
    if(selected)button(controls,'Retirar da maleta',()=>{if(confirm('Retirar “'+selected.name+'” da maleta?')){items.splice(items.indexOf(selected),1);selected=null;persist();draw();}});
   }else{controls.append(node('p','Selecione um item para movê-lo.'));button(controls,'+ Criar novo item',()=>{stock=null;form=true;status.textContent='';draw();});
    for(const row of inventory().filter(r=>available(r)>0))button(controls,'Guardar '+itemName(row)+' · '+available(row),()=>{stock=row;form=true;draw();});}
   const cells=[];
   function preview(x,y){
    const obj=pending||selected;for(const cell of cells)cell.classList.remove('possible','blocked');
    if(!obj)return;
    const style=fits(obj.shape,x,y)?'possible':'blocked';
    for(const [dx,dy] of obj.shape)if(x+dx<cols&&y+dy<rows)cells[(y+dy)*cols+x+dx].classList.add(style);
   }
   for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const it=items.find(obj=>covered(obj,x,y)),first=it&&x===it.x+it.shape[0][0]&&y===it.y+it.shape[0][1];
    const cell=button(grid,'',()=>{
     if(!pending&&!selected){if(it){selected=it;draw();}return;}
     const obj=pending||selected;
     if(!fits(obj.shape,x,y)){status.textContent='O item precisa caber inteiro em espaços livres.';return;}
     if(selected){landed=selected;selected.x=x;selected.y=y;selected=null;}
     else{landed={itemId:obj.itemId,name:obj.name,shape:obj.shape,look:obj.look,x,y};items.push(landed);if(--obj.qty===0)pending=null;}
     persist();status.textContent=obj.name+' posicionado.';draw();
    });
    cell.classList.toggle('occupied',!!it);cell.classList.toggle('selected',!!it&&it===selected);cell.title=it?.name||'Espaço livre';
    cell.setAttribute('aria-label',(it?.name||'Livre')+' · coluna '+(x+1)+', linha '+(y+1));
    if(it){
     const edge=node('span',null,'pack-perimeter');
     for(const [side,dx,dy] of [['top',0,-1],['bottom',0,1],['left',-1,0],['right',1,0]])if(!covered(it,x+dx,y+dy))edge.style.setProperty('border-'+side+'-width','2px');
     cell.append(edge);
     const width=1+Math.max(...it.shape.map(v=>v[0])),height=1+Math.max(...it.shape.map(v=>v[1]));
     const image=node('span',null,'pack-piece');image.style.width=(width*100)+'%';image.style.height=(height*100)+'%';
     image.style.left=((it.x-x)*100)+'%';image.style.top=((it.y-y)*100)+'%';
     image.style.backgroundImage='url("void-art/pack-trial/'+appearance(it)+'.webp")';cell.append(image);
     if(first){const label=node('small',it.name);cell.append(label);}
     if(it===landed)cell.classList.add('landed');
    }
    cells.push(cell);cell.onpointerenter=cell.onfocus=()=>preview(x,y);
   }
   landed=null;
   grid.onpointerleave=()=>cells.forEach(c=>c.classList.remove('possible','blocked'));
  }
  function editor(){
   const name=node('input'),qty=node('input'),shape=new Set();name.maxLength=40;if(stock){name.value=itemName(stock);name.readOnly=true;}qty.type='number';qty.min=1;qty.max=stock?Math.min(available(stock),cols*rows):cols*rows;qty.value=1;
   for(const [label,input] of [['Nome do item',name],['Quantidade',qty]]){const l=node('label',label);l.append(input);controls.append(l);}
   const look=node('select');for(const [key,label] of Object.entries(looks))look.add(new Option(label,key));
   const picker=node('label','Miniatura');picker.append(look);controls.append(picker);
   controls.append(node('p','Desenhe o formato de uma unidade. Clique nos quadrados para marcar ou desmarcar.'));
   const pattern=node('div',null,'pack-grid pack-pattern');controls.append(pattern);
   for(let i=0;i<cols*rows;i++){
    const cell=button(pattern,'',()=>{if(shape.has(i))shape.delete(i);else shape.add(i);cell.setAttribute('aria-pressed',String(shape.has(i)));status.textContent=shape.size+' quadrados por unidade.';});
    cell.setAttribute('aria-pressed','false');cell.setAttribute('aria-label','Marcar coluna '+(i%cols+1)+', linha '+(Math.floor(i/cols)+1));
   }
   button(controls,'Posicionar itens',()=>{
    if(!name.value.trim()||!qty.value||!qty.checkValidity()||!shape.size){status.textContent='Informe nome, quantidade de 1 a 48 e marque o formato.';return;}
    const pts=[...shape].sort((a,b)=>a-b).map(i=>[i%cols,Math.floor(i/cols)]),left=Math.min(...pts.map(v=>v[0])),top=Math.min(...pts.map(v=>v[1]));
    const row=stock||addStock(name.value.trim(),qty.valueAsNumber);persist();pending={itemId:row.id,name:itemName(row),look:look.value,qty:qty.valueAsNumber,shape:pts.map(([x,y])=>[x-left,y-top])};form=false;status.textContent='';draw();
   });button(controls,'Cancelar',()=>{form=false;status.textContent='';draw();});name.focus();
  }
  draw();dlg.showModal();
 }
};
