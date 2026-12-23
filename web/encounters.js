// Three rotating places complement the familiar residents. Choose a tier
// first, so adding names to a tier never makes the tier more common.
const Encounters=(()=>{
  const odds=[54,29,13,4],limits=[5,8,12,16],boost=[.32,.21,.12,.07];
  const pick=(items,weight,rng)=>{
    let cursor=rng()*items.reduce((n,a)=>n+weight(a),0);
    return items.find(a=>(cursor-=weight(a))<0)??items.at(-1);
  };
  // Within each tier, favour the habitat around the photographer.
  // The deep forest also improves the two rare tiers at the draw below.
  function habitatWeight(b,habitat){
    if(!habitat)return 1;
    const fisher=b.id===178||b.id===179;
    if(habitat==='fishing')return fisher?2:1;
    const m=b.base,bank=m===0||m===1||m===29,rock=m===20||m===22;
    const canopy=m===10||m===12||m===13||m===14||m===21||m===23||m===5;
    const aerial=m===27||m===28;
    const match=habitat==='water'?bank:habitat==='rock'?rock||m===11:
      habitat==='ridge'?aerial||canopy:canopy||m===18;
    // Give passage migrants a short seasonal advantage, never exclude
    // a species solely because the observer is at another stop.
    const weight=match ? 3.5 : (bank||rock||aerial ? .65 : 1);
    return weight*(b.season==='pass'?1.35:1)*(habitat==='water'&&fisher?1.65:1);
  }
  function habitat(cam){
    if((cam.place===2||cam.place===6)&&Wildlife.fishingBank(cam))return 'fishing';
    if(cam.place!==4&&cam.place!==5)return null;
    if(cam.place===4){
      if(Shushan.big&&(Shushan.basin(cam.x,cam.z,1.24)||[25,26,27].includes(Shushan.zone(cam.x,cam.z))))return 'water';
      if(!Shushan.big&&Math.hypot(cam.x+356,cam.z-174)<32||Wildlife.fishingBank(cam))return 'water';
      if(Shushan.forest?.().some(p=>Math.hypot(cam.x-p[0],cam.z-p[2])<29))return 'deep';
    }
    const zone=Shushan.zone(cam.x,cam.z);
    return zone===2||zone===3?'water':zone===1?'rock':zone===5?'ridge':'forest';
  }
  function draw(pool,logged,watch,misses=0,dry=0,rng=Math.random,area=null){
    if(!pool.length)return;
    const sought=pool.find(b=>b.id===watch);
    if(sought&&(misses+1>=limits[sought.tier]||rng()<boost[sought.tier]))return sought;
    const bins=odds.map((weight,tier)=>({weight,tier,birds:pool.filter(b=>b.tier===tier)})).filter(a=>a.birds.length);
    const rare=bins.filter(a=>a.tier>=2);
    const bin=pick(dry>=12&&rare.length?rare:bins,
      a=>a.weight*(area==='deep'&&a.tier>=2?1.65:1),rng);
    return pick(bin.birds,a=>(logged[a.id]?1:2.5)*habitatWeight(a,area),rng);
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
    // Check again after the sprite arrives. The observer can have turned,
    // lifted the lens or acquired the previous visitor during the fetch.
    function canRetire(id){
      if(id===target||id===lock||id===acquire||hold||travel||CallTrail.tracks(id)||CallTrail.singing?.(id))return false;
      const b=group.find(b=>b.id===id&&b.key===id);
      if(b)return b.mode==='rest'&&!b.inFrame&&!b.visible;
      return !Wildlife.nearby(id,cam)&&Wildlife.sample(id,clock).mode==='rest';
    }
    const resting=v.order.filter(canRetire);
    let old=v.order.length<3?null:resting[0];
    if(old===undefined){v.due=clock+1;return}
    // Keep a quiet walk quiet. A three-place rotation would otherwise
    // put the robin back on a post within seconds of an empty bank.
    // Explicitly watching a missing visitor still uses the usual guide.
    let pool=v.pool.filter(b=>!v.order.includes(b.id)&&Wildlife.nearby(b.id,cam)&&
      (cam.place!==7||b.id!==273||v.watch===b.id));
    const fresh=pool.filter(b=>!v.recent.includes(b.id)||b.id===v.watch);
    if(fresh.length)pool=fresh;
    const bird=draw(pool,journal,v.watch,v.misses,v.dry,Math.random,habitat(cam));
    if(!bird){v.due=clock+5;return}
    v.busy=true;
    World.preload([bird.id],'low').then(()=>{
      if(visit!==v||!ready||dialog.open||shooting||document.hidden)return;
      if(old!=null&&!canRetire(old))return;
      if(!Wildlife.exchange(bird.id,old,cam)){
        // A small group of logs or water posts can fill before the third
        // slot. Try swapping a bird from that same habitat instead.
        const alternate=resting.find(id=>id!==old&&canRetire(id)&&Wildlife.exchange(bird.id,id,cam));
        if(alternate==null)return;
        old=alternate;
      }
      if(old!=null){v.recent=[old,...v.recent.slice(0,5)];v.order.splice(v.order.indexOf(old),1)}
      v.order.push(bird.id);
      v.dry=bird.tier>=2?0:v.dry+1;
      if(v.watch!=null)v.misses++;
      group=World.flock(clock);
      const close=CallTrail.local(group.find(b=>b.key===bird.id&&b.id===bird.id));
      if(bird.id===target){
        v.watch=null;updateGoal();
        if(close)toast(bird.name+'出现了 · 留意附近的鸟鸣',4300);
      }else if(close&&!hold&&!journal[bird.id]&&v.order.length===3&&$('toast').hidden&&$('receipt').hidden){
        toast('新来访 · '+bird.name+'　点拍摄目标查看',3000);
      }
      v.due=clock+(v.order.length<3?1.2:10+5*Math.random());
    }).catch(()=>{v.due=clock+4}).finally(()=>{
      if(visit!==v)return;
      World.trim();v.busy=false;v.due=Math.max(v.due,clock+1);
    });
  }
  return {reset,draw,wait,step,odds,limits,habitat};
})();
