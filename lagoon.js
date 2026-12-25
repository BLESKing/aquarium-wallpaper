'use strict';
const cv=document.querySelector('canvas'),ctx=cv.getContext('2d'),menu=document.querySelector('details'),
id=x=>document.getElementById(x),light=new Image(),bg=new Image(),fish=new Image(),{sin,cos,PI,abs,min,max,sqrt}=Math;
light.src='light.png';bg.src='sand.png';fish.src='swimmers.png';
let angle=0,target=0,vel=0,sw=0,sv=0,r=0,rv=0,time=0,last=0,fill=.75,drag=null,drops=[];
const clamp=(v,l,h)=>min(h,max(l,v));
// Same 96-cell shallow-water surface as Android. x grows to the right here.
const N=96, cells=()=>new Float64Array(N);
const height=cells(), velocity=cells(), accel=cells(), surface=cells(), foam=cells();
let drive=0,prev=0,memory=0,travel=0,injected=0,bonus=0,impact=0,
  leftLock=0,rightLock=0,speed=2,span=1,energy=0;
function surge(dt){
 const spin=abs(vel),sign=-Math.sign(vel);
 memory-=dt;
 if(spin<.62)drive=0;
 if(spin>1.12&&sign!==drive){
  bonus=prev===-sign&&memory>0 ? .28 : 0;
  drive=prev=sign;travel=injected=0;
 }
 if(spin>1.12)memory=1.25;
 if(!drive||travel>.54)return;
 travel+=speed*dt;
 const gain=min(7*dt,clamp((spin-1.05)*.38+bonus,0,1)-injected);
 if(gain<=0)return;
 injected+=gain;
 const center=drive>0 ? .125+travel : .875-travel;
 for(let i=0;i<N;i++){
  let x=(i+.5)/N-center,bump=gain*.152*Math.exp(-100*x*x);
  height[i]+=bump;velocity[i]+=drive*speed*200*x*bump;
 }
}
function integrate(dt){
 let c=(1.36+.91*sqrt(fill))/sqrt(clamp(span,.6,2.5));
 speed+=(min(2.38,c)-speed)*(1-Math.exp(-5*dt));
 surge(dt);
 let sumH=0,sumV=0,oldL=height[0],oldR=height[N-1];
 for(let i=0;i<N;i++){
  let l=max(0,i-1),j=min(N-1,i+1);
  accel[i]=N*N*(speed*speed*(height[l]+height[j]-2*height[i])+
   .0024*(velocity[l]+velocity[j]-2*velocity[i]))-1.85*velocity[i];
 }
 for(let i=0;i<N;i++){
  velocity[i]+=dt*accel[i];height[i]+=dt*velocity[i];
  sumH+=height[i];sumV+=velocity[i];
 }
 energy=0;
 for(let i=0;i<N;i++){
  height[i]-=sumH/N;velocity[i]-=sumV/N;
  energy=max(energy,abs(height[i]));
  foam[i]=max(foam[i]*(1-3.5*dt),min(1,(height[i]-.047)*12));
 }
 leftLock-=dt;rightLock-=dt;
 if(leftLock<=0&&oldL>.076&&height[0]<oldL){impact=-min(1,oldL*6);leftLock=.29}
 if(rightLock<=0&&oldR>.076&&height[N-1]<oldR&&oldR*6>abs(impact)){impact=min(1,oldR*6);rightLock=.29}
}
function land(u,force){
 const i=clamp(Math.floor(u*N),2,N-3),kick=min(.93,force*.92);
 velocity[i]-=kick;velocity[i-1]-=kick*.25;velocity[i+1]-=kick*.25;
 velocity[i-2]+=kick*.75;velocity[i+2]+=kick*.75;
 foam[i]=min(1,foam[i]+force*.4);
}
function sample(field,u){
 const x=clamp(u*N-.5,0,N-1),i=min(N-2,Math.floor(x));
 return field[i]+(x-i)*(field[i+1]-field[i]);
}
// Input and inertial wakes. Coordinates are measured from the centre of the glass.
const touch=(()=>{
 const fingers=new Map(),rings=[],particles=[];
 let area=null,earliest=0,delta=0,tiltEnabled=false;
 const u=(x,y)=>clamp((area.c*x+area.s*y-area.lo)/(area.hi-area.lo),0,1);
 const depth=(x,y)=>area.c*y-area.s*x-area.edge-sample(surface,u(x,y));
 const radius=r=>.015+r.age*(.57-.122*r.age);
 function press(position,power,drift){
  const width=clamp(.054/span,.026,.09),bias=clamp(drift*.57,-1,1);
  let mean=0,meanV=0;
  for(let i=0;i<N;i++){
   const x=((i+.5)/N-position)/width,bell=Math.exp(-.5*x*x);
   const dip=.056*power*bell*(x*x-1),kick=dip*7+bias*x*bell*power*1.1;
   height[i]+=dip;velocity[i]+=kick;mean+=dip;meanV+=kick;
   foam[i]=min(1,foam[i]+power*bell*.45);
  }
  for(let i=0;i<N;i++){height[i]-=mean/N;velocity[i]-=meanV/N}
 }
 function emit(type,x,y,vx,vy,r,life){
  if(particles.length>=92)particles.shift();
  particles.push({type,x,y,vx:area.c*vx-area.s*vy,vy:area.s*vx+area.c*vy,r,age:0,life,phase:Math.random()*2*PI});
 }
 function pulse(x,y,power,drift,deep,tap){
  if(!tap&&time<earliest)return;
  earliest=time+.038;
  if(rings.length===12)rings.shift();
  rings.push({x,y,power,age:0,phase:Math.random()*PI*2});
  press(u(x,y),power*(.18+.82*Math.exp(-max(0,deep)*4.35)),drift);
  if(deep<.11&&power>.36){
   for(let j=0;j<Math.floor(13*power);j++){
    const side=(Math.random()-.5)*1.05*power;
    emit(2,x+area.s*(deep+.006),y-area.c*(deep+.006),side+.08*drift,-(.23+Math.random()*.52)*power,.002+.0045*Math.random(),.85);
   }
  }
  for(let j=0;j<Math.floor(power*9);j++){
   const d=.17*Math.random(),a=2*PI*Math.random();
   emit(3,x,y,d*cos(a)+.032*drift,d*sin(a)-.045,.0027+Math.random()*.0075,.62+Math.random()*.74);
  }
 }
 function strike(x,y,power,drift,tap){
  const deep=depth(x,y);
  if(deep<-.035){
   if(!tap&&power<.32)return;
   const a=area.lo+(.025+.95*u(x,y))*(area.hi-area.lo),fall=sqrt(max(.01,-deep)/2.2);
   emit(1,x,y,clamp((a-area.c*x-area.s*y)/fall,-2,2),.11,.0105*power,1.3);
  }else pulse(x,y,power,drift,deep,tap);
 }
 function clear(){
  fingers.clear();rings.length=particles.length=0;earliest=0;area=null;
  if(!tiltEnabled&&drag!==null)target=0;
  drag=null;
 }
 function pointer(e,action){
  if(tank.editing){clear();return tank.pointer(e,action)}
  if(!area)return;
  const box=cv.getBoundingClientRect(),m=min(box.width,box.height);
  const x=(e.clientX-box.left-box.width/2)/m,y=(e.clientY-box.top-box.height/2)/m;
  if(action==='down'){
   if(fingers.size>=4)return;
   if(menu)menu.open=false;
   fingers.set(e.pointerId,{x,y,fromX:x,fromY:y,quiet:0,delay:.065});
   if(menu&&fingers.size===1&&!tiltEnabled)drag=e.clientX;
   strike(x,y,1,0,true);return;
  }
  const f=fingers.get(e.pointerId);if(!f)return;
  if(action==='up'){
   fingers.delete(e.pointerId);
   if(!fingers.size&&drag!==null){drag=null;if(!tiltEnabled)target=0}
   return;
  }
  f.x=x;f.y=y;
  const dx=x-f.fromX,dy=y-f.fromY,d=Math.hypot(dx,dy);
  if(f.delay<=0&&d>.039){
   const elapsed=max(.022,.064-f.delay),speed=d/elapsed;
   if(speed>.68)f.quiet=0;
   strike(x,y,clamp(.18+.17*speed,.2,.7),(area.c*dx+area.s*dy)/elapsed,false);
   f.fromX=x;f.fromY=y;f.delay=.064;
  }
  if(drag!==null&&fingers.size===1&&!tiltEnabled){
   const sweep=(e.clientX-drag)/box.width;
   target=Math.sign(sweep)*clamp((abs(sweep)-.10)*2.8,0,1.45);
  }
 }
 function step(dt){
  delta=dt;
  if(tank.editing){clear();return}
  if(!area)return;
  for(let r of rings)r.age+=dt;
  while(rings.length&&rings[0].age>=1.13)rings.shift();
  for(let f of fingers.values()){
   f.quiet+=dt;f.delay-=dt;
   if(f.delay<-.56&&depth(f.x,f.y)>0){
    pulse(f.x,f.y,.27,0,depth(f.x,f.y),false);f.delay=0;
   }
  }
  const {c,s,w,h}=area;
  for(let j=particles.length-1;j>=0;j--){
   const p=particles[j];if(!p)continue;
   p.age+=dt;
   if(p.age>=p.life){particles.splice(j,1);continue}
   const a=p.type===1?4.4:p.type===2?2.55:-.31;
   if(p.type===3){
    const wobble=.11*cos(p.phase+p.age*10);
    p.vx+=dt*(wobble*c-1.65*p.vx);p.vy+=dt*(wobble*s-1.65*p.vy);
   }
   p.vx-=s*a*dt;p.vy+=c*a*dt;
   p.x=clamp(p.x+p.vx*dt,-w,w);p.y=clamp(p.y+p.vy*dt,-h,h);
   let deep=depth(p.x,p.y);
   if(p.type===3){
    if(deep<p.r){particles.splice(j,1);land(u(p.x,p.y),.047)}
   }else if(deep>=0&&c*p.vy-s*p.vx>0){
    particles.splice(j,1);
    if(p.type===1)pulse(p.x,p.y,clamp(p.r/.0105,.4,1),0,deep,true);
    else land(u(p.x,p.y),p.r*76);
   }
  }
 }
 function steer(f,x,y,t,jelly,live,size){
  let b=f.motion;
  if(!live)return b;
  if(!b){
   if(!rings.length&&!fingers.size)return;
   b=f.motion={x:0,y:0,vx:0,vy:0,alarm:0,beat:0,face:0,turn:0,weight:0};
  }
  const X=x+b.x,Y=y+b.y,phase=f.species*1.7+f.copy*2.39996;
  let ax=0,ay=0,flight=0,curious=0,seekX=0,seekY=0;
  for(let r of rings){
   if(r.power<.31||r.age>.78)continue;
   let dx=X-r.x,dy=Y-r.y,d=Math.hypot(dx,dy);
   const lag=r.age-max(0,d-.06)*.65;
   if(d>=.55||lag<0||lag>.46)continue;
   const q=r.power*(1-d/.55)*(1-lag/.46);
   if(d<.03){dx=.03*cos(phase);dy=.03*sin(phase);d=.03}
   ax+=q*dx/d;ay+=q*dy/d;flight=max(flight,q);
  }
  if(!jelly)for(let a of fingers.values()){
   if(a.quiet<.42||depth(a.x,a.y)<-.02)continue;
   const dx=a.x-X,dy=a.y-Y,d=Math.hypot(dx,dy);
   let q=clamp((a.quiet-.42)*2.5,0,1)*clamp((1.05-d)*2.8,0,1);
   if(q<=curious)continue;
   curious=q;
   const orbit=phase+.38*sin(time*1.4+phase);
   seekX=q*clamp((dx+.255*cos(orbit))*1.6,-.55,.55);
   seekY=q*clamp((dy+.205*sin(orbit))*1.6,-.50,.50);
  }
  if(curious>.01){
   for(const other of tank.school)if(other!==f&&other.size){
    const dx=X-other.x,dy=Y-other.y,d=max(.001,Math.hypot(dx,dy)),space=(size+other.size)*.45;
    if(d<space){
     const push=.78*(1-d/space)*curious/d;
     seekX+=push*dx;seekY+=push*dy;
    }
   }
   ax+=clamp(seekX,-.62,.62);ay+=clamp(seekY,-.54,.54);
  }
  const dt=delta,k=jelly?.33:1;
  b.alarm=max(flight*k,b.alarm*Math.exp(-dt*3.6));
  const chase=curious*clamp(1-b.alarm,0,1),spring=1.8*(1-chase);
  const gain=1-Math.exp(-dt*(3+14*b.alarm+2*chase));
  const cruise=cos(t)*.48*(rates[f.species]||0);
  b.vx+=(k*clamp(ax,-1,1)*.92-b.x*spring-b.vx-area.c*chase*cruise)*gain;
  b.vy+=(k*clamp(ay,-1,1)*.72-b.y*spring-b.vy-area.s*chase*cruise)*gain;
  b.x+=dt*b.vx;b.y+=dt*b.vy;
  const vx=area.c*b.vx+area.s*b.vy;
  const want=1.2*Math.tanh(6*(cruise+vx));
  const old=b.face;
  b.face+=(want-b.face)*(1-Math.exp(-dt*9));
  b.turn=clamp((old-b.face)/max(.001,dt)*.20,-1,1);
  b.weight+=(clamp(4.5*Math.hypot(b.vx,b.vy)+2*b.alarm+chase,0,1)-b.weight)*(1-Math.exp(-dt*12));
  b.beat+=dt*b.alarm*(jelly?2:8);
  return b;
 }
 function project(c,s,edge,lo,hi,w,h,m){
  area={c,s,edge:edge/m,lo:lo/m,hi:hi/m,w:w*.5/m,h:h*.5/m};
 }
 function glints(c,w,h,m){
  if(!rings.length&&!particles.length)return;
  c.save();c.rotate(-angle);c.lineCap='round';
  for(const ring of rings){
   const fade=ring.power*(1-ring.age/1.13)**2;
   if(fade<.014)continue;
   const x=m*ring.x,y=m*ring.y,R=m*radius(ring);
   if(fade>.23&&R>m*.036&&c.canvas){
    // Refract the background and swimmers only across a thin moving crest.
    c.save();c.translate(x,y);c.beginPath();c.arc(0,0,R+m*.013,0,2*PI);
    c.arc(0,0,R-m*.017,0,2*PI,true);c.clip('evenodd');
    const k=1+min(.11,m*.015*fade/R),l=R+.04*m;
    c.drawImage(c.canvas,w/2+x-l,h/2+y-l,2*l,2*l,-l*k,-l*k,2*l*k,2*l*k);c.restore();
   }
   for(let n=0;n<3;n++){
    const r=R-m*n*(.024+.023*ring.age);
    if(r<m*.005)break;
    const a=fade*[1,.6,.3][n],path=new Path2D();
    for(let j=0;j<=72;j++){
     const t=j*PI/36,z=r*(1+.015*sin(3*t+ring.phase+ring.age*5)+.007*sin(7*t-ring.age*7));
     const px=x+z*cos(t),py=y+z*sin(t);
     if(j===0)path.moveTo(px,py);else path.lineTo(px,py);
    }
    path.closePath();
    c.save();c.translate(0,m*.0048);c.lineWidth=.010*m;c.strokeStyle='#002f50';c.globalAlpha=.34*a;c.stroke(path);c.restore();
    c.strokeStyle='#84faff';c.globalAlpha=.14*a;c.lineWidth=.018*m;c.stroke(path);
    c.strokeStyle='#bffff8';c.globalAlpha=.67*a;c.lineWidth=max(.7,.0036*m);c.stroke(path);
    c.strokeStyle='#f6ffff';c.globalAlpha=.88*a;c.lineWidth=max(1,.0032*m);
    const arc=3.53+ring.phase*.12+ring.age*.37;
    c.beginPath();c.arc(x,y,r,arc,arc+.92);c.stroke();
    c.beginPath();c.arc(x,y,r,arc-2.98,arc-2.54);c.stroke();
   }
   c.globalAlpha=1;
  }
  for(const d of particles)if(d.type===3){
   const r=m*d.r*min(1,(d.life-d.age)*4),x=d.x*m,y=d.y*m;
   c.strokeStyle='#baffffa0';c.lineWidth=max(.75,r*.16);c.beginPath();c.arc(x,y,r,0,PI*2);c.stroke();
   c.fillStyle='#f1ffffdf';c.beginPath();c.arc(x-r*.32,y-r*.46,r*.25,0,2*PI);c.fill();
  }
  c.restore();
 }
 function rain(c,m){
  if(!particles.length)return;
  c.save();c.rotate(-angle);
  for(const d of particles)if(d.type!==3){
   let r=m*d.r,h=r*(1+min(1.1,Math.hypot(d.vx,d.vy)*.62));
   c.save();c.translate(m*d.x,m*d.y);c.rotate(Math.atan2(-d.vx,d.vy));
   c.fillStyle='#83f9ff40';c.beginPath();c.ellipse(0,0,r*1.45,h*1.28,0,0,2*PI);c.fill();
   c.fillStyle='#73d4efd5';c.beginPath();c.ellipse(0,0,r,h,0,0,2*PI);c.fill();
   c.fillStyle='#f6ffff';c.beginPath();c.arc(-r*.3,-h*.32,r*.39,0,2*PI);c.fill();c.restore();
  }
  c.restore();
 }
 return {rings,particles,fingers,pointer,project,step,steer,glints,rain,clear,tilt(){tiltEnabled=true;drag=null}};
})();

