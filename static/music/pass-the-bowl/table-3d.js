/* A tabletop measured in the same X/Z units as SupperTable's 2D physics. */
(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const shaderVS = `#version 300 es
    precision highp float;
    layout(location=0) in vec3 aPosition;
    layout(location=1) in vec3 aNormal;
    layout(location=2) in vec3 aColor;
    layout(location=3) in float aMaterial;
    uniform mat4 uRoomViewProjection;
    uniform vec3 uTableCenter;
    uniform vec3 uPieceOffset;
    uniform mat3 uRotation;
    uniform mat3 uLevel;
    uniform float uFootBlend;
    uniform float uScale;
    out vec3 local, normal, color;
    flat out int material;
    void main() {
      local = aPosition;
      vec3 p = aPosition + uPieceOffset - vec3(10., 0., 4.2);
      // The adjustable trestle feet stay planted while the upper joints tilt.
      float planted = clamp(-aPosition.y * uFootBlend, 0., 1.);
      vec3 posed = mix(uRotation * p, uLevel * p, planted);
      gl_Position = uRoomViewProjection * vec4(uTableCenter + uScale * posed, 1.);
      normal = mix(uRotation * aNormal, uLevel * aNormal, planted);
      color = aColor;
      material = int(aMaterial);
    }`;
  const shaderFS = `#version 300 es
    precision highp float;
    in vec3 local, normal, color;
    flat in int material;
    out vec4 frag;
    void main() {
      vec3 n = normalize(normal);
      vec3 light = normalize(vec3(-.64, 1.25, .52));
      float illum = .71 + .35 * max(0.,dot(n,light));
      vec3 c = color;
      if (material == 1) {
        float grain = local.z*20. + sin(local.x*.61 + local.z*.94)*.68 + sin(local.x*1.6 - local.z)*.18;
        c *= .98 + .022*sin(grain) + .008*sin(grain*3.9);
      } else if (material == 2) {
        // Woven linen fades its threads as they become smaller than a pixel.
        vec2 thread = local.xz * 90.;
        vec2 visible = 1. - smoothstep(vec2(.7),vec2(3.1),fwidth(thread));
        c *= 1. + dot(sin(thread) * visible,vec2(.04));
      } else if (material == 3) {
        c += vec3(.18,.14,.09) * pow(max(0.,dot(n,normalize(vec3(-.35,1.,.54)))),13.);
      }
      frag = vec4(clamp(c * illum,0.,1.),1.);
    }`;

  const paint = hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255);
  const c = Object.fromEntries(Object.entries({
    walnut:"#704537", walnutSide:"#53352e", walnutDark:"#443128", oak:"#aa7551",
    inlay:"#d7a86c", brass:"#dcb67d", linen:"#e0caa9", thread:"#a38e69",
    jade:"#87b8a0", jadeDark:"#396e61", celadon:"#b7d6b6", porcelain:"#f1deba",
    crust:"#d89958", flour:"#f6d69b", cut:"#985e38", spoon:"#bd8c57", spoonBowl:"#9d653e",
    bowl:"#c46d50", bowlDark:"#854135", bowlLight:"#ed9c6d", rice:"#efdab1",
    riceHi:"#fff1ce", riceShade:"#d8bb89", herb:"#799658", steam:"#f4ddbd",
    puddle:"#4d302d", puddleEdge:"#aa7650", puddleLight:"#d3a67e",
  }).map(([name,hex]) => [name,paint(hex)]));
  const planks=["#ae7857","#b67f5c","#ac7453","#b17a58","#a97353","#b17b59","#aa7353"].map(paint);
  const solid=0, wood=1, cloth=2, glaze=3;

  class Builder {
    constructor() { this.data=[]; }
    point(p,n,color,mat) { this.data.push(...p,...n,...color,mat); }
    quad(a,b,d,e,n,color,mat) {
      for (const p of [a,b,d,a,d,e]) this.point(p,n,color,mat);
    }
    box(x,y,z,w,h,d,color,angle=0,mat=solid) {
      const ca=Math.cos(angle), sa=Math.sin(angle);
      const dir=(a,b,e)=>[a*ca-e*sa,b,a*sa+e*ca];
      const p=(a,b,e)=>{const v=dir(a*w/2,b*h/2,e*d/2);return [v[0]+x,v[1]+y,v[2]+z];};
      this.quad(p(-1,1,-1),p(-1,1,1),p(1,1,1),p(1,1,-1),[0,1,0],color,mat);
      this.quad(p(-1,-1,1),p(-1,-1,-1),p(1,-1,-1),p(1,-1,1),[0,-1,0],color,mat);
      for (const s of [-1,1]) {
        this.quad(p(s,-1,-1),p(s,1,-1),p(s,1,1),p(s,-1,1),dir(s,0,0),color,mat);
        this.quad(p(-1,-1,s),p(1,-1,s),p(1,1,s),p(-1,1,s),dir(0,0,s),color,mat);
      }
    }
    // Each profile entry gives the radius, elevation and colour of the band above.
    ring(x,y,z,profile,segments=40,aspect=1,angle=0,mat=solid) {
      const ca=Math.cos(angle),sa=Math.sin(angle);
      for(let j=1;j<profile.length;j++) {
        const [r0,h0,color]=profile[j-1], [r1,h1]=profile[j];
        if(r0===r1 && h0===h1)continue;
        const dr=r1-r0, dh=h1-h0;
        const vertex=(i,r,h)=>{
          const a=i/segments*TAU, u=Math.cos(a),v=Math.sin(a);
          const nx=dh*u,nz=dh*v/aspect, len=Math.hypot(nx,dr,nz);
          this.point([x+r*(u*ca-aspect*v*sa),y+h,z+r*(u*sa+aspect*v*ca)],
            [(nx*ca-nz*sa)/len,-dr/len,(nx*sa+nz*ca)/len],color,mat);
        };
        for(let i=0;i<segments;i++) {
          vertex(i,r0,h0);vertex(i,r1,h1);vertex(i+1,r1,h1);
          vertex(i,r0,h0);vertex(i+1,r1,h1);vertex(i+1,r0,h0);
        }
      }
    }
    dome(x,y,z,r,h,color,aspect=1,angle=0,segments=20,mat=solid) {
      const profile=[];
      for(let j=0;j<7;j++) {
        const a=Math.PI*j/12;
        profile.push([Math.cos(a)*r,Math.sin(a)*h,color]);
      }
      this.ring(x,y,z,profile,segments,aspect,angle,mat);
    }
    line(a,b,width,depth,color) {
      const dx=b[0]-a[0],dz=b[2]-a[2];
      this.box((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,
        Math.hypot(dx,dz),depth,width,color,Math.atan2(dz,dx));
    }
  }

  function makeFrame(legHeight) {
    const b=new Builder();
    for(const x of [1.05,18.95])for(const z of [.92,7.48]) {
      const y=-legHeight;
      b.ring(x,y,z,[
        [.35,0,c.walnutDark],[.35,.14,c.brass],[.31,.20,c.walnutSide],
        [.42,legHeight-.99,c.walnut],[.48,legHeight-.87,c.oak],[.48,legHeight-.77,c.walnutSide],
        [.4,legHeight-.70,c.walnut],[.46,legHeight-.30,c.walnut],
      ],12);
    }
    for(const z of [.92,7.48])b.box(10,-.72,z,18.0,.64,.26,c.walnutSide,0,wood);
    for(const x of [1.05,18.95])b.box(x,-.72,4.2,.26,.64,6.55,c.walnutSide,0,wood);
    return b;
  }
  function woodwork(b) {
    b.box(10,-.24,4.2,20,.42,8.4,c.walnutSide,0,wood);
    for(let i=0;i<7;i++) b.box(10,-.040, i*1.2+.6,19.87,.08,1.19,planks[i],0,wood);
    for(const z of [.32,8.08]) {
      b.box(10,.066,z,19.86,.135,.43,c.walnut,0,wood);
      b.box(10,.139,z,19.73,.012,.038,c.inlay);
    }
    for(const x of [.32,19.68]) {
      b.box(x,.066,4.2,.43,.135,8.18,c.walnut,0,wood);
      b.box(x,.139,4.2,.034,.012,7.56,c.inlay);
      for(const z of [.32,8.08])b.dome(x,.139,z,.074,.026,c.brass,1,0,12,glaze);
    }
    for(const z of [.03,8.37])b.box(10,-.27,z,19.86,.029,.095,c.oak);
  }
  function placeSetting(b,[x,z]) {
    const a=-.064;
    const offset=(u,v)=>[x+u*Math.cos(a)-v*Math.sin(a),z+u*Math.sin(a)+v*Math.cos(a)];
    b.box(x,.015,z,3.02,.025,2.80,c.linen,a,cloth);
    for(const u of [-1.33,-1.23,1.23,1.33]) {
      const [cx,cz]=offset(u,0);
      b.box(cx,.031,cz,.032,.008,2.8,c.thread,a);
    }
    for(let j=0;j<37;j++)for(const side of [-1,1]) {
      const jitter=.015*Math.sin(j*12.912);
      const [cx,cz]=offset(-1.47+j*.081,side*(1.436+jitter));
      b.box(cx,.012,cz,.025,.017,.10+Math.abs(jitter),c.linen,a);
    }
    b.ring(x,.029,z,[
      [0,0,c.jadeDark],[.80,0,c.jadeDark],[1.04,.049,c.jadeDark],
      [1.12,.104,c.porcelain],[1.13,.128,c.celadon],[1.10,.150,c.jade],
      [1.05,.149,c.jadeDark],[1.025,.145,c.jade],[.90,.092,c.celadon],
      [.85,.073,c.jade],[.81,.069,c.jade],[0,.069,c.jade],
    ],56,1,0,glaze);
    for(let j=0;j<28;j++){
      const t=j*TAU/28;
      b.dome(x+.99*Math.cos(t),.169,z+.99*Math.sin(t),.022,.006,c.porcelain,1,0,7);
    }
    // Three ceramic brushstrokes form a sprig in the centre of the saucer.
    b.line([x-.18,.104,z+.22],[x+.17,.104,z-.21],.025,.008,c.jadeDark);
    for(const [u,v,rot] of [[-.12,.06,.1],[.12,-.02,-1.1],[.08,-.18,.2]]) {
      b.dome(x+u,.104,z+v,.12,.008,c.jadeDark,.38,rot,12);
    }
  }
  function bread(b,[x,z,r]) {
    const h=.67*r,turn=x*.28;
    const crown=[[1,.32],[.96,.55],[.82,.76],[.59,.91],[.29,.985],[0,1]];
    const profile=[[.82*r,0,c.cut],[.95*r,.08*h,c.crust]];
    for(const [rad,elev] of crown)profile.push([rad*r,elev*h,c.crust]);
    b.ring(x,.012,z,profile,40,1,turn);
    const surface=(u,v)=>{
      const radius=Math.hypot(u,v)/r;
      for(let i=1;i<crown.length;i++) {
        const [outer,a]=crown[i-1],[inner,d]=crown[i];
        if(radius>=inner)return .018+h*(d+(a-d)*(radius-inner)/(outer-inner));
      }
      return .018+h;
    };
    const ca=Math.cos(turn),sa=Math.sin(turn);
    for(let j=-1;j<=1;j++){
      const offset=j*.40*r;
      const len=(j===0?.66:.52)*r;
      const edge=(k,side)=>{
        const t=k/14,v=(2*t-1)*len;
        const u=offset+.07*r*Math.sin(t*Math.PI)+side*(.083*r*Math.sin(t*Math.PI)+.002);
        return [x+u*ca-v*sa,surface(u,v),z+u*sa+v*ca];
      };
      for(let k=0;k<14;k++){
        b.quad(edge(k,-1),edge(k+1,-1),edge(k+1,.25),edge(k,.25),[0,1,0],c.flour,solid);
        b.quad(edge(k,.25),edge(k+1,.25),edge(k+1,1),edge(k,1),[0,1,0],c.cut,solid);
      }
    }
  }
  function spoon(b,[x,z,a]) {
    const ca=Math.cos(a),sa=Math.sin(a);
    b.box(x,.065,z,1.72,.10,.16,c.spoon,a,wood);
    b.dome(x-.84*ca,.063,z-.84*sa,.09,.049,c.spoon,1,a,14);
    b.ring(x+.88*ca,.015,z+.88*sa,[
      [.17,0,c.cut],[.32,.062,c.spoon],[.34,.096,c.inlay],
      [.32,.116,c.spoon],[.27,.095,c.spoonBowl],[.17,.059,c.spoonBowl],[0,.048,c.spoonBowl],
    ],28,.73,a);
  }
  function spilledBroth(b,[x,z,r]) {
    for(let i=0;i<54;i++){
      const rim=j=>{
        const a=j*TAU/54, rad=r*(1+.09*Math.sin(3*a)+.08*Math.cos(5*a));
        return [x+Math.cos(a)*rad,.018,z+Math.sin(a)*rad];
      };
      for(const p of [[x,.018,z],rim(i),rim(i+1)])b.point(p,[0,1,0],c.puddle,glaze);
    }
    b.dome(x-r*.36,.021,z-r*.24,r*.17,.005,c.puddleLight,.28,-.34,18);
    b.dome(x+r*.34,.021,z+r*.43,r*.08,.005,c.puddleEdge,.32,-.6,12);
  }
  function makeTop(layout) {
    const b=new Builder(); woodwork(b); placeSetting(b,layout.goal);
    for(const loaf of layout.loaves)bread(b,loaf);
    for(const utensil of layout.spoons)spoon(b,utensil);
    for(const spill of layout.spills)spilledBroth(b,spill);
    return b;
  }
  function makeBowl() {
    const b=new Builder();
    b.ring(0,0,0,[
      [.19,.012,c.bowlDark],[.21,.037,c.bowlDark],[.20,.067,c.bowl],
      [.27,.115,c.bowl],[.334,.187,c.bowl],[.383,.281,c.bowlLight],
      [.397,.317,c.bowlDark],[.401,.338,c.porcelain],[.406,.358,c.bowlLight],
      [.395,.380,c.porcelain],[.368,.381,c.bowlDark],[.356,.353,c.bowlDark],
      [.32,.274,c.bowl],[.21,.157,c.bowlDark],[0,.139,c.bowlDark]
    ],48,1,0,glaze);
    b.dome(0,.281,0,.356,.145,c.rice,1,0,30);
    for(let i=0;i<53;i++){
      const a=i*2.3999632,r=.322*Math.sqrt((i+.4)/53);
      const h=.281+.145*Math.sqrt(1-(r/.356)**2);
      b.dome(Math.cos(a)*r,h-.008,Math.sin(a)*r,.042,.016,
        i%13===1?c.herb:i%4?c.riceHi:c.riceShade,.43,a*4.13,8);
    }
    return b;
  }
  function makeSteam() {
    const b=new Builder();
    for(let i=0;i<12;i++) {
      const segment=t=>[.04*Math.sin(t*TAU-.65),t*.33,.015*Math.cos(t*Math.PI)];
      const p=segment(i/12),q=segment((i+1)/12);
      const w=.016*Math.sin((i+.5)/12*Math.PI);
      b.quad([p[0]-w,p[1],p[2]],[p[0]+w,p[1],p[2]],[q[0]+w,q[1],q[2]],[q[0]-w,q[1],q[2]],
        [0,.5,.86],c.steam,solid);
    }
    return b;
  }

  function makeProgram(gl) {
    const shaders=[];
    const pg=gl.createProgram();
    try {
      for(const [kind,src] of [[gl.VERTEX_SHADER,shaderVS],[gl.FRAGMENT_SHADER,shaderFS]]) {
        const sh=gl.createShader(kind); shaders.push(sh);
        gl.shaderSource(sh,src);gl.compileShader(sh);
        if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));
        gl.attachShader(pg,sh);
      }
      gl.linkProgram(pg);
      if(!gl.getProgramParameter(pg,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(pg));
      return pg;
    } catch(error) {gl.deleteProgram(pg);throw error;}
    finally {for(const sh of shaders)gl.deleteShader(sh);}
  }
  function upload(gl,b) {
    const oldVAO=gl.getParameter(gl.VERTEX_ARRAY_BINDING),oldBuffer=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    const vao=gl.createVertexArray(),buffer=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(b.data),gl.STATIC_DRAW);
    for(const [location,size,offset] of [[0,3,0],[1,3,3],[2,3,6],[3,1,9]]) {
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location,size,gl.FLOAT,false,40,4*offset);
    }
    gl.bindVertexArray(oldVAO);gl.bindBuffer(gl.ARRAY_BUFFER,oldBuffer);
    return {vao,buffer,count:b.data.length/10};
  }
  function release(gl,mesh) {if(mesh){gl.deleteVertexArray(mesh.vao);gl.deleteBuffer(mesh.buffer);}}
  // Columns of R_y(yaw) * R_x(pitch) * R_z(roll).
  function rotation(yaw,pitch,roll) {
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll);
    return [cy*cr+sy*sp*sr,cp*sr,-sy*cr+cy*sp*sr,
      -cy*sr+sy*sp*cr,cp*cr,sy*sr+cy*sp*cr,sy*cp,-sp,cy*cp];
  }
  class RoomTable3D {
    constructor(gl,{center=[0,.64,.10],yaw=0,scale=.14,floorY=0}={}) {
      this.gl=gl;this.center=center;this.yaw=yaw;this.scale=scale;
      this.pg=makeProgram(gl);
      const names=["uRoomViewProjection","uTableCenter","uPieceOffset","uRotation","uLevel","uFootBlend","uScale"];
      this.u=Object.fromEntries(names.map(name=>[name,gl.getUniformLocation(this.pg,name)]));
      this.legHeight=(center[1]-floorY)/scale;
      this.frame=upload(gl,makeFrame(this.legHeight));this.bowl=upload(gl,makeBowl());
      this.steam=upload(gl,makeSteam());this.top=null;this.layout=null;
    }
    draw(viewProjection,table,seconds,tilt={x:0,y:0}) {
      const gl=this.gl,u=this.u;
      if(this.layout!==table.layout){
        release(gl,this.top);this.top=upload(gl,makeTop(table.layout));this.layout=table.layout;
      }
      const oldProgram=gl.getParameter(gl.CURRENT_PROGRAM),oldVAO=gl.getParameter(gl.VERTEX_ARRAY_BINDING);
      const depthFunc=gl.getParameter(gl.DEPTH_FUNC),depthWrite=gl.getParameter(gl.DEPTH_WRITEMASK);
      const guard=[gl.DEPTH_TEST,gl.CULL_FACE,gl.BLEND].map(key=>[key,gl.isEnabled(key)]);
      gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
      try {
        gl.useProgram(this.pg);
        gl.uniformMatrix4fv(u.uRoomViewProjection,false,viewProjection);
        gl.uniform3fv(u.uTableCenter,this.center);gl.uniform1f(u.uScale,this.scale);
        const draw=(mesh,x=0,y=0,z=0)=>{
          gl.uniform3f(u.uPieceOffset,x,y,z);gl.bindVertexArray(mesh.vao);
          gl.drawArrays(gl.TRIANGLES,0,mesh.count);
        };
        gl.uniformMatrix3fv(u.uLevel,false,rotation(this.yaw,0,0));
        const pitch=.055*Math.max(-1,Math.min(1,tilt?.y||0));
        const roll=-.047*Math.max(-1,Math.min(1,tilt?.x||0));
        gl.uniformMatrix3fv(u.uRotation,false,rotation(this.yaw,pitch,roll));
        gl.uniform1f(u.uFootBlend,1/this.legHeight);draw(this.frame);
        gl.uniform1f(u.uFootBlend,0);draw(this.top);
        const p=table.bowl.translation(),[gx,gz]=table.layout.goal;
        const distance=Math.hypot(p.x-gx,p.y-gz);
        const lift=.11*Math.max(0,Math.min(1,(1.46-distance)/.57));
        draw(this.bowl,p.x,lift,p.y);
        for(let j=0;j<2;j++) {
          draw(this.steam,p.x+(j-.5)*.14+.025*Math.sin(seconds*1.8+j),lift+.46+.023*Math.sin(seconds*2+j),p.y+(j-.5)*.05);
        }
      } finally {
        for(const [key,on] of guard){if(on)gl.enable(key);else gl.disable(key);}
        gl.depthMask(depthWrite);gl.depthFunc(depthFunc);gl.bindVertexArray(oldVAO);gl.useProgram(oldProgram);
      }
    }
    dispose() {
      for(const mesh of [this.frame,this.top,this.bowl,this.steam])release(this.gl,mesh);
      this.gl.deleteProgram(this.pg);
    }
  }
  window.RoomTable3D=RoomTable3D;
})();
