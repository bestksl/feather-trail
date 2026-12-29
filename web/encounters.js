// Three rotating places complement the familiar residents. Choose a tier
// first, so adding names to a tier never makes the tier more common.
const Encounters=(()=>{
  // Natural rarity stays low (3% for 稀有+珍稀), but an explicitly watched
  // target is still a promise: direct hit or guaranteed within the limit.
  const odds=[75,22,2.6,.4],limits=[5,8,12,16],boost=[.32,.21,.12,.07];
  const pick=(items,weight,rng)=>{
    let cursor=rng()*items.reduce((n,a)=>n+weight(a),0);
    return items.find(a=>(cursor-=weight(a))<0)??items.at(-1);
  };
  // The four 入园口 plazas are first impressions, not rare-bird slots: no
  // natural 稀有/珍稀 draw while the nearest Shushan stop is a gate. Walking
  // into the forest opens the full pool again.
  const gateZones=new Set([22,23,24,36]);
  const atGate=c=>{
    if(typeof Shushan==='undefined'||!Shushan.big)return false;
    const v=c??cam;
    return (v.place===4||v.place===5)&&gateZones.has(Shushan.zone(v.x,v.z));
  };
  // Within each tier, favour the habitat around the photographer.
  // The deep forest also improves the two rare tiers at the draw below.
  function habitatWeight(b,habitat){
    if(!habitat||habitat==='gate')return 1;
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
    if(cam.place===8)return Wildlife.fishingBank(cam)?'fishing':Beiyan.waterDist(cam.x,cam.z)<32?'water':'forest';
    if((cam.place===2||cam.place===6)&&Wildlife.fishingBank(cam))return 'fishing';
    if(cam.place!==4&&cam.place!==5)return null;
    if(atGate(cam))return 'gate';
    if(cam.place===4){
      if(Shushan.big&&(Shushan.basin(cam.x,cam.z,1.24)||[25,26,27].includes(Shushan.zone(cam.x,cam.z))))return 'water';
      if(!Shushan.big&&Math.hypot(cam.x+356,cam.z-174)<32||Wildlife.fishingBank(cam))return 'water';
      if(Shushan.forest?.().some(p=>Math.hypot(cam.x-p[0],cam.z-p[2])<29))return 'deep';
    }
    const zone=Shushan.zone(cam.x,cam.z);
    return zone===2||zone===3?'water':zone===1?'rock':zone===5?'ridge':'forest';
  }
  function draw(pool,logged,watch,misses=0,quiet=false,rng=Math.random,area=null,outing=null){
    if(!pool.length)return;
    const sought=pool.find(b=>b.id===watch);
    if(sought&&(misses+1>=limits[sought.tier]||rng()<boost[sought.tier]))return sought;
    const bins=odds.map((weight,tier)=>({weight,tier,birds:pool.filter(b=>b.tier===tier)}))
      .filter(a=>a.birds.length&&(area!=='gate'||a.tier<2));
    // A thin seasonal pool must not turn a rare species into a certainty.
    // Roll the rare share first, even when every common seat is occupied.
    const scarce=bins.filter(a=>a.tier>=2),usual=bins.filter(a=>a.tier<2);
    const share=scarce.reduce((n,a)=>n+a.weight,0)*(area==='deep'?1.35:1);
    const choices=!quiet&&share&&rng()*100<share?scarce:usual;
    if(!choices.length)return;
    const bin=pick(choices,a=>a.weight,rng);
    return pick(bin.birds,a=>{
      let weight=(logged[a.id]?1:2.5)*habitatWeight(a,area);
      if(outing){
        weight*=migration(a,outing.place,outing.season);
        if(outing.guild&&outing.guild===guild(a))weight*=7;
        if(a.id===outing.tip)weight*=3;
      }
      return weight;
    },rng);
  }
  // Daily in-game tips share the real rotation and its guarantee. They
  // don't create extra birds, push notifications or require a network call.
  const guild=b=>b.family==='游禽'?'duck':b.family==='鸻鹬'||b.family==='鹤鹭鹈鹕'?'shore':
    [3,4,10,12,13,14,19].includes(b.base)?'canopy':null;
  function report(pool,logged,place,day=Math.floor((Date.now()+28800000)/86400000)){
    const rare=pool.filter(b=>b.tier>=2&&Wildlife.nearby(b.id,cam));
    const missing=rare.filter(b=>!logged[b.id]);
    const list=missing.length?missing:rare;
    if(!list.length)return;
    return list[(day+place*7)%list.length];
  }
  function bulletin(){
    if(!visit)return;
    // At a gate the daily tip stays in the common/uncommon tiers; deeper in
    // the mountain it recommends the missing 稀有/珍稀 bird as before.
    if(atGate()){
      const usual=visit.pool.filter(b=>b.tier<2&&Wildlife.nearby(b.id,cam));
      const missing=usual.filter(b=>!journal[b.id]);
      const list=missing.length?missing:usual;
      if(!list.length)return;
      const day=Math.floor((Date.now()+28800000)/86400000);
      return list[(day+visit.place*7)%list.length];
    }
    return report(visit.pool,journal,visit.place);
  }
  function migration(b,place,season){
    if(place!==7&&place!==8)return 1;
    const g=guild(b);
    if(g==='duck')return season===3?3:season===1 ? .55 : 1;
    if(g==='shore')return season===0||season===2?2:1;
    return 1;
  }
  let visit;
  function reset(place,season){
    const sky=place===4&&typeof Soaring!=='undefined'?Soaring.ids():[];
    visit={place,season,pool:birds.filter(b=>(Wildlife.rotatingPitta?.(place,b.id)||b.id>=30&&
        (Wildlife.visits?Wildlife.visits(place,b.id):b.place===place))&&
        Wildlife.present(b.id,place===6||place<4?-1:season)&&
        !sky.includes(b.id)),
      order:[],recent:[],due:.9,busy:false,watch:null,quietUntil:0,misses:0};
    World.trim();
  }
  function wait(id){
    if(visit.watch!==id){visit.watch=id;visit.misses=0;visit.due=Math.min(visit.due,clock+1)}
    if(typeof updateGoal==='function')updateGoal();
  }
  function state(){
    if(!visit)return null;
    const b=visit.watch!=null?(visit.pool?.find(x=>x.id===visit.watch)??(typeof birds!=='undefined'?birds[visit.watch]:null)):null;
    return {watch:visit.watch,misses:visit.misses,limit:b?limits[b.tier??0]:0,quiet:Math.max(0,(visit.quietUntil??0)-clock)};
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
    const area=habitat(cam);
    const occupied=v.order.some(id=>birds[id]?.tier>=2);
    // A downloaded map contains residents and only some rotating visitors.
    // Reconsider the full pool on the next draw once the connection returns.
    const offline=globalThis.navigator?.onLine===false&&globalThis.XY_BOOT;
    let pool=v.pool.filter(b=>!v.order.includes(b.id)&&Wildlife.nearby(b.id,cam)&&
      (!offline||World.cachedBird(b.id))&&
      (!occupied||b.tier<2)&&
      (b.id!==18||v.watch===18||area==='deep'||area==='forest')&&
      (cam.place!==7||b.id!==273||v.watch===b.id));
    const fresh=pool.filter(b=>!v.recent.includes(b.id)||b.id===v.watch);
    if(fresh.some(b=>b.tier<2))pool=fresh;
    const leader=v.order.find(id=>id!==old&&guild(birds[id]||{}));
    v.guild=leader==null?null:guild(birds[leader]);
    v.tip=bulletin()?.id;
    const bird=draw(pool,journal,v.watch,v.misses,clock<v.quietUntil,Math.random,area,v);
    const companion=bird&&v.guild&&v.guild===guild(bird)?leader:null;
    if(!bird){v.due=clock+5;return}
    v.busy=true;
    World.preload([bird.id],'low').then(()=>{
      if(visit!==v||!ready||dialog.open||shooting||document.hidden)return;
      if(old!=null&&!canRetire(old))return;
      if(!Wildlife.exchange(bird.id,old,cam,companion)){
        // A small group of logs or water posts can fill before the third
        // slot. Try swapping a bird from that same habitat instead.
        const alternate=resting.find(id=>id!==old&&canRetire(id)&&Wildlife.exchange(bird.id,id,cam));
        if(alternate==null)return;
        old=alternate;
      }
      if(old!=null){v.recent=[old,...v.recent.slice(0,5)];v.order.splice(v.order.indexOf(old),1)}
      v.order.push(bird.id);
      if(bird.tier>=2)v.quietUntil=clock+(bird.tier===3?120:45);
      if(v.watch!=null&&pool.some(b=>b.id===v.watch)){v.misses++;if(typeof updateGoal==='function')updateGoal()}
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
  return {report,bulletin,migration,reset,draw,wait,step,state,atGate,odds,limits,habitat};
})();
