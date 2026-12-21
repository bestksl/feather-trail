// Measure a manual pan. Moving the insect can change the score but never
// changes the optical axis, the zoom or the photographer's focus point.
class MicroTrack{
  constructor(){
    this.previous=new THREE.Vector3();
    this.streak=new THREE.Vector2();
    this.reset();
  }
  reset(){
    this.burst=null;this.slip=0;this.lastPos=null;this.streak.set(0,0);
  }
  aim(stage,view,s,dt){
    if(!s.airborne){
      this.slip=0;this.lastPos=null;this.streak.set(0,0);stage.setCamera(view);return;
    }
    stage.setCamera({...view,streak:this.streak});
    if(dt===undefined)return;
    const center=s.center.clone().sub(s.foot).add(s.bug.root.position);
    const pos=stage.project(center);
    if(dt>0&&this.lastPos){
      const p=stage.project(this.previous);
      const smear=new THREE.Vector2(p.x-.5,.5-p.y).multiplyScalar(.064/dt).clampLength(0,.085);
      this.streak.lerp(smear,1-Math.exp(-dt*12));
      const drift=Math.hypot((pos.x-this.lastPos.x)*view.aspect,pos.y-this.lastPos.y)/dt;
      this.slip+=(Math.min(drift,3)-this.slip)*(1-Math.exp(-dt*9));
    }else this.streak.set(0,0);
    this.lastPos=pos;this.previous.copy(view.at);
  }
  arm(source,t,interval){
    this.burst={source,n:1,interval,next:t+interval,seen:t};
  }
  release(source){
    if(this.burst?.source===source)this.burst=null;
  }
  advance(t,onTarget,ready){
    const b=this.burst;
    if(!b)return false;
    // A wing can obscure the focus point briefly. Never fire through a
    // miss. Stop after a sustained miss, even if the same thumb stays down.
    if(!onTarget){
      if(t-b.seen>.16)this.burst=null;
      return false;
    }
    b.seen=t;
    if(!ready||t<b.next)return false;
    b.n++;b.next=Math.max(b.next,t-b.interval*.12)+b.interval;
    return true;
  }
}
