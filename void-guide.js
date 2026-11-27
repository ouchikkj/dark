'use strict';
window.buildVoidGuide=function({root,name,initial,catalog,paths,attributes,node,button,field,skillDie,advancement,exit,finish}){
 const key='void.creation.alpha8.v1',steps=['Identidade','Classe','Atributos','Perícias','Marca','Posses','Revisão'];
 const roles={
  Brutalista:['Segurar a linha','Quando a criatura avança, você fica entre ela e o grupo. Use Ímpeto para superar perigos.',['Luta','Vigor','Atletismo','Percepção']],
  Técnico:['Encontrar uma saída','O elevador parou. Você examina o painel e gasta um Preparo para providenciar uma ferramenta.',['Investigação','Tecnologia','Percepção','Pontaria']],
  Paranormalista:['Ouvir o Vazio','Uma voz atravessa a estática. Você gasta Sanidade para perceber ou alterar o que os outros mal conseguem ver.',['Ocultismo','Disciplina','Intuição','Investigação']]
 };
 let draft={name,step:0,p:initial()};
 try{const saved=JSON.parse(localStorage.getItem(key));if(saved?.p?.alpha===8&&(paths[saved.p.class]||saved.p.class==='')&&(!name||name===saved.name))draft=saved;}catch{}
 const p=draft.p;
 const attributeBudget=()=>2+Math.floor(p.level/4);
 const skillLimit=()=>p.level<3?8:p.level<10?10:12;
 const slots=()=>[1,p.level>=8?2:1,...[3,5,7,9,10].filter(n=>p.level>=n).map(n=>n<5?1:n<9?2:3)];
 const degree=r=>r.match(/Grau (I+)/i)[1].length;
 let readingImage=false;
 function persist(){try{localStorage.setItem(key,JSON.stringify(draft));}catch{}}
 function recommended(){
  p.skills={};const order=[...new Set([...roles[p.class][2],...catalog.skills.map(r=>r[0])])];
  let remaining=p.attrs.RAZ+2*p.level;
  for(const skill of order){if(!remaining)break;const points=Math.min(remaining,Object.keys(p.skills).length<2?2:1);p.skills[skill]=4+2*points;remaining-=points;}
  while(remaining>0){for(const n of order){if(!remaining)break;if(p.skills[n]<skillLimit()){p.skills[n]+=2;remaining--;}}}
  p.specialties=p.class==='Técnico'?(p.path==='Operador'?['Pontaria','Investigação']:['Investigação','Tecnologia']):[];
 }
 function applyClass(c){
  p.class=c;p.path='';p.specialties=['',''];
  p.known={};p.manifestChoice={};
 }
 const suggested=c=>({COR:c==='Paranormalista'?6:8,RAZ:c==='Brutalista'?6:8,ESP:c==='Técnico'?6:8});
 if(!draft.manualAttributes){
  const preset=suggested(p.class);
  if(!draft.started||(draft.step<=2&&Object.keys(preset).every(k=>p.attrs[k]===preset[k])))p.attrs={COR:6,RAZ:6,ESP:6};
  draft.manualAttributes=true;
 }
 if(!draft.sceneVersion){
  if(!draft.started||draft.step===0){applyClass('');p.skills={};p.mark='';}
  draft.started=true;draft.sceneVersion=1;
 }
 const traces={
  'Atender o interfone':['Uma mulher sussurra: “Estou no elevador. O visor diz subsolo dois.” O prédio só tem um subsolo.','A mulher bate três vezes na porta do elevador. Do lado de fora, alguém responde com as mesmas três batidas.'],
  'Rebobinar a fita':['Na gravação, o elevador chega antes de você apertar o botão. Ao fundo, alguém pede que segure a porta.','A campainha toca exatamente como na fita. Há uma pessoa entre as portas, tentando sair.'],
  'Seguir o cabo':['O cabo sai do gravador, atravessa a parede e reaparece preso à porta do elevador. Ele vibra quando você encosta.','O cabo fica tenso. A porta abre um palmo e uma mão estende um crachá pelo vão.']
 };
 const spent=()=>Object.values(p.skills).reduce((a,n)=>a+(n-4)/2,0);
 const totals=()=>({VD:p.attrs.COR+6+2*p.level+p.vdPoints,SAN:p.attrs.ESP+6+4*p.level-p.vdPoints+(p.class==='Paranormalista'?p.level:0)});
 const power=()=>catalog.powers[p.path][0];
 const spellList=()=>[...catalog.spells[p.mark],...catalog.spells.Universal].filter(([,r])=>degree(r)<=Math.max(...slots()));
 const manifestations=()=>catalog.manifest[p.class==='Brutalista'?0:1].filter(([n])=>n.startsWith(p.mark));
 const manifestKey=()=>p.class+' '+p.mark;
 function issue(step){
  if(step===0&&draft.trace&&!draft.name.trim())return 'Dê um nome ao investigador para continuar.';
  if(step===0&&!draft.trace)return 'Escolha como investigar a gravação.';
  if(step===1&&(!p.class||!p.path))return 'Escolha sua classe e sua vertente.';
  if(step===4&&!p.mark)return 'Escolha sua Marca.';
  if(step===4&&p.class!=='Paranormalista'&&!p.manifestChoice?.[manifestKey()])return 'Escolha sua manifestação.';
  if(step===2&&Object.values(p.attrs).reduce((s,n)=>s+(n-6)/2,0)!==attributeBudget())return 'Distribua os '+attributeBudget()+' passos de atributo.';
  if(step===3){
   if(spent()!==p.attrs.RAZ+2*p.level)return 'Distribua os '+(p.attrs.RAZ+2*p.level)+' passos ou use a sugestão da classe.';
   if(p.class==='Brutalista'&&Math.max(p.skills.Luta||4,p.skills.Vigor||4)<8)return 'O Brutalista precisa de Luta ou Vigor em d8.';
   if(p.class==='Paranormalista'&&[p.skills.Ocultismo,p.skills.Disciplina].some(n=>!(n>=8)))return 'Eleve Ocultismo e Disciplina a d8.';
   if(p.class==='Técnico'&&(!Object.values(p.skills).some(v=>v>=8)||new Set(p.specialties).size!==2||p.specialties.some(n=>!(p.skills[n]>=6))))return 'Escolha duas especialidades distintas em d6 ou mais e treine uma perícia em d8.';
  }
  if(step===4&&p.class==='Paranormalista'&&Object.values(p.known).filter(Boolean).length!==slots().length)return 'Escolha '+slots().length+' conjurações para este nível.';
  if(step===6&&p.level>=3&&!Object.hasOwn(p.upgrades||{},p.path))return 'Escolha uma opção de vertente para o nível 3.';
  if(step===6&&p.level>=2){const used=catalog.apt.filter(([t])=>p.apt[t]).reduce((n,[t])=>n+1,0);if(used!==(p.level>=6?2:1))return 'Complete as escolhas de aptidão na revisão.';}
  if(step===6&&p.class!=='Paranormalista'&&p.apt['Iniciação Oculta']&&p.skills.Ocultismo>=6){
   const count=1+Number(!!p.apt['Domínio Oculto']&&p.level>=6&&p.skills.Ocultismo>=8);
   if(spellList().filter(([n])=>p.known[n]).length!==count)return 'Escolha as conjurações da sua aptidão.';
  }
  if(step===5&&['posse1','posse2','tool'].some(k=>!p[k]?.trim()))return 'Anote duas posses e uma ferramenta da ocupação.';
  return '';
 }
 let panel,side,notice,h;
 function text(tag,value){panel.append(node(tag,value));}
 function input(label,value,placeholder,set){
  const el=node('input');el.value=value||'';el.placeholder=placeholder;el.maxLength=label==='Nome'?60:140;
  field(panel,label,el);el.oninput=()=>{set(el.value);persist();notice.textContent='';summary();};
 }
 function cards(rows,selected,choose){const grid=node('div',null,'vg-choices');panel.append(grid);
  for(const [title,description] of rows){const b=button(grid,'',()=>{choose(title);refresh();},'vg-choice');b.setAttribute('aria-pressed',String(typeof selected==='function'?selected(title):selected===title));b.append(node('strong',title),node('span',description));}
 }
 function select(label,opts,value,set){
  const el=node('select');for(const v of opts)el.add(new Option(v||'Escolha…',v));el.value=value||'';field(panel,label,el);el.onchange=()=>{set(el.value);refresh();};
 }
 function counter(label,value,down,up,canDown,canUp,help){
  const row=node('div',null,'vg-counter');panel.append(row);const info=node('div');info.append(node('strong',label),node('small',help));row.append(info);
  const minus=button(row,'−',()=>{down();refresh();});minus.disabled=!canDown;minus.setAttribute('aria-label','Reduzir '+label);
  row.append(skillDie(value));const plus=button(row,'+',()=>{up();refresh();});plus.disabled=!canUp;plus.setAttribute('aria-label','Elevar '+label);
 }
 function summary(){
  side.replaceChildren(node('small','FICHA · NÍVEL '+p.level),node('h3',draft.name.trim()||'Investigador'));
  if(!p.path){
   if(p.class)side.append(node('p',p.class));
   const tape=node('div',null,'vg-tape');tape.setAttribute('aria-hidden','true');tape.append(node('i'),node('i'));side.append(tape);
   side.append(node('small','GRAVAÇÃO · 02:17'),node('p',draft.trace?traces[draft.trace][0]:'O indicador de reprodução acende. O contador continua parado.'));
   return;
  }
  side.append(node('p',p.class+' · '+p.path));const line=node('div',null,'vg-dice');
  for(const [k,n] of Object.entries(p.attrs)){const unit=node('div');unit.append(skillDie(n),node('small',k));line.append(unit);}side.append(line);
  const v=totals();side.append(node('p',v.VD+' Vida   /   '+v.SAN+' Sanidade'),node('hr'),node('small','PRIMEIRA HABILIDADE'),node('h4',power()[1]),node('p',power()[2]));
 }
 function showStep(){
  switch(draft.step){
  case 0:
   text('p','02:17. A recepção da rádio está vazia. Um gravador toca a sua voz dizendo “segure a porta”. Você ainda nem entrou no estúdio.');
   cards(Object.keys(traces).map(n=>[n,'']),draft.trace,n=>draft.trace=n);
   if(!draft.trace)break;
   select('Nível inicial',Array.from({length:10},(_,i)=>String(i+1)),String(p.level),v=>{
    p.level=Number(v);p.vdPoints=Math.min(p.vdPoints,2*p.level);
    for(const n of Object.keys(p.skills))p.skills[n]=Math.min(p.skills[n],skillLimit());
    if(p.mark&&p.class==='Paranormalista'){
     const previous=p.known;p.known={};const free=slots().sort((a,b)=>a-b);
     for(const [name,rule] of spellList()){const i=free.findIndex(g=>g>=degree(rule));if(previous[name]&&i>=0){p.known[name]=true;free.splice(i,1);}}
    }
   });
   input('Nome',draft.name,'Que nome a voz chama na gravação?',v=>draft.name=v);
   const extras=node('details');extras.append(node('summary','Acrescentar detalhes da minha história'));panel.append(extras);
   for(const [k,l,hint] of [['occupation','Ocupação','Em que você trabalhava antes do caso?'],['motivation','Motivação','Por que você continuaria investigando?'],['anchor','Âncora','Quem ou o que mantém você de pé?'],['profile','Perfil','Como você reage sob pressão?']])input(l,p[k],hint,v=>p[k]=v);while(extras.nextElementSibling)extras.append(extras.nextElementSibling);break;
  case 1:
   text('p',traces[draft.trace]?.[1]||'As portas do elevador se abrem.');text('h3','O que você faz?');
   cards(Object.entries(roles).map(([k,v])=>[k,({Brutalista:'Seguro a porta e puxo a pessoa para fora.',Técnico:'Abro o painel e interrompo a descida.',Paranormalista:'Escuto o que fala pela cabine vazia.'})[k]+' '+v[1]]),p.class,n=>{if(n!==p.class)applyClass(n);});
   if(!p.class)break;
   text('h3','Escolha sua vertente');text('p','Sua vertente dá a primeira habilidade. Ela já estará na ficha quando você entrar em jogo.');
   cards(paths[p.class].map(n=>[n,catalog.powers[n][0][1]+' · '+catalog.powers[n][0][2]]),p.path,n=>{p.path=n;if(n==='Operador'){p.specialties[0]='Pontaria';}});break;
  case 2:{
   text('p','Corpo, Razão e Espírito começam em d6. Cada passo aumenta o dado em um tamanho. Você ganha mais um passo nos níveis 4 e 8.');
   const used=Object.values(p.attrs).reduce((s,n)=>s+(n-6)/2,0);text('h3',(attributeBudget()-used)+' passos disponíveis');
   for(const [k,n] of Object.entries(p.attrs))counter(attributes[k],n,()=>p.attrs[k]-=2,()=>p.attrs[k]+=2,n>6,used<attributeBudget()&&n<(p.level<4?10:12),{COR:'Mover, resistir e agir fisicamente.',RAZ:'Conhecer, investigar e compreender.',ESP:'Sustentar a vontade e encarar o Vazio.'}[k]);
   button(panel,'Usar sugestão de '+p.class,()=>{p.attrs=suggested(p.class);for(let i=2;i<attributeBudget();i++){const k=Object.keys(p.attrs).find(k=>p.attrs[k]<12);p.attrs[k]+=2;}refresh();});
   text('h3','Vida e Sanidade');text('p','Você recebe dois pontos extras por nível. Escolha onde colocá-los. A prévia mostra os totais já calculados.');
   const options=Array.from({length:2*p.level+1},(_,n)=>n+' em Vida · '+(2*p.level-n)+' em Sanidade');select('Distribuição',options,options[p.vdPoints],n=>p.vdPoints=options.indexOf(n));break;}
  case 3:{
   text('p','Uma perícia é algo que você aprendeu. Nos testes, seu dado de treino se soma ao dado do atributo. Todas começam em d4. Você escolhe onde gastar cada passo.');
   text('h3',(p.attrs.RAZ+2*p.level-spent())+' passos disponíveis');text('p','Treino exigido em d8: '+catalog.training.find(r=>r[0]===p.class)[1]+'.');
   button(panel,'Usar distribuição sugerida',()=>{recommended();refresh();});
   if(p.class==='Técnico'){text('h3','Especialidades');text('p','Escolha duas perícias treinadas em d6 ou mais. O Operador dedica a primeira à Pontaria.');
    for(let i=0;i<2;i++){const opts=Object.keys(p.skills).filter(n=>p.skills[n]>=6&&n!==p.specialties[1-i]);if(i===0&&p.path==='Operador'){text('p','Primeira especialidade · Pontaria');continue;}select(i?'Segunda especialidade':'Primeira especialidade',['',...opts],p.specialties[i],v=>p.specialties[i]=v);}
   }
   const groups={Corpo:'COR',Razão:'RAZ',Espírito:'ESP'};
   const selectedGroup=draft.skillGroup||'Todas as perícias';
   select('Explorar perícias por atributo',['Todas as perícias',...Object.keys(groups)],selectedGroup,v=>draft.skillGroup=v);
   for(const [n,desc,attr] of catalog.skills){if(groups[selectedGroup]&&attr!==groups[selectedGroup])continue;const v=p.skills[n]||4;counter(n,v,()=>p.skills[n]=v-2,()=>p.skills[n]=v+2,v>4,v<skillLimit()&&spent()<p.attrs.RAZ+2*p.level,desc);}break;}
  case 4:
   text('p','Sua Marca dá forma ao vínculo com o Vazio. Escolha o tipo de fenômeno que gostaria de trazer para a história.');
   cards(catalog.marks,p.mark,n=>{if(n!==p.mark){p.mark=n;p.known={};}});
   if(!p.mark)break;
   if(p.class==='Paranormalista'){
    text('h3','Conjurações · '+Object.values(p.known).filter(Boolean).length+' de '+slots().length);
    text('p','Escolha os poderes disponíveis para seu nível. Conjurar consome Sanidade. Abra a descrição para ver o custo e o efeito.');
    for(const [n,r] of spellList()){const item=node('div',null,'vg-spell'),label=node('label'),check=node('input');check.type='checkbox';check.checked=!!p.known[n];const levels=spellList().filter(([key])=>p.known[key]||key===n).map(([,rule])=>degree(rule));check.disabled=!check.checked&&[1,2,3].some(g=>levels.filter(v=>v>=g).length>slots().filter(v=>v>=g).length);check.onchange=()=>{p.known[n]=check.checked;refresh();};label.append(check,node('strong',n));item.append(label);const detail=node('details');detail.append(node('summary','Ver conjuração'),node('p',r));item.append(detail);panel.append(item);}
   }else{
    const options=manifestations();p.manifestChoice??={};
    text('h3',p.class==='Brutalista'?'Sua Incorporação':'Sua Instrumentalização');cards(options.map(([n,usage,rule])=>[n,usage+' · '+rule]),p.manifestChoice[manifestKey()],n=>p.manifestChoice[manifestKey()]=n);
   }break;
  case 5:
   text('p','Pense no que estava ao seu alcance quando o caso começou. Escolha duas posses úteis e uma ferramenta comum que faça sentido para sua ocupação.');
   input('Primeira posse',p.posse1,'Ex.: lanterna de bolso',v=>p.posse1=v);input('Segunda posse',p.posse2,'Ex.: caderno de campo',v=>p.posse2=v);input('Ferramenta da ocupação',p.tool,'Ex.: gravador de uma repórter',v=>p.tool=v);break;
  case 6:{
   if(p.level>=2)advancement(panel,p,refresh);
   text('p','Confira o que você leva para a primeira sessão. Use as etapas acima para mudar qualquer escolha.');
   const rows=[['Identidade',[p.occupation,p.profile,p.motivation,p.anchor].filter(Boolean).join(' · ')||draft.name],['Classe e vertente',p.class+' · '+p.path],['Perícias treinadas',Object.entries(p.skills).filter(([,v])=>v>4).map(([k,v])=>k+' d'+v).join(', ')],['Marca',p.mark],['Poderes',p.class==='Paranormalista'?Object.keys(p.known).filter(k=>p.known[k]).join(' e '):p.manifestChoice[manifestKey()]],['Equipamento',[p.posse1,p.posse2,p.tool].join(' · ')]];
   if(p.class==='Técnico')rows.push(['Especialidades',p.specialties.join(' e ')]);
   text('h3','Retrato do personagem');
   if(draft.portrait){const img=node('img');img.className='vg-portrait';img.src=draft.portrait;img.alt='Prévia do retrato';panel.append(img);button(panel,'Remover retrato',()=>{delete draft.portrait;refresh();});}
   const upload=node('input');upload.type='file';upload.accept='image/png,image/jpeg,image/webp';field(panel,'Escolher imagem (opcional)',upload);
   upload.onchange=async()=>{
    const file=upload.files[0];if(!file)return;
    readingImage=true;upload.disabled=true;
    const url=URL.createObjectURL(file);
    try{const img=new Image();img.src=url;await img.decode();
     const scale=Math.min(1,768/Math.max(img.width,img.height));const canvas=document.createElement('canvas');
     canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
     canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
     draft.portrait=canvas.toDataURL('image/webp',.85);refresh();
    }catch{notice.textContent='Não foi possível abrir a imagem. Escolha um arquivo PNG, JPG ou WebP.';}
    finally{URL.revokeObjectURL(url);readingImage=false;upload.disabled=false;}
   };
   for(const [k,v] of rows){const row=node('div',null,'vg-review');row.append(node('strong',k),node('span',v));panel.append(row);}break;}
  }
 }
 function refresh(){const y=scrollY;const active=document.activeElement;const focusKey=active?.getAttribute('aria-label')||active?.textContent;draw();if(focusKey){const match=[...root.querySelectorAll('button,select')].find(e=>!e.disabled&&(e.getAttribute('aria-label')||e.textContent)===focusKey);match?.focus({preventScroll:true});}window.scrollTo(0,y);}
 function go(i){draft.step=i;draw();h.focus({preventScroll:true});h.scrollIntoView({block:'start'});}
 function draw(){
  root.replaceChildren();const shell=node('div',null,'vg-shell'),nav=node('nav',null,'vg-progress');nav.setAttribute('aria-label','Etapas da criação');root.append(shell);shell.append(nav);
  steps.forEach((label,i)=>{const btn=button(nav,label,()=>go(i));btn.disabled=i>draft.step;btn.setAttribute('aria-current',i===draft.step?'step':'false');});
  const body=node('div',null,'vg-body');shell.append(body);panel=node('section',null,'vg-panel');side=node('aside',null,'vg-preview');body.append(panel,side);
  h=node('h2',['A última transmissão','A porta se abre','Distribua seus atributos','O que você sabe fazer?','O toque do Vazio','O que você carrega?','Seu investigador'][draft.step]);h.tabIndex=-1;panel.append(node('small','ETAPA '+(draft.step+1)+' DE '+steps.length),h);showStep();summary();
  notice=node('p',null,'vg-notice');notice.setAttribute('role','status');panel.append(notice);
  const foot=node('div',null,'vg-foot');panel.append(foot);button(foot,draft.step?'← Voltar':'Voltar à escolha do sistema',()=>draft.step?go(draft.step-1):exit());
  button(foot,draft.step===6?'Criar e abrir ficha':'Continuar →',()=>{
   const problem=issue(draft.step);if(problem){notice.textContent=problem;return;}
   if(draft.step<6){go(draft.step+1);return;}
   for(let i=0;i<6;i++){if(issue(i)){go(i);notice.textContent=issue(i);return;}}
   if(readingImage){notice.textContent='Carregando retrato…';return;}finish(draft.name.trim(),p,draft.portrait);if(location.hash==='#ficha'){try{localStorage.removeItem(key);}catch{}}
  },'vg-next');persist();
 }
 draw();
};
