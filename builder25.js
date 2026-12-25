'use strict';
const tank=(()=>{
 const key='aquarium-design-v1',initial=[1,1,1,1,1,1,1,1,2,1,1,3,3],limit=[12,12,12,12,12,12,3,4,6,12,12,6,6];
 const labels=['Рыба-клоун','Мини-акула','Скалярия','Гуппи','Глоуфиш','Меченосец','Дерево','Кораллы','Ракушки','Медуза длинная','Медуза плоская','Водоросли','Камни','Лагуна'];
 const tones=[0,0,0xffc45e,0x6aaaff,0xff69ab,0,0x7ac851,0xf35f52,0xffad82,0xcb88ff,0x48efd9,0x43c66a,0xa49e85,0x39bdcb];
 const fishIds=[0,1,2,3,4,5,9,10],decorIds=[6,7,8,11,12],permitted=i=>[2,4,6,7,8,9,10,11,12].includes(i);
 const keyOf=(i,j)=>j*14+i,shapeKey=(i,j)=>i===8?j:i===11?6+j:i===12?12+j:-1;
 const initialShapes=()=>Array.from({length:18},(_,n)=>n%2);
 const state={n:initial.slice(),school:[],colors:Array(12*14).fill(-1),shapes:initialShapes(),positions:Array(60).fill(-1),version:0,editing:false};
 state.color=(i,j)=>permitted(i)?state.colors[keyOf(i,j)]:-1;
 const shape=(i,j)=>state.shapes[shapeKey(i,j)]||0;
 const number=(i,j)=>labels[i]+' №'+(j+1);
 const asset=url=>{let img=new Image();img.src=url;return img};
 const art=asset('ornaments.png'),reef=asset('reefdecor.png'),veil=asset('veil.webp'),moon=asset('moon.webp');
 state.images=[art,reef,veil,moon];
 const total=()=>fishIds.reduce((sum,i)=>sum+state.n[i],0),el=x=>document.getElementById(x);
 const hex=rgb=>'#'+rgb.toString(16).padStart(6,'0');
 function populate(){
  state.school=[];
  for(const species of fishIds){
   for(let copy=0;copy<state.n[species];copy++)state.school.push({species,copy});
  }
  state.version++;
 }
 // Change the dominant pigment, retaining material boundaries, highlights and shadows.
 // Hue centre, full-strength radius, feather radius for each object.
 const bands={2:[36,12,25],4:[217,22,49],6:[92,24,39],7:[2,11,25],
  8:[6,27,49],9:[274,20,48],10:[171,12,27],11:[99,21,44],12:[210,25,52]};
 const ramp=(a,b,x)=>{const f=Math.min(1,Math.max(0,(x-a)/(b-a)));return f*f*(3-2*f)};
 state.dye=(data,rgb,id,w,variant=0,rows=1)=>{
  if(rgb<0||!permitted(id))return;
  const [center,full,edge]=bands[id],rr=(rgb>>16)/255,gg=(rgb>>8&255)/255,bb=(rgb&255)/255;
  for(let k=0;k<data.length;k+=4){
   if(!data[k+3])continue;
   const r=data[k],g=data[k+1],b=data[k+2],hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo;
   if(d<7||hi<24)continue;
   let h=60*(hi===r?(g-b)/d:hi===g?2+(b-r)/d:4+(r-g)/d);
   if(h<0)h+=360;
   const delta=Math.abs(h-center),distance=Math.min(delta,360-delta);
   if(distance>=edge)continue;
   let amount=(1-ramp(full,edge,distance))*ramp(24,74,hi)*ramp(7,id===12?38:63,d);
   if(id===2||id===4){
    const x=(k/4%w)/w,y=Math.floor(k/4/w)/w;
    if(id===2)amount*=1-ramp(.65,.75,x);
    else if(y>.33&&y<.61)amount*=1-ramp(.60,.68,x)*ramp(.33,.42,y)*(1-ramp(.53,.61,y));
   }
   if(id===8){
    const x=(k/4%w)/w,y=Math.floor(k/4/w)/w;
    if(variant===0){
     const radius=((x-.695)/.247)**2+((y-.585)/.163)**2;
     amount*=ramp(.68,1.26,radius)*ramp(4,16,h)*(1-ramp(320,354,h));
    }else amount*=(1-ramp(.39,.82,y))*.82;
   }else if(id===9||id===10){
    const H=data.length/(4*w*rows),unit=Math.floor(k/4/w)%H/H;
    const y=id===10&&H===w?(unit-.5)*288/208+.5:unit;
    amount*=id===9?1-.89*ramp(.24,.38,y):1-.93*ramp(.39,.54,y);
   }
   // Residual original hue varies across scales and translucent edges.
   amount*=.88-.21*distance/edge;
   const shade=hi*.73+.27*(r*.26+g*.58+b*.16);
   const floor=lo*.38,light=shade*1.1-floor;
   data[k]=r+amount*(Math.min(255,floor+light*rr)-r);
   data[k+1]=g+amount*(Math.min(255,floor+light*gg)-g);
   data[k+2]=b+amount*(Math.min(255,floor+light*bb)-b);
  }
 };
 function dyeCanvas(c,rgb,i,variant=0,rows=1){
  if(rgb<0||!permitted(i))return;
  const pixels=c.getImageData(0,0,c.canvas.width,c.canvas.height);
  state.dye(pixels.data,rgb,i,pixels.width,variant,rows);c.putImageData(pixels,0,0);
 }
 const seas=[
  ['laguna','Лагуна','Песчаное дно','sand.png'],
  ['maldives','Мальдивы','Белый песок','maldives.png'],
  ['crete','Крит','Розовый закат','crete.png'],
  ['redsea','Красное море','Коралловый риф','redsea.png'],
  ['phiphi','Пхи-Пхи','Ночное сияние','phiphi.png']
 ];
 state.land=0;
 state.light=1;
 const backs=new Map();
 let request=0;
 async function setSea(index,save){
  const key=++request;
  try{
   let image=null;
   if(index!==0){
    image=backs.get(index)||asset(seas[index][3]);
    await image.decode();
    if(request!==key)return;
    backs.clear();backs.set(index,image);
   }
   state.background=image;
   state.land=index;
   state.light=[1,.28,.095,.30,.035][index];
   state.version++;
   if(save)save();
   for(const button of document.querySelectorAll('.sea'))button.setAttribute('aria-pressed',String(+button.dataset.sea===index));
  }catch{
   if(request===key)el('info').textContent='Пейзаж не загрузился. Попробуй выбрать его ещё раз.';
  }
 }
 const canvas=(w,h)=>{let out=document.createElement('canvas');out.width=w;out.height=h;return out};
 const tiles=new Map();
 function crop(id,i,j){
  const rgb=state.color(i,j),key=keyOf(i,j),hit=tiles.get(key);
  if(hit&&hit.rgb===rgb&&hit.id===id)return hit;
  const sheet=id<4?art:reef,w=sheet.width/2,h=sheet.height/2;
  const img=canvas(w,h),c=img.getContext('2d',{willReadFrequently:true});
  c.drawImage(sheet,id%2*w,Math.floor(id%4/2)*h,w,h,0,0,w,h);
  dyeCanvas(c,rgb,i,id%2);const next={id,rgb,img,c};tiles.set(key,next);return next;
 }
 const jellies=new Map();
 state.jelly=(c,i,copy,phase,size)=>{
  const src=i===9?veil:moon,frame=Math.floor(phase*36/(2*Math.PI))%36;
  const w=src.width/6,h=src.height/6,s=size/Math.max(w,h),rgb=state.color(i,copy);
  let x=frame%6*w,y=Math.floor(frame/6)*h,img=src;
  if(rgb>=0){
   // Cache only the current frame, keeping 12 different colors inexpensive.
   const key=keyOf(i,copy);
   let hit=jellies.get(key);
   if(!hit){
    const tile=canvas(w,h);hit={img:tile,g:tile.getContext('2d',{willReadFrequently:true})};
    jellies.set(key,hit);
   }
   if(hit.frame!==frame||hit.rgb!==rgb){
    hit.g.clearRect(0,0,w,h);hit.g.drawImage(src,x,y,w,h,0,0,w,h);
    dyeCanvas(hit.g,rgb,i);hit.frame=frame;hit.rgb=rgb;
   }
   img=hit.img;x=y=0;
  }
  c.drawImage(img,x,y,w,h,-w*s/2,-h*s/2,w*s,h*s);
 };
 const slots=[
  [[.33,.748,.58],[.77,.742,.42],[.51,.788,.30]],
  [[.787,.821,.425],[.14,.84,.26],[.52,.81,.23],[.354,.84,.18]],
  [[.20,.927,.30],[.782,.919,.265],[.54,.895,.18],[.655,.966,.14],[.351,.961,.16],[.45,.909,.105]],
  [[.887,.754,.515],[.119,.81,.474],[.568,.797,.35],[.311,.867,.29],[.729,.872,.23],[.457,.768,.32]],
  [[.366,.833,.314],[.862,.87,.286],[.59,.845,.19],[.105,.898,.215],[.553,.956,.174],[.26,.80,.20]]
 ];
 const tile=(type,j)=>type===6?0:type===7?1:type===8?2+j%2:type===11?4+j%2:6+j%2;
 const layer=canvas(1,1),base=canvas(1,1);
 let revision=-1,baseSea=-2,items=[],held=null,backup;
 function layout(w,h){
  items=[];
  for(let k=0;k<decorIds.length;k++){
   const i=decorIds[k];
   for(let j=0;j<state.n[i];j++){
    const index=12*k+2*j,id=tile(i,shape(i,j)),[u,v,rel]=slots[k][j],s=rel*Math.min(w,h);
    const foot=[.96,.96,.78,.867,.96,.96,.74,.765][id],side=s*(i===11?.24:.45);
    let x=state.positions[index],y=state.positions[index+1];
    x=x<0?u:x;y=y<0?v:y;
    items.push({i,id,j,index,foot,s,flip:j%3===1&&i!==8,
     x:Math.max(side,Math.min(w-side,x*w)),y:Math.max(s*(foot-(i===12?.17:i===8?.11:.025)),Math.min(h-.04*s,y*h))});
   }
  }
  items.sort((a,b)=>(a.index===held?.index?1:b.index===held?.index?-1:a.y-b.y));
 }
 state.paint=(ctx,w,h,bg)=>{
  bg=state.background||bg;
  if(base.width!==w||base.height!==h||baseSea!==state.land){
   base.width=w;base.height=h;baseSea=state.land;
   const g=base.getContext('2d'),k=Math.max(w/bg.width,h/bg.height);
   g.drawImage(bg,(w-bg.width*k)/2,h-bg.height*k,bg.width*k,bg.height*k);

  }
  if(layer.width!==w||layer.height!==h||revision!==state.version){
   if(layer.width!==w||layer.height!==h){layer.width=w;layer.height=h}
   revision=state.version;layout(w,h);
   const c=layer.getContext('2d');c.drawImage(base,0,0);
   for(const {i,id,j,index,foot,s,flip,x,y} of items){
    c.save();c.translate(x,y);if(flip)c.scale(-1,1);
    c.save();c.scale(1,.17);
    let g=c.createRadialGradient(0,0,0,0,0,s*(i===11?.23:.46));
    g.addColorStop(0,'#0a1b25a1');g.addColorStop(1,'#031f2000');
    c.fillStyle=g;c.fillRect(-s/2,-s/2,s,s);c.restore();
    c.drawImage(crop(id,i,j).img,-s/2,-s*foot,s,s);
    if(index===held?.index){
     c.strokeStyle='#91efd4';c.lineWidth=w*.004;c.beginPath();c.arc(0,0,w*.017,0,Math.PI*2);c.stroke();
    }
    c.restore();
   }
  }
  ctx.drawImage(layer,0,0);
 };
 state.pointer=(e,action)=>{
  const bounds=e.currentTarget.getBoundingClientRect(),w=layer.width,h=layer.height;
  const x=(e.clientX-bounds.left)*w/bounds.width,y=(e.clientY-bounds.top)*h/bounds.height;
  if(action==='down'&&!held){
   for(const item of [...items].reverse()){
    const u=.5+(x-item.x)*(item.flip?-1:1)/item.s,v=item.foot+(y-item.y)/item.s;
    if(u<0||u>=1||v<0||v>=1)continue;
    const {img,c}=crop(item.id,item.i,item.j);
    if(c.getImageData(Math.floor(u*img.width),Math.floor(v*img.height),1,1).data[3]<=26)continue;
    held={...item,dx:item.x-x,dy:item.y-y,pointer:e.pointerId};
    el('hint').textContent=number(item.i,item.j);state.version++;break;
   }
  }else if(held&&e.pointerId===held.pointer){
   state.positions[held.index]=Math.min(1,Math.max(0,(x+held.dx)/w));
   state.positions[held.index+1]=Math.min(1,Math.max(0,(y+held.dy)/h));
   if(action==='up'){held=null;el('hint').textContent='Перетащи предмет пальцем'}
   state.version++;
  }
 };
 const sheet=document.querySelector('details');
 if(sheet){
  const tabs=Array.from(document.querySelectorAll('nav button'));
  let page=0,storage=true;
  try{
   const value=JSON.parse(localStorage.getItem(key));
   if(value&&Array.isArray(value.n)&&[9,13].includes(value.n.length)&&value.n.every((v,i)=>Number.isInteger(v)&&v>=0&&v<=limit[i])){
    state.n=value.n.length===9?[...value.n,0,0,3,3]:value.n;
    if(total()>12)state.n=initial.slice();
    const choice=seas.findIndex(item=>item[0]===value.landscape);
    if(choice>0)setSea(choice);
    if(value.level>=20&&value.level<=94)el('level').value=value.level;
    if(Array.isArray(value.colors)&&[14,state.colors.length].includes(value.colors.length)){
     const legacy=value.colors.length===14;
     for(let i=0;i<limit.length;i++)if(permitted(i)){
      for(let j=0;j<(legacy?Math.max(1,state.n[i]):limit[i]);j++){
       const v=value.colors[legacy?i:keyOf(i,j)];
       if(Number.isInteger(v)&&v>=0&&v<=0xffffff)state.colors[keyOf(i,j)]=v;
      }
     }
    }
    if(Array.isArray(value.shapes)&&value.shapes.length===18&&value.shapes.every(x=>x===0||x===1))state.shapes=value.shapes;
    if(Array.isArray(value.positions)&&value.positions.length===60)
     state.positions=value.positions.map(v=>Number.isFinite(v)&&v>=0&&v<=1?v:-1);
   }
  }catch{storage=false}
  function persist(){
   try{
    localStorage.setItem(key,JSON.stringify({n:state.n,colors:state.colors,shapes:state.shapes,positions:state.positions,landscape:seas[state.land][0],level:+el('level').value}));
    storage=true;
   }catch{storage=false}
   el('info').textContent=storage?'Сохранено на устройстве':'В этом браузере настройки действуют до закрытия страницы';
  }
  const allowed=(i,by)=>state.n[i]+by>=0&&state.n[i]+by<=limit[i]&&(!fishIds.includes(i)||total()+by<=12);
  function refresh(){
   el('total').textContent=page===0?'Обитатели   '+total()+' / 12':page===1?
     'Каждый предмет можно двигать отдельно':'Выбери пейзаж для аквариума';
   el('arrange').hidden=page!==1;
   el('arrange').disabled=!state.ready||!decorIds.some(i=>state.n[i]>0);
   for(const row of el('rows').querySelectorAll('.row')){
    const i=+row.dataset.i;
    row.querySelector('output').textContent=state.n[i];
    for(const b of row.querySelectorAll('button[data-by]'))b.disabled=!allowed(i,+b.dataset.by);
   }
  }
  state.enable=()=>{state.ready=true;refresh()};
  const swimmers=asset('swimmers.png');
  function thumb(canvas,i,rgb,j=0){
   let src=i<6?swimmers:i<9?art:i===9?veil:i===10?moon:reef;
   if(!src.complete||!src.naturalWidth){src.addEventListener('load',()=>thumb(canvas,i,rgb,j),{once:true});return}
   const jelly=i===9||i===10,cols=i<6?3:jelly?6:2,rows=jelly?6:2;
   const id=jelly?0:i<6?i:tile(i,shape(i,j))%4,w=src.width/cols,h=src.height/rows;
   const c=canvas.getContext('2d',{willReadFrequently:true}),s=Math.min(canvas.width/w,canvas.height/h);
   c.clearRect(0,0,canvas.width,canvas.height);
   c.drawImage(src,id%cols*w,Math.floor(id/cols)*h,w,h,(canvas.width-s*w)/2,(canvas.height-s*h)/2,s*w,s*h);
   dyeCanvas(c,rgb,i,shape(i,j));
  }
  const modal=el('picker'),sv=el('sv'),hue=el('hue');
  function chooseCopy(i){
   if(!permitted(i)||!state.n[i])return;
   const hasShapes=shapeKey(i,0)>=0;
   if(!hasShapes&&state.n[i]===1)return picker(i,0);
   const list=el('copies');
   list.replaceChildren();
   el('kind').textContent=labels[i];
   el('copyHint').textContent=hasShapes?'Нажми на цвет или смени форму отдельного предмета.':'Выбери, чей цвет изменить.';
   for(let j=0;j<state.n[i];j++){
    const row=document.createElement('div');row.className='copy';row.dataset.copy=j;
    const preview=canvas(136,136);
    const num=document.createElement('span');num.textContent='№'+(j+1);
    const color=document.createElement('button'),form=document.createElement('button');
    color.className='oneColor';color.innerHTML='<i></i>Цвет';
    color.setAttribute('aria-label','Цвет. '+number(i,j));
    form.className='form';form.setAttribute('aria-label','Сменить форму. '+number(i,j));
    const refreshRow=()=>{
     const rgb=state.color(i,j);
     thumb(preview,i,rgb,j);
     color.firstChild.style.background=rgb<0?'':hex(rgb);
     form.textContent='Форма '+(shape(i,j)+1)+' ↻';
    };
    color.onclick=preview.onclick=()=>picker(i,j,refreshRow);
    form.onclick=()=>{
     state.shapes[shapeKey(i,j)]^=1;state.version++;
     refreshRow();select(page);persist();
    };
    row.append(num,preview,color);
    if(hasShapes)row.append(form);
    list.append(row);refreshRow();
   }
   el('copiesDone').onclick=()=>el('chooser').close();
   el('chooser').showModal();list.scrollTop=0;
  }
  function picker(i,j,refreshRow){
   if(!permitted(i))return;
   let color=state.color(i,j)<0?tones[i]:state.color(i,j);
   const r=(color>>16)/255,g=(color>>8&255)/255,b=(color&255)/255;
   let v=Math.max(r,g,b),d=v-Math.min(r,g,b),s=v?d/v:0;
   let h=d?60*((v===r?(g-b)/d:v===g?2+(b-r)/d:4+(r-g)/d)+6)%360:0;
   const render=()=>{
    const channel=n=>{
     let k=(n+h/60)%6;
     return Math.round(255*v*(1-s*Math.max(0,Math.min(1,k,4-k))));
    };
    color=channel(5)*65536+channel(3)*256+channel(1);
    sv.style.backgroundColor='hsl('+h+',100%,50%)';
    el('dot').style.left=s*100+'%';el('dot').style.top=(1-v)*100+'%';
    el('tone').style.left=h/3.6+'%';
    el('hex').textContent=hex(color).toUpperCase();el('chip').style.background=hex(color);
    thumb(el('sample'),i,color,j);
   };
   for(let field of [sv,hue]){
    const adjust=e=>{
     const rect=field.getBoundingClientRect(),unit=x=>Math.max(0,Math.min(1,x));
     let f=unit((e.clientX-rect.left)/rect.width);
     if(field===sv){s=f;v=1-unit((e.clientY-rect.top)/rect.height)}else h=359.99*f;
     render();
    };
    field.onpointerdown=e=>{field.setPointerCapture(e.pointerId);adjust(e)};
    field.onpointermove=e=>{if(field.hasPointerCapture(e.pointerId))adjust(e)};
    field.onkeydown=e=>{
     if(!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key))return;
     e.preventDefault();
     const sign=e.key==='ArrowLeft'||e.key==='ArrowDown'?-1:1;
     if(field===hue)h=(h+sign*3+360)%360;
     else if(['ArrowUp','ArrowDown'].includes(e.key))v=Math.min(1,Math.max(0,v+sign*.02));
     else s=Math.min(1,Math.max(0,s+sign*.02));
     render();
    };
   }
   function save(rgb){
    state.colors[keyOf(i,j)]=rgb;state.version++;jellies.delete(keyOf(i,j));
    modal.close();select(page);persist();if(refreshRow)refreshRow();
   }
   el('what').textContent=number(i,j);
   el('apply').onclick=()=>save(color);el('original').onclick=()=>save(-1);
   el('cancel').onclick=()=>modal.close();render();modal.showModal();
  }
  function colorButton(i){
   let b=document.createElement('button');
   b.className='color';b.innerHTML='<i></i>'+(state.n[i]>1?'Цвета · '+state.n[i]:'Цвет');b.disabled=!state.n[i];b.setAttribute('aria-label','Цвет. '+labels[i]);
   if(state.colors[i]>=0)b.firstChild.style.background=hex(state.colors[i]);
   b.onclick=()=>chooseCopy(i);return b;
  }
  function select(next){
   page=next;tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===page)));
   const list=el('rows');list.replaceChildren();
   if(page===2){
    const grid=document.createElement('div');grid.className='seas';
    seas.forEach(([code,name,note,src],index)=>{
     const b=document.createElement('button');
     b.className='sea';b.dataset.sea=index;
     b.setAttribute('aria-pressed',String(index===state.land));
     b.innerHTML='<img alt="" src="'+src+'"><span>'+name+'<small>'+note+'</small></span>';
     b.onclick=()=>setSea(index,persist);
     grid.append(b);
    });
    list.append(grid);
   }else for(const i of page===0?fishIds:decorIds){
    const row=document.createElement('div');row.className='row';row.dataset.i=i;
    const icon=canvas(120,120),label=document.createElement('strong');
    icon.className='thumb';thumb(icon,i,state.colors[i]);
    label.textContent=labels[i];row.append(icon,label);
    if(permitted(i)){label.append(colorButton(i));icon.onclick=()=>chooseCopy(i)}
    for(let by of [-1,1]){
     const b=document.createElement('button');b.textContent=by===1?'+':'−';b.dataset.by=by;
     b.setAttribute('aria-label',(by===1?'Добавить. ':'Убрать. ')+labels[i]);
     b.onclick=()=>{
      if(!allowed(i,by))return;
      state.n[i]+=by;populate();persist();select(page);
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
   if(!confirm('Вернуть исходные цвета, состав, расстановку, пейзаж и уровень воды?'))return;
   setSea(0);state.n=initial.slice();state.colors.fill(-1);state.shapes=initialShapes();tiles.clear();state.positions.fill(-1);jellies.clear();
   el('level').value=75;populate();persist();select(page);
  };
  // Keep the full scene reachable even under the edit bar.
  const view=document.querySelector('body>canvas');
  function fitEditor(){
   if(!state.editing){view.style.transform='';return}
   const room=el('tools').getBoundingClientRect().bottom+12;
   const scale=Math.max(.25,1-room/view.clientHeight);
   view.style.transformOrigin='bottom center';
   view.style.transform='scale('+scale+')';
  }
  window.addEventListener('resize',fitEditor);
  el('arrange').onclick=()=>{
   backup=state.positions.slice();state.editing=true;sheet.hidden=true;el('tools').hidden=false;fitEditor();
   el('hint').textContent='Перетащи предмет пальцем';state.version++;
  };
  function finish(save){
   if(save)persist();else state.positions=backup;
   held=null;state.editing=false;state.version++;el('tools').hidden=true;sheet.hidden=false;sheet.open=true;fitEditor();
  }
  el('leave').onclick=()=>finish(false);el('keep').onclick=()=>finish(true);
  el('places').onclick=()=>{state.positions.fill(-1);held=null;state.version++};
  select(0);
  if(!storage)el('info').textContent='Настройки действуют до закрытия страницы';
 }
 populate();
 return state;
})();
