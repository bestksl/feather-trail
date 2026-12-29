// A shared last sighting is intentionally short lived. It does not move the
// player's lens, change targeting, grant photographs, or reveal the other team.
const Scouting=(()=>{
  const by=id=>document.getElementById(id);
  let active=false,match='',notes=[],nextPaint=0,shown='';
  const scope=by('scopeOpen'),log=by('intelOpen');
  const live=()=>LiveRoom.self&&LiveRoom.race?.phase==='running';
  function close(){
    if(!active)return;
    active=false;by('camera').classList.remove('binocular');
    by('scopeMask').hidden=true;scope.setAttribute('aria-pressed','false');
    cam.binocular=false;cam.mm=World.wide;World.project();PanGyro.reset();
  }
  function toggle(){
    if(active)return close();
    if(cam.ride||!live()||!ready||hold||travel||dialog.open)return;
    hideTips();dismissReceipt();stopScan();PanGyro.reset();
    cam.binocular=true;cam.mm=World.wide*4;World.project();
    active=true;by('camera').classList.add('binocular');
    by('scopeMask').hidden=false;scope.setAttribute('aria-pressed','true');
    nextPaint=0;
  }
  function sight(){
    let best=null,near=.24;
    for(const b of group){
      if(b.id>=30||!b.visible||b.flight)continue;
      const d=Math.hypot(b.cx-cam.w/2,b.cy-cam.h/2)/(cam.h*.56);
      if(d<near&&World.eyeVisible(b,group)){near=d;best=b}
    }
    return best;
  }
  function scan(){
    if(!active||!live())return;
    const b=sight();
    if(!b){toast('把停栖的常驻鸟放进中央圆圈');return}
    if(LiveRoom.sendIntel('report',b.id,{x:Math.round(b.x*10)/10,z:Math.round(b.z*10)/10})){
      close();
    }
  }
  function available(){return notes.filter(n=>n.until>LiveRoom.clock)}
  function step(){
    if(!live())return;
    const now=performance.now();
    if(now<nextPaint)return;
    nextPaint=now+100;
    const rows=available(),badge='鸟讯'+(rows.length?' '+rows.length:'');
    if(log.textContent!==badge)log.textContent=badge;
    if(active){
      const b=sight();
      const label=b?birds[b.id].name+' · '+Math.round(World.bearing(b.x,b.y,b.z).range)+' m':'4× 双筒 · 寻找停鸟';
      if(by('scopeInfo').textContent!==label)by('scopeInfo').textContent=label;
    }
  }
  function state(intel){
    if(!live()){
      close();notes=[];scope.hidden=log.hidden=true;match='';
      if(dialog.open&&by('teamNotes')){dialog.close()}
      return;
    }
    const race=LiveRoom.race;
    if(match!==race.match){shown='';notes=[];match=race.match}
    scope.hidden=log.hidden=false;
    const list=Object.values(intel||{}).filter(n=>birds[n.bird]).sort((a,b)=>b.until-a.until);
    for(const n of list){
      if(!notes.some(old=>old.bird===n.bird&&old.until===n.until)&&!dialog.open){
        toast(n.reporter+' 报点 · '+birds[n.bird].name+'，25 秒内查看队内鸟讯',2600);
        break;
      }
    }
    notes=list;
    if(dialog.open&&by('teamNotes'))draw();
  }
  function draw(){
    const root=by('teamNotes'),team=LiveRoom.self.team;
    const rows=available(),done=new Set(LiveRoom.race.teams[team].map(v=>v.id));
    const key=JSON.stringify(rows)+done.size+Math.floor(LiveRoom.clock);
    if(shown===key)return;
    shown=key;
    const list=by('intelList');
    list.replaceChildren();
    if(!rows.length)list.textContent='暂无鸟讯。用双筒观察常驻鸟，瞄准后点「报点」。';
    for(const n of rows){
      const rel=World.bearing(n.x,cam.y,n.z);
      const direction=['前方','右前','右侧','右后','身后','左后','左侧','左前'][(Math.round(rel.az*4/Math.PI)+8)%8];
      const row=document.createElement('div'),info=document.createElement('div'),btn=document.createElement('button');
      const hint=document.createElement('small');
      info.textContent=birds[n.bird].name+'　'+direction+' '+Math.round(rel.range)+' m';
      hint.textContent=n.reporter+' 发现 · '+Math.ceil(n.until-LiveRoom.clock)+' 秒后过期';
      info.append(hint);
      btn.textContent=n.recorder?n.recorder+' 已接手':n.reporter===LiveRoom.self.name?'已报点':'接手记录';
      btn.disabled=!!n.recorder||n.reporter===LiveRoom.self.name;
      btn.onclick=()=>LiveRoom.sendIntel('claim',n.bird);
      row.append(info,btn);list.append(row);
    }
    const remaining=Wildlife.lineup(4,1).filter(id=>!done.has(id));
    root.querySelector('p').textContent='本队待拍常驻鸟　'+(remaining.map(id=>birds[id].name).join(' · ')||'全部拍到');
  }
  function journalPanel(){
    if(cam.ride||!live()||!ready||dialog.open)return;
    close();shown='';
    panel('队内鸟讯',LiveRoom.self.team?'红队':'蓝队',
      '<div id="teamNotes"><small>方向指向最后发现的位置。队友拍到新种，报点和接手记录的队员可获协作荣誉。</small><div id="intelList"></div><p></p><button id="returnScout" class="primary">继续观察</button></div>','livePanel',null);
    by('returnScout').onclick=()=>dialog.close();
    draw();
  }
  scope.onclick=toggle;log.onclick=journalPanel;
  by('sendReport').onclick=scan;by('scopeExit').onclick=close;
  document.addEventListener('keydown',e=>{
    if(!live()||dialog.open||!ready||e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.key.toLowerCase()==='x')toggle();
    if(e.key.toLowerCase()==='j')journalPanel();
    if(e.key.toLowerCase()==='z')scan();
  });
  return {state,step,close,get active(){return active}};
})();
