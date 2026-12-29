// A page-local WebGL 2 renderer for one stationary, calibrated 3DGS scene.
// The transforms used for culling are the exact transforms used for drawing.
const TrailGS=(()=>{
  'use strict';
  const T=THREE;
  let live=null;
  const vertex=/* glsl */ `
    uniform highp usampler2D ellipsoids;
    uniform vec2 filterPx;
    uniform float widen,linearPass,lensDepth;
    attribute float slot;
    varying vec2 delta;
    varying vec4 color;
    void main(){
      int p=int(slot);
      ivec2 uv=ivec2(2*(p&1023),p>>10);
      uvec4 center=texelFetch(ellipsoids,uv,0);
      vec4 v=modelViewMatrix*vec4(uintBitsToFloat(center.xyz),1.);
      vec4 clip=projectionMatrix*v;
      gl_Position=vec4(2.,2.,2.,1.);
      if(clip.w<=0.||abs(clip.z)>clip.w)return;
      uvec4 packedC=texelFetch(ellipsoids,uv+ivec2(1,0),0);
      vec2 a=unpackHalf2x16(packedC.x),b=unpackHalf2x16(packedC.y),c=unpackHalf2x16(packedC.z);
      // The six upper triangular covariance entries are packed in three words.
      mat3 C=mat3(a.x,a.y,b.x,a.y,b.y,c.x,b.x,c.x,c.y)*uintBitsToFloat(packedC.w);
      mat4 m=projectionMatrix*modelViewMatrix;
      vec3 rw=vec3(m[0].w,m[1].w,m[2].w);
      vec3 rx=vec3(m[0].x,m[1].x,m[2].x);
      vec3 ry=vec3(m[0].y,m[1].y,m[2].y);
      float rel=dot(rw,C*rw)/(clip.w*clip.w);
      if(rel>.23)return;
      vec3 jx=(rx-rw*(clip.x/clip.w))/clip.w;
      vec3 jy=(ry-rw*(clip.y/clip.w))/clip.w;
      vec3 d=C*jx;
      float xx=max(dot(jx,d)*widen,0.),xy=dot(jy,d)*widen,yy=max(dot(jy,C*jy)*widen,0.);
      float raw=max(0.,xx*yy-xy*xy);
      xx+=filterPx.x;yy+=filterPx.y;
      float determinant=max(1.e-22,xx*yy-xy*xy);
      vec2 off=abs(clip.xy)-clip.w;
      if(off.x>0.&&off.x*off.x>8.*xx*clip.w*clip.w)return;
      if(off.y>0.&&off.y*off.y>8.*yy*clip.w*clip.w)return;
      color=vec4(center.w&255u,(center.w>>8)&255u,(center.w>>16)&255u,center.w>>24)/255.;
      // The training images and the splat accumulation are both in sRGB.
      // Match the linear offscreen lens target when it is active.
      if(linearPass>.5)color.rgb=pow(color.rgb,vec3(2.2));
      color.a*=min(1.,sqrt(raw/determinant)*1.24)*(1.-smoothstep(.034,.23,rel));
      if(color.a<.013)return;
      float x=sqrt(xx),shear=xy/x;
      delta=position.xy*2.75;
      clip.xy+=clip.w*vec2(x*delta.x,shear*delta.x+sqrt(determinant/xx)*delta.y);
      // Back-to-front splats can populate the lens depth buffer as they
      // blend. Keep translucent edges behind talons on the same surface.
      clip.z-=lensDepth*projectionMatrix[3][2]*.125/(clip.w+.125);
      gl_Position=clip;
    }`;
  const fragment=/* glsl */ `
    varying vec2 delta;
    varying vec4 color;
    void main(){
      float r=dot(delta,delta);
      float alpha=color.a*exp(-.5*r);
      if(r>7.5625||alpha<.006)discard;
      gl_FragColor=vec4(color.rgb,alpha);
    }`;
  const goal=()=>SceneQuality.level==='low'?GROVE.low:GROVE.count;
  const available=()=>typeof window.XY_GS==='string'?GROVE.count:(window.XY_GS?.length||0)/16;
  let received=0,download=null;
  async function part(name,start,end,signal){
    const res=await (window.XY_BOOT?.read?.(name+'.gs',{signal})??fetch('assets/'+name+'.gs',{signal}));
    if(!res.ok)throw new Error('林地样本不可用');
    const combined=new Uint8Array(end*16);
    if(start)combined.set(window.XY_GS);
    received=0;
    if(res.body?.getReader){
      const reader=res.body.getReader();
      for(;;){
        const {done,value}=await reader.read();
        if(signal?.aborted)throw signal.reason;
        if(done)break;
        combined.set(value,start*16+received);received+=value.length;
        window.dispatchEvent(new Event('groveprogress'));
      }
    }else{
      const bytes=new Uint8Array(await res.arrayBuffer());
      combined.set(bytes,start*16);received=bytes.length;
    }
    if(received!==(end-start)*16)throw new Error('林地样本不完整');
    window.XY_GS=combined;received=0;
  }
  async function load(){
    if(available()||!window.WebGL2RenderingContext)return;
    await part('grove',0,GROVE.preview);
  }
  // Follow the selected setting without blocking input or the initial frame.
  async function upgrade(){
    if(!live||download||live.stats().count===goal())return;
    const owner=live;
    download=new AbortController();
    const {signal}=download;
    try{
      while(!signal.aborted&&owner===live&&owner.stats().count!==goal()){
        const have=available();
        // Display the intermediate level before requesting more data. When
        // revisiting a fully cached forest we can go straight to the target.
        if(have<goal()&&owner.stats().count===have){
          if(have===GROVE.preview)await part('grove2',have,GROVE.low,signal);
          else await part('grove3',have,GROVE.count,signal);
        }
        await afterLift();
        if(signal.aborted||owner!==live)break;
        const count=Math.min(available(),goal());
        if(owner.stats().count!==count)await owner.refine(count,signal);
      }
    }catch(error){
      if(!signal.aborted){
        console.warn('林景细节加载失败',error);
        window.dispatchEvent(new Event('groveretry'));
      }
    }finally{
      download=null;received=0;
      window.dispatchEvent(new Event('grovechange'));
      if(live&&owner!==live)upgrade();
    }
  }
  // Each scanned bough slopes across the existing perch. Give the bird
  // one short, level grip while retaining the contours of the bark and
  // the original landing coordinates. The scan, all LODs and the AF proxy
  // bend together. Slopes are measured along the six stems in forest.cjs.
  const seats=[-.35,-.61,.31,.26,.06,-.14].map((slope,i)=>{
    const a=GROVE.stems[10*i],b=GROVE.stems[10*i+9];
    const length=Math.hypot(b[3]-a[0],b[5]-a[2]);
    const [x,,z]=GROVE.perches[i];
    return {x,z,dx:(b[3]-a[0])/length,dz:(b[5]-a[2])/length,slope};
  });
  function liftAt(i,x,z,gradient){
    const seat=seats[i],s=(x-seat.x)*seat.dx+(z-seat.z)*seat.dz;
    const t=s/.33,k=t*t*t*t,weight=1/(1+k);
    if(gradient){
      const slope=seat.slope*(3*k-1)*weight*weight;
      gradient.x=seat.dx*slope;gradient.z=seat.dz*slope;
    }
    return -seat.slope*s*weight;
  }

  // Only attributes used by this quality level are expanded. The two texels
  // per splat are immutable while moving. Covariances use a shared exponent.
  let lookup;
  function* decode(n,sliced=false){
    const raw=window.XY_GS;
    const bytes=typeof raw==='string'?(Uint8Array.fromBase64?
        Uint8Array.fromBase64(raw.slice(0,4*Math.ceil(n*16/3))):
        (()=>{const str=atob(raw.slice(0,4*Math.ceil(n*16/3))),v=new Uint8Array(str.length);
          for(let i=0;i<str.length;i++)v[i]=str.charCodeAt(i);return v})()):raw;
    if(bytes.length<16*n)throw Error('不完整的林地样本');
    const ab=new ArrayBuffer(Math.ceil(n/1024)*1024*32);
    const u=new Uint32Array(ab),v=new Float32Array(ab);
    const pos=new Float32Array(4*n);
    const {mins,maxs,scales}=GROVE;
    const lut=lookup??=mins.map((base,j)=>{
      const values=new Float32Array(65536),step=(maxs[j]-base)/65535;
      for(let k=0;k<65536;k++){
        const m=base+step*k;
        values[k]=Math.sign(m)*Math.expm1(Math.abs(m));
      }
      return values;
    });
    const half=T.DataUtils.toHalfFloat;
    const q=[0,0,0,0],gradient={x:0,z:0};
    let groupEnd=0,group=0,bough=0,seat=-1;
    for(let i=0;i<n;i++){
      if(sliced&&i&&i%2048===0)yield;
      if(i===groupEnd){
        const batch=GROVE.groups[group++];
        groupEnd+=batch.count;
        seat=batch.label==='dead_tree_trunk'?bough++%seats.length:-1;
      }
      const o=i*16,t=i*8,d=i*4;
      v[t]=pos[d]=lut[0][bytes[o]+bytes[o+1]*256];
      v[t+1]=pos[d+1]=lut[1][bytes[o+2]+bytes[o+3]*256];
      v[t+2]=pos[d+2]=lut[2][bytes[o+4]+bytes[o+5]*256];
      u[t+3]=bytes[o+12]|(bytes[o+13]<<8)|(bytes[o+14]<<16)|((bytes[o+15]|3)<<24);
      const omit=bytes[o+15]&3;
      let len=0;
      for(let j=0,k=9;j<4;j++)if(j!==omit){
        const f=(bytes[o+k++]/255-.5)*Math.SQRT2;q[j]=f;len+=f*f;
      }
      q[omit]=Math.sqrt(Math.max(0,1-len));
      const w=q[0],x=q[1],y=q[2],z=q[3];
      const sx=scales[bytes[o+6]],sy=scales[bytes[o+7]],sz=scales[bytes[o+8]];
      const major=Math.max(sx,sy,sz);
      pos[d+3]=major;
      const ax=sx/major,ay=sy/major,az=sz/major;
      const a=(1-2*(y*y+z*z))*ax,b=2*(x*y-w*z)*ay,c=2*(x*z+w*y)*az;
      let e=2*(x*y+w*z)*ax,f=(1-2*(x*x+z*z))*ay,g=2*(y*z-w*x)*az;
      const h=2*(x*z-w*y)*ax,k=2*(y*z+w*x)*ay,l=(1-2*(x*x+y*y))*az;
      if(seat>=0){
        // Transform the ellipsoid tangent too, so bending the branch cannot
        // open holes in the point coverage along its newly curved surface.
        pos[d+1]+=liftAt(seat,pos[d],pos[d+2],gradient);
        v[t+1]=pos[d+1];
        e+=a*gradient.x+h*gradient.z;
        f+=b*gradient.x+k*gradient.z;
        g+=c*gradient.x+l*gradient.z;
      }
      u[t+4]=half(a*a+b*b+c*c)|(half(a*e+b*f+c*g)<<16);
      u[t+5]=half(a*h+b*k+c*l)|(half(e*e+f*f+g*g)<<16);
      u[t+6]=half(e*h+f*k+g*l)|(half(h*h+k*k+l*l)<<16);
      v[t+7]=major*major;
    }
    const tex=new T.DataTexture(u,2048,Math.ceil(n/1024),T.RGBAIntegerFormat,T.UnsignedIntType);
    tex.internalFormat='RGBA32UI';tex.needsUpdate=true;
    return {pos,tex};
  }
  function attach(scene){
    const geom=new T.InstancedBufferGeometry();
    geom.setIndex([0,1,2,0,2,3]);
    geom.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
    // Each range holds points belonging to a single local object.
    const matrix=new T.Matrix4(),frustum=new T.Frustum(),spheres=GROVE.groups.map(g=>
      new T.Sphere(new T.Vector3(...g.center),g.radius));
    const uniforms={ellipsoids:{value:null},widen:{value:1},linearPass:{value:0},lensDepth:{value:0},filterPx:{value:new T.Vector2()}};
    const mat=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,
      transparent:true,depthWrite:false,depthTest:true});
    const mesh=new T.Mesh(geom,mat);
    // Both the lens and sun shafts use a linear offscreen colour pass.
    // Only the actual lens should move the splat depths behind bird feet.
    mesh.onBeforeRender=renderer=>{uniforms.linearPass.value=renderer.getRenderTarget()?1:0};
    scene.userData.trailSplats=mesh;
    mesh.frustumCulled=false;mesh.renderOrder=-10;scene.add(mesh);
    const order=new T.InstancedBufferAttribute(new Float32Array(GROVE.count),1);
    order.setUsage(T.DynamicDrawUsage);geom.setAttribute('slot',order);
    const bins=8192,hist=new Uint32Array(bins),ids=new Uint32Array(GROVE.count),key=new Uint16Array(GROVE.count);
    let data,n,last=null,sortMs=0,sorts=0,ready=0;
    function install(count,next,ms){
      data?.tex.dispose();
      n=count;data=next;ready=ms;
      uniforms.ellipsoids.value=data.tex;
      uniforms.widen.value=GROVE.count/n;
      geom.instanceCount=0;last=null;
    }
    // Keep the current texture drawable until the replacement is complete.
    // Check the frame budget in batches, never per splat.
    async function refine(count,signal){
      const work=decode(count,true);
      let elapsed=0;
      for(;;){
        await new Promise(requestAnimationFrame);
        await afterLift();
        if(signal.aborted||live?.refine!==refine||count!==Math.min(goal(),available()))return;
        const start=performance.now();
        let step;
        do{step=work.next()}while(!step.done&&performance.now()-start<3);
        elapsed+=performance.now()-start;
        if(step.done){install(count,step.value,elapsed);return}
      }
    }
    const start=performance.now();
    const initial=window.XUNYU_ASSETS?goal():Math.min(GROVE.preview,available());
    install(initial,decode(initial).next().value,performance.now()-start);
    function tick(cam,w,h,lens){
      const e=cam.matrixWorldInverse.elements,proj=cam.projectionMatrix.elements;
      uniforms.filterPx.value.set(1.18/(w*w),1.18/(h*h));
      uniforms.lensDepth.value=lens?1:0;
      mat.depthWrite=lens;
      // Camera depth order is invariant under translation. Reuse a padded
      // frustum until translation, view, zoom or aspect changes significantly.
      if(last&&Math.abs(last[0]-e[2])+Math.abs(last[1]-e[6])+Math.abs(last[2]-e[10])<.018&&
        cam.position.distanceToSquared(last[3])<.0036&&Math.abs(last[4]/proj[0]-1)<.028&&
        Math.abs(last[5]/proj[5]-1)<.028)return;
      last=[e[2],e[6],e[10],cam.position.clone(),proj[0],proj[5]];
      const now=performance.now(),pos=data.pos;
      hist.fill(0);
      matrix.copy(cam.projectionMatrix);matrix.elements[0]*=.86;matrix.elements[5]*=.86;
      frustum.setFromProjectionMatrix(matrix.multiply(cam.matrixWorldInverse));
      const tanX=1.1/proj[0]+.028,tanY=1.1/proj[5]+.028;
      let visible=0;
      for(let j=0;j<GROVE.groups.length;j++){
        const {offset,count}=GROVE.groups[j];
        if(offset>=n||!frustum.intersectsSphere(spheres[j]))continue;
        const end=offset+count;
        for(let i=offset;i<end;i++){
          const k=i*4,x=pos[k],y=pos[k+1],z=pos[k+2];
          const d=-(e[2]*x+e[6]*y+e[10]*z+e[14]);
          if(d<=.055)continue;
          const margin=pos[k+3]*(n===GROVE.preview?15:4.3)+.095;
          if(Math.abs(e[0]*x+e[4]*y+e[8]*z+e[12])>tanX*d+margin||
            Math.abs(e[1]*x+e[5]*y+e[9]*z+e[13])>tanY*d+margin)continue;
          const b=Math.min(bins-1,(d*425)|0);
          hist[b]++;key[visible]=b;ids[visible++]=i;
        }
      }
      let cursor=0;
      for(let i=bins-1;i>=0;i--){const k=hist[i];hist[i]=cursor;cursor+=k}
      for(let i=0;i<visible;i++)order.array[hist[key[i]]++]=ids[i];
      if(visible){
        order.clearUpdateRanges();order.addUpdateRange(0,visible);order.needsUpdate=true;
      }
      geom.instanceCount=visible;sortMs=performance.now()-now;sorts++;
    }
    const stats=()=>({quality:SceneQuality.level,count:n,visible:geom.instanceCount,sortMs:+sortMs.toFixed(2),sorts,
      decodeMs:+ready.toFixed(1),gpuKB:Math.ceil(data.tex.image.data.byteLength/1024)});
    const dispose=()=>{data.tex.dispose();live=null};
    return live={refine,tick,dispose,stats};
  }
  window.addEventListener('scenequalitychange',upgrade);
  return {load,attach,upgrade,liftAt,stopUpgrade:()=>download?.abort(),get loading(){return !!download&&!!live&&live.stats().count!==goal()},
    get percent(){return Math.min(100,Math.floor((available()*16+received)*100/(goal()*16)))},setQuality:SceneQuality.set,stats:()=>live?.stats()||{quality:SceneQuality.level,count:0,visible:0},
    get quality(){return SceneQuality.level},get active(){return !!live}};
})();