function update(dt){
 impact=0;time+=dt;touch.step(dt);
 if(!menu){
  // Give the site preview one slow lean and a quick reversal; never steer the live wallpaper.
  let t=time%12;
  const lean=(center,width)=>.5+.5*Math.tanh((t-center)/width);
  target=.05*sin(time*.85)-.67*lean(1.45,.35)+1.29*lean(2.25,.063)-.62*lean(3.2,.28);
 }
 fill+=((menu?id('level').value/100:.77)-fill)*(1-Math.exp(-dt*3));
 for(let left=dt;left>0;left-=1/300){
  let step=min(left,1/300),e=target-angle,a=49*Math.atan2(sin(e),cos(e))-12*vel;
  vel+=a*step;angle+=vel*step;
  sv+=(1.13*vel+.055*a-32*sw-3.55*sv)*step;sw+=sv*step;
  rv+=(.038*abs(a)-84*r-5*rv)*step;r+=rv*step;
  integrate(step);
 }
 if(energy<.00008&&!drive){energy=0;height.fill(0);velocity.fill(0)}
 let rock=.092*Math.tanh(sw/.092),second=.019*Math.tanh(r/.019),mean=0;
 for(let i=0;i<N;i++){
  let x=PI*(i+.5)/N;
  surface[i]=-rock*cos(x)-second*cos(2*x)-.0016*sin(2*x+time*1.65)
     -.00065*sin(6*x-time*3.3)-.255*Math.tanh(height[i]/.255);
  mean+=surface[i]/N;
 }
 for(let i=0;i<N;i++)surface[i]-=mean;
 for(let d of drops){d.dx-=dt*2.45*sin(angle);d.v+=dt*2.45*cos(angle);d.x+=d.dx*dt;d.y+=d.v*dt;d.life-=dt}
 drops=drops.filter(d=>d.life>0);
}
function skylight(c,w,h,m){
 const H=min(.345*h,.78*w);
 c.save();
 c.globalAlpha=.84*tank.light;
 c.drawImage(light,w*(-.073+.024*sin(time*.37)),-H*.022,w*1.15,H*(1.01+.021*sin(time*.69)));
 c.globalAlpha=(.28+.075*sin(time*1.23))*tank.light;
 c.drawImage(light,w*(-.124-.039*sin(time*.30)),-H*.052,w*1.26,H*(1.08+.034*cos(time*.43)));
 c.globalAlpha=1;
 for(let i=0;i<50;i++){
  let f=(i*.618034+time*(.013+i%4*.002))%1,x=w*((i*.75487766+.047)%1)+m*.018*sin(i+time*.6),
    y=H*(1-f),s=m*(.0011+i%6*.0005),a=sin(PI*f)*(.53+.39*cos(i+time*1.8));
  c.globalAlpha=a;c.fillStyle=tank.land===4?'#76eaff':i%4?'#d5fff8':'#fff4b2';
  c.beginPath();c.arc(x,y,s,0,2*PI);c.fill();
  if(i%4===0){c.globalAlpha=a*.16;c.beginPath();c.arc(x,y,s*3.6,0,2*PI);c.fill()}
 }
 c.restore();
}
// Steer continuously through the front view. Tail lags behind the head during turns.
let rig,gpu;
const rates=[.417,.48,.34,.59,.57,.52],poses=Array.from({length:12},()=>({last:-1,canvas:document.createElement('canvas')}));
function travelTime(slot){
 const {species:i,copy}=tank.school[slot],rate=(i===9?.195:i===10?.225:rates[i])*(1+.046*(copy%5));
 return time*rate+(i===9?4.3:i===10?.62:[5.6,2.2,4,1.2,5.3,0][i])+copy*2.4-.16*rate*cos(2.13*time+i*1.7+copy);
}
function drawModels(){
 if(gpu&&gpu.gl.isContextLost()){gpu=null;for(let p of poses)p.last=-1}
 rig.updateSkin(gpu);
 if(gpu)gpu.draw(rig.meshes,tank.school,fishFrame);
}
function fishFrame(slot){
 const {species:i,copy}=tank.school[slot],travel=travelTime(slot),turnRate=rates[i];
 const p=poses[slot];
 if(gpu||p.version!==tank.version||time-p.last>=.029){
  const impulse=tank.school[slot].motion;
  const coast=1.20*Math.tanh(4.15*cos(travel));
  const yaw=impulse?coast+(impulse.face-coast)*impulse.weight:coast;
  const turn=clamp(sin(travel)*turnRate*3.1*(1-(yaw/1.20)**2)+(impulse?impulse.turn*impulse.weight:0),-1,1);
  const tempo=[1.36,.89,.98,1.86,1.63,1.44][i];
  const phase=2.13*time+i*1.7+copy,stroke=.5+.5*sin(phase);
  const thrust=min(1.2,.32+.66*stroke*stroke+.54*abs(turn)+.65*(impulse?.alarm||0));
  const beat=2*PI*tempo*(.96*time-.093*cos(phase))+1.7*i+copy*2.4+(impulse?.beat||0);
  if(gpu){rig.pose(i,yaw,beat,thrust,turn,time*(4.3+tempo)+i+copy);return}
  const n=tank.school.length>6?160:208;
  if(p.canvas.width!==n||p.canvas.height!==n){
   p.canvas.width=p.canvas.height=n;
   p.ctx=p.canvas.getContext('2d');
  }
  const model=rig.render(i,n,yaw,beat,thrust,turn,time*(4.3+tempo)+i+copy,slot);
  p.ctx.clearRect(0,0,n,n);p.ctx.drawImage(model,0,0);
  p.last=time;p.version=tank.version;
 }
 return p.canvas;
}
function draw(c,w,h,live){
 const m=min(w,h),D=Math.hypot(w,h);
 tank.paint(c,w,h,bg);
 if(tank.editing)return;
 skylight(c,w,h,m);
 c.save();c.translate(w/2,h/2);c.rotate(angle);
 const C=cos(angle),S=sin(angle),A=abs(w*S),B=abs(h*C),a=max(A,B),b=min(A,B),f=min(fill,1-fill);
 // Invert the area of the rectangle cut by a plane normal to gravity.
 let edge=((a+b)/2-(f*a<b/2?sqrt(2*a*b*f):f*a+b/2))*Math.sign(.5-fill);
 function interval(dir,center,size){
  if(abs(dir)<1e-8)return [-D,D];
  let l=(-size/2-center)/dir,u=(size/2-center)/dir;return [min(l,u),max(l,u)];
 }
 let X=interval(C,-S*edge,w),Y=interval(S,C*edge,h),lo=max(X[0],Y[0]),hi=min(X[1],Y[1]);
 if(live)span=(hi-lo)/m;
 const offset=x=>m*sample(surface,(x-lo)/(hi-lo));
 // Correct for the parts of a tilted wave clipped by the screen corners.
 if((energy>.002||abs(sw)>.004)&&abs(C*S)>.001){
  let half=(abs(C)*w+abs(S)*h)/2,step=2*half/128,flat=edge;
  for(let pass=0;pass<3;pass++){
   let error=0,count=0;
   for(let j=0;j<128;j++){
    let x=(j+.5)*step-half,xx=interval(-S,x*C,w),yy=interval(C,x*S,h),
     l=max(xx[0],yy[0]),r=min(xx[1],yy[1]),y=edge+offset(x);
    error+=clamp(y,l,r)-clamp(flat,l,r);
    if(y>l&&y<r)count++;
   }
   if(!count)break;
   edge-=clamp(error/count,-.08*m,.08*m);
  }
 }
 if(live)touch.project(C,S,edge,lo,hi,w,h,m);
 const wave=x=>edge+offset(x);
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
 const count=tank.school.length,layout=[];
 for(let slot=0;slot<count;slot++){
  const {species:i,copy}=tank.school[slot];
  const jelly=i>=9,phase=time*2*PI*(i===9?.55:.74)+i*1.7+copy*2.4;
  let size=m*min(1,sqrt(6/count))*(i===9?.475:i===10?.315:[.342,.447,.334,.255,.276,.325][i])*min(1,.36+fill*1.4),pad=size*(i===9?.49:i===10?.37:.405),
  bottom=(a+b)/2-pad*(abs(C)+abs(S)),p=(((slot%2===0?slot/2:count-1-(slot-1)/2)+.5)/count)+min(.035,.31/count)*sin(time*.9+i+copy),
  y=edge+pad+(bottom-edge-pad)*p;
  if(jelly)y=clamp(y-m*.014*sin(phase),edge+pad,bottom);
  let ix=interval(C,-S*y,w-2*pad),iy=interval(S,C*y,h-2*pad),l=max(ix[0],iy[0]),u=min(ix[1],iy[1]);
  let t=travelTime(slot);
  let x=(l+u)/2+(u-l)*.48*sin(t),pitch=.14*cos(time*.9+i+copy)*Math.tanh(4.15*cos(t));
  y=max(y,wave(x)+pad*.86);
  const fx=(x*C-y*S)/m,fy=(x*S+y*C)/m;
  const response=touch.steer(tank.school[slot],fx,fy,t,jelly,live,size/m);
  if(response){
   let px=clamp((fx+response.x)*m,-w*.5+pad,w*.5-pad);
   let py=clamp((fy+response.y)*m,-h*.5+pad,h*.5-pad);
   x=px*C+py*S;y=py*C-px*S;
   const vx=interval(-S,x*C,w-2*pad),vy=interval(C,x*S,h-2*pad);
   const nearest=max(vx[0],vy[0],wave(x)+pad*.86),farthest=min(vx[1],vy[1]);
   if(nearest<=farthest)y=clamp(y,nearest,farthest);
   else{
    // Move along the surface until the entire body fits inside the wet area.
    y=clamp(y,edge+pad,bottom);
    const a=interval(C,-S*y,w-2*pad),b=interval(S,C*y,h-2*pad);
    x=clamp(x,max(a[0],b[0]),min(a[1],b[1]));y=max(y,wave(x)+pad*.86);
   }
   if(live){response.x=(x*C-y*S)/m-fx;response.y=(x*S+y*C)/m-fy}
   pitch+=clamp((response.vy*C-response.vx*S)*.88,-.42,.42)*(jelly?.38:Math.tanh(response.face*2));
  }
  if(live){
   const swimmer=tank.school[slot];
   swimmer.x=(x*C-y*S)/m;swimmer.y=(x*S+y*C)/m;swimmer.size=size/m;
  }
  layout.push({x,y,pitch,size,i,copy,jelly,phase:phase+(response?.beat||0)});
 }
 drawModels();
 for(let slot=0;slot<count;slot++){
  const {x,y,pitch,size,i,copy,jelly,phase}=layout[slot];
  c.save();c.translate(x,y);c.rotate(pitch);
  if(jelly)tank.jelly(c,i,copy,phase,size);
  else if(gpu){
   let n=gpu.size;
   c.drawImage(gpu.atlas,slot%4*n,Math.floor(slot/4)*n,n,n,-size/2,-size/2,size,size)
  }else c.drawImage(fishFrame(slot),-size/2,-size/2,size,size);
  c.restore()
 }
 touch.glints(c,w,h,m);
 c.restore();
 for(const [width,color] of [[.025,'#79fcff28'],[.009,'#91faff66'],[.003,'#dfffffd9']]){
 c.strokeStyle=color;c.lineWidth=width*m;c.stroke(line)}
 // The crest carries a translucent lip, with foam that fades after the impact.
 c.save();c.clip(water);
 c.lineWidth=m*(.023+min(.035,energy*.19));c.strokeStyle='#99fffa33';c.stroke(line);
 c.lineWidth=.011*m;c.strokeStyle='#d6fffd5e';c.stroke(line);
 c.restore();
 for(let i=0;i<160;i++){
  let u=(i+.5)/160,q=sample(foam,u);
  if(q<.04)continue;
  let x=lo+u*(hi-lo),y=wave(x)+m*(.002+.018*((i*.618)%1)*q);
  c.globalAlpha=q*.86;c.fillStyle='#e9fff9';
  c.beginPath();c.arc(x,y,m*(.0015+.004*((i*.317)%1))*sqrt(q),0,2*PI);c.fill();
 }
 c.globalAlpha=1;
 if(live&&impact){
  let E=abs(impact),rand=Math.random,start=.035;
  while(start<.7){
   let x=(impact>0?hi:lo)-Math.sign(impact)*start*(hi-lo),y=wave(x);
   if(abs(C*x-S*y)<w/2-.016*m&&abs(S*x+C*y)<h/2-.016*m)break;
   start+=.01;
  }
  for(let i=0;i<6+Math.floor(32*E)&&drops.length<64;i++){
   let offset=start+rand()*.13,x=(impact>0?hi:lo)/m-Math.sign(impact)*offset*(hi-lo)/m,
   y=wave(x*m)/m-.004,v=-.31-E*(.24+rand()*.59),dx=-impact*(.04+rand()*.65);
   drops.push({x:C*x-S*y,y:S*x+C*y,dx:C*dx-S*v,v:S*dx+C*v,life:1.35,size:.002+rand()*.005})
  }
 }
 for(let d of drops){
  if(live){
   if(abs(d.x)>w/(2*m)){d.x=Math.sign(d.x)*w/(2*m);d.dx*=-.18}
   if(abs(d.y)>h/(2*m)){d.y=Math.sign(d.y)*h/(2*m);d.v*=-.18}
  }
  let x=(C*d.x+S*d.y)*m,y=(C*d.y-S*d.x)*m;
  if(y>wave(x)+m*d.size){if(live){d.life=0;if(x>=lo&&x<=hi&&C*d.v-S*d.dx>0)land((x-lo)/(hi-lo),d.size*160);}continue}
  c.fillStyle='#85e1f5db';c.beginPath();c.ellipse(x,y,d.size*m,d.size*m*(1+.42*abs(C*d.v-S*d.dx)),Math.atan2(-C*d.dx-S*d.v,C*d.v-S*d.dx),0,PI*2);c.fill();
  c.fillStyle='#efffff';c.beginPath();c.arc(x-d.size*m*.32,y-d.size*m*.32,d.size*m*.38,0,PI*2);c.fill()
 }
 touch.rain(c,m);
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
cv.onpointerdown=e=>{
 if(e.button!==0)return;
 cv.setPointerCapture(e.pointerId);touch.pointer(e,'down');
};
cv.onpointermove=e=>{if(cv.hasPointerCapture(e.pointerId))touch.pointer(e,'move')};
cv.onpointerup=cv.onpointercancel=e=>touch.pointer(e,'up');
cv.onlostpointercapture=e=>{if(touch.fingers.has(e.pointerId))touch.pointer(e,'up')};
if(typeof window!=='undefined'){
 window.addEventListener('blur',touch.clear);
 window.addEventListener('resize',touch.clear);
 document.addEventListener('visibilitychange',touch.clear);
}
if(menu){
 id('tilt').onclick=async()=>{
  try{
   if(!window.DeviceMotionEvent)throw Error();
   if(DeviceMotionEvent.requestPermission&&await DeviceMotionEvent.requestPermission()!=='granted')throw Error();
   let seen=false;
   window.ondevicemotion=e=>{
    let g=e.accelerationIncludingGravity;if(!g||drag!==null||Math.hypot(g.x,g.y)<1.5)return;
    seen=true;touch.tilt();let orientation=screen.orientation?.angle??window.orientation??0;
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
Promise.all([fish.decode(),bg.decode(),light.decode(),...tank.images.map(image=>image.decode()),fetch('reef21.bin').then(r=>{
 if(!r.ok)throw Error('mesh');return r.arrayBuffer();
})]).then(results=>{const buffer=results[results.length-1];rig=new ReefRig(buffer,fish);try{gpu=new ReefGPU(rig.meshes,fish)}catch{gpu=null}if(menu){tank.enable();id('save').disabled=false;}requestAnimationFrame(frame)}).catch(()=>{if(menu)id('info').textContent='Не загрузились изображения. Обнови страницу.'});
