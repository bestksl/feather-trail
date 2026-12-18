// Three rotating places complement the familiar residents. Choose a tier
// first, so adding names to a tier never makes the tier more common.
const Encounters=(()=>{
  const odds=[54,29,13,4],limits=[5,8,12,16],boost=[.32,.21,.12,.07];
  const pick=(items,weight,rng)=>{
    let cursor=rng()*items.reduce((n,a)=>n+weight(a),0);
    return items.find(a=>(cursor-=weight(a))<0)??items.at(-1);
  };
  function draw(pool,logged,watch,misses=0,dry=0,rng=Math.random){
    if(!pool.length)return;
    const sought=pool.find(b=>b.id===watch);
    if(sought&&(misses+1>=limits[sought.tier]||rng()<boost[sought.tier]))return sought;
    const bins=odds.map((weight,tier)=>({weight,tier,birds:pool.filter(b=>b.tier===tier)})).filter(a=>a.birds.length);
    const rare=bins.filter(a=>a.tier>=2);
    const bin=pick(dry>=12&&rare.length?rare:bins,a=>a.weight,rng);
    return pick(bin.birds,a=>logged[a.id]?1:2.5,rng);
  }
  let visit;
  function reset(place,season){
    visit={pool:birds.filter(b=>b.id>=30&&(place===7?Wildlife.riverVisitor(b.id):place===6?Wildlife.islandVisitor(b.id):b.place===place&&Wildlife.present(b.id,season))),
      order:[],recent:[],due:.9,busy:false,watch:null,dry:0,misses:0};
    World.trim();
  }
  function wait(id){
    if(visit.watch!==id){visit.watch=id;visit.misses=0;visit.due=Math.min(visit.due,clock+1)}
  }
  function step(){
    const v=visit;
    if(!v||v.busy||clock<v.due||shooting)return;
    if(v.watch!==target){v.watch=null;v.misses=0}
    // No bird vanishes during AF, a flight or a shot. Prefer unseen perches.
    const resting=v.order.filter(id=>{
      const b=group.find(b=>b.id===id);
      return b&&b.mode==='rest'&&id!==target&&id!==lock&&id!==acquire&&(!hold||!b.visible);
    });
    let old=v.order.length<3?null:resting.find(id=>!group.find(b=>b.id===id).visible)??resting[0];
    if(old===undefined){v.due=clock+1;return}
    let pool=v.pool.filter(b=>!v.order.includes(b.id));
    const fresh=pool.filter(b=>!v.recent.includes(b.id)||b.id===v.watch);
    if(fresh.length)pool=fresh;
    const bird=draw(pool,journal,v.watch,v.misses,v.dry);
    if(!bird){v.due=clock+5;return}
    v.busy=true;
    World.preload([bird.id],'low').then(()=>{
      if(visit!==v||!ready||dialog.open||shooting||document.hidden)return;
      if(old!=null&&(old===lock||old===target||old===acquire||hold&&group.find(b=>b.id===old)?.visible))return;
      if(!Wildlife.exchange(bird.id,old)){
        // A small group of logs or water posts can fill before the third
        // slot. Try swapping a bird from that same habitat instead.
        const alternate=resting.find(id=>id!==old&&id!==target&&id!==lock&&id!==acquire&&
          (!hold||!group.find(b=>b.id===id)?.visible)&&Wildlife.exchange(bird.id,id));
        if(alternate==null)return;
        old=alternate;
      }
      if(old!=null){v.recent=[old,...v.recent.slice(0,5)];v.order.splice(v.order.indexOf(old),1)}
      v.order.push(bird.id);
      v.dry=bird.tier>=2?0:v.dry+1;
      if(v.watch!=null)v.misses++;
      group=World.flock(clock);
      if(bird.id===target){
        v.watch=null;updateGoal();toast(bird.name+'出现了 · 点听声找方向',4300);
      }else if(!hold&&!journal[bird.id]&&v.order.length===3&&$('toast').hidden&&$('receipt').hidden){
        toast('新来访 · '+bird.name+'　点拍摄目标查看',3000);
      }
      v.due=clock+(v.order.length<3?1.2:10+5*Math.random());
    }).catch(()=>{v.due=clock+4}).finally(()=>{
      if(visit!==v)return;
      World.trim();v.busy=false;v.due=Math.max(v.due,clock+1);
    });
  }
  return {reset,draw,wait,step,odds,limits};
})();
