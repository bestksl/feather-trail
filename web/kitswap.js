// A short, interrupt-safe exchange between the two equipped bodies. The
// foreground is independent of the photo render targets and never saved.
const KitSwap=(()=>{
  const T=THREE;
  let current=null,studio=null;
  const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
  const ramp=(a,b,t)=>smooth((t-a)/(b-a));
  function create(){
    const layer=document.createElement('div');
    layer.id='kitMotion';layer.setAttribute('aria-hidden','true');
    const canvas=document.createElement('canvas');layer.append(canvas);
    const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
    const scene=new T.Scene(),eye=new T.PerspectiveCamera(40,1,4,1300);
    eye.position.set(0,220,305);eye.lookAt(0,0,-40);
    const sun=new T.DirectionalLight(0xffedcf,2.5);
    sun.position.set(-220,440,140);
    const rim=new T.DirectionalLight(0xd3e6ff,2.6);
    rim.position.set(150,250,-250);
    scene.add(new T.HemisphereLight(0xfff8ef,0xabb89d,1.65),sun,rim);
    canvas.addEventListener('webglcontextlost',()=>{
      studio=null;
      current?.finish();
    });
    return {layer,renderer,scene,eye,models:[]};
  }
  function model(stage,macro){
    const {body,optic}=macro?CameraKit.macro:CameraKit;
    const mm=macro?optic.mm:CameraKit.teleMM;
    const key=body.id+'-'+optic.id+'-'+mm,index=+macro;
    const old=stage.models[index];
    if(old?.key===key)return old.rig;
    if(old){
      stage.scene.remove(old.rig);
      const materials=new Set();
      old.rig.traverse(m=>{if(m.isMesh){m.geometry.dispose();materials.add(m.material)}});
      for(const m of materials){m.map?.dispose();m.dispose()}
    }
    const rig=swapRig(T,body,optic,macro,mm);
    stage.models[index]={key,rig};stage.scene.add(rig);return rig;
  }
  // Camera space is in millimetres. The long lens hangs at the right hip,
  // the short one at the left. The wrists roll level as the eye meets the cup.
  function pose(rig,macro,seat,turn,raise){
    const side=macro?-1:1;
    rig.position.set(side*(260*(1-seat)+20*turn),-234*(1-seat)+10*seat+raise*116,20*(1-seat)+raise*142);
    rig.rotation.set(-.09-.12*(1-seat)-raise*.42,
      .13+turn*(macro ? .52 : .76)+side*(1-seat)*.32,side*(.32*(1-seat)+.065*turn),'YXZ');
  }
  function draw(stage,from,to,t,intoMacro,raised){
    const {layer,scene,eye,renderer}=stage;
    const w=camera.clientWidth,h=camera.clientHeight;
    if(!w||!h)return;
    const pixel=Math.min(devicePixelRatio,1280/w,800/h);
    const width=Math.round(w*pixel),height=Math.round(h*pixel);
    if(renderer.domElement.width!==width||renderer.domElement.height!==height){
      renderer.setSize(width,height,false);
      eye.aspect=w/h;eye.zoom=Math.min(1,w/h/1.47);eye.updateProjectionMatrix();
    }
    const incoming=t>=.35;
    if(from)from.visible=!incoming;
    to.visible=incoming;
    if(!incoming&&from){
      pose(from,!intoMacro,1-ramp(.08,.36,t),ramp(0,.20,t),raised?1-ramp(0,.16,t):0);
    }else{
      const lift=ramp(.36,.69,t),settle=ramp(.67,.98,t);
      pose(to,intoMacro,lift,1-settle,(intoMacro||raised)?ramp(.79,1,t):0);
      // Damped overshoot as the heavier barrel comes to rest.
      to.position.y+=Math.sin(Math.PI*lift)*18-(intoMacro||raised?0:ramp(.78,1,t)*92);
    }
    layer.style.opacity=String(Math.min(ramp(0,.115,t),1-ramp(.86,1,t)));
    renderer.domElement.style.opacity=String(1-ramp(.26,.35,t)+ramp(.35,.44,t));
    renderer.render(scene,eye);
  }
  function run(intoMacro,raised,home,change,done=()=>{}){
    if(current)return;
    if(reduced.matches||document.hidden){change();done();return}
    let switched=false,frame,timer,stage,from,to,start,last,latched=false;
    const handoff=()=>{
      if(switched)return;
      switched=true;
      change();
    };
    function finish(){
      if(current?.finish!==finish)return;
      cancelAnimationFrame(frame);clearTimeout(timer);
      try{handoff()}finally{
        stage?.layer.remove();
        camera.classList.remove('exchanging');
        current=null;done();
      }
    }
    function tick(now){
      if(current?.finish!==finish)return;
      try{
        // Shader compilation and loading a patch may occupy the first frame.
        // Exclude those stalls so both halves of the gesture stay visible.
        if(last!=null)start+=Math.max(0,now-last-60);
        else start=now;
        last=now;
        const t=(home ? .35 : 0)+(now-start)/940;
        if(t>=1||document.hidden||reduced.matches){finish();return}
        if(t>=.35)handoff();
        if(t>.66&&!latched){latched=true;audio.exchange(true)}
        draw(stage,from,to,t,intoMacro,raised);
        frame=requestAnimationFrame(tick);
      }catch(error){finish();console.warn('Camera animation skipped',error)}
    }
    current={finish};
    try{
      stage=studio||(studio=create());
      for(const item of stage.models)if(item)item.rig.visible=false;
      from=home?null:model(stage,!intoMacro);
      to=model(stage,intoMacro);
      stage.layer.dataset.to=intoMacro?'macro':'tele';
      stage.layer.style.opacity='0';
      camera.append(stage.layer);camera.classList.add('exchanging');
      audio.exchange(false);
      timer=setTimeout(finish,2200);
      frame=requestAnimationFrame(tick);
    }catch(error){finish();console.warn('Camera animation unavailable',error)}
  }
  // Locked pointer events target the scene even if an overlay is visible.
  function guard(e){
    if(!current||e.ctrlKey||e.metaKey||e.altKey)return;
    e.preventDefault();e.stopImmediatePropagation();
  }
  for(const event of ['keydown','pointerdown','mousedown'])window.addEventListener(event,guard,true);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)current?.finish()});
  window.addEventListener('pagehide',()=>current?.finish());
  return {run,get busy(){return !!current}};
})();
