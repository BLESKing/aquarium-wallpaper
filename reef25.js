'use strict';
// Posed meshes, orthographic camera looking down Z, per-pixel z buffer.
class ReefRig {
 constructor(buf,img){
  const data=new Float32Array(buf);
  this.meshes=[];
  let off=0;
  while(off<data.length){
   let root=data[off++],cy=data[off++],center=data[off++],n=data[off++],nt=data[off++];
   const bind=data.subarray(off,off+n*10);off+=n*10;
   const faces=new Uint16Array(data.subarray(off,off+nt));off+=nt;
   this.meshes.push({bind,faces,root,cy,center,pose:new Float32Array(n*4)});
  }
  const c=document.createElement('canvas');c.width=1536;c.height=1024;
  const g=c.getContext('2d');g.drawImage(img,0,0);
  this.original=g;
  this.applied=[];
  this.tex=new Uint8ClampedArray(1536*2048*4);
  this.buffer=document.createElement('canvas');
  this.depth=new Float32Array(0);
  this.spine=new Float32Array(18*4);
 }
 // Color each texture once, before either renderer shades the moving mesh.
 updateSkin(gpu){
  for(let slot=0;slot<tank.school.length;slot++){
   const {species:id,copy}=tank.school[slot];
   if(id>=9)continue;
   const color=tank.color(id,copy),key=id*0x1000000+color+1;
   if(key===this.applied[slot])continue;
   this.applied[slot]=key;
   const tile=this.original.getImageData(id%3*512,Math.floor(id/3)*512,512,512);
   tank.dye(tile.data,color,id,512);
   const x=slot%3*512,y=Math.floor(slot/3)*512;
   for(let row=0;row<512;row++)this.tex.set(tile.data.subarray(row*2048,(row+1)*2048),((y+row)*1536+x)*4);
   if(gpu){
    const gl=gpu.gl;
    gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,gl.RGBA,gl.UNSIGNED_BYTE,tile);
   }
  }
 }
 pose(id,yaw,beat,thrust,turn,breath){
  const m=this.meshes[id],b=m.bind,p=m.pose,bones=this.spine;
  let sy=Math.sin(yaw),cy=Math.cos(yaw);
  let rate=[.96,.76,.70,1,.97,.92][id],tail=rate*thrust;
  const start=m.root+36,step=start/16;
  let head=(start-m.center),x=head*sy,z=head*cy;
  for(let k=0;k<=17;k++){
   let f=k/16,a=yaw+turn*f*1.46+tail*(.085+.97*f*f)*Math.sin(beat-5.2*f);
   let s=Math.sin(a),c=Math.cos(a);
   bones[4*k]=x;bones[4*k+1]=z;bones[4*k+2]=s;bones[4*k+3]=c;
   x-=step*s;z-=step*c;
  }
  const lift=Math.sin(breath)*.033;
  const flaps=[Math.sin(beat*.75),Math.sin(beat*.75+1.2)];
  for(let i=0,j=0;i<b.length;i+=10,j+=4){
   let X=b[i],y=b[i+1]-m.cy,Z=b[i+2],fin=b[i+8],w=b[i+9];
   let f=Math.max(0,(start-X)/step),k=Math.min(16,f|0),u=f-k,o=4*k;
   let sn=bones[o+2]+u*(bones[o+6]-bones[o+2]),cs=bones[o+3]+u*(bones[o+7]-bones[o+3]);
   let cx=bones[o]+u*(bones[o+4]-bones[o]),cz=bones[o+1]+u*(bones[o+5]-bones[o+1]);
   let dx=Math.max(0,X-start);
   if(Math.abs(fin)===4){
    let flap=flaps[fin>0?1:0]*w;
    y+=flap*(id===1?6:12);Z+=Math.sign(fin)*flap*13;dx+=flap*9;
   }else if(fin){
    Z+=w*(fin===1?10:7)*Math.sin(beat-4*w);y+=w*2*Math.sin(beat-1.5*w);
   }else{
    Z*=1+lift*b[i+7];y+=b[i+7]*lift*24;
   }
   let depth=cz+dx*cs-Z*sn,zoom=(1+depth/2400)*(id===5?.915:id===2?.935:.975);
   p[j]=256+(cx+dx*sn+Z*cs)*zoom;
   p[j+1]=256+y*zoom;
   p[j+2]=depth;
   p[j+3]=.926+.093*Math.max(0,b[i+6]*cs-b[i+5]*sn)+.00035*depth;
  }
 }
 render(id,size,yaw,beat,thrust,turn,breath,slot){
  this.pose(id,yaw,beat,thrust,turn,breath);
  const m=this.meshes[id],b=m.bind,p=m.pose,faces=m.faces,tex=this.tex;
  const n=size,sc=n/512;
  if(this.buffer.width!==n||this.depth.length!==n*n){
   this.buffer.width=this.buffer.height=n;
   this.ctx=this.buffer.getContext('2d');
   this.frame=this.ctx.createImageData(n,n);
   this.depth=new Float32Array(n*n);
  }
  const depth=this.depth,pix=this.frame.data,base=(slot%3*512+(slot/3|0)*512*1536)*4;
  depth.fill(-1e4);pix.fill(0);
  for(let t=0;t<faces.length;t+=3){
   let ia=faces[t],ib=faces[t+1],ic=faces[t+2],a=4*ia,d=4*ib,e=4*ic;
   let x=p[a]*sc,y=p[a+1]*sc,x1=p[d]*sc,y1=p[d+1]*sc,x2=p[e]*sc,y2=p[e+1]*sc;
   let A=x1-x,B=y1-y,C=x2-x,D=y2-y,det=A*D-B*C;
   if(Math.abs(det)<.0001)continue;
   let xmin=Math.max(0,Math.ceil(Math.min(x,x1,x2)-.5)),xmax=Math.min(n-1,Math.max(x,x1,x2)-.5);
   let ymin=Math.max(0,Math.ceil(Math.min(y,y1,y2)-.5)),ymax=Math.min(n-1,Math.max(y,y1,y2)-.5);
   let du=D/det,dv=-B/det,dy=-C/det,dz=A/det;
   for(let row=ymin;row<=ymax;row++){
    let u=(xmin+.5-x)*du+(row+.5-y)*dy,v=(xmin+.5-x)*dv+(row+.5-y)*dz;
    for(let col=xmin;col<=xmax;col++,u+=du,v+=dv){
     if(u<-.0001||v<-.0001||u+v>1.0001)continue;
     let w=1-u-v,k=row*n+col,z=w*p[a+2]+u*p[d+2]+v*p[e+2];
     if(z<depth[k])continue;
     let U=w*b[ia*10+3]+u*b[ib*10+3]+v*b[ic*10+3];
     let V=w*b[ia*10+4]+u*b[ib*10+4]+v*b[ic*10+4];
     let i=base+((U|0)+1536*(V|0))*4;
     if(tex[i+3]<85)continue;
     depth[k]=z;
     let q=w*p[a+3]+u*p[d+3]+v*p[e+3];
     let fx=U%1,fy=V%1,j=k*4;
     for(let l=0;l<3;l++,i++){
      pix[j+l]=q*((tex[i]*(1-fx)+tex[i+4]*fx)*(1-fy)+(tex[i+6144]*(1-fx)+tex[i+6148]*fx)*fy);
     }
     pix[j+3]=255;
    }
   }
  }
  this.ctx.putImageData(this.frame,0,0);
  return this.buffer;
 }
}

