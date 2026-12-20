// These panels use the same touch coordinates as the finder and atlas.
let skinBack='',outfitPreview=null,portrait=null,portraitBack='',helpBack='';
let liveName=getSettings().playerName||'观鸟者'+(1000+Math.floor(Math.random()*9000)),liveSide=-1;
function outfit(){return Wardrobe.skins.find(s=>s.id===getSettings().skin)||Wardrobe.skins[0]}
function skinButton(x,y,back){
  pill('skinPick','    我的皮肤',x,y,116,()=>{skinBack=back;openPanel('skins')},false,38);
  ring(x+21,y+19,6,outfit().color,paper,1);
}
// Render on demand, without creating a second WebGL context or resizing the game.
function previewOutfit(r,scene,camera,ctx,w,h){
  const before=r.getRenderTarget(),clear=r.getClearColor(new THREE.Color()),alpha=r.getClearAlpha();
  const dst=new THREE.WebGLRenderTarget(w,h);
  dst.texture.colorSpace=THREE.SRGBColorSpace;
  try{
    r.setRenderTarget(dst);r.setClearColor(0,0);r.render(scene,camera);
    const bytes=new Uint8Array(w*h*4);
    r.readRenderTargetPixels(dst,0,0,w,h,bytes);
    const pixels=ctx.createImageData?ctx.createImageData(w,h):ctx.getImageData(0,0,w,h);
    for(let i=0;i<h;i++)pixels.data.set(bytes.subarray((h-1-i)*w*4,(h-i)*w*4),i*w*4);
    ctx.putImageData(pixels,0,0);
  }finally{r.setRenderTarget(before);r.setClearColor(clear,alpha);dst.dispose()}
}
function clearPortrait(){
  if(portrait?.file)assets.release(portrait.file);
  portrait=null;
}
function startPortrait(back,kind='lineup'){
  portraitBack=back;
  openPanel('portrait');
  const mine={name:LiveRoom.self?.name||'我',team:LiveRoom.self?.team||0,pose:0,mine:true,...gear()};
  const group=[mine,...(LiveRoom.self?LiveRoom.peers:ai)].map(p=>({...p,portrait:true,lod:2}));
  makePortrait(kind,0,cam.ride?.kind||'jeep',group);
}
function makePortrait(kind,index,car,all=portrait.all){
  clearPortrait();
  const p=portrait={kind,index,car,all};
  const list=kind==='solo'?[all[index]]:kind==='view'?all.slice(1).filter(q=>!q.kind&&inFrame(q)>0):all;
  p.count=list.length;
  try{
    lastPose='';model?.hide();
    p.file=World.portrait(list,kind,car);
    assets.image(p.file).then(im=>{if(p===portrait){p.im=im;dirty=true}}).catch(()=>{p.failed=dirty=true});
  }catch(e){p.failed=true;console.warn('合影',e.message)}
  dirty=true;
}
function scoreLabel(){
  const race=LiveRoom.race;
  if(!race)return BirdRace.status;
  const [a,b]=race.teams.map(t=>t?.length||0),s=race.remaining;
  return '蓝 '+a+'    红 '+b+'   '+(race.phase==='running'?Math.floor(s/60)+':'+String(s%60).padStart(2,'0'):a===b?'平局':a>b?'蓝队胜出':'红队胜出');
}
async function enterRoom(){
  if(LiveRoom.active||BirdRace.running)return;
  if(!config.endpoint&&!config.cloud)return toast('当前版本未配置真人房');
  save({playerName:liveName});
  if(!ready||site!==4||Atlas.season!==1){
    if(ready)home();
    seasonChoice=Atlas.season=1;site=4;
    openPanel('');const current=ticket+1;await start(0);
    if(ticket!==current||!ready||document.hidden)return;
  }
  openPanel('live');
  LiveRoom.join(gear(),{team:liveSide,name:liveName});
}
function fieldMenu(){
  const title={intel:'队内鸟讯',more:'游戏设置',exit:'退出游戏',help:'操作指南',skins:'我的皮肤',team:'AI 组队',
    portrait:'拍人和合影',liveMap:'房间地图',join:'加入真人房',live:'真人房',score:'鸟种赛'}[panel];
  if(!title)return false;
  zones.length=0;
  const w=Math.min(610,R-L-10),h=Math.min(318,B-A-6),x=(L+R-w)/2,y=(A+B-h)/2;
  const l=x+18,r=x+w-18,m=x+w/2,u=w-36,t=y+54,b=y+h-52;
  g.fillStyle='rgba(2,12,9,.69)';g.fillRect(0,0,W,H);
  const shade=g.createLinearGradient(x,y,x+w,y+h);
  shade.addColorStop(0,'#263d35');shade.addColorStop(1,'#0e201b');
  box(x,y,w,h,shade,19,rim);
  label(title,l,y+25,18,paper,'left',true);
  const back=()=>openPanel(({skins:skinBack,exit:'more',portrait:portraitBack,help:ready?helpBack:'play',join:ready?'team':'play'})[panel]||'');
  pill('close','×',r-33,y+9,33,back);
  const meta=text=>label(text,l+119,y+26,12,gold,'left',false,u-166);
  const note=(text,cy,color=light)=>label(text,l,cy,12,color,'left',false,u);
  const nextDuration=()=>{minutes=minutes===1?3:minutes===3?10:1};
  if(panel==='intel'){intelList(l,t,u)}else if(panel==='more'){
    const high=SceneQuality.level==='high',on=getSettings().fps;
    meta('微信 '+config.version);
    label('画面质量',l,t+15,15,paper,'left',true);
    for(const [i,k] of ['流畅','高清'].entries())pill('level'+i,k,r-166+i*86,t,80,()=>{if(high!==!!i)quality()},high===!!i);
    note(high?'羽毛和植被更清晰。跟拍时如果卡顿，可以切换到流畅。':'降低预览分辨率，跟拍更顺畅。',t+47);
    box(l,t+65,u,1,rim,0);
    label('实时帧率',l,t+92,15,paper,'left',true);
    label((fps||'—')+' FPS',r-109,t+92,17,gold,'right',true);
    pill('item5',on?'常显  开':'常显  关',r-90,t+76,90,()=>save({fps:!on}),on);
    note('跟随微信帧率  ·  '+(FramePace.hz?'回调频率约 '+FramePace.hz+' Hz':'等待采样'),t+123);
    box(l,t+143,u,1,rim,0);
    if(mode==='field'){
      label(sensorInfo(),l,t+166,12,light,'left',false,u-395);
      for(const [i,axis] of ['X','Y'].entries()){
        const flip=axisReversed(axis);
        pill('flip'+axis,(i?'上下':'左右')+(flip?'反向':'正向'),r-385+i*80,t+150,76,()=>flipAxis(axis),flip);
      }
      pill('switchSensor',sensor?(sensor.rates?'切到设备方向':'切到角速度'):'重新连接',r-221,t+150,116,switchSensor);
      pill('gyroToggle',sensor?'关闭感应':'开启感应',r-97,t+150,97,toggleGyro,gyro);
    }else note('本机档分设备保存，清除数据或换机后无法恢复。',t+166);
    pill('item6','退出游戏',l,b,103,()=>openPanel('exit'),false,38);
    pill('help','操作指南',l+114,b,101,()=>{helpBack='more';openPanel('help')},false,38);
    if(!LiveRoom.active&&!cam.ride&&!BirdRace.running)pill('item3',mode==='macro'?'恢复视角':'回到起点',l+225,b,98,()=>{
      if(mode==='macro')chooseSpot(macroIndex);else{World.home();setAim(false)}openPanel('');
    },false,38);
    pill('resume','继续游戏',r-127,b,127,back,true,38);
  }else if(panel==='exit'){
    label('确定退出并返回首页？',m,t+57,21,paper,'center',true);
    label((LiveRoom.active?'将离开真人房。':BirdRace.running?'本局鸟赛将结束。':'')+'已保存的照片和图鉴会保留在本机。',m,t+101,14,light,'center');
    pill('cancel','取消',m-153,b-21,138,back,false,40);
    pill('exitConfirm','退出到首页',m+13,b-21,138,home,true,40);
  }else if(panel==='help'){
    const pages=[
      ['走动与取景','左手摇杆走动，右手滑动环顾。按住画面临时举镜，点鸟可以直接瞄准。','双指变焦。点光圈调景深，点「中央」调整对焦点，合焦后按快门。','打开陀螺仪后，转动手机跟拍。点右侧边缘的「装备」切换镜头。','按住快门持续连拍，松开停止。点听声会出现指向箭头和距离，再点「停止」收起。'],
      ['探索与组队','在「装备」中切换长焦、微距和热成像。靠近昆虫，点按进入特写。','点小地图可缩放、拖动或前往站点。在大蜀山可驾驶载具，在姥山岛可乘船。','点队伍调整阵容、换装和合影。限时体验赛按两队各自记录的不同鸟种计分。',(cloudSave.current()?'原片保留在拍摄设备，本机相册保留最近 '+album.limit+' 张。':'本机相册保留最近 '+album.limit+' 张，微信与网页本机档分开，清数据或换机无法恢复。')]];
    pages[page].forEach((v,i)=>note(v,t+i*24,i?paper:gold));
    for(const [i,[key,name,vals]] of [['touchGain','滑动灵敏度',['fine','standard','fast']],['gyroGain','陀螺仪快转',['off','standard','sensitive']]].entries()){
      const yy=t+116+i*36;
      label(name,l,yy+15,13,paper,'left',true);
      vals.forEach((v,n)=>segment(key+v,[i?'关闭':'精细','标准','灵敏'][n],l+100+n*70,yy,68,()=>save({[key]:v}),(getSettings()[key]||'standard')===v));
    }
    pill('haptic','快门振动',l,b,97,()=>save({haptic:getSettings().haptic===false}),getSettings().haptic!==false);
    pill('ambient','环境声音',l+105,b,97,toggleAmbience,ambient);
    if(mode==='field')pill('gyro','陀螺仪',l+210,b,86,toggleGyro,gyro);
    pill('nextHelp',page?'上一页':'下一页',r-106,b,106,()=>{page=1-page},true);
  }else if(panel==='skins'){
    const skin=outfit(),team=LiveRoom.self?.team??(skinBack==='join'&&liveSide===1?1:0);
    meta((team?'红队':'蓝队')+' · 摄影师');
    const size=Math.min(h-69,u*.43),sx=l+size+15,sw=r-sx;
    box(l,t,size,size,'#344e42',14,rim);
    if(outfitPreview?.id!==skin.id){
      const sheet=outfitPreview?.sheet||makeCanvas(460,460);
      outfitPreview={id:skin.id,sheet,ok:Wardrobe.preview(sheet,skin.id,team)};
    }
    if(outfitPreview.ok)g.drawImage(outfitPreview.sheet,l,t,size,size);
    else label('暂时无法预览',l+size/2,t+size/2,14,light,'center');
    label(skin.name,sx,t+13,17,gold,'left',true);
    label(skin.description,sx,t+38,12,light,'left',false,sw);
    Wardrobe.skins.forEach((s,i)=>{
      const cx=sx+(i%3)*sw/3,cy=t+60+Math.floor(i/3)*44;
      pill('skin'+i,'   '+s.name,cx,cy,sw/3-5,()=>{
        save({skin:s.id});releasePaused();if(LiveRoom.self)LiveRoom.step(cam,hold,gear(),0);
      },s.id===skin.id,37);
      ring(cx+13,cy+18,5,s.color,paper,1);
    });
    pill('skinDone','完成换装',sx,b,sw,back,true,38);
  }else if(panel==='team'){
    const locked=BirdRace.running,chosen=ai.map(p=>p.id),size=side=>ai.filter(p=>p.team===side).length;
    meta(locked?'本局阵容已锁定':'每队最多 3 人');
    const select=ids=>{if(!locked)lineup(ids);else toast('比赛结束后可重新组队')};
    const presets=[['单人',0,0],['带 2 名队友',2,0],['1v1',0,1],['2v2',1,2],['3v3',2,3]];
    presets.forEach(([title,blue,red],i)=>{
      pill('preset'+i,title,l+i*u/5,t,u/5-5,()=>select(names.map((_,k)=>k).filter(k=>k<blue||k>=3&&k<3+red)),size(0)===blue&&size(1)===red);
    });
    for(const side of [0,1]){
      const py=t+43+side*39;
      label(side?'红队':'蓝队',l,py+16,13,side?'#ff987d':'#78d5ff','left',true);
      if(!side)label('我',l+45+(u-45)/8,py+16,12,light,'center');
      for(let i=0;i<4;i++){
        if(!side&&!i)continue;
        const id=side?3+i:i-1,added=chosen.includes(id);
        pill('member'+id,(added?'✓  ':'＋  ')+names[id],l+45+i*(u-45)/4,py,(u-45)/4-6,()=>{
          if(!added&&size(side)>=(side?3:2))return toast('每队最多 3 人');
          select(added?chosen.filter(n=>n!==id):chosen.concat(id).sort((a,b)=>a-b));
        },added);
      }
    }
    ['分级轮廓','极简轮廓','隐藏人物'].forEach((o,i)=>{
      const v=['field','lite','off'][i];
      pill('people'+i,o,l+i*89,t+127,84,()=>{save({people:v});releasePaused()},(getSettings().people||'field')===v);
    });
    if(!locked){
      pill('live','真人房',r-85,t+127,85,()=>openPanel('join'));
      if(size(1))pill('challenge','举办鸟赛',r-178,t+127,87,()=>openPanel('score'));
    }
    note(locked?'比赛结束后可以重新组队。':size(0)+' 名队友 · '+size(1)+' 名对手。轻点名字可以添加或移除。',t+180);
    skinButton(l,b,'team');
    pill('peerPhoto','拍人和合影',l+126,b,108,()=>startPortrait('team'),false,38);
    if(size(0)&&!locked)pill('gather','集合队友',l+244,b,97,()=>{lineup(chosen,true);openPanel('')},false,38);
    pill('done',chosen.length?'完成组队':'单人拍摄',r-119,b,119,back,true,38);
  }else if(panel==='portrait'){
    const {kind,index,car,all,im,count,failed}=portrait;
    const pw=u*.65,ph=h-81,a=l+pw+12,cw=r-a;
    box(l,t,pw,ph,'#0c1916',11,rim);
    if(im){
      const fit=Math.min(pw/im.width,ph/im.height);
      g.drawImage(im,l+(pw-im.width*fit)/2,t+(ph-im.height*fit)/2,im.width*fit,im.height*fit);
    }else label(failed?'暂时无法拍摄':'正在构图…',l+pw/2,t+ph/2,14,light,'center');
    meta(kind==='view'?'镜头前有 '+count+' 位同伴':kind==='solo'?all[index].name:'共 '+count+' 人');
    const kinds=['bike','trike','jeep'];
    const options=[['view','现场抓拍'],['lineup','排队合影'],['action','举镜合影'],['solo','单人照']];
    if(site===4||site===5)options.push(['vehicle',FieldDrive.atPeak()?'山顶合影':'车旁合影']);
    options.forEach(([v,title],i)=>pill('pose'+i,title,a+i%2*cw/2,t+Math.floor(i/2)*44,cw/2-5,()=>makePortrait(v,index,car),kind===v,37));
    if(kind==='solo')pill('person',all[index].name+'   ›',a,t+135,cw,()=>makePortrait(kind,(index+1)%all.length,car));
    if(kind==='vehicle')pill('carType',FieldDrive.kinds[car].name+'  ›',a,t+135,cw,()=>makePortrait(kind,index,kinds[(kinds.indexOf(car)+1)%3]));
    pill('savePortrait','保存原图',a,b,cw,()=>{
      if(!portrait.im)return;
      try{
        const saved=album.record({key:'',name:'摄影师 · '+options.find(o=>o[0]===kind)[1],site,body:kit.body.model,lens:kit.optic.name,mm:Math.round(tele),time:Date.now()},portrait.file);
        if(!saved)return toast('保存失败，请检查存储空间');
        openPanel('album');toast('已存入本机相册，可打开照片保存到手机');
      }catch{toast('保存失败，请检查存储空间')}
    },!!im,38);
  }else if(panel==='liveMap'){
    meta('大蜀山   ·   点名字转向对方');
    const mapSize=h-69,mx=l+mapSize/2,mz=t+mapSize/2;
    const px=v=>mx+(v+26)*mapSize/144,pz=v=>mz+v*mapSize/144;
    box(l,t,mapSize,mapSize,'#274b39',13,rim);
    g.beginPath();
    for(const [i,[a,z]] of Shushan.route.entries())i?g.lineTo(px(a),pz(z)):g.moveTo(px(a),pz(z));
    g.lineWidth=3;g.strokeStyle='#9c9d73';g.stroke();
    for(const a of stations()){ring(px(a.x),pz(a.z),3,gold);label(a.name,px(a.x)-5,pz(a.z)-10,10,paper,'center')}
    ring(px(cam.x),pz(cam.z),5,paper,ink);
    LiveRoom.peers.forEach((p,i)=>{
      const color=p.team?'#ff987d':'#78d5ff',cy=t+5+i*45;
      ring(px(p.x),pz(p.z),5,color,ink);label(i+1,px(p.x),pz(p.z),8,ink,'center',true);
      const d=Math.round(Math.hypot(cam.x-p.x,cam.z-p.z));
      pill('locate'+p.id,(i+1)+'    '+p.name+'   ·   '+d+' 米',l+mapSize+15,cy,u-mapSize-15,()=>facePeer(p.id),false,37);
      ring(l+mapSize+36,cy+18,5,color);
    });
    if(!LiveRoom.peers.length)label('等待其他玩家加入',r-125,t+90,14,light,'center');
  }else if(panel==='join'){
    meta('联机体验赛 · 大蜀山夏日 · 6 人，每队 3 人');
    label('房间昵称',l,t+21,14,paper,'left',true);
    pill('nickname',liveName+'   ›',l+119,t,222,()=>wx.showModal({title:'房间昵称',editable:true,placeholderText:liveName,
      success:v=>{if(v.confirm&&v.content?.trim()){liveName=Array.from(v.content.trim()).slice(0,10).join('');dirty=true}}}),false,40);
    label('选择队伍',l,t+79,14,paper,'left',true);
    ['自动分队','蓝队','红队'].forEach((title,i)=>pill('side'+i,title,l+119+i*105,t+60,97,()=>{liveSide=i-1},liveSide===i-1,38));
    note('加入后共享昵称、造型、游戏内位置和拍摄记录，照片保存在本机。',t+130);
    note('统一进入大蜀山夏季日间。红蓝两队各到一人，房主即可开赛。',t+162,gold);
    skinButton(l,b,'join');
    pill('connect','加入房间',r-130,b,130,enterRoom,true,38);
  }else if(panel==='live'){
    const me=LiveRoom.self;
    meta(!me?'正在连接…':'大蜀山 · '+LiveRoom.players.length+' / 6 人');
    if(me){
      for(const side of [0,1]){
        const lx=l+side*(u/2+3);
        label(side?'红队':'蓝队',lx,t+8,14,side?'#ff987d':'#78d5ff','left',true);
        const team=LiveRoom.players.filter(p=>p.team===side);
        for(let j=0;j<3;j++){
          const p=team[j],py=t+25+j*42;
          box(lx,py,u/2-6,36,tint,11,p?.id===me.id?gold:rim);
          if(!p){label('等待加入',lx+13,py+18,12,light);continue}
          if(p.id!==me.id)zone('face'+p.id,lx,py,u/2-6,36,()=>facePeer(p.id));
          ring(lx+16,py+18,6,Wardrobe.skins.find(s=>s.id===p.skin)?.color||paper);
          label(p.name+(p.id===me.id?'（我）':'')+(p.id===LiveRoom.leader?' · 房主':''),lx+30,py+18,12,paper,'left',true,u/2-97);
          label((p.kinds||0)+' 种',lx+u/2-20,py+18,12,gold,'right');
        }
      }
      note(scoreLabel()||(me.id===LiveRoom.leader?'你是房主。两队各到一人即可开赛。点名字转向队友。':'点名字转向对方。小地图可查看全员位置。'),t+176);
      skinButton(l+94,b,'live');
      pill('peerPhoto','合影',l+216,b,72,()=>startPortrait('live'),false,38);
      pill('score','体验赛',r-193,b,83,()=>openPanel('score'),false,38);
      pill('resume','继续游戏',r-104,b,104,back,true,38);
    }
    pill('leave',me?'离开房间':'取消连接',l,b,88,()=>{LiveRoom.leave();openPanel('')},false,38);
  }else if(panel==='score'){
    const me=LiveRoom.self,race=me?LiveRoom.race:BirdRace.race,playing=race?.phase==='running';
    meta(scoreLabel()||'同队去重，鸟种多的一方获胜');
    for(const side of [0,1]){
      const list=race?.teams?.[side]||[],lx=l+side*(u/2+3);
      label((side?'红队':'蓝队')+'  '+list.length+' 种',lx,t+8,15,side?'#ff987d':'#78d5ff','left',true);
      list.slice(page*4,page*4+4).forEach(({id,name},j)=>{
        label(birds[id]?.name||String(id),lx,t+41+j*26,13,paper);
        label(name,lx+u/2-23,t+41+j*26,12,light,'right',false,104);
      });
    }
    if(me&&playing)pill('intelOpen','队内鸟讯 · '+reports().length,l,t+151,148,()=>openPanel('intel'));
    const pages=Math.ceil(Math.max(0,...(race?.teams||[]).map(a=>a?.length||0))/4);
    if(pages>1)pill('nextScore','下一页  '+(page+1)+'/'+pages,r-121,t+151,121,()=>{page=(page+1)%pages});
    if(!playing&&(!me||LiveRoom.leader===me.id)){
      pill('duration',minutes+' 分钟   ›',l,b,94,nextDuration,false,38);
      pill('startRace',race?'再来一局':'开始鸟赛',l+104,b,111,()=>{
        if(me)LiveRoom.start(minutes*60);else BirdRace.start(minutes*60);
        openPanel('');
      },true,38);
    }
    pill('roster',me?'真人房':'AI 组队',r-207,b,91,()=>openPanel(me?'live':'team'),false,38);
    pill('resume','继续游戏',r-105,b,105,back,true,38);
  }
  return true;
}
function facePeer(id){
  const peer=LiveRoom.players.find(a=>a.id===id);
  if(!peer)return;
  cam.yaw=Math.atan2(peer.x-cam.x,cam.z-peer.z);cam.pitch=-.025;
  World.project();openPanel('');resetMotion();
  toast('面向 '+peer.name+' · '+Math.round(Math.hypot(peer.x-cam.x,peer.z-cam.z))+' 米');
}
const nameChecks=new Map();
function drawNames(){
  if(getSettings().people==='off')return;
  const used=zones.slice(),f=World.scale()/scale,c=Math.cos(cam.yaw),s=Math.sin(cam.yaw),cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch);
  for(const p of LiveRoom.peers){
    if(p.seat)continue;
    const dx=p.x-cam.x,dz=p.z-cam.z,base=ground(p.x,p.z),dy=base+1.83-.56*(p.stance||0)-cam.y-cam.bob;
    const forward=dx*s-dz*c,depth=forward*cp+dy*sp;
    if(depth<.95)continue;
    const x=W*.5+f*(dx*c+dz*s-cam.sway)/depth,y=H*.5-f*(dy*cp-forward*sp)/depth-23;
    if(x<5||x>W-5||y<H*.18||y>H*.77)continue;
    let prev=nameChecks.get(p.id);
    if(!prev||prev.at>clock||clock-prev.at>.4+(p.id%5)*.017){
      prev={at:clock,clear:World.peerSight(cam,{x:p.x,y:base+1.66-.56*(p.stance||0),z:p.z})};nameChecks.set(p.id,prev);
    }
    if(!prev.clear)continue;
    const w=Math.min(148,55+10*p.name.length),a={x:clamp(x-w/2,L,R-w),y,w,h:19};
    const overlap=b=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
    for(let i=0;i<2&&used.some(overlap);i++)a.y-=21;
    if(a.y<H*.18||used.some(overlap))continue;
    used.push(a);
    box(a.x,a.y,w,19,tint,10,rim);ring(a.x+10,a.y+9.5,3.4,p.team?'#ff987d':'#78d5ff');
    label(p.name+'  '+Math.max(1,Math.round(Math.hypot(dx,dz)))+' m',a.x+18,a.y+10,10,paper,'left',true,w-22);
  }
}
let thumbPage=null;
function clearThumbs(){thumbPage=null}
function albumGrid(items,l,t,w,h){
  const count=8,pages=Math.ceil(items.length/count),slice=items.slice(page*count,page*count+count);
  if(thumbPage?.page!==page){
    const batch=thumbPage={page,pics:[]};
    // Decode a single full-size photo at a time. Only small previews stay resident.
    (async()=>{
      for(const [i,p] of slice.entries()){
        if(thumbPage!==batch)return;
        if(!album.hasFile(p.id))continue;
        const file=album.file(p.id);
        try{
          const im=await assets.image(file);
          if(thumbPage!==batch)return;
          const pic=makeCanvas(256,138),ctx=pic.getContext('2d');
          const f=Math.max(pic.width/im.width,pic.height/im.height);
          ctx.drawImage(im,(pic.width-im.width*f)/2,(pic.height-im.height*f)/2,im.width*f,im.height*f);
          batch.pics[i]=pic;dirty=true;
        }catch{}finally{assets.release(file)}
      }
    })();
  }
  slice.forEach((p,i)=>{
    const x=l+i%4*w/4,y=t+Math.floor(i/4)*h/2,a=w/4-6,b=h/2-6;
    box(x,y,a,b,tint,9,rim);
    if(thumbPage.pics[i])g.drawImage(thumbPage.pics[i],x+4,y+4,a-8,b-29);
    label(p.name,x+7,y+b-13,11,paper,'left',true,a-60);
    label(p.score!=null?p.score+' 分':p.mm+' mm',x+a-6,y+b-13,10,gold,'right',false,49);
    zone('item'+i,x,y,a,b,()=>showPhoto(p));
  });
  if(pages>1){
    pill('back','上一页',l,t+h+8,91,()=>{page=(page+pages-1)%pages});
    label((page+1)+' / '+pages,W/2,t+h+24,12,light,'center');
    pill('forward','下一页',l+w-91,t+h+8,91,()=>{page=(page+1)%pages});
  }
}
