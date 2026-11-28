'use strict';
(() => {
const $ = id => document.getElementById(id);
const faces = [4,6,8,10,12], attributes = {COR:'Corpo',RAZ:'Razão',ESP:'Espírito'};
const paths = {Brutalista:['Carrasco','Baluarte','Predador'],Técnico:['Analista','Operador','Interventor'],Paranormalista:['Canalizador','Tecelão','Oráculo']};
const catalog = voidCatalog, classes = Object.keys(paths);
const node = (tag,text,cls) => { const e=document.createElement(tag); if(text!=null)e.textContent=text; if(cls)e.className=cls; return e; };
function button(parent,text,fn,cls) { const b=node('button',text,cls); b.type='button'; b.onclick=fn; parent.append(b); return b; }
function field(parent,label,control) { control.setAttribute('aria-label',label); const l=node('label'); l.append(node('span',label),control); parent.append(l); return control; }
function choices(parent,label,values,current,fn) { const s=node('select'); values.forEach(v=>s.add(new Option(v,v)));s.value=current;s.onchange=()=>fn(s.value);return field(parent,label,s); }
function numeric(parent,label,current,min,max,fn) { const n=node('input');n.type='number';n.min=min;n.max=max;n.value=current;n.onchange=()=>fn(Math.min(max,Math.max(min,Math.trunc(Number(n.value)||0))));return field(parent,label,n); }
function detail(parent,title,text) { const d=node('details');d.append(node('summary',title),node('p',text));parent.append(d);return d; }
function initial() { return {class:'Brutalista',path:'Carrasco',level:1,profile:'',mark:'Morte',alpha:8,attrs:{COR:8,RAZ:6,ESP:8},skills:{Luta:8,Vigor:8,Atletismo:6,Disciplina:6,Percepção:6,Intuição:6},vdPoints:1,tracks:{},meters:{},known:{},apt:{},dt:9,adjust:0}; }
let editing=false,editorCharacter='';
let undoAbility=null;
let state=null,tab='Retrato',loadedId='',lastResult='';
const layoutKey='void.ui.sheet-layout';
let layoutMode='portrait';
try{if(localStorage.getItem(layoutKey)==='classic')layoutMode='classic';}catch{}
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
function arrive(element,distance=7){
 if(!element||reducedMotion.matches||!element.animate)return;
 element.animate([{opacity:.55,transform:'translateY('+distance+'px)'},{opacity:1,transform:'translateY(0)'}],{duration:205,easing:'cubic-bezier(.18,.74,.22,1)'});
}
function write(){ $('voidProfileJson').value=JSON.stringify(state); }
function save(redraw=true,keepUndo=false){ if(!keepUndo)undoAbility=null; const open=new Set(Array.from(document.querySelectorAll('#voidDesk details[open]>summary'),e=>e.textContent));write();sync();salvarLocalData();scheduleObsHudUpdate();if(redraw){render();for(const d of document.querySelectorAll('#voidDesk details'))if(open.has(d.firstChild.textContent))d.open=true;} }
function readVoid(raw){
 const p=JSON.parse(raw);
 if(p.alpha===8)return p;
 if(p.alpha!==7){
 p.beforeAlpha07=JSON.parse(raw);
 p.attrs={COR:p.attrs.COR,RAZ:p.attrs.RAZ,ESP:p.attrs.INS??6};
 p.vdPoints=Math.max(0,Math.min(2*p.level,Math.round((p.vdPoints||0)/3)));
 }
 p.beforeAlpha08=JSON.parse(raw);
 p.known=Object.fromEntries(Object.entries(p.known||{}).map(([k,v])=>[k.charAt(0).toUpperCase()+k.slice(1).toLowerCase(),v]));
 p.alpha=8;
 return p;
}
function advancement(parent,p,change){
 const stages=[];
 const add=(key,title,help,remaining,options)=>stages.push({key,title,help,remaining,options});
 const guide=location.hash==='#guiada';
 function training(key,title,help,values,rows,base,max,budget){
  const remaining=budget-Object.values(values).reduce((n,v)=>n+(v-base)/2,0);
  add(key,title,help,remaining,rows.map(([k,name,description])=>{
   const die=values[k]||base;
   return {name,description,die,actions:[
    ['Reduzir um passo',die>base,()=>values[k]=die-2],
    ['Elevar para d'+Math.min(max,die+2),remaining>0&&die<max,()=>values[k]=die+2]
   ]};
  }));
 }
 if(!guide){
  training('attr','Atributos','Escolha uma capacidade para desenvolver.',p.attrs,Object.entries(attributes).map(([k,n],i)=>[k,n,['Esforço e resistência física.','Análise e investigação.','Vontade diante do Vazio.'][i]]),6,p.level<4?10:12,2+Math.floor(p.level/4));
  training('skills','Perícias','Qual perícia seu investigador praticou?',p.skills,catalog.skills.map(([n,d])=>[n,n,d]),4,p.level<3?8:p.level<10?10:12,p.attrs.RAZ+2*p.level);
 }
 if(!guide&&p.resourceAllocationDue){
  const total=2*p.level;
  add('resources','Vida e Sanidade','Como dividir os pontos livres do seu nível?',1,Array.from({length:total+1},(_,vd)=>({
   name:vd+' em Vida · '+(total-vd)+' em Sanidade',
   description:'Máximos após a distribuição: '+voidMaxVida(p,vd)+' VD e '+(p.attrs.ESP+6+4*p.level-vd+(p.class==='Paranormalista'?p.level:0))+' SAN.',
   chosen:p.vdPoints===vd,actions:[['Confirmar divisão',true,()=>{p.vdPoints=vd;p.resourceAllocationDue=false;}]]
  })));
 }
 if(p.level>=3){
  const [,name,rule]=catalog.powers[p.path].find(([n])=>+n===3);
  const [upgrade,...effect]=catalog.upgrades[p.path].split(' — ');
  add('path','Vertente','Como você quer desenvolver a vertente '+p.path+'?',Number(!Object.hasOwn(p.upgrades||{},p.path)),[[false,name,rule],[true,upgrade,effect.join(' — ')]].map(([flag,name,description])=>({name,description,tag:flag?'Aprimorar a inicial':'Aprender habilidade',chosen:p.upgrades?.[p.path]===flag,actions:[['Escolher '+name,p.upgrades?.[p.path]!==flag,()=>{p.upgrades??={};p.upgrades[p.path]=flag;}]]})));
 }
 const caster=p.class==='Paranormalista';
 if(p.level>=2){
  const limit=p.level>=6?2:1;
  const used=catalog.apt.reduce((n,[t])=>n+(p.apt[t]?1:0),0);
  const options=[];
  for(const [name,text] of catalog.apt){
   const eligible=name==='Domínio Oculto'?!caster&&p.level>=6&&p.apt['Iniciação Oculta']&&p.skills.Ocultismo>=8:name==='Iniciação Oculta'?!caster&&p.skills.Ocultismo>=6:name==='Ressonância'?p.skills.Ocultismo>=8:name==='Médico de Campo'?p.skills.Medicina>=8:['Mentoria','Especialista'].includes(name)?Object.values(p.skills).some(v=>v>=8):true;
   const chosen=!!p.apt[name];if(!eligible&&!chosen)continue;
   const [description]=text.split('APRIMORAMENTO — ');
   const actions=[[chosen?'Retirar aptidão':'Aprender aptidão',chosen||used<limit,()=>{p.apt[name]=!chosen;if(chosen){if(p.aptUpgrades)delete p.aptUpgrades[name];if(name==='Iniciação Oculta')delete p.apt['Domínio Oculto'];}}]];
   options.push({name,description,chosen,actions});
  }
  add('apt','Aptidões','Escolha um talento para usar durante a partida.',limit-used,options);
 }
 if(caster||p.apt['Iniciação Oculta']&&p.skills.Ocultismo>=6){
  const slots=caster?[1,p.level>=8?2:1,...[3,5,7,9,10].filter(n=>n<=p.level).map(n=>n<5?1:n<9?2:3)]:p.level>=6&&p.skills.Ocultismo>=8&&p.apt['Domínio Oculto']?[1,2]:[1];
  const spells=[...(catalog.spells[p.mark]||[]),...catalog.spells.Universal];
  const grade=r=>r.match(/Grau (I+)/i)[1].length;
  const known=spells.filter(([n])=>p.known[n]);
  add('magic','Conjurações','Explore os poderes da sua Marca e os universais.',slots.length-known.length,spells.filter(([,r])=>grade(r)<=Math.max(...slots)).map(([name,description])=>{
   const chosen=!!p.known[name],valid=[1,2,3].every(g=>known.filter(([,r])=>grade(r)>=g).length+Number(grade(description)>=g)<=slots.filter(v=>v>=g).length);
   return {name,description,chosen,tag:'Grau '+grade(description),actions:[[chosen?'Esquecer conjuração':'Aprender conjuração',chosen||valid,()=>p.known[name]=!chosen]]};
  }));
 }
 const first=stages.find(s=>s.remaining!==0)||stages[0];
 const launcher=button(parent,first?.remaining?'Continuar evolução →':'Revisar evolução',()=>open(first.key),'vd-evolve');
 launcher.openStep=open;
 function open(key,selected){
  const stage=stages.find(s=>s.key===key)||first;if(!stage)return;
  const dlg=node('dialog',null,'vd-journey');dlg.setAttribute('aria-label','Evolução do investigador');document.body.append(dlg);
  const dismiss=()=>dlg.close();
  dlg.addEventListener('close',()=>{dlg.remove();if(!document.querySelector('.vd-journey[open]'))launcher.focus({preventScroll:true});},{once:true});
  const head=node('header');head.append(node('small','EVOLUÇÃO  /  NÍVEL '+p.level));button(head,'Fechar',dismiss);dlg.append(head);
  const rail=node('nav');rail.setAttribute('aria-label','Etapas da evolução');dlg.append(rail);
  function navigate(s,n){dismiss();open(s.key,n);}
  for(const s of stages){const b=button(rail,(s.remaining===0?'✓ ':'')+s.title,()=>navigate(s));if(s===stage)b.setAttribute('aria-current','step');}
  dlg.append(node('h2',stage.help));
  const training=['attr','skills'].includes(stage.key);
  const unit=training?'passo':'escolha';
  dlg.append(node('p',stage.remaining<0?'Retire '+Math.abs(stage.remaining)+' para voltar ao limite.':stage.remaining?stage.remaining+' '+unit+(stage.remaining===1?' disponível':'s disponíveis'):'Etapa completa','vd-journey-status'));
  const card=node('article');dlg.append(card);
  let idx=Math.max(0,stage.options.findIndex(o=>o.name===selected));
  const choose=node('select');field(card,'Explorar '+stage.title.toLowerCase(),choose);
  stage.options.forEach(o=>choose.add(new Option((o.chosen?'✓ ':'')+o.name,o.name)));
  const preview=node('div');card.append(preview);
  function display(){
   const o=stage.options[idx];if(!o)return;choose.selectedIndex=idx;preview.replaceChildren();
   const top=node('div',null,'vd-journey-title');if(o.die)top.append(skillDie(o.die));else top.append(node('small',o.chosen?'✓ Na ficha':o.tag||stage.title));
   top.append(node('h3',o.name));preview.append(top,node('p',o.description));const actions=node('footer');preview.append(actions);
   for(const [label,enabled,apply] of o.actions){const b=button(actions,label,()=>{apply();dismiss();change();const next=parent.isConnected?parent.querySelector('.vd-evolve'):document.querySelector(guide?'.vg-panel .vd-evolve':'#voidDesk .vd-evolve');next?.openStep(stage.key,o.name);});b.disabled=!enabled;}
  }
  choose.onchange=()=>{idx=choose.selectedIndex;display();};display();
  const foot=node('footer');dlg.append(foot);const i=stages.indexOf(stage);
  if(i)button(foot,'← Anterior',()=>navigate(stages[i-1]));
  button(foot,i<stages.length-1?'Próxima etapa →':'Voltar à '+(guide?'revisão':'ficha'),()=>i<stages.length-1?navigate(stages[i+1]):dismiss());
  dlg.showModal();
 }
 return launcher;
}
function powersFor(p){
 return catalog.powers[p.path].filter(([level])=>+level<=p.level).map(row=>
   +row[0]===3 && p.upgrades?.[p.path] ? ['3',catalog.upgrades[p.path].split(' — ')[0],catalog.upgrades[p.path].split(' — ').slice(1).join(' — ')] : row);
}
function sync(){
 if(!$('voidProfileJson').value)return;
 const p=readVoid($('voidProfileJson').value);
 $('afi_val').value=p.affinity||0;
 const maxima={vd:voidMaxVida(p),san:p.attrs.ESP+6+4*p.level-p.vdPoints+(p.class==='Paranormalista'?p.level:0)};
 for(const [k,max] of Object.entries(maxima)){
   $(k+'_max').value=max;$(k+'_atual').value=Math.max(k==='vd'?-3:0,Math.min(max,p.tracks[k]??max));
 }

 atualizarCarga();updateMenuHUD();updatePortraitHUD();
}
window.syncVoidVitals=sync;
const home=$('characterHome');
const dust=node('div',null,'home-dust');
dust.setAttribute('aria-hidden','true');
for(let i=0;i<42;i++){
 const mote=node('i');mote.style.left=Math.random()*100+'%';mote.style.top=Math.random()*100+'%';
 mote.style.animationDuration=(7+Math.random()*10)+'s';mote.style.animationDelay=(-Math.random()*17)+'s';dust.append(mote);
}
home.prepend(dust);
function tiltPortrait(card,art){
 const motion=matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)');
 card.onpointermove=event=>{
  if(!motion.matches||event.pointerType==='touch')return;
  const box=card.getBoundingClientRect();
  art.style.setProperty('--pitch',(0.5-(event.clientY-box.top)/box.height)*16+'deg');
  art.style.setProperty('--yaw',((event.clientX-box.left)/box.width-0.5)*22+'deg');
 };
 card.onpointerleave=card.onpointercancel=()=>{art.style.removeProperty('--pitch');art.style.removeProperty('--yaw');};
}
function setRoute(hash){if(location.hash!==hash)history.pushState(null,'',hash);}
function enterSheet(id,data){
 if((data||id!==activeProfileId)&&!activateCharacterProfile(id,{saveCurrent:true,data}))return;
 setRoute('#ficha');showSheet();
}
function showSheet(){document.documentElement.classList.remove('hub-home');home.hidden=true;if($('gameMenuOverlay').classList.contains('active'))toggleMenu();render();arrive($('voidDesk'));window.scrollTo(0,0);}
function createProfile(name,system,profile,portrait){
 const id=generateProfileId(),now=Date.now(),data=createBlankProfileData(name,id);
 if(portrait)data.portrait=portrait;
 if(system==='VOID')data.dataMap.voidProfileJson=JSON.stringify(profile||initial());
 profilesIndex.profiles.push({id,name,createdAt:now,updatedAt:now});safeWriteJson(profileDataKey(id),data);safeWriteJson(profileHistoryKey(id),[]);safeWriteJson(PROFILE_INDEX_KEY,profilesIndex);enterSheet(id,data);
}
function openGuide(name=''){
 setRoute('#guiada');document.documentElement.classList.add('hub-home');home.hidden=false;
 $('homeTitle').textContent='Crie seu investigador';$('homeIntro').textContent='VOID · Alpha 0.8';
 window.buildVoidGuide({root:$('homeContent'),name,initial,catalog,paths,attributes,node,button,field,skillDie,
 advancement,exit:()=>openHub(true),finish:(n,p,image)=>createProfile(n,'VOID',p,image)});
}
function openHub(create=false){
 setRoute(create?'#criar':'#personagens');document.documentElement.classList.add('hub-home');home.hidden=false;window.scrollTo(0,0);
 const body=$('homeContent');body.replaceChildren();arrive(body);$('homeTitle').textContent=create?'Criar personagem':'Arquivo de personagens';
 $('homeIntro').textContent=create?'Escolha o sistema da sua nova ficha.':'Abra uma ficha para continuar a sessão.';
 if(create){
  const form=node('form',null,'home-form'),n=node('input');n.required=true;n.maxLength=60;n.placeholder='Nome do personagem';field(form,'Nome',n);
  const group=node('fieldset');group.append(node('legend','Sistema'));
  for(const system of ['DARK 1.7.1','VOID']){const radio=node('input');radio.type='radio';radio.name='system';radio.value=system;radio.required=true;const l=node('label');l.append(radio,node('b',system));group.append(l);}
  form.append(group);const guide=button(form,'Montar passo a passo →',()=>openGuide(n.value.trim()),'home-guide-start');guide.hidden=true;group.onchange=()=>{guide.hidden=form.elements.system.value!=='VOID';submit.textContent=guide.hidden?'Criar ficha':'Abrir ficha em branco';};const submit=node('button','Criar ficha','home-submit');submit.type='submit';form.append(submit);button(form,'Voltar',()=>openHub());
  form.onsubmit=e=>{e.preventDefault();if(n.value.trim())createProfile(n.value.trim(),form.elements.system.value);else n.focus();};body.append(form);n.focus();return;
 }
 const layout=node('div',null,'home-layout');body.append(layout);
 const createCard=button(layout,'',()=>openHub(true),'home-create');createCard.append(node('span','+','home-plus'),node('strong','Criar personagem'),node('p','Escolha entre DARK 1.7.1 e VOID Alpha 0.8.'),node('span','→','home-arrow'));
 const library=node('section',null,'home-library');layout.append(library);
 const heading=node('header');heading.append(node('h2','Biblioteca de personagens'));const count=node('small');heading.append(count);library.append(heading);
 const filters=node('div',null,'home-filters'),search=node('input');search.type='search';search.placeholder='Buscar personagem';search.setAttribute('aria-label',search.placeholder);const system=node('select');for(const v of ['Todos os sistemas','DARK 1.7.1','VOID'])system.add(new Option(v,v));system.setAttribute('aria-label','Filtrar por sistema');filters.append(search,system);library.append(filters);
 const contents=node('div');library.append(contents);
 const saved=profilesIndex.profiles.map(profile=>{const data=readProfileData(profile.id);return {id:profile.id,name:profile.name,system:data?.dataMap?.voidProfileJson?'VOID':'DARK 1.7.1',portrait:data?.portrait,action:()=>enterSheet(profile.id)};});
 try{for(const [key,name] of Object.entries(JSON.parse(localStorage.getItem('void.alpha031.characters')||'{}'))){if(key.startsWith('void.alpha031.')&&localStorage.getItem(key))saved.push({legacyKey:key,name,system:'VOID',sub:'Alpha anterior',action:()=>{localStorage.setItem('void.alpha031.characters.active',key);location.href='void.html';}});}}catch{}
 function draw(){
  contents.replaceChildren();
  const matches=saved.filter(e=>(system.selectedIndex===0||e.system===system.value)&&[e.name,e.system,e.sub].join(' ').toLocaleLowerCase().includes(search.value.trim().toLocaleLowerCase()));
  const total=matches.length;
  const grid=node('div',null,'home-grid');contents.append(grid);
   for(const e of matches){const wrap=node('div',null,'home-card-wrap');grid.append(wrap);const b=button(wrap,'',e.action,'home-card');const art=node('div',null,'home-art');if(e.portrait){const img=node('img');img.src=e.portrait;img.alt='';art.append(img);}else{art.classList.add('home-monogram');art.append(node('span',e.name.split(/ +/).slice(0,2).map(w=>w[0]).join('').toUpperCase()));}
    tiltPortrait(b,art);b.append(art,node('strong',e.name),node('small',e.sub||e.system));
    const remove=button(wrap,'',()=>{
     if(!e.legacyKey){deleteCharacterProfile(e.id,true);return;}
     if(!confirm('Apagar a ficha “'+e.name+'”? Esta ação é permanente.'))return;
     const key='void.alpha031.characters',index=JSON.parse(localStorage.getItem(key)||'{}');
     delete index[e.legacyKey];localStorage.setItem(key,JSON.stringify(index));localStorage.removeItem(e.legacyKey);
     if(localStorage.getItem(key+'.active')===e.legacyKey)localStorage.removeItem(key+'.active');
     openHub();
    },'home-remove');remove.title='Apagar '+e.name;remove.setAttribute('aria-label',remove.title);
    remove.innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7m4-7v7"/></svg>';
   }
  count.textContent=total+(total===1?' ficha':' fichas');if(!total)contents.append(node('p','Nenhuma ficha encontrada.'));
 }
 search.oninput=draw;system.onchange=draw;draw();
}
window.addEventListener('popstate',()=>{if(location.hash==='#guiada')openGuide();else if(location.hash==='#ficha')showSheet();else if(!location.hash||['#personagens','#criar'].includes(location.hash))openHub(location.hash==='#criar');});
window.characterHubOpen=openHub;
const skillDieShapes={
 4:'16,1 31,30 1,30',
 6:'2,2 25,2 25,4 28,4 28,5 30,5 30,30 2,30',
 8:'16,1 24,9 23,11 25,11 31,16 16,31 1,16',
 10:'16,1 30,10 26,21 16,31 6,21 2,10',
 12:'16,1 24.7,7.3 24,9 26.7,8.8 31,12 25,30 7,30 1,12',
 20:'16,1 30,9 30,24 16,31 2,24 2,9'
};
function skillDie(sides){
 const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
 icon.setAttribute('viewBox','0 0 32 32');
 icon.setAttribute('role','img');
 icon.setAttribute('aria-label','d'+sides);
 icon.classList.add('void-die','vd-skill-die');
 const baseline=sides===4?26:sides===12?23:22;
 icon.innerHTML='<polygon points="'+skillDieShapes[sides]+'"/><text x="16" y="'+baseline+'">'+sides+'</text>';
 return icon;
}
function section(parent,title){const s=node('section',null,'vd-section');s.append(node('h3',title));parent.append(s);return s;}
function textField(parent,label,key){const input=node('input');input.value=state[key]||'';input.onchange=()=>{state[key]=input.value;save(false);};field(parent,label,input);}
function adjusted(d,n){return faces[Math.max(0,Math.min(4,faces.indexOf(d)+n))];}
function testDice(p,attr,name){
 const dice=[p.attrs[attr],Math.min(p.skills[name]||4,p.level<3?8:p.level<10?10:12)];
 const index=p.stepTarget==='Atributo'?0:1;
 const steps=p.paranormalStep?[...faces,20]:faces;
 dice[index]=steps[Math.max(0,Math.min(steps.length-1,steps.indexOf(dice[index])+(Number(p.adjust)||0)))];
 return dice;
}
function roll(name,attack){
 const row=catalog.skills.find(r=>r[0]===name);if(!state||!row)return;
 const attr=attributes[state.rollAttr]?state.rollAttr:row[2];
 const sides=testDice(state,attr,name),rolls=sides.map(ddRollSecureDie);
 const total=rolls[0]+rolls[1];
 const damage=attack?Math.max(1,(attack.unarmed?Math.min(...rolls):Math.max(...rolls)+attack.intensity)-attack.protection):null;
 lastResult=(attack?.name||name)+' · '+rolls.join(' + ')+' = '+total+(attack?' · Dano se acertar: '+damage+' VD':'');
 const modal=node('dialog',null,'vd-roll-dialog'),title=node('h2',attack?.name||name),stage=node('div',null,'vd-stage');
 modal.setAttribute('aria-label','Rolagem de '+name);modal.append(title,stage);document.body.append(modal);
 const again=button(modal,'Nova rolagem',()=>{modal.close();roll(name,attack);},'sys-btn');again.hidden=true;
 button(modal,'Fechar',()=>modal.close(),'sys-btn');modal.addEventListener('close',()=>modal.remove(),{once:true});modal.showModal();
 const colors=sides.map(n=>({4:'#91afbe',6:'#eee9da',8:'#d8ad64',10:'#bd947e',12:'#c56a51',20:'#b9abca'})[n]);
 const reveal=()=>{if(!modal.open)return;const summary=node('div',null,'dice-result-box'),formula=node('div',null,'vd-equation');
  sides.forEach((n,i)=>{if(i)formula.append(node('span','+'));const face=node('span',null,'vd-result-face');face.style.setProperty('--face',colors[i]);face.append(node('small',(i?name:attributes[attr])+' · d'+n),node('b',rolls[i]));formula.append(face);});
  formula.append(node('span','='),node('strong',total,'dice-total'));summary.append(formula);
 if(attack)summary.append(node('small','Dano se acertar: '+damage+' VD'));stage.append(summary);
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
 for(let i=0;i<10;i++){const spark=node('i',null,'vd-spark');const angle=Math.random()*Math.PI*2;
 spark.style.setProperty('--dx',Math.cos(angle)*(40+Math.random()*95)+'px');spark.style.setProperty('--dy',Math.sin(angle)*(25+Math.random()*45)+'px');summary.append(spark);spark.onanimationend=()=>spark.remove();}}
 again.hidden=false;const journal=$('voidResult');if(journal){journal.hidden=false;journal.textContent=lastResult;}};
 window.animateVoidDice(sides.map((sides,i)=>({sides,value:rolls[i],color:colors[i]})),stage).then(reveal,reveal);
 sendObsEvent({event:'roll',rollMode:'sum',voidSkill:name,voidAttack:attack,title:attack?.name||name,subtitle:rolls.join(' + ')+' = '+total,rolls,diceSides:sides,chosen:rolls[0],bonus:0,total,critical:false,failure:false});
}
window.voidSkillRoll=roll;
const symbolPalettes={
 classic:['Clássica',['#91afbe','#eee9da','#d8ad64','#bd947e','#c56a51','#b9abca']],
 theme:['Seguir tema',['#91afbe','#eee9da','#d8ad64','#bd947e','#c56a51','#b9abca'].map(base=>'color-mix(in srgb,var(--glow) 42%,'+base+')')],
 spectral:['Espectral',['#89d7cd','#a1c9f3','#bca4ec','#ecb3db','#edabd0','#ebc9ae']],
 mono:['Monocromática',['#a7a7a7','#ededed','#c4c4c4','#dbdbdb','#b4b4b4','#f8f8f8']]
};
const symbolSides=[4,6,8,10,12,20];
function paintSymbols(root,key){
 const colors=symbolPalettes[key][1];
 symbolSides.forEach((side,i)=>root.style.setProperty('--vd-symbol-'+side,colors[i]));
}
function applySymbolPalette(value){
 const key=Object.hasOwn(symbolPalettes,value)?value:'classic';
 paintSymbols($('voidDesk'),key);
 for(const b of $('voidDicePresets').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.palette===key));
}
for(const [key,[name]] of Object.entries(symbolPalettes)){
 const b=button($('voidDicePresets').lastElementChild,'',()=>{if(!state)return;state.symbolPalette=key;applySymbolPalette(key);save(false);},'sys-btn');
 b.dataset.palette=key;b.setAttribute('aria-label',name);b.append(node('span',name));const preview=node('span',null,'vd-symbol-preview');preview.setAttribute('aria-hidden','true');
 paintSymbols(preview,key);for(const side of symbolSides)preview.append(skillDie(side));b.append(preview);
}
function applySurface(value){
 const surface=['clear','glass'].includes(value)?value:'opaque';
 document.body.dataset.voidSurface=surface;
 for(const b of $('voidSurfaceControls').querySelectorAll('button')){
  const active=b.dataset.surface===surface;
  b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));
 }
}
$('voidSurfaceControls').addEventListener('click',event=>{
 const b=event.target.closest('button[data-surface]');if(!state||!b)return;
 state.surface=b.dataset.surface;applySurface(state.surface);save(false);
});
function render(){
 const story=$('voidDesk').querySelector('#charBackground');if(story)$('panel-background').querySelector('.panel-content').append(story);
 const docked=$('voidDesk').querySelector('.vd-inventory');if(docked){docked.classList.remove('vd-inventory');$('panel-inventory').append(docked);}
 const raw=$('voidProfileJson').value,desk=$('voidDesk');document.body.classList.toggle('playing-void',!!raw);desk.hidden=!raw;
 document.querySelectorAll('#brAttributes button:not(.vd-quick)').forEach(b=>b.hidden=!!raw);document.querySelectorAll('#brAttributes .vd-quick').forEach(b=>b.remove());
 if(!raw){state=null;loadedId='';return;}
 state=readVoid(raw);applySurface(state.surface);applySymbolPalette(state.symbolPalette);write(); if(loadedId!==activeProfileId){loadedId=activeProfileId;undoAbility=null;lastResult='';tab='Retrato';}
 const classic=layoutMode==='classic';desk.dataset.layout=layoutMode;if(classic&&tab==='Retrato')tab='Habilidades';
 const p=state;sync();desk.replaceChildren();
 for(const [label,name] of [['Luta','Luta'],['Percepção','Percepção'],['Investigação','Investigação'],['Ocultismo','Ocultismo']])button($('brAttributes'),label,()=>roll(name),'vd-quick');
 const left=node('div'),middle=node('div'),right=node('div');desk.append(left,middle,right);right.className='vd-side';
 const id=section(left,$('charNameInput').value||'Investigador');
 const photo=button(id,'',()=>$('portraitUpload').click(),'vd-photo');const img=$('portraitBoxImg')||document.querySelector('.portrait-box img');const portrait=node('img');const placeholder='void-art/retrato-silhueta.svg';portrait.alt=img?.getAttribute('src')?'Retrato do personagem':'Silhueta de personagem';portrait.onerror=()=>{portrait.onerror=null;portrait.src=placeholder;};portrait.src=img?.getAttribute('src')||(/^lia(?: |$)/i.test($('charNameInput').value.trim())?'void-art/lia.png':placeholder);photo.append(node('span',($('charNameInput').value||'V')[0].toUpperCase()));
 if(classic)photo.replaceChildren(portrait);id.prepend(photo);photo.setAttribute('aria-label','Alterar retrato');const input=node('input');input.value=$('charNameInput').value;input.onchange=()=>{$('charNameInput').value=input.value;$('charNameInput').dispatchEvent(new Event('input',{bubbles:true}));save();};field(id,'Nome',input);
 const player=node('input');player.value=$('charPlayer').value;player.onchange=()=>{$('charPlayer').value=player.value;save(false);};field(id,'Jogador',player);
 choices(id,'Classe',classes,p.class,v=>{p.class=v;p.path=paths[v][0];save();});choices(id,'Vertente',paths[p.class],p.path,v=>{p.path=v;save();});
 numeric(id,'Nível',p.level,1,10,v=>{if(v>p.level)p.resourceAllocationDue=true;p.level=v;p.vdPoints=Math.min(v*2,p.vdPoints);save();});
 textField(id,'Perfil narrativo','profile');choices(id,'Marca',catalog.marks.map(r=>r[0]),p.mark,v=>{p.mark=v;save();});textField(id,'Ocupação','occupation');textField(id,'Motivação','motivation');textField(id,'Âncora','anchor');
 if(editorCharacter!==activeProfileId){editorCharacter=activeProfileId;editing=false;}
 const identityFields=node('div',null,'vd-inline-identity');
 for(const label of [...id.querySelectorAll(':scope > label')])identityFields.append(label);
 id.append(identityFields);
 const editorToggle=button(id,'Modo edição',()=>{editing=!editing;reflectEditing();},'vd-editor-trigger');
 function reflectEditing(){
  desk.classList.toggle('vd-editing',editing);
  editorToggle.setAttribute('aria-pressed',String(editing));
 }
 reflectEditing();
 const by=node('p',null,'vd-byline');by.append(node('b',p.class),node('span',[p.path,p.mark,p.profile,'Nível '+p.level].filter(Boolean).join(' · ')));id.querySelector('h3').after(by);
 const combatKeys=[...Object.keys(p.favorites||{}).filter(k=>p.favorites[k]),...Array.from(document.querySelectorAll('#inventoryList .inventory-item[data-favorite="1"]'),e=>'item:'+e.id)];
 const ordered=[...new Set([...(p.favoriteOrder||[]),...combatKeys])].filter(k=>combatKeys.includes(k));
 if(ordered.length){const hot=node('div',null,'vd-combat-favs');id.append(hot);
  for(const key of ordered.slice(0,4)){const [kind,...parts]=key.split(':'),value=parts.join(':');
   const attack=kind==='attack'&&p.attacks?.find(a=>a.id===value),item=kind==='item'?document.getElementById(value):null;
   if(kind==='attack'&&!attack||kind==='item'&&!item)continue;
   button(hot,attack?.name||item?.querySelector('.item-name')?.textContent||value,()=>{
    if(kind==='skill')return roll(value);if(attack)return roll(attack.skill,attack);if(item){ddUseItem(item.id);return render();}
    tab='Favoritos';render();const row=[...desk.querySelectorAll('.vd-fav-row')].find(r=>r.dataset.favoriteKey===key);if(row){const actions=row.querySelectorAll('.vd-use');if(actions.length===1&&!actions[0].disabled)actions[0].click();else{row.querySelector('details').open=true;row.scrollIntoView({block:'nearest'});}}
   });
  }
 }
 advancement(id,p,()=>save());
 const picker=node('div',null,'vd-layout-picker');picker.setAttribute('role','group');picker.setAttribute('aria-label','Visual da ficha');id.append(picker);
 for(const [mode,label] of [['portrait','Retrato'],['classic','Clássico']]){
  const option=button(picker,label,()=>{
   if(layoutMode===mode)return;
   layoutMode=mode;try{localStorage.setItem(layoutKey,mode);}catch{}
   tab=mode==='classic'?'Habilidades':'Retrato';render();arrive(desk);
   desk.querySelector('.vd-layout-picker [aria-pressed="true"]').focus({preventScroll:true});
  });
  option.setAttribute('aria-pressed',String(mode===layoutMode));option.title='Usar visual '+label;
 }
 id.dataset.voidTarget='panel-id';const stats=section(left,'Atributos');stats.classList.add('vd-stat-grid');
 for(const [key,label] of Object.entries(attributes)){
  const tile=node('div',null,'vd-stat');tile.append(node('span',label),skillDie(p.attrs[key]));const controls=node('div');stats.append(tile);tile.append(controls);
  for(const [sign,delta] of [['−',-1],['+',1]]){const b=button(controls,sign,()=>{p.attrs[key]=Math.max(6,adjusted(p.attrs[key],delta));save();});b.setAttribute('aria-label',(delta>0?'Aumentar ':'Reduzir ')+label);b.disabled=delta<0?p.attrs[key]<=6:p.attrs[key]>=(p.level<4?10:12)||Object.values(p.attrs).reduce((n,v)=>n+(v-6)/2,0)>=2+Math.floor(p.level/4);}
 }
 function showSteps(group,balance){
  if(balance<=0)return;
  const badge=button(group,balance+(balance===1?' passo disponível':' passos disponíveis'),()=>{editing=true;reflectEditing();group.querySelector('button[aria-label^="Aumentar"]:not(:disabled),select')?.focus();},'vd-step-balance');
  badge.title='Distribuir passos';
 }
 showSteps(stats,2+Math.floor(p.level/4)-Object.values(p.attrs).reduce((n,v)=>n+(v-6)/2,0));
 stats.append(node('small',Object.values(p.attrs).reduce((sum,n)=>sum+(n-6)/2,0)+' de '+(2+Math.floor(p.level/4))+' passos de atributo'));
 const radar=node('dialog',null,'vd-overall');radar.setAttribute('aria-label','Perfil de atributos');
 const keys=Object.keys(attributes),values=keys.map(k=>Number(p.attrs[k])||6);
 const trainingByAxis=keys.map(key=>{
  const group=catalog.skills.filter(([, ,attr])=>attr===key);
  const dice=group.map(([name])=>Math.min(p.level<3?8:p.level<10?10:12,p.skills[name]||4));
  return {count:dice.filter(v=>v>4).length,total:dice.length,fraction:dice.reduce((sum,v)=>sum+(v-4)/8,0)/dice.length};
 });
 // Each axis uses the same scale, irrespective of the size of its skill group.
 const axes=values.map((value,i)=>value*.7+12*.3*trainingByAxis[i].fraction);
 const score=Math.round(axes.reduce((a,b)=>a+b,0)/36*100);
 const trigger=button(id,'Overall · '+score,()=>radar.showModal(),'vd-overall-launch');trigger.setAttribute('aria-haspopup','dialog');
 radar.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();radar.close();}});
 const heading=node('header');heading.append(node('span','Overall'),node('strong',String(score)),node('small','/ 100'));
 button(heading,'Fechar',()=>radar.close());radar.append(heading);
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 280 193');svg.setAttribute('role','img');
 svg.setAttribute('aria-label',keys.map((k,i)=>attributes[k]+' d'+values[i]+', '+trainingByAxis[i].count+' perícias treinadas de '+trainingByAxis[i].total).join('; '));
 function mark(tag,props,label){
  const el=document.createElementNS(svg.namespaceURI,tag);
  for(const [k,v] of Object.entries(props))el.setAttribute(k,v);
  if(label)el.textContent=label;svg.append(el);return el;
 }
 function point(i,v){const angle=-Math.PI/2+i*2*Math.PI/3;return [140+Math.cos(angle)*v*6.4,110+Math.sin(angle)*v*6.4];}
 const trace=vs=>vs.map((v,i)=>point(i,v).join(',')).join(' ');
 for(const v of [2,4,6,8,10,12])mark('polygon',{points:trace([v,v,v]),class:'radar-ring'});
 keys.forEach((k,i)=>{const [x,y]=point(i,12);mark('line',{x1:140,y1:110,x2:x,y2:y,class:'radar-axis'});});
 mark('polygon',{points:trace(axes),class:'radar-current'});
 mark('polygon',{points:trace([4.2,4.2,4.2]),class:'radar-base'});
 keys.forEach((k,i)=>{
  const [cx,cy]=point(i,axes[i]);mark('circle',{cx,cy,r:3.5,class:'radar-dot'});
  mark('text',{x:[140,218,62][i],y:[21,174,174][i],'text-anchor':'middle'},attributes[k].toUpperCase()+'  d'+values[i]);
 });
 const legend=node('footer');legend.append(node('span','Base d6'),node('span','Atual'));
 const breakdown=node('div',null,'vd-overall-training');
 keys.forEach((key,i)=>{const t=trainingByAxis[i];breakdown.append(node('span',key+' · '+t.count+'/'+t.total+' treinadas'));});
 const explanation=node('p','Cada eixo combina 70% do atributo e 30% do treino nas perícias ligadas a ele. Cada passo acima de d4 conta igualmente. A linha base representa d6 sem treino.');
 radar.append(svg,legend,breakdown,explanation);id.append(radar);
 function star(parent,key,title){
  p.favorites??={};const on=!!p.favorites[key];
  const b=button(parent,on?'★':'☆',e=>{e.preventDefault();e.stopPropagation();if(on)delete p.favorites[key];else p.favorites[key]=true;save();},'vd-pin');
  b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="'+(on?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" width="15" height="15"><path d="m12 2.5 2.9 6.1 6.7 1-4.8 4.7 1.1 6.7-5.9-3.2-5.9 3.2 1.1-6.7-4.8-4.7 6.7-1z"/></svg>';
  b.setAttribute('aria-label',(on?'Desfavoritar ':'Favoritar ')+title);b.setAttribute('aria-pressed',String(on));
 }
 const resources=section(left,'Recursos');resources.dataset.voidTarget='panel-vitals';numeric(resources,'Extras em Vida · de '+2*p.level,p.vdPoints,0,2*p.level,v=>{p.vdPoints=v;p.resourceAllocationDue=false;save();});resources.append(node('small',(2*p.level-p.vdPoints)+' extras em Sanidade'));
 if(+$('vd_atual').value<=0)resources.append(node('strong',+$('vd_atual').value===-3?'Morto':'Caído'));
 const conditions=detail(resources,'Condições','Marque as condições em efeito.');p.conditions??={};
 for(const [name,rule,end] of catalog.conditions){const box=node('input');box.type='checkbox';box.checked=!!p.conditions[name];box.onchange=()=>{p.conditions[name]=box.checked;save();};field(conditions,name,box).title=rule+' · '+end;}

 const settings=node('details',null,'vd-resource-settings');settings.append(node('summary','Ajustes e condições'));resources.append(settings);for(const el of [...resources.children])if(el===conditions||el.matches('label,small'))settings.append(el);
 const quick=node('div',null,'vd-vitals-quick');resources.prepend(quick);
 const ciQuick=classes.indexOf(p.class),meterName=['Ímpeto','Preparos'][ciQuick],cap=[3,p.level===10?3:2,4][ciQuick];
 function quickRow(title,value,max,min,change){
  const row=node('div'),pair=node('span',null,'vd-current'),input=node('input');
  input.type='number';input.min=min;input.max=max;input.step=1;input.value=value;input.setAttribute('aria-label',title+' atual');
  function applyValue(next,buttonLabel){
   const previousWidth=row.querySelector('.bar-fill').getBoundingClientRect().width;
   const object=['VD','SAN'].includes(title)?'tracks':'meters',key=title==='VD'?'vd':title==='SAN'?'san':title;
   undoAbility={name:title,before:[[object,key,p[object][key]]]};change(next);save(true,true);
   const current=desk.querySelector('.vd-vitals-quick input[aria-label="'+title+' atual"]');
   const updated=current.closest('.vd-current').parentElement;
   const fill=updated.querySelector('.bar-fill');
   if(!reducedMotion.matches&&fill.animate&&previousWidth!==fill.getBoundingClientRect().width){
    fill.animate([{width:previousWidth+'px'},{width:fill.style.width}],{duration:190,easing:'ease-out'});
   }
   if(buttonLabel){
    const action=updated.querySelector('button[aria-label="'+buttonLabel+'"]');
    (action.disabled?current:action).focus({preventScroll:true});
   }
  }
  const commit=()=>{const n=input.valueAsNumber;if(!Number.isFinite(n)){input.value=value;return;}const next=Math.max(min,Math.min(max,Math.trunc(n)));input.value=next;if(next!==value)applyValue(next);};
  input.onchange=commit;input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();input.blur();}};
  pair.append(input,node('span',' / '+max));row.append(node('b',title),pair);
  for(const delta of [-1,1]){const btn=button(row,delta===1?'+':'−',()=>applyValue(value+delta,btn.getAttribute('aria-label')));btn.disabled=value+delta<min||value+delta>max;btn.setAttribute('aria-label',(delta===1?'Aumentar ':'Reduzir ')+title);}
  const track=node('span',null,'bar-bg'),fill=node('span',null,'bar-fill');track.append(fill);row.append(track);quick.append(row);
  const percent=Math.max(0,100*value/max);setBarVisual(fill,percent,(['Vida','Sanidade'].includes(title)&&percent<=50)?'var(--alert-color)':'var(--menu-accent)');
 }
 function previewScene(lines,apply){
  const dialog=node('dialog',null,'vd-scene-preview');dialog.setAttribute('aria-label','Mudanças de cena');document.body.append(dialog);
  dialog.append(node('h3','Mudanças de cena'));for(const line of lines)dialog.append(node('p',line));
  button(dialog,'Cancelar',()=>dialog.close());button(dialog,'Confirmar',()=>{dialog.close();apply();});
  dialog.onclose=()=>dialog.remove();dialog.showModal();
 }
 button(settings,'Concluir cena segura (+2 SAN)',()=>{const old=+$('san_atual').value,next=Math.min(+$('san_max').value,old+2);previewScene(['Sanidade: '+old+' → '+next],()=>{undoAbility={name:'Sanidade',before:[['tracks','san',p.tracks.san]]};p.tracks.san=next;save(true,true);});});
 for(const [k,title] of Object.entries({vd:'Vida',san:'Sanidade'}))quickRow(k==='vd'?'VD':'SAN',+$(k+'_atual').value,+$(k+'_max').value,k==='vd'?-3:0,v=>p.tracks[k]=v);
 if(ciQuick<2)quickRow(meterName,p.meters[meterName]??(ciQuick===1?cap:ciQuick===0&&p.level===10?1:0),cap,0,v=>p.meters[meterName]=v);
 if(ciQuick<2){
  const meterRow=quick.lastElementChild;
  const marks=node('span',null,ciQuick===0?'vd-cuts':'vd-tokens');marks.setAttribute('aria-hidden','true');
  const current=Number(meterRow.querySelector('input').value);
  for(let i=0;i<cap;i++){const tick=node('i');tick.classList.toggle('filled',i<current);marks.append(tick);}
  meterRow.querySelector('b').append(marks);
 }else{
  const sigil=node('span',({Morte:'◒',Renascimento:'◇',Alma:'✧'})[p.mark],'vd-sigil');sigil.title='Marca de '+p.mark;
  quick.children[1].querySelector('b').append(sigil);
  if(undoAbility?.spell&&!reducedMotion.matches)sigil.animate([{opacity:.4,transform:'scale(.85)'},{opacity:1,transform:'scale(1.18)'},{transform:'scale(1)'}],{duration:420});
 }
 if(undoAbility){button(resources,'Desfazer · '+undoAbility.name,()=>{for(const [object,key,old] of undoAbility.before){if(old===undefined)delete p[object][key];else p[object][key]=old;}save();},'vd-undo');}
 const mods=section(middle,'Modificadores de perícias');mods.classList.add('vd-mods');const controls=node('div',null,'vd-roll-controls');mods.append(controls);
 choices(controls,'Aplicar passos ao',['Perícia','Atributo'],p.stepTarget||'Perícia',v=>{p.stepTarget=v;save();});
 choices(controls,'Atributo do teste',['Usual',...Object.keys(attributes)],p.rollAttr||'Usual',v=>{p.rollAttr=v;save();});
 const flags=node('div');controls.append(flags);
 for(const [k,label] of [['paranormalStep','Elevação paranormal até d20']]){
 const box=node('input');box.type='checkbox';box.checked=!!p[k];box.onchange=()=>{p[k]=box.checked;save();};field(flags,label,box);}
 const steps=node('div');controls.append(steps);steps.append(node('small','Passos do teste'));const stepper=node('div');steps.append(stepper);
 for(const delta of [-1,1]){if(delta===1)stepper.append(node('b',p.adjust>0?'+'+p.adjust:p.adjust));const btn=button(stepper,delta<0?'−':'+',()=>{p.adjust+=delta;save();});btn.disabled=Math.abs(p.adjust+delta)>2;btn.setAttribute('aria-label',delta<0?'Reduzir passo':'Elevar passo');}
 const res=node('output',lastResult);res.id='voidResult';res.setAttribute('aria-live','polite');res.hidden=!lastResult;mods.append(res);
  const skills=section(middle,'Perícias');skills.dataset.voidTarget='panel-skills';const spent=Object.values(p.skills).reduce((sum,v)=>sum+faces.indexOf(v),0);showSteps(skills,p.attrs.RAZ+2*p.level-spent);skills.append(node('small',spent+' de '+(p.attrs.RAZ+2*p.level)+' passos distribuídos'));
 skills.append(node('small','Treino da classe · '+catalog.training.find(r=>r[0]===p.class)[1]+' em d8 ou mais.'));
 
 const list=node('div',null,'vd-skill-list');skills.append(list);for(const [name,desc,usual] of [...catalog.skills].sort((x,y)=>x[0].localeCompare(y[0],'pt-BR'))){const r=node('div',null,'vd-skill');const a=attributes[p.rollAttr]?p.rollAttr:usual,trained=p.skills[name]||4;const b=button(r,null,()=>roll(name));b.title=desc;b.onclick=()=>{list.querySelector('.selected')?.classList.remove('selected');r.classList.add('selected');roll(name);};b.append(node('span',name,'vd-skill-name'),skillDie(testDice(p,a,name)[1]),node('span','+'),skillDie(testDice(p,a,name)[0]),node('small',a));const level=node('select');faces.filter(n=>n<=(p.level<3?8:p.level<10?10:12)&&(n<=trained||(n-trained)/2<=p.attrs.RAZ+2*p.level-spent)).forEach(n=>level.add(new Option('d'+n,n)));level.value=Math.min(trained,p.level<3?8:p.level<10?10:12);level.title='Treino de '+name;level.setAttribute('aria-label',level.title);level.onchange=()=>{p.skills[name]=+level.value;save();};r.append(level);star(r,"skill:"+name,name);list.append(r);}
 const filter=node('input');filter.type='search';filter.placeholder='Buscar perícia';filter.setAttribute('aria-label','Buscar perícia');list.before(filter);filter.oninput=()=>{for(const row of list.children)row.hidden=!row.textContent.toLowerCase().includes(filter.value.toLowerCase());};

 const modFold=node('details',null,'vd-mod-fold');modFold.append(node('summary','Modificadores da rolagem'));mods.prepend(modFold);
 for(const child of [...mods.children])if(child!==modFold&&child!==res&&child.tagName!=='H3')modFold.append(child);
 const rail=node('nav',null,classic?'vd-classic-tabs':'vd-rail');rail.setAttribute('aria-label','Painéis do investigador');right.append(rail);
 const icons={Favoritos:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',Habilidades:'M3 4q5-2 9 1q4-3 9-1v14q-5-2-9 1q-4-3-9-1z M12 5v14',Equipamentos:'M3 8h18v12H3z M8 8V5h8v3 M3 12h18',Caso:'M4 5h7l2 3h7v11H4z',Antecedentes:'M6 3h12v18H6z M9 8h6 M9 12h6 M9 16h4'};
 for(const [name,path] of Object.entries(icons)){const b=button(rail,'',()=>{tab=!classic&&tab===name?'Retrato':name;render();const side=desk.querySelector('.vd-side');arrive(side.lastElementChild,5);side.querySelector('[aria-label="'+name+'"]').focus({preventScroll:true});});b.title=name;b.setAttribute('aria-label',name);b.setAttribute('aria-pressed',String(tab===name));if(classic)b.textContent=name;else b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>';}
 if(tab==='Retrato'){const frame=button(right,'',()=>$('portraitUpload').click(),'vd-hero');frame.append(portrait);frame.setAttribute('aria-label','Alterar retrato do investigador');return;}
 const tools=section(right,tab);
 tools.dataset.voidTarget='panel-abilities';if(tab==='Caso'){
 const caseData=p.caseFile??={name:'',pressure:0,clues:'',evidence:''};
 const title=node('input');title.value=caseData.name;field(tools,'Nome do caso',title);title.onchange=()=>{caseData.name=title.value;save(false);};
 numeric(tools,'Pressão anunciada',caseData.pressure,0,6,v=>{caseData.pressure=v;save();});
 const meter=node('div',null,'vd-pressure');for(let i=0;i<6;i++){const mark=node('i');if(i<caseData.pressure)mark.className='lit';meter.append(mark);}tools.append(meter);
 button(tools,'Abrir painel do investigador',()=>navTo('board'),'sys-btn');
 if(caseData.clues||caseData.evidence){
  const archive=detail(tools,'Anotações anteriores','');
  for(const [key,label] of [['clues','Pistas'],['evidence','Evidências']])if(caseData[key])archive.append(node('strong',label),node('p',caseData[key]));
 }
 return;
 }
 if(tab==='Antecedentes'){const story=$('charBackground');story.setAttribute('aria-label','Antecedentes e história');tools.append(story);return;}
 if(tab==='Equipamentos'){
 const gear=section(tools,'Equipamento em uso');
 choices(gear,'Proteção equipada',['Vestuário comum','Vestuário reforçado','Proteção leve','Proteção intermediária','Proteção pesada','Armadura paranormal'],p.armor||'Vestuário comum',v=>{p.armor=v;save();});
 if(p.armor==='Armadura paranormal')numeric(gear,'Proteção do item',p.specialArmor||0,0,99,v=>{p.specialArmor=v;save();});
 const protection=({'Vestuário reforçado':1,'Proteção leve':1,'Proteção intermediária':2,'Proteção pesada':3,'Armadura paranormal':p.specialArmor||0})[p.armor]||0;
 gear.append(node('p','Proteção: '+protection+(p.armor==='Proteção pesada'?' · Redução em Furtividade quando o volume ou ruído interferir.':'')));
 const backpack=node('input');backpack.type='checkbox';backpack.checked=!!p.backpack;field(gear,'Mochila em uso (+3 de capacidade; registre o item de 1 Espaço no inventário)',backpack);backpack.onchange=()=>{p.backpack=backpack.checked;save();};
 if(p.class==='Técnico')gear.append(node('small','Inventário Otimizado · +3 Espaços de carga.'));
 const tune=detail(tools,'Sintonia','Até dois itens. Troque a sintonia durante uma pausa segura de dez minutos.');
 p.tuned??=['',''];for(let i=0;i<2;i++){const names=['',...catalog.enchants.map(r=>r[0]).filter(n=>n!==p.tuned[1-i])];choices(tune,'Encantamento '+(i+1),names,p.tuned[i],v=>{p.tuned[i]=v;save();});const item=catalog.enchants.find(r=>r[0]===p.tuned[i]);if(item)detail(tune,item[0],item[2]);}
 const attacks=section(tools,'Ataques');p.attacks??=[];
  for(const attack of p.attacks){
   const row=detail(attacks,attack.name,attack.skill+' · Intensidade +'+attack.intensity);
   numeric(row,'Proteção do alvo',attack.protection,0,20,v=>{attack.protection=v;save(false);});
   attack.id??=crypto.randomUUID();star(row.firstChild,'attack:'+attack.id,attack.name);button(row,'Rolar ataque',()=>roll(attack.skill,attack));button(row,'Remover',()=>{p.attacks.splice(p.attacks.indexOf(attack),1);save();});
  }
  const add=detail(attacks,'Novo ataque','');const n=node('input');field(add,'Nome do ataque',n);let skill='Luta',intensity=1,unarmed=false;choices(add,'Tipo',['Armado','Desarmado'],'Armado',v=>unarmed=v==='Desarmado');
  choices(add,'Perícia',['Luta','Pontaria'],skill,v=>skill=v);numeric(add,'Intensidade',1,0,20,v=>intensity=v);
  button(add,'Guardar ataque',()=>{if(n.value.trim()){p.attacks.push({name:n.value.trim(),skill,intensity,unarmed,dt:7,protection:0});save();}});
  const inv=$('panel-inventory').querySelector('.panel-content');if(inv){inv.classList.add('vd-inventory');tools.prepend(inv);}window.mountInventoryTrial(tools,p,save,node,button);return;}
 function ability(parent,title,rule){
  const entry=node('details',null,'vd-ability');
  entry.append(node('summary',title));
  if(rule)entry.append(node('p',rule));
  parent.append(entry);entry.dataset.ability=title;return entry;
 }
 const custom=ability(tools,'Habilidades pessoais','Registre habilidades concedidas pela mesa.');p.custom??=[];
 for(const item of p.custom){const entry=ability(custom,item.name,item.rule);button(entry,'Remover',()=>{p.custom.splice(p.custom.indexOf(item),1);save();});}
 const cname=node('input'),crule=node('textarea');field(custom,'Nome',cname);field(custom,'Custo, momento e efeito',crule);
 button(custom,'Adicionar habilidade',()=>{if(cname.value.trim()){p.custom.push({name:cname.value.trim(),rule:crule.value.trim()});save();}});
 const ci=classes.indexOf(p.class),meter=['Ímpeto','Preparos'][ci],max=[3,p.level===10?3:2,4][ci],start=ci===1?max:ci===0&&p.level===10?1:0;
 if(ci===1){
 const specialties=ability(tools,'Especialidades','Escolha duas perícias treinadas em d6 ou mais. O Operador inclui Pontaria.');
 const options=catalog.skills.map(r=>r[0]).filter(n=>p.skills[n]>=6);p.specialties??=['',''];
 if(p.path==='Operador')p.specialties[0]='Pontaria';
 for(let i=0;i<2;i++){const select=choices(specialties,'Especialidade '+(i+1),['',...options.filter(n=>n!==p.specialties[1-i])],p.specialties[i],v=>{p.specialties[i]=v;save();});
 if(!options.includes(p.specialties[i])&&p.specialties[i])specialties.append(node('small','Treine '+p.specialties[i]+' em d6 ou mais.'));if(i===0&&p.path==='Operador')select.disabled=true;}
 }
 if(ci<2){numeric(tools,meter+' / '+max,p.meters[meter]??start,0,max,v=>{p.meters[meter]=v;save();});
 const track=node('div',null,'vd-meter');track.setAttribute('aria-hidden','true');for(let i=0;i<max;i++){const tick=node('i');tick.classList.toggle('filled',i<(p.meters[meter]??start));track.append(tick);}tools.append(track);} 
 if(ci<2||p.level===10)button(tools,'Iniciar cena',()=>{
  const lines=ci<2?[meter+': '+(p.meters[meter]??start)+' → '+start]:[];
  const restored=Object.keys(p.sceneUses||{}).filter(k=>p.sceneUses[k]);
  if(p.discountUsed)restored.push('Desconto da cena');if(p.manifestUsed)restored.push('Manifestação');
  lines.push(restored.length?'Voltam a ficar disponíveis: '+restored.join(', '):'Nenhum uso por cena gasto.');
  previewScene(lines,()=>{p.sceneUses={};if(ci<2)p.meters[meter]=start;p.discountUsed=false;p.manifestUsed=false;save();});
 });
 const search=node('input');search.type='search';search.placeholder='Buscar habilidade';search.setAttribute('aria-label',search.placeholder);tools.prepend(search);

 function quickUse(entry,label,changes,disabled=false){
  const heading=entry.querySelector('summary');
  const use=button(heading,label,e=>{
   e.preventDefault();e.stopPropagation();
   const before=changes.map(([object,key])=>[object,key,p[object]?.[key]]);
   for(const [object,key,value] of changes){p[object]??={};p[object][key]=value;}
   undoAbility={name:heading.firstChild.textContent,spell:label.startsWith('Conjurar'),before};save(true,true);
  },'vd-use');
  use.disabled=disabled;
 }
 function meterAction(entry,cost,once=false){
  const value=p.meters[meter]??start,key=entry.firstChild.textContent;
  const changes=[['meters',meter,value-cost]];
  if(once)changes.push(['sceneUses',key,true]);
  quickUse(entry,'Usar · '+cost+' '+(meter==='Preparos'&&cost===1?'Preparo':meter),changes,value<cost||Boolean(once&&p.sceneUses?.[key]));
 }

 const costs={'Escanear':1,'Ritmo Implacável':1,'Plano Completo':2,'Calibrar':1};
 for(const [,title,rule] of powersFor(p)){
  const entry=ability(tools,title,rule);
  if(costs[title])meterAction(entry,costs[title],rule.includes('Uma vez por cena'));
 }
 if(p.level===10)ability(tools,'Mestria',catalog.mastery[ci]);
 for(const [title,...rule] of catalog.actions[ci]){
  const entry=ability(tools,title.replace(/\s*\(\d+\)$/,''),rule.join(' '));
  const cost=title.match(/\((\d+)\)$/);
  if(cost&&ci<2)meterAction(entry,+cost[1],rule.join(' ').includes('Uma vez por cena'));
  if(title==='Segundo Fôlego'){
   const current=p.meters[meter]??start,san=+$('san_atual').value;
   quickUse(entry,'Usar · 2 SAN',[['tracks','san',san-2],['meters',meter,current+1],['sceneUses',title,true]],current>=max||san<2||p.sceneUses?.[title]);
  }
 }
 function spend(entry,label,cost){
   const san=+$('san_atual').value;quickUse(entry,label,[['tracks','san',san-cost]],san<cost);
 }
 if(ci<2){
 const options=catalog.manifest[ci].filter(([name])=>name.startsWith(p.mark));
 const k=p.class+' '+p.mark;p.manifestChoice??={};
 const chosen=options.find(([n])=>n===p.manifestChoice[k])||options[0];
 const entry=ability(tools,ci===0?'Incorporação':'Instrumentalização',chosen[1]);
 choices(entry,'Manifestação',options.map(r=>r[0]),chosen[0],v=>{p.manifestChoice[k]=v;save();});
 for(const [i,cost] of [2,3,5].entries()){if(p.level<[1,5,9][i])continue;
 entry.append(node('p',chosen[i+2]));
 const b=button(entry,p.manifestUsed?'Usada nesta cena':'Ativar · '+cost+' SAN',()=>{p.tracks.san=+$('san_atual').value-cost;p.manifestUsed=true;save();});
 b.disabled=p.manifestUsed||+$('san_atual').value<cost;}
 }
 for(const [title,rule] of catalog.apt)if(p.level>=2&&p.apt[title])ability(tools,title,rule.split('APRIMORAMENTO — ')[0]);
 if(ci===2||(p.level>=2 && p.skills.Ocultismo>=6 && p.apt['Iniciação Oculta'])){
  const list=ability(tools,'Conjurações de '+p.mark,ci===2?'Duas no nível 1 e mais uma nos níveis 3, 5, 7, 9 e 10.':'Escolha uma Conjuração de Grau I.');
  const spells=[...catalog.spells[p.mark],...catalog.spells.Universal];
  const slots=ci===2?[1,p.level>=8?2:1,...[3,5,7,9,10].filter(n=>p.level>=n).map(n=>n<5?1:n<9?2:3)]:p.level>=6&&p.skills.Ocultismo>=8&&p.apt['Domínio Oculto']?[1,2]:[1];
  const degree=rule=>rule.match(/Grau (I+)/i)[1].length;
  for(const [title,rule] of spells){
   if(degree(rule)>Math.max(...slots))continue;
   const box=node('input');box.type='checkbox';box.checked=!!p.known[title];
   const used=spells.filter(([n])=>p.known[n]||n===title).map(([,r])=>degree(r));
   box.disabled=!box.checked && slots.some(g=>used.filter(v=>v>=g).length>slots.filter(v=>v>=g).length);
   box.onchange=()=>{p.known[title]=box.checked;save();};field(list,title,box);
   if(box.checked){const entry=ability(tools,title,rule),costLine=rule.match(/Custo:\s*([^\n]+)/i)?.[1]||'',costs=costLine.match(/\d+/g)?.map(Number)||[],cost=costs[0];for(const value of costs)spend(entry,'Conjurar · '+value+' SAN',value);
    if(cost>1 && !['Vitalidade','Pulso de Apoio'].includes(title)){
     const reduction=ci===2&&p.level===10&&!/recuper(?:a|e|ar)[^.\n]{0,55}(SAN|Sanidade)/i.test(rule)?2:0;
     if(reduction&&!p.discountUsed){const discounted=Math.max(1,cost-reduction);const b=button(entry,'Usar desconto da cena · '+discounted+' SAN',()=>{const san=+$('san_atual').value;if(san>=discounted){p.discountUsed=true;p.tracks.san=san-discounted;save();}});b.disabled=+$('san_atual').value<discounted;}
    }
    if(rule.includes('Sustentada'))spend(entry,'Sustentar · 1 SAN',1);
   }
  }
 }
 tools.append(custom);
 const abilities=[...tools.querySelectorAll('.vd-ability')].filter(e=>!['Habilidades pessoais','Especialidades','Aptidões gerais','Mestria'].includes(e.dataset.ability)&&!e.dataset.ability.startsWith('Conjurações de '));
 for(const entry of abilities)star(entry.firstChild,'ability:'+entry.dataset.ability,entry.dataset.ability);
 if(tab==='Favoritos'){
  tools.replaceChildren();const rows=[];
  function add(key,label,run,content){rows.push({key,label,run,content});}
  for(const [name] of catalog.skills)if(p.favorites?.['skill:'+name])add('skill:'+name,name,()=>roll(name));
  for(const a of p.attacks||[])if(p.favorites?.['attack:'+a.id])add('attack:'+a.id,a.name,()=>roll(a.skill,a));
  for(const el of document.querySelectorAll('#inventoryList .inventory-item[data-favorite="1"]'))add('item:'+el.id,el.querySelector('.item-name').textContent,()=>{ddUseItem(el.id);render();});
  for(const entry of abilities)if(p.favorites?.['ability:'+entry.dataset.ability])add('ability:'+entry.dataset.ability,entry.dataset.ability,null,entry);
  const rank=k=>{const i=(p.favoriteOrder||[]).indexOf(k);return i<0?Infinity:i;};rows.sort((a,b)=>rank(a.key)-rank(b.key));
  rows.forEach(({key,label,run,content},i)=>{
   const row=node('div',null,'vd-fav-row');row.dataset.favoriteKey=key;tools.append(row);
   if(content)row.append(content);else button(row,label,run);
   for(const delta of [-1,1]){const ctrl=button(row,delta<0?'↑':'↓',()=>{const order=rows.map(r=>r.key);[order[i],order[i+delta]]=[order[i+delta],order[i]];p.favoriteOrder=order;save();});
    ctrl.disabled=!rows[i+delta];ctrl.setAttribute('aria-label',(delta<0?'Subir ':'Descer ')+label);}
  });
  if(!tools.childElementCount)tools.append(node('p','Marque uma estrela em uma perícia, habilidade, ataque ou item para encontrá-lo aqui.'));
  return;
 }
 search.oninput=()=>{for(const d of tools.querySelectorAll(':scope > .vd-ability'))d.hidden=!d.textContent.toLocaleLowerCase().includes(search.value.toLocaleLowerCase());};
}
window.printVoidSheet=(root,mode,items)=>{
 const p=state,blank=mode==='blank',current=mode==='complete',esc=pdfEscape;
 const val=v=>blank?'________':esc(String(v??''));
 const page=(n,title,body)=>'<article class="pdf-page"><header class="pdf-header"><div class="pdf-kicker">VOID · '+title+'</div><div class="pdf-name">'+val($('charNameInput').value)+'</div><div class="pdf-meta">'+val([p.class,p.path,p.profile,p.mark,'Nível '+p.level].join(' · '))+'</div></header>'+body+'<footer class="pdf-footer">'+n+' / 2</footer></article>';
 const startingName=k=>$(p.startingItemIds?.[k])?.querySelector('.item-name')?.textContent||'';
 const block=(t,content)=>'<section class="pdf-section"><h2>'+t+'</h2>'+content+'</section>';
 const list=rows=>rows.map(([k,v])=>'<div class="pdf-skill"><span>'+esc(k)+'</span><b>'+val(v)+'</b></div>').join('');
 root.innerHTML=page(1,'Recursos e testes',block('Atributos',list(Object.entries(attributes).map(([k,v])=>[v,'d'+p.attrs[k]])))+block('Recursos',list(['vd','san'].map(k=>[k.toUpperCase(),(current?$(k+'_atual').value:'___')+' / '+$(k+'_max').value])))+block('Perícias',list(catalog.skills.map(([n,,a])=>[n,'d'+(p.skills[n]||4)+' + d'+p.attrs[a]+' · '+a]))))+page(2,'Habilidades e equipamento',block('Habilidades',list(powersFor(p).map(([lvl,title])=>['Nível '+lvl,title])))+block('Conjurações e aptidões',val([...Object.keys(p.known).filter(k=>p.known[k]),...Object.keys(p.apt).filter(k=>p.apt[k])].join(' · ')))+block('Identidade e posses',list([['Ocupação',p.occupation],['Âncora',p.anchor],['Posses',['posse1','posse2'].map(startingName).filter(Boolean).join(' · ')],['Ferramenta',startingName('tool')]]))+block('Inventário',items));
};
window.openVoidRules=()=>{
 const dlg=$('characterHub');$('hubTitle').textContent='Regras do VOID';const body=$('hubBody');body.replaceChildren();
 const filter=node('input');filter.type='search';filter.placeholder='Buscar regra, poder ou equipamento';filter.setAttribute('aria-label',filter.placeholder);body.append(filter);
 const groups=[];
 for(const [title,rows] of Object.entries(voidQuickRules)){const group=detail(body,title,'');const entries=rows.map(([label,...rule])=>detail(group,label,rule.join(' · ')));groups.push({group,entries});}
 const empty=node('p','Nenhuma regra encontrada.');empty.hidden=true;body.append(empty);
 const fold=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 filter.oninput=()=>{const term=fold(filter.value.trim());let total=0;for(const {group,entries} of groups){let count=0;for(const entry of entries){entry.hidden=!fold(entry.textContent).includes(term);if(!entry.hidden)count++;}group.hidden=!count;group.open=!!term&&!!count;total+=count;}empty.hidden=total>0;};
 button(body,'Voltar à ficha',()=>dlg.close());if(!dlg.open)dlg.showModal();
};
window.renderVoidDesk=render;
window.addEventListener('load',()=>{render();if(location.hash==='#guiada')openGuide();else if((!location.hash&&!location.search)||['#personagens','#criar'].includes(location.hash))openHub(location.hash==='#criar');});
new MutationObserver(()=>{if(state)render();}).observe(document.querySelector('.portrait-box img'),{attributes:true,attributeFilter:['src']});
})();