// Optional GPU renderer. Mesh deformation is shared with the software path.
class ReefGPU {
 constructor(meshes,img) {
  const atlas=this.atlas=document.createElement('canvas'),n=this.size=320;
  atlas.width=n*4;atlas.height=n*3;
  const gl=this.gl=atlas.getContext('webgl',{alpha:true,depth:true,antialias:true,preserveDrawingBuffer:true});
  if(!gl)throw Error('No WebGL');
  const program=gl.createProgram();
  function attach(type,src){
   const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
   gl.attachShader(program,s);
  }
  attach(gl.VERTEX_SHADER,`
   attribute vec4 pose;
   attribute vec2 texel;
   varying vec2 uv;
   varying float light;
   uniform vec2 tile;
   void main(){
    gl_Position=vec4(pose.x/256.-1.,1.-pose.y/256.,-pose.z/512.,1.);
    uv=(texel+tile+vec2(.5))/vec2(1536.,2048.);
    light=pose.w;
   }`);
  attach(gl.FRAGMENT_SHADER,`
   precision mediump float;
   uniform sampler2D skin;
   varying vec2 uv;
   varying float light;
   void main(){
    vec4 col=texture2D(skin,uv);
    if(col.a<.34)discard;
    gl_FragColor=vec4(col.rgb*light,1.);
   }`);
  gl.bindAttribLocation(program,0,'pose');gl.bindAttribLocation(program,1,'texel');
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
  this.tile=gl.getUniformLocation(program,'tile');
  gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(1);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1536,2048,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  for(let m of meshes){
   gl.bindBuffer(gl.ARRAY_BUFFER,m.coords=gl.createBuffer());
   gl.bufferData(gl.ARRAY_BUFFER,m.bind,gl.STATIC_DRAW);
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.indices=gl.createBuffer());
   gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.faces,gl.STATIC_DRAW);
   m.frame=gl.createBuffer();
  }
  if(gl.getError()!==gl.NO_ERROR)throw Error('Mesh upload failed');
 }
 draw(meshes,school,pose){
  const gl=this.gl,n=this.size;
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  for(let slot=0;slot<school.length;slot++){
   let id=school[slot].species;
   if(id>=9)continue;
   pose(slot);
   const m=meshes[id],x=slot%4,y=Math.floor(slot/4);
   gl.viewport(x*n,(2-y)*n,n,n);gl.uniform2f(this.tile,512*(slot%3),512*Math.floor(slot/3));
   gl.bindBuffer(gl.ARRAY_BUFFER,m.frame);gl.bufferData(gl.ARRAY_BUFFER,m.pose,gl.STREAM_DRAW);
   gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);
   gl.bindBuffer(gl.ARRAY_BUFFER,m.coords);gl.vertexAttribPointer(1,2,gl.FLOAT,false,40,12);
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.indices);
   gl.drawElements(gl.TRIANGLES,m.faces.length,gl.UNSIGNED_SHORT,0);
  }
 }
}
