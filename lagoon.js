'use strict';
const cv=document.querySelector('canvas'),ctx=cv.getContext('2d'),menu=document.querySelector('details'),
id=x=>document.getElementById(x),bg=new Image(),fish=new Image(),{sin,cos,PI,abs,min,max,sqrt}=Math;
bg.src='garden.png';fish.src='swimmers.png';
let angle=0,target=0,vel=0,sw=0,sv=0,r=0,rv=0,time=0,last=0,fill=.75,drag=null,drops=[];
const clamp=(v,l,h)=>min(h,max(l,v));
function update(dt){
 time+=dt;
 if(!menu)target=.14*sin(time*.85);
 fill+=((menu?id('level').value/100:.77)-fill)*(1-Math.exp(-dt*3));
 for(let left=dt;left>0;left-=.008){
  let step=min(left,.008),e=target-angle,a=49*Math.atan2(sin(e),cos(e))-12*vel;
  vel+=a*step; angle+=vel*step;
  sv+=(1.15*vel+.066*a-32*sw-3.25*sv)*step;sw+=sv*step;
  rv+=(.045*abs(a)-84*r-4.6*rv)*step;r+=rv*step;
 }
 for(let d of drops){d.v+=dt*1.35;d.x+=d.dx*dt;d.y+=d.v*dt;d.life-=dt}
 drops=drops.filter(d=>d.life>0);
}
function draw(c,w,h,live){
 const m=min(w,h),D=Math.hypot(w,h),k=max(w/bg.width,h/bg.height);
 c.drawImage(bg,(w-bg.width*k)/2,h-bg.height*k,bg.width*k,bg.height*k);
 c.save();c.translate(w/2,h/2);c.rotate(angle);
 const C=cos(angle),S=sin(angle),A=abs(w*S),B=abs(h*C),a=max(A,B),b=min(A,B),f=min(fill,1-fill);
 // Invert the area of the rectangle cut by a plane normal to gravity.
 let edge=((a+b)/2-(f*a<b/2?sqrt(2*a*b*f):f*a+b/2))*Math.sign(.5-fill);
 function interval(dir,center,size){
  if(abs(dir)<1e-8)return [-D,D];
  let l=(-size/2-center)/dir,u=(size/2-center)/dir;return [min(l,u),max(l,u)];
 }
 let X=interval(C,-S*edge,w),Y=interval(S,C*edge,h),lo=max(X[0],Y[0]),hi=min(X[1],Y[1]);
 const wave=x=>{
  let u=clamp((x-lo)/(hi-lo),0,1);
  return edge+m*(-.065*Math.tanh(sw/.065)*sin(PI*(u-.5))-.023*Math.tanh(r/.023)*cos(2*PI*u)+.003*sin(2*PI*u-time*1.65)+.001*sin(4*PI*u+time*2.7));
 };
 const line=new Path2D();line.moveTo(-D,wave(-D));
 for(let i=0;i<=96;i++){let x=lo+(hi-lo)*i/96;line.lineTo(x,wave(x))}
 line.lineTo(D,wave(D));let water=new Path2D(line);water.lineTo(D,D);water.lineTo(-D,D);water.closePath();
 c.save();c.clip(water);
 let g=c.createLinearGradient(0,edge,0,edge+D*.58);
 g.addColorStop(0,'#41faff55');g.addColorStop(.28,'#017fb426');g.addColorStop(1,'#002f553d');
 c.fillStyle=g;c.fillRect(-D,-D,D*2,D*2);
 for(let i=0;i<40;i++){
  let y=D*.6-((time*.046+i*.618)%1)*D,x=sin(i*41)*D*.48+sin(time+i)*m*.014;
  c.strokeStyle='#b6ffff70';c.lineWidth=m*.0015;c.beginPath();c.arc(x,y,m*(.003+i%5*.0017),0,PI*2);c.stroke()
 }
 // Choose lanes inside the submerged part of the rotated screen.
 for(let i=0;i<6;i++){
  let size=m*[.32,.41,.30,.25,.26,.31][i]*min(1,.36+fill*1.4),pad=size*.405,
  bottom=(a+b)/2-pad*(abs(C)+abs(S)),p=[.15,.46,.78,.30,.62,.89][i]+.04*sin(time*.9+i),
  y=edge+pad+(bottom-edge-pad)*p;
  let ix=interval(C,-S*y,w-2*pad),iy=interval(S,C*y,h-2*pad),l=max(ix[0],iy[0]),u=min(ix[1],iy[1]);
  let t=time*(.25+.019*i)+[5.6,2.2,4,1.2,5.3,0][i],x=(l+u)/2+(u-l)*.49*sin(t);
  c.save();c.translate(x,max(y,wave(x)+pad*.86));c.scale(Math.tanh(9*cos(t)),1);c.rotate(.085*sin(2*time+i));
  c.drawImage(fish,i%3*512,Math.floor(i/3)*512,512,512,-size/2,-size/2,size,size);c.restore()
 }
 c.restore();
 for(const [width,color] of [[.025,'#79fcff28'],[.009,'#91faff66'],[.003,'#dfffffd9']]){
 c.strokeStyle=color;c.lineWidth=width*m;c.stroke(line)}
 if(live&&abs(sv)>.21&&drops.length<20){
  let x=(sv>0?hi:lo)/m-Math.sign(sv)*(.04+Math.random()*.09);
  drops.push({x,y:wave(x*m)/m,v:-.20-Math.random()*.23,dx:-Math.sign(sv)*Math.random()*.24,life:.56})
 }
 c.fillStyle='#c0ffffcf';for(let d of drops)if(d.y*m<wave(d.x*m)){c.beginPath();c.arc(d.x*m,d.y*m,.004*m,0,PI*2);c.fill()}
 c.restore()
}
function frame(ms){
 let dt=last?clamp((ms-last)/1000,0,.05):0;last=ms;
 let dpr=min(devicePixelRatio||1,2.5,2400/max(cv.clientWidth,cv.clientHeight));
 let w=Math.round(cv.clientWidth*dpr),h=Math.round(cv.clientHeight*dpr);
 if(w&&h){if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
 update(dt);draw(ctx,w,h,true)}
 requestAnimationFrame(frame)
}
if(menu){
 cv.onpointerdown=e=>{menu.open=false;drag=e.clientX;cv.setPointerCapture(e.pointerId)};
 cv.onpointermove=e=>{if(drag!==null){target=clamp((e.clientX-drag)/cv.clientWidth*3,-1.45,1.45)}};
 cv.onpointercancel=cv.onpointerup=()=>{drag=null;target=0};
 id('tilt').onclick=async()=>{
  try{
   if(!window.DeviceMotionEvent)throw Error();
   if(DeviceMotionEvent.requestPermission&&await DeviceMotionEvent.requestPermission()!=='granted')throw Error();
   let seen=false;
   window.ondevicemotion=e=>{
    let g=e.accelerationIncludingGravity;if(!g||drag!==null||Math.hypot(g.x,g.y)<1.5)return;
    seen=true;let orientation=screen.orientation?.angle??window.orientation??0;
    target=Math.atan2(-g.x,-g.y)+orientation*PI/180;
   };
   menu.open=false;id('tilt').textContent='Наклон включён';
   setTimeout(()=>{if(!seen){menu.open=true;id('tilt').textContent='Повторить';id('info').textContent='Нет сигнала датчика. Подними телефон или проведи пальцем по экрану.'}},4000)
  }catch{ id('info').textContent='Наклон недоступен. Проведи пальцем по экрану для управления волной.' }
 };
 id('save').onclick=()=>{
  let pic=document.createElement('canvas');pic.width=1170;pic.height=2532;
  draw(pic.getContext('2d'),pic.width,pic.height,false);
  pic.toBlob(blob=>{if(!blob)return;let link=document.createElement('a');link.download='Aquarium.png';link.href=URL.createObjectURL(blob);document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),60000)},'image/png')
 };
 if('serviceWorker' in navigator) navigator.serviceWorker.register('./lagoon-sw.js').catch(()=>{});
}
Promise.all([fish.decode(),bg.decode()]).then(()=>{if(menu)id('save').disabled=false;requestAnimationFrame(frame)}).catch(()=>{if(menu)id('info').textContent='Не загрузились изображения. Обнови страницу.'});