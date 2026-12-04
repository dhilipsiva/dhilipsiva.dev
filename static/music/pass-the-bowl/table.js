/* Physical dimensions are metres in the overhead view, with y pointing down. */
window.SupperTable = (() => {
  const layouts = [
    { name: "The first setting", start: [2.7,4.2], goal: [16.7,4.2],
      loaves: [[8.6,2.35,.85],[11.8,6.05,.71]], spoons: [[8.5,5.38,.22]], spills: [] },
    { name: "Between the loaves", start: [2.7,5.9], goal: [16.7,2.55],
      loaves: [[6.55,4.85,1.02],[11.5,2.5,.85],[13.5,5.95,.68]], spoons: [[9.1,6.05,-.25]], spills: [[11.6,4.85,.72]] },
    { name: "The long table", start: [2.7,2.35], goal: [16.7,5.65],
      loaves: [[6.7,2.45,.95],[10.2,5.9,.85],[14.65,2.4,.65]], spoons: [[8.85,4.15,-.52],[14.05,6.45,.25]], spills: [[12.2,3.9,.68]] },
  ];

  class Table {
    constructor(R, layout) {
      this.layout = layout;
      this.world = new R.World({x:0,y:0});
      this.world.timestep = 1/60;
      const fixed = (shape,x,y,angle=0) => this.world.createCollider(shape.setTranslation(x,y).setRotation(angle).setRestitution(.28));
      fixed(R.ColliderDesc.cuboid(10,.19),10,.35);
      fixed(R.ColliderDesc.cuboid(10,.19),10,8.05);
      fixed(R.ColliderDesc.cuboid(.19,4.2),.35,4.2);
      fixed(R.ColliderDesc.cuboid(.19,4.2),19.65,4.2);
      for(const [x,y,r] of layout.loaves) fixed(R.ColliderDesc.ball(r),x,y);
      for(const [x,y,a] of layout.spoons) {
        fixed(R.ColliderDesc.cuboid(.85,.10),x,y,a);
        fixed(R.ColliderDesc.ball(.32),x+.88*Math.cos(a),y+.88*Math.sin(a));
      }
      const [x,y] = layout.start;
      this.bowl = this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x,y).setLinearDamping(2.45).lockRotations().setCcdEnabled(true));
      this.world.createCollider(R.ColliderDesc.ball(.40).setRestitution(.32).setFriction(.4),this.bowl);
      this.hold = 0;
    }
    reset() {
      const [x,y] = this.layout.start;
      this.bowl.setTranslation({x,y},true);
      this.bowl.setLinvel({x:0,y:0},true);
      this.hold = 0;
    }
    step(dx,dy) {
      const norm = Math.max(1,Math.hypot(dx,dy));
      this.world.gravity = {x:dx/norm*19,y:dy/norm*19};
      this.bowl.wakeUp();
      this.world.step();
      const p=this.bowl.translation(), v=this.bowl.linvel();
      for(const [x,y,r] of this.layout.spills) {
        if(Math.hypot(p.x-x,p.y-y)<r) { this.reset(); return "spill"; }
      }
      const [gx,gy]=this.layout.goal;
      const onPlate=Math.hypot(p.x-gx,p.y-gy)<.88;
      this.bowl.setLinearDamping(onPlate ? 7.3 : 2.45);
      this.hold=onPlate && Math.hypot(v.x,v.y)<.68 ? this.hold + 1/60 : 0;
      return this.hold>.43 ? "served" : "rolling";
    }
    dispose(){this.world.free();}
  }

  function paint(canvas,table,now) {
    const ctx=canvas.getContext("2d"), W=1000,H=420;
    ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
    const circle=(x,y,r,fill,stroke,width=1)=>{
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill();}
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
    };
    const line=(x1,y1,x2,y2,color,width)=>{
      ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
    };
    const wood=ctx.createLinearGradient(0,0,W,H);
    wood.addColorStop(0,"#a25e49");wood.addColorStop(.55,"#874a3c");wood.addColorStop(1,"#653638");
    ctx.fillStyle=wood;ctx.fillRect(0,0,W,H);
    for(let i=0;i<86;i++){
      const y=i*5;ctx.beginPath();ctx.moveTo(0,y);
      for(let x=0;x<=W+20;x+=24)ctx.lineTo(x,y+2.3*Math.sin(x*.012+i*.94)+1.3*Math.sin(x*.035+i));
      ctx.strokeStyle=i%4===0?"#f4ab7926":"#47202b25";ctx.lineWidth=i%3===0?1.5:.8;ctx.stroke();
    }
    for(let i=1;i<5;i++){line(0,i*84,W,i*84,"#653a38",1.6);line(0,i*84+2,W,i*84+2,"#dfa07744",1);}
    const L=table.layout;
    // Woven placemat under the recipient's saucer.
    const mx=L.goal[0]*50,my=L.goal[1]*50;
    ctx.save();ctx.translate(mx,my);ctx.rotate(-.075);
    ctx.fillStyle="#301d2940";ctx.fillRect(-87,-73,182,155);
    ctx.fillStyle="#d5aa83";ctx.fillRect(-91,-78,182,156);
    for(let i=-90;i<91;i+=5)line(i,-78,i,78,"#f9dcc355",1.2);
    for(let i=-76;i<77;i+=4)line(-91,i,91,i,"#80605738",1);
    for(const x of [-75,-69,67,73])line(x,-78,x,78,"#7e534e",2);
    for(let i=-88;i<91;i+=4){line(i,-78,i-1,-83,"#eed0aa",1.4);line(i,78,i+1,83,"#e8c6a1",1.4);}
    ctx.restore();
    // The trim is also the collision rail.
    ctx.strokeStyle="#482a30";ctx.lineWidth=16;ctx.strokeRect(14,14,W-28,H-28);
    ctx.strokeStyle="#f1b886";ctx.lineWidth=2;ctx.strokeRect(23,23,W-46,H-46);
    for(const x of [15,W-15])for(const y of [15,H-15]){circle(x,y,3.1,"#dba06c");circle(x-.6,y-.6,1,"#ffe4b6");}
    const [sx,sy]=L.start;
    circle(sx*50,sy*50,32,null,"#ffcfaa69",1.5);
    circle(mx+2,my+6,55,"#492f3c77");circle(mx,my,55,"#304b47","#e9ddbc",2);
    circle(mx,my,50,"#659a86","#204e46",1.5);circle(mx,my,41,"#93c2a2","#e7e0b8",2);
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12;circle(mx+46*Math.cos(a),my+46*Math.sin(a),1.4,"#f9e2b6");
    }
    ctx.textAlign="center";ctx.fillStyle="#284b3c";ctx.font="italic 15px Georgia";ctx.fillText("Marisol",mx,my+5);
    for(const [x,y,r] of L.spills){
      ctx.save();ctx.translate(x*50,y*50);
      ctx.beginPath();
      for(let i=0;i<=80;i++){const a=i*Math.PI/40;const edge=r*50*(1+.09*Math.sin(3*a)+.08*Math.cos(5*a));const u=Math.cos(a)*edge,v=Math.sin(a)*edge;i?ctx.lineTo(u,v):ctx.moveTo(u,v);}
      ctx.fillStyle="#492b37";ctx.fill();ctx.strokeStyle="#d18d62";ctx.lineWidth=2;ctx.stroke();
      ctx.fillStyle="#a96d5e";ctx.beginPath();ctx.ellipse(-8,-7,8,2,-.4,0,Math.PI*2);ctx.fill();ctx.restore();
    }
    for(const [x,y,a] of L.spoons){
      ctx.save();ctx.translate(x*50,y*50);ctx.rotate(a);ctx.lineCap="round";
      line(-43,5,42,5,"#42253077",11);circle(45,4,16,"#42253077");
      line(-43,0,43,0,"#492a34",10);line(-43,-1,43,-1,"#edb783",6);
      circle(44,0,16,"#e6ae77","#513037",2.2);circle(45,1,11,"#ac694f");ctx.restore();
    }
    for(const [x,y,r] of L.loaves){
      const X=x*50,Y=y*50,R=r*50;
      circle(X+3,Y+6,R,"#43243280");
      const crust=ctx.createRadialGradient(X-R*.35,Y-R*.48,1,X,Y,R);
      crust.addColorStop(0,"#ffe8b1");crust.addColorStop(.7,"#df9d63");crust.addColorStop(1,"#a55740");
      circle(X,Y,R,crust,"#784237",2);
      ctx.save();ctx.translate(X,Y);ctx.rotate(-.5);ctx.lineCap="round";
      for(let j=-1;j<=1;j++){const h=(j===0?.56:.40)*R;line(j*R*.44,-h,j*R*.44+3,h,"#a96342",Math.max(3,R*.12));line(j*R*.44-2,-h,j*R*.44,h*.84,"#fff0c0",2);}
      ctx.restore();
    }
    const pos=table.bowl.translation(), bx=pos.x*50,by=pos.y*50;
    circle(bx+3,by+7,23,"#3f273377");circle(bx,by,22,"#d87855","#522b34",2.4);
    circle(bx,by-2,19,"#713b3b","#ffcf96",2);circle(bx,by-2,15.6,"#e4cea1");
    for(let i=0;i<30;i++){
      const a=i*2.4, rad=13*Math.sqrt((i+.2)/30);
      ctx.save();ctx.translate(bx+Math.cos(a)*rad,by-2+Math.sin(a)*rad);ctx.rotate(a*.8);
      ctx.fillStyle=i%3?"#fff3cf":"#d2b184";ctx.beginPath();ctx.ellipse(0,0,2.65,1.1,0,0,2*Math.PI);ctx.fill();ctx.restore();
    }
    for(let j=0;j<2;j++){ctx.beginPath();const t=now*.001+j;
      ctx.moveTo(bx-5+j*9,by-23);ctx.bezierCurveTo(bx+Math.sin(t)*5,by-31,bx-12+j*10+Math.cos(t)*3,by-31,bx-4+j*7,by-39);ctx.strokeStyle="#fff0d3aa";ctx.lineWidth=1.6;ctx.stroke();}
    if(table.hold>0){ctx.beginPath();ctx.arc(mx,my,57,-Math.PI/2,-Math.PI/2+Math.min(1,table.hold/.43)*2*Math.PI);ctx.strokeStyle="#eeffd2";ctx.lineWidth=4;ctx.stroke();}
  }
  return { layouts, Table, paint };
})();
