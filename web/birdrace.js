// One local round. Only the first sighting of a catalogue ID per team counts.
// Human captures enter here after a successful exposure. AI uses the same live flock.
window.BirdRace=(()=>{
  const badge=document.getElementById('raceBadge');
  const flag='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V3m0 1c5-4 9 4 15 0v10c-6 4-10-4-15 0"/></svg>';
  let phase='idle',seconds=180,ends=0,left=0,place=0,season=0,teams,aim,lastKey='',number=0;
  const side=['蓝队','红队'];
  const who=team=>PeerDemo.poses().filter(p=>p.team===team);
  const time=v=>Math.floor(v/60)+':'+String(v%60).padStart(2,'0');
  function clear(){
    teams=[new Map(),new Map()];aim=new Map();lastKey='';
  }
  clear();
  const winner=()=>teams[0].size===teams[1].size?null:Number(teams[1].size>teams[0].size);
  function outcome(){
    return winner()===null?'平局':side[winner()]+'胜出';
  }
  function display(){
    const a=teams[0].size,b=teams[1].size,key=[phase,left,a,b].join('/');
    if(lastKey===key)return;
    if(badge.dataset.phase!==phase)window.PostOffice?.paint();
    lastKey=key;
    const live=phase==='running';
    badge.hidden=phase==='idle';
    badge.dataset.phase=phase;
    badge.innerHTML=flag+(phase==='idle'?'鸟赛':'<span class="raceB">蓝 '+a+'</span><span class="raceR">红 '+b+'</span><span>'+(live?time(left):outcome())+'</span>');
    badge.setAttribute('aria-label',phase==='idle'?'开始鸟种赛':'鸟种赛，蓝队 '+a+' 种，红队 '+b+' 种，'+(live?'剩余 '+time(left):outcome()));
  }
  let pending=false;
  function prepare(race,duration=180){
    pending=race?duration:0;phase='idle';clear();left=0;display();
  }
  function arrive(){
    if(!pending)return;
    const duration=pending;pending=0;start(duration);
  }
  function visit(id,period){
    if(place!==id||season!==period){phase='idle';clear();left=0}
    else if(phase==='running'){
      // A same-place reload resets the world clock. Preserve remaining cooldowns.
      const elapsed=ends-left;
      for(const state of aim.values()){
        state.next=Math.max(0,state.next-elapsed);state.focus=null;state.since=0;
      }
      ends=left;
    }
    place=id;season=period;
    display();
  }
  function start(duration){
    if(!ready||phase==='running')return;
    if(!who(1).length)PeerDemo.addOpponents();
    if(!who(1).length)return;
    seconds=duration;clear();number++;left=seconds;ends=clock+seconds;phase='running';
    for(const p of PeerDemo.poses())aim.set(p.id,{next:clock+4.5+(p.id%4)*2.1,focus:null,since:clock});
    hideTips();dialog.close();display();
    toast('鸟赛开始 · 拍到的鸟种越多越好',1800);
  }
  function tick(t){
    if(phase!=='running')return;
    left=Math.max(0,Math.ceil(ends-t));
    if(!left){
      phase='finished';
      toast('鸟赛结束 · '+outcome()+'　蓝队 '+teams[0].size+' 种　红队 '+teams[1].size+' 种',4800);
    }
    display();
  }
  function add(team,id,name,t){
    if(phase!=='running'||t>=ends||!Number.isInteger(id)||!birds[id])return;
    if(teams[team].has(id))return false;
    teams[team].set(id,{id,name,at:t});display();
    return true;
  }
  function shot(id,t){
    tick(t);
    return add(0,id,'我',t);
  }
  function seen(team,id){return phase==='running'&&teams[team].has(id)}
  // A bot must actually stop, raise a lens and hold a stable view of a live bird.
  // Ray tests run only for exposure candidates, never on every person's every frame.
  function observe(people,flock,t){
    if(phase!=='running')return;
    for(const p of people){
      const state=aim.get(p.id);
      if(!state)continue;
      const b=flock.find(o=>o.id===p.focus&&(p.focusKey==null||p.focusKey===o.key));
      if(!b||p.focus!==state.focus||p.focusKey!==state.focusKey||p.lift<.93||p.activity!=='跟拍'||t<state.next){
        state.focus=p.focus;state.focusKey=p.focusKey;state.since=t;continue;
      }
      const dx=b.x-p.x,dz=b.z-p.z,dy=b.y-Trail.floor(p.x,p.z,cam.place)-1.6+.56*(p.stance||0);
      const dist=Math.hypot(dx,dz);
      if(dist<1.45||dist>18||Math.abs(World.angle(Math.atan2(dx,-dz)-p.yaw))>.065||
          Math.abs(Math.atan2(dy,dist)-p.pitch)>.09){
        state.since=t;continue;
      }
      if(t-state.since<1.15||seen(p.team,b.id))continue;
      state.since=t;
      if(!World.peerSight(p,b))continue;
      if(add(p.team,b.id,p.name,t)){
        state.next=t+14+((p.id*7+3)%8);
        if(typeof AiFlock!=='undefined')AiFlock.celebrate(p,b,t);
      }
    }
  }
  function setup(){
    let duration=seconds;
    const blue=who(0).length+1,red=who(1).length;
    panel('鸟种赛',habitats[cam.place][0],
     '<div class="raceSetup"><h3>限时找鸟，拍到的鸟种多就赢</h3>'+
     '<p>你在蓝队。同队拍到同一种鸟只记一次，两队分别计数。种数相同就打平，照片评分不影响胜负。</p>'+
     '<div class="raceRange">'+[60,180,600].map(v=>'<button data-seconds="'+v+'" aria-pressed="'+(v===duration)+'">'+v/60+' 分钟</button>').join('')+'</div>'+
     '<div class="raceRoster"><span class="raceB">蓝队 '+blue+' 人（含你）</span><span class="raceR">红队 '+(red||blue)+' 人</span></div>'+
     '<small id="raceBrief">'+(red?'开赛后锁定阵容，离开地图或切换季节会清空本局。':'开始时自动补齐红队 AI，也可以先到 AI 组队里选人。')+'</small>'+
     '<div class="raceActions"><button class="secondary" id="raceSquad">AI 组队</button><button class="primary" id="raceStart">开始鸟赛</button></div></div>','racePanel');
    const ranges=dialog.querySelectorAll('[data-seconds]');
    const note=$('raceBrief'),regular=note.textContent;
    const explain=()=>note.textContent=duration===600&&typeof Endurance!=='undefined'?Endurance.brief():regular;
    explain();
    for(const b of ranges)b.onclick=()=>{duration=Number(b.dataset.seconds);explain();for(const q of ranges)q.setAttribute('aria-pressed',String(q===b))};
    $('raceStart').onclick=()=>start(duration);
    $('raceSquad').onclick=()=>{dialog.close();$('peerBadge').click()};
  }
  function column(m,i){
    const list=[...m.values()];
    return '<div class="raceList team'+i+'"><div class="raceHead"><strong>'+side[i]+'</strong><span>'+(i?'AI 对手':'我方')+'</span><b>'+m.size+' <small>种</small></b></div>'+
      '<div class="raceEntries">'+(list.length?list.map(e=>'<div class="raceEntry"><img alt="" src="'+file(e.id)+'"><span>'+birds[e.id].name+'</span><small>'+e.name+'</small></div>').join(''):'<p>还没拍到鸟</p>')+'</div></div>';
  }
  function board(){
    const done=phase==='finished';
    panel('鸟种赛',done?habitats[cam.place][0]+' · '+(seconds/60)+' 分钟':'已暂停 · 剩余 '+time(left),
      '<div id="raceResult"><div class="raceHeadline">'+
      '<strong>'+(done?outcome():'本局鸟种')+'</strong><span>同队同种只记一次，种数多的一队获胜</span></div>'+
      '<div class="raceTeams">'+teams.map(column).join('')+'</div>'+
      '<div class="raceActions"><button class="secondary" id="raceOther">'+(done?'再来一局':'放弃本局')+'</button><button class="primary" id="raceContinue">'+(done?'回到林间':'继续比赛')+'</button></div></div>','racePanel resultsPanel');
    $('raceContinue').onclick=()=>dialog.close();
    $('raceOther').onclick=()=>{
      if(done){setup();return}
      const button=$('raceOther');
      if(!button.dataset.confirm){button.dataset.confirm='1';button.textContent='确认放弃';return}
      phase='idle';left=0;clear();display();dialog.close();
    };
  }
  badge.onclick=()=>{if(!ready||dialog.open||hold)return;if(phase!=='idle')board()};
  return {prepare,arrive,visit,tick,shot,observe,seen,get running(){return phase==='running'},
    get tacticalId(){return phase==='running'&&seconds===600?number:0},stats:()=>({
    number,phase,seconds,remaining:left,teams:teams.map(m=>[...m.keys()]),winner:phase==='finished'?winner():null,
    entries:teams.map(m=>Array.from(m.values(),e=>({...e})))
  })};
})();
