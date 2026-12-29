// World-space rear tyre plumes. Fixed pool, one small alpha map and one
// instanced draw, including the brief exhaust flash during an upshift.
const RallyTrail=(()=>{
  const T=THREE,{abs,sin,cos,max,min,sqrt}=Math;
  let mask;
  function plume(){
    if(mask)return mask;
    const n=64,data=new Uint8Array(n*n);
    let seed=130;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    // Layer overlapping soft lobes once, avoiding noise calculations per pixel.
    for(let i=0;i<116;i++){
      const r=i===0?28:3+random()*10;
      const a=random()*Math.PI*2,d=i===0?0:random()*(31-r);
      const cx=32+sin(a)*d,cy=32+cos(a)*d;
      for(let y=max(0,Math.floor(cy-r));y<min(n,cy+r);y++){
        for(let x=max(0,Math.floor(cx-r));x<min(n,cx+r);x++){
          const f=max(0,1-((x-cx)**2+(y-cy)**2)/(r*r));
          const k=x+y*n;
          data[k]=min(248,data[k]+(i===0?56:33)*f*f);
        }
      }
    }
    mask=new T.DataTexture(data,n,n,T.RedFormat);
    mask.magFilter=mask.minFilter=T.LinearFilter;mask.needsUpdate=true;
    return mask;
  }
  function create(scene,low,reduce){
    const count=low?26:48,clouds=Array.from({length:count},()=>({life:0}));
    const meshData=new T.InstancedBufferGeometry();
    meshData.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3));
    meshData.setIndex([0,1,2,0,2,3]);
    function attribute(name){
      const a=new T.InstancedBufferAttribute(new Float32Array((count+1)*4),4);
      a.setUsage(T.DynamicDrawUsage);meshData.setAttribute(name,a);return a;
    }
    const center=attribute('center'),tint=attribute('tint');
    const tex=plume();
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      uniforms:{mask:{value:tex},light:{value:cam.place===5?.34:1}},
      vertexShader:`
        attribute vec4 center;
        attribute vec4 tint;
        varying vec2 local;
        varying vec4 paint;
        uniform float light;
        void main(){
          float sn=sin(tint.x),cs=cos(tint.x);
          local=mat2(cs,-sn,sn,cs)*position.xy;
          vec4 v=modelViewMatrix*vec4(center.xyz,1.);
          vec3 color=mix(vec3(.49,.29,.119),vec3(.87,.64,.354),tint.z);
          if(tint.w==1.) color=vec3(.57,.601,.645)+tint.z*.14;
          if(tint.w==2.) color=vec3(.76,.831,.966);
          paint=vec4(color*light,smoothstep(.8,2.24,-v.z)*tint.y);
          if(tint.w==3.){
            // A tapered jet along the exhaust axis, readable side-on too.
            vec3 axis=mat3(modelViewMatrix)*vec3(-sn,-tint.z,cs);
            vec2 side=normalize(vec2(axis.y,-axis.x)+vec2(.0001,0.));
            local=vec2(position.x,position.y+.5);
            v.xyz+=axis*local.y*center.w;
            v.xy+=side*position.x*.175+vec2(0.,-.088)*local.y;
            paint=vec4(1.,.186,.026,-tint.y);
          }else{
            v.xy+=position.xy*center.w*vec2(1.3,.95);
          }
          gl_Position=projectionMatrix*v;
        }`,
      fragmentShader:`
        uniform sampler2D mask;
        varying vec2 local;
        varying vec4 paint;
        void main(){
          if(paint.a<0.){
            float f=1.-smoothstep(.12,.5,abs(local.x+.034*sin(local.y*14.))+.34*local.y);
            vec3 fire=mix(paint.rgb,vec3(1.,.88,.48),f);
            gl_FragColor=vec4(mix(vec3(.31,.46,1.),fire,smoothstep(0.,.24,local.y)),-paint.a*f*(1.-local.y*local.y));
          }else{
            vec2 uv=clamp(local+.5,0.,1.);
            float a=texture2D(mask,uv).r;
            gl_FragColor=vec4(paint.rgb,paint.a*a);
          }
          #include <colorspace_fragment>
        }`
    });
    const mesh=new T.Mesh(meshData,material);
    mesh.frustumCulled=false;mesh.visible=false;mesh.name='Rear tyre spray';
    scene.add(mesh);
    let hand=0,budget=0,lastT=0,lastShift=0,flash=0,lastYaw=cam.yaw,lastY=cam.y-1.62;
    let seed=719;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    function update(r,x,y,z,yaw){
      const dt=min(.16,r.elapsed-lastT);
      if(!(dt>0))return;
      lastT=r.elapsed;
      const speed=abs(r.speed),s=sin(yaw),c=cos(yaw);
      const slip=max(r.slide,r.braking>.78?min(1,speed/16)*.66:0);
      const kick=r.dirt?min(1,speed/7)*(.71+.29*slip):max(0,slip-.14);
      const blowing=kick>.02&&speed>1.1;
      const rate=(low?26:46)*(reduce?.65:1)*min(1,.35+speed/22);
      budget=blowing?min(6,budget+dt*rate):0;
      while(budget>=1){
        budget--;
        const k=1-budget/(dt*rate);
        const a=lastYaw+World.angle(yaw-lastYaw)*k,u=sin(a),v=cos(a);
        const side=hand%2?1:-1;
        const q=clouds[hand++%count],out=side*(.66+.28*random());
        const aft=1.45+.37*random(),scatter=side*(1.1+random()+min(speed,30)*.06);
        const recoil=(r.speed<0?-1:1)*min(4.8,1+speed*.143);
        q.x=r.lastX+(x-r.lastX)*k-u*aft+v*out;
        q.z=r.lastZ+(z-r.lastZ)*k+v*aft+u*out;
        q.y=lastY+(y-lastY)*k+.12-r.slope*axleDistance+out*r.bank;
        q.vx=v*scatter-u*recoil;q.vz=u*scatter+v*recoil;
        q.vy=.38+random()*(.49+slip*.77);
        q.total=q.life=(low?.58:.72)+random()*.36;
        q.alpha=kick*(r.dirt?.92:.59)*(low?1.19:1);
        q.radius=.62+random()*.45;
        q.tint=random();q.angle=random()*6;
        q.material=r.dirt?(cam.season===3?2:0):1;
      }
      let n=0;
      for(let i=0;i<count;i++){
        const q=clouds[i];
        if(q.life<=0||(q.life-=dt)<=0)continue;
        const age=1-q.life/q.total,fade=1-age;
        q.x+=q.vx*dt*fade;q.y+=q.vy*dt;q.z+=q.vz*dt*fade;
        center.setXYZW(n,q.x,q.y,q.z,q.radius+2.24*sqrt(age));
        tint.setXYZW(n++,q.angle+age,q.alpha*fade*fade,q.tint,q.material);
      }
      if(lastShift!==r.shifts){
        lastShift=r.shifts;
        if(!reduce&&r.up&&r.load>.58)flash=.093;
      }
      if(flash>0){
        const force=flash/.093;
        center.setXYZW(n,x-s*2.056,y+.236-r.slope*2.06,z+c*2.056,.16+force*.33);
        tint.setXYZW(n++,yaw,.43+.57*force,r.slope,3);
        flash-=dt;
      }
      meshData.instanceCount=n;mesh.visible=n>0;
      if(n)center.needsUpdate=tint.needsUpdate=true;
      lastYaw=yaw;lastY=y;
    }
    function dispose(){
      mesh.removeFromParent();meshData.dispose();material.dispose();mask.dispose();mask=null;
    }
    const axleDistance=1.34;
    return {update,dispose};
  }
  return {create};
})();
