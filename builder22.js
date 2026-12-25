'use strict';
const tank=(()=>{
 const key='aquarium-design-v1',initial=[1,1,1,1,1,1,1,1,2],limit=[12,12,12,12,12,12,3,4,6];
 const labels=['Рыба-клоун','Мини-акула','Скалярия','Гуппи','Глоуфиш','Меченосец','Дерево','Кораллы','Ракушки'];
 const state={n:initial.slice(),school:[],version:0,art:new Image()};
 state.art.src='ornaments.png';
 const total=()=>state.n.slice(0,6).reduce((a,b)=>a+b,0);
 function populate(){
  state.school=[];
  for(let species=0;species<6;species++){
   for(let copy=0;copy<state.n[species];copy++)state.school.push({species,copy});
  }
  state.version++;
 }
 const sheet=document.querySelector('details');
 if(sheet){
  const el=x=>document.getElementById(x),tabs=Array.from(document.querySelectorAll('nav button'));
  let page=0,storage=true;
  try{
   const value=JSON.parse(localStorage.getItem(key));
   if(value&&Array.isArray(value.n)&&value.n.length===9&&value.n.every((v,i)=>Number.isInteger(v)&&v>=0&&v<=limit[i])){
    state.n=value.n;
    if(total()>12)state.n=initial.slice();
    if(value.level>=20&&value.level<=94)el('level').value=value.level;
   }
  }catch{storage=false}
  function persist(){
   try{
    localStorage.setItem(key,JSON.stringify({n:state.n,landscape:'laguna',level:+el('level').value}));
    storage=true;
   }catch{storage=false}
   el('info').textContent=storage?'Сохранено на устройстве':'В этом браузере настройки действуют до закрытия страницы';
  }
  const allowed=(i,by)=>state.n[i]+by>=0&&state.n[i]+by<=limit[i]&&(i>=6||total()+by<=12);
  function refresh(){
   el('total').textContent=page===0?'Рыбок в аквариуме   '+total()+' / 12':page===1?
     'До 3 деревьев, 4 кораллов и 6 ракушек':'Сейчас доступен один пейзаж';
   for(const row of el('rows').querySelectorAll('.row')){
    const i=+row.dataset.i;
    row.querySelector('output').textContent=state.n[i];
    for(const b of row.querySelectorAll('button'))b.disabled=!allowed(i,+b.dataset.by);
   }
  }
  function select(next){
   page=next;tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===page)));
   const list=el('rows');list.replaceChildren();
   if(page===2){
    list.innerHTML='<button id="scape" aria-pressed="true"><img src="laguna.png" alt="Пейзаж с песчаным дном">✓ Лагуна<small>Водоросли, песок и камни</small></button>';
    el('scape').onclick=()=>{persist();if(storage)el('info').textContent='Выбран пейзаж «Лагуна»'};
   }else for(let i=page===0?0:6;i<(page===0?6:9);i++){
    const row=document.createElement('div');row.className='row';row.dataset.i=i;
    const thumb=document.createElement('span'),label=document.createElement('strong');
    thumb.className='thumb'+(i>=6?' orn':'');
    thumb.style.backgroundPosition=i<6?(i%3)*50+'% '+Math.floor(i/3)*100+'%':((i-6)%2)*100+'% '+Math.floor((i-6)/2)*100+'%';
    label.textContent=labels[i];row.append(thumb,label);
    for(let by of [-1,1]){
     const b=document.createElement('button');b.textContent=by===1?'+':'−';b.dataset.by=by;
     b.setAttribute('aria-label',(by===1?'Добавить. ':'Убрать. ')+labels[i]);
     b.onclick=()=>{
      if(!allowed(i,by))return;
      state.n[i]+=by;populate();persist();refresh();
     };
     row.append(b);if(by===-1)row.append(document.createElement('output'));
    }
    list.append(row);
   }
   refresh();
  }
  tabs.forEach((b,i)=>b.onclick=()=>select(i));
  el('level').oninput=persist;
  el('done').onclick=()=>{sheet.open=false};
  el('reset').onclick=()=>{
   if(!confirm('Вернуть начальный состав аквариума и уровень воды?'))return;
   state.n=initial.slice();el('level').value=75;populate();persist();refresh();
  };
  select(0);
  if(!storage)el('info').textContent='Настройки действуют до закрытия страницы';
 }
 populate();
 const shells=[[.186,.88,.316],[.82,.876,.28],[.53,.834,.18],[.655,.935,.14],[.351,.946,.16],[.47,.892,.105]];
 const layer=document.createElement('canvas');
 let revision=-1;
 state.paint=(ctx,w,h)=>{
  if(layer.width!==w||layer.height!==h||revision!==state.version){
   layer.width=w;layer.height=h;revision=state.version;
   const c=layer.getContext('2d'),art=state.art,tw=art.width/2,th=art.height/2;
   const place=(id,u,v,size,flip)=>{
    const s=size*Math.min(w,h),foot=id===2?.89:id===3?.94:.963;
    c.save();c.translate(u*w,v*h);if(flip)c.scale(-1,1);
    c.save();c.scale(1,.17);
    let g=c.createRadialGradient(0,0,0,0,0,s*.49);
    g.addColorStop(0,'#0a1b25a1');g.addColorStop(1,'#031f2000');
    c.fillStyle=g;c.fillRect(-s/2,-s/2,s,s);c.restore();
    c.drawImage(art,id%2*tw,Math.floor(id/2)*th,tw,th,-s/2,-s*foot,s,s);
    c.restore();
   };
   const [trees,corals,count]=state.n.slice(6);
   if(trees===3)place(0,.48,.687,.28);
   if(trees>=2)place(0,.76,.694,.41,true);
   if(trees)place(0,trees===1?.265:.24,.678,trees===1?.61:.47);
   if(corals>=3)place(1,.53,.734,.205);
   if(corals>=2)place(1,.15,.785,.26,true);
   if(corals>=4)place(1,.354,.767,.18);
   if(corals)place(1,.8,.745,trees>1?.32:.42);
   for(let i=0;i<count;i++)place(2+i%2,...shells[i],i%3===2);
  }
  ctx.drawImage(layer,0,0);
 };
 return state;
})();
