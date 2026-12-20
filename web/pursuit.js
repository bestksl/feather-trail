// Manual panning. The camera focuses within the field chosen by the player.
const Pursuit=(()=>{
  let flying=false,previous=null,slip=0,burst=null;
  let vx=0,vy=0,lostUntil=0;
  const eye=b=>[b.left+b.eye[0]*b.sw,b.sy+b.eye[1]*b.sh];
  // Track an individual, not a species. Only the focus point moves.
  let pinned=null,choices=[],rescan=-1;
  const same=(a,b)=>!!a&&!!b&&a.id===b.id&&a.key===b.key;
  function within(b){
    if(!b?.visible||Math.max(b.sw,b.sh)<7)return false;
    const [x,y]=eye(b),crop=Math.min(1,cam.frame*cam.mm/tele);
    return Math.abs(x-cam.w/2)<cam.w*crop*.49&&Math.abs(y-cam.h/2)<cam.h*crop*.48;
  }
  function clearChoices(){
    pinned=null;choices=[];rescan=-1;
    const bar=$('afChoice');
    if(bar)bar.hidden=true;
  }
  function select(index){
    const b=choices[index];
    if(!hold||travel||!within(b)||!World.eyeVisible(b,group))return false;
    pinned=same(pinned,b)?null:{id:b.id,key:b.key};
    clearMotion();clearFocus();lostUntil=0;rescan=-1;
    return true;
  }
  function tap(x,y){
    let d=24,index=-1;
    choices.forEach((b,i)=>{
      const [u,v]=eye(b),r=Math.hypot(x-u,y-v);
      if(r<d){index=i;d=r}
    });
    return index>=0&&select(index);
  }
  function identify(){
    if(travel||FieldInsects.searching){clearChoices();return}
    const bar=$('afChoice');
    const target=pinned&&group.find(o=>same(pinned,o));
    if(pinned&&(!within(target)||!World.eyeVisible(target,group))){
      clearChoices();clearFocus();clearMotion();lostUntil=clock+1.3;return;
    }
    // Existing slots follow their keys when birds cross or swap depth.
    // Raycast new candidates at most eight times per second.
    if(clock>=rescan){
      rescan=clock+.125;
      const ranked=group.filter(within);
      if(!target&&ranked.length<2){
        if(choices.length){choices=[];bar.hidden=true}
        return;
      }
      ranked.sort((a,b)=>distance(a)-distance(b));
      const next=choices.map(b=>ranked.find(o=>same(o,b))).filter(b=>b&&(same(b,target)||World.eyeVisible(b,group)));
      if(target&&!next.some(b=>same(b,target)))next.unshift(target);
      for(const b of ranked){
        if(next.length>=2)break;
        if(!next.includes(b)&&World.eyeVisible(b,group))next.push(b);
      }
      if(!choices.length)next.sort((a,b)=>eye(a)[0]-eye(b)[0]);
      choices=next.length>1||target?next:[];
    }else if(choices.length){
      choices=choices.map(b=>group.find(o=>same(b,o))).filter(within);
      if(choices.length<2&&!target)choices=[];
    }
    if(bar.hidden!==!choices.length)bar.hidden=!choices.length;
    if(!choices.length)return target;
    for(let i=0;i<2;i++){
      const b=choices[i],button=bar.children[i],tag=bar.children[i+2];
      if(button.hidden!==!b)button.hidden=tag.hidden=!b;
      if(!b)continue;
      const name=birds[b.id].name,active=same(pinned,b);
      if(button.lastElementChild.textContent!==name)button.lastElementChild.textContent=name;
      if(button.getAttribute('aria-pressed')!==String(active))button.setAttribute('aria-pressed',String(active));
      const [x,y]=eye(b);
      tag.style.transform='translate('+Math.round(x-9)+'px,'+Math.round(y-29)+'px)';
      tag.classList.toggle('chosen',active);
    }
    return target;
  }
  function focusBox(b){
    if(!same(pinned,b))return null;
    const [x,y]=eye(b);
    return {x,y,size:Math.max(28,Math.min(58,Math.max(b.sw,b.sh)*.57))};
  }

  function clearMotion(){
    previous=null;cam.streak=null;slip=vx=vy=0;
  }
  // The HUD reflects the subject in the player's focus area. Observation
  // never schedules a departure or turns the lens toward a moving bird.
  function observe(active){
    if(flying===active)return;
    flying=active;
    camera.classList.toggle('pursuit',active);
    $('driveMode').textContent=active?'飞行 · 连拍':'JPEG';
    if(!active)clearMotion();
    lens();
  }
  function reset(){
    clearChoices();
    observe(false);
    clearMotion();burst=null;lostUntil=0;
  }
  const size=()=>Math.max(16,Math.min(cam.w,cam.h)*.42*Math.min(1,cam.mm/tele));
  function inFrame(b){
    if(!b?.visible)return false;
    if(same(pinned,b))return within(b)&&World.eyeVisible(b,group);
    const [x,y]=eye(b);
    const [cx,cy]=World.sight();
    return Math.max(Math.abs(x-cx),Math.abs(y-cy)/.78)<=size()*.5&&World.eyeVisible(b,group);
  }
  function choose(center){
    const keep=group.find(b=>b.key===acquire);
    if(keep?.flight&&inFrame(keep))return keep;
    if(center&&!center.flight)return center;
    const [cx,cy]=World.sight();
    let found,nearest=Infinity;
    for(const b of group){
      if(!b.flight||!inFrame(b))continue;
      const [x,y]=eye(b),d=Math.hypot(x-cx,y-cy);
      if(d<nearest){nearest=d;found=b}
    }
    return found;
  }
  function step(dt){
    if(!hold||travel||!dt)return;
    const b=group.find(b=>b.key===lock);
    if(previous&&previous.key!==lock)clearMotion();
    if(!b?.flight)return;
    if(!inFrame(b)){
      clearMotion();
      lostUntil=clock+1.7;
      return;
    }
    lostUntil=0;
    const [x,y]=eye(b),f=World.scale();
    // Only measure the player's actual pan and residual eye motion.
    if(previous){
      const gain=1-Math.exp(-dt*10);
      const drift=Math.hypot(x-previous.x,y-previous.y)/(dt*cam.h);
      slip+=(Math.min(drift,4)-slip)*gain;
      vx+=(World.angle(cam.yaw-previous.yaw)*Math.cos(cam.pitch)/dt-vx)*gain;
      vy+=((cam.pitch-previous.pitch)/dt-vy)*gain;
      cam.streak=[vx*f/80,vy*f/80];
    }
    previous={key:b.key,yaw:cam.yaw,pitch:cam.pitch,x,y};
  }
  function status(b){
    return burst?.n?'连拍 '+burst.n:slip>.54?'跟住鸟眼':b.stage||'飞行合焦';
  }
  function frame(){
    const [x,y]=World.sight();
    return {x,y,size:size()};
  }
  // A held shutter belongs to the input that fired the first exposure.
  function press(source){
    if(burst)return;
    const before=lastCapture;
    shoot();
    if(hold&&lastCapture!==before&&CameraPower.canShoot())
      burst={source,n:1,next:lastCapture+340};
  }
  function release(source){
    if(burst?.source===source)burst=null;
  }
  function repeat(){
    if(!burst)return;
    if(!hold||!ready||travel||dialog.open||!CameraPower.canShoot()){burst=null;return}
    if(shooting||performance.now()<burst.next)return;
    const before=lastCapture;
    shoot();
    if(!burst)return;
    if(before===lastCapture){burst=null;return}
    burst.n++;burst.next=lastCapture+275;
  }
  return {identify,select,tap,focusBox,observe,reset,choose,step,frame,status,press,release,repeat,
    get bursting(){return !!burst},get lost(){return clock<lostUntil},get flying(){return flying},get slip(){return slip}};
})();
