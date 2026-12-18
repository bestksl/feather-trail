// Assisted macro panning. The tripod head follows the moving perch offset,
// leaving the photographer's own composition, tilt and zoom intact.
class MicroTrack{
  constructor(){
    this.enabled=false;
    this.offset=new THREE.Vector3();
    this.previous=new THREE.Vector3();
    this.streak=new THREE.Vector2();
    this.reset(0);
  }
  reset(t){
    this.due=t+1.5;this.burst=null;
    this.slip=0;this.lastPos=null;this.target=null;
    this.started=false;this.offset.set(0,0,0);this.streak.set(0,0);
  }
  step(s,t,dt){
    if(!this.enabled)return;
    this.target=s;
    if(!dt)this.lastPos=null;
    if(s.start==null){
      if(this.due==null)this.due=t+3;
      if(t>=this.due)s.start=t;
    }
    if(s.start!=null)this.due=null;
    const displacement=s.bug.root.position.clone().sub(s.foot);
    const gain=dt&&this.started?1-Math.exp(-dt*16):1;
    this.offset.lerp(displacement,gain);
  }
  aim(stage,view,dt){
    if(!this.enabled){stage.setCamera(view);return}
    const at=view.at.clone().add(this.offset);
    stage.setCamera({...view,at,streak:this.streak});
    if(dt===undefined)return; // shutter reads the last live motion vector
    if(dt>0&&this.started){
      const p=stage.project(this.previous);
      const smear=new THREE.Vector2(p.x-.5,.5-p.y).multiplyScalar(.064/dt).clampLength(0,.085);
      this.streak.lerp(smear,1-Math.exp(-dt*12));
      // Score subject drift, not camera speed. A smooth pan is allowed
      // to blur the vegetation without losing points for the insect.
      const position=stage.project(this.target.center.clone().sub(this.target.foot).add(this.target.bug.root.position));
      const drift=this.lastPos?Math.hypot((position.x-this.lastPos.x)*view.aspect,position.y-this.lastPos.y)/dt:0;
      this.slip+=(Math.min(drift,3)-this.slip)*(1-Math.exp(-dt*9));
      this.lastPos=position;
    }else this.streak.set(0,0);
    this.previous.copy(at);this.started=true;
  }
  focus(stage,s,af){
    // Prefer either unobstructed eye. A moving wing can hide an eye for
    // part of a beat. Fall back to actual visible geometry on this insect.
    const eyes=[stage.eye(s),stage.eye(s,1)];
    const near=p=>Math.hypot(p.x-af.x,p.y-af.y);
    eyes.sort((a,b)=>near(a)-near(b));
    const center=stage.project(s.center.clone().sub(s.foot).add(s.bug.root.position));
    let fallback;
    for(const p of [...eyes,center]){
      if(p.x<0||p.x>1||p.y<0||p.y>1||Math.abs(p.z)>1)continue;
      const hit=stage.locate(p.x,p.y);
      if(hit?.spot!==s)continue;
      if(hit.eye){af.x=p.x;af.y=p.y;return hit}
      fallback??={hit,p};
    }
    if(!fallback)return null;
    af.x=fallback.p.x;af.y=fallback.p.y;
    return fallback.hit;
  }
  label(s,t){
    if(!this.enabled)return '';
    if(this.burst?.n)return '连拍 '+this.burst.n+' / 3';
    if(this.due!=null)return '起飞 '+Math.max(0,this.due-t).toFixed(1)+' s';
    return s.phase;
  }
  arm(source){
    if(!this.burst)this.burst={source,n:0,next:0};
  }
  release(source){
    if(this.burst?.source!==source)return false;
    const tap=!this.burst.n;
    this.burst=null;
    return tap;
  }
  advance(s,t){
    const b=this.burst;
    if(!this.enabled||!b||!s.airborne||b.n>=3||t<b.next)return false;
    b.n++;b.next=t+.235;
    return true;
  }
}
