// Logical dimensions track the phone CSS, reserving the host capsule.
let symbols,eyecup;
assets.image('symbols.png').then(im=>{symbols=im;dirty=true}).catch(idle);
assets.image('eyecup.png').then(im=>{eyecup=im;dirty=true}).catch(idle);
function glyph(name,x,y,size=18,row=0){
  const i=config.glyphs.indexOf(name);
  if(symbols&&i>=0)g.drawImage(symbols,i*48,row*48,48,48,x-size/2,y-size/2,size,size);
}
function chip(id,name,text,x,y,w,fn,on=false,h=40){
  box(x,y,w,h,on?gold:tint,h/2,on?paper:rim);
  glyph(name,x+20,y+h/2,18,on?2:1);
  label(text,x+w/2+11,y+h/2,12,on?ink:paper,'center',true,w-35);zone(id,x,y,w,h,fn);
}
function roundKey(id,text,x,y,fn,active=false){
  ring(x,y,21,active?gold:tint,rim);
  const c=active?ink:paper;
  if(id==='lower')glyph('down',x,y-7,17);
  else{
    g.save();g.translate(x,y-5);g.strokeStyle=c;g.lineWidth=1.5;
    ring(0,-6,1.9,c);g.beginPath();g.moveTo(-7,-4);g.lineTo(0,-1);g.lineTo(7,id==='jump'?-8:3);
    g.moveTo(0,-1);g.lineTo(-2,3);g.lineTo(4,7);g.moveTo(-2,3);g.lineTo(-7,6);g.stroke();g.restore();
  }
  label(text,x,y+9,10,c,'center',true);
  zone(id,x-21,y-21,42,42,fn);
}
function finder(){
  if(CameraKit.mode==='dot')return dotFinder();
  const style=styles[kit.body.family]||styles.nikon;
  const w=W*.6,h=H*.6,x=W*.2,y=H*.2;
  if(eyecup)g.drawImage(eyecup,0,0,W,H);
  else box(x-6,y-6,w+12,h+12,null,26,'#152024');
  label(kit.body.mark+' '+kit.body.model,L+2,A+7,12,paper,'left',true,W*.17);
  box(L+2,A+15,24,2,'#e44d39',0);
  label(lock!=null?Pursuit.flying?'●  飞行合焦':'●  鸟眼合焦':acquire!=null?'◌  对焦中':Pursuit.lost?'脱焦 · 找回鸟眼':'●  景物合焦',L+2,A+49,11,'#b2ffb8','left',true);
  if(expires<=Date.now()&&!receipt){
    label(lock!=null?birds[group.find(b=>b.key===lock)?.id]?.name||'':acquire!=null?'稳住镜头':'随时可拍风景',L+2,A+82,11,gold,'left',true,W*.14);
    label(lock!=null?'按快门记录':'锁定鸟眼记种',L+2,A+99,11,gold,'left',true);
  }
  const ty=y+h*.095;
  box(x+w*.13,ty-8,16,16,paper,1);label('M',x+w*.13+8,ty,11,ink,'center',true);
  box(x+w*.13+20,ty-7,44,14,tint,3,paper);
  label(style[0],x+w*.13+42,ty,10,paper,'center',true);
  glyph('focus',x+w*.13+77,ty,14);glyph('wing',x+w*.13+96,ty,14);
  label('AWB   '+style[2],x+w*.72,ty,10,paper,'center',true);
  glyph('image',x+w*.79,ty,14);
  const battery=x+w*.82;
  box(battery,ty-5,21,10,null,2,paper);
  for(let i=0;i<CameraPower.bars;i++)box(battery+2+i*4.5,ty-3,3,6,paper,0);
  for(const a of [-1,1])for(const b of [-1,1]){
    const u=W/2+a*w*.34,v=H/2+b*h*.26;
    g.beginPath();g.moveTo(u-a*11,v);g.lineTo(u,v);g.lineTo(u,v-b*11);
    g.lineWidth=1;g.strokeStyle='#ffffffa0';g.stroke();
  }
  const base=y+h*.90;
  label(flightSubject()?'1/80':habitats[site][3],W/2-78,base,12,paper,'center',true);
  for(const [key,title,u,action] of [['iris','F'+CameraKit.aperture(tele),W/2-40,cycleAperture],
    ['third',cam.focusThird<0?'左侧':cam.focusThird>0?'右侧':'中央',W/2+10,()=>{cam.focusThird=cam.focusThird===-1?1:cam.focusThird===1?0:-1}]]){
    box(u,base-14,42,28,'rgba(7,10,12,.71)',6);
    label(title,u+21,base,11,gold,'center',true);zone(key,u,base-16,42,32,action);
  }
  label('ISO '+iso(),W/2+85,base,11,paper,'center',true);
}
function zoomBar(y,micro){
  const x=R-137;
  const fraction=micro?(view.ratio-.07)/1.93:(tele-kit.optic.near)/Math.max(1,kit.optic.far-kit.optic.near);
  const title=micro?prime+' mm   '+view.ratio.toFixed(2)+'×':Math.round(tele)+' mm';
  label(title,x+68,y-12,15,gold,'center',true);
  if(!micro&&kit.optic.mm)return;
  box(x,y,137,41,tint,21,rim);
  for(let i=0;i<=16;i++)box(x+44+i*3,y+19-(i%4?5:9),1,i%4?10:18,light,0);
  box(x+43+48*fraction,y+5,3,29,gold,1);
  for(const [key,symbol,offset,k] of [['minus','minus',0,.8],['plus','plus',96,1.25]]){
    label(symbol==='minus'?'−':'＋',x+offset+20,y+20,20,paper,'center');
    zone(key,x+offset,y,41,41,()=>zoom(k));
  }
}
function openGear(){if(Endurance.locked)return toast('战术赛期间器材已锁定');bodyChoice=mode==='macro'||FieldInsects.searching?macroBody:kit.body;openPanel('kit')}
function loadoutInset(){
  const railY=Math.max(Math.max(4,A-5)+44,viewport.capsule/scale+6)+48;
  return railY+53>B-191?151:54;
}
function cardMeter(x,y){
  const {second,card}=CameraPower.summary();
  const pct=Math.ceil(CameraPower.left*100/CameraPower.capacity);
  const color=pct<=10?'#ff997d':pct<=25?gold:'#baf2cd';
  box(x,y,91,39,'rgba(9,29,24,.84)',11,rim);
  box(x+9,y+7,16,9,null,2,color);
  box(x+26,y+10,2,4,color,1);
  if(pct)box(x+11,y+9,Math.max(1,12*pct/100),5,color,1);
  label((second?'2':'1')+'/2',x+33,y+12,11,paper,'left',true);
  label(pct+'%',x+83,y+12,11,color,'right',true);
  g.beginPath();g.moveTo(x+12,y+23);g.lineTo(x+20,y+23);g.lineTo(x+23,y+26);
  g.lineTo(x+23,y+33);g.lineTo(x+12,y+33);g.closePath();g.lineWidth=1;g.strokeStyle=light;g.stroke();
  for(let i=0;i<3;i++)box(x+14+2*i,y+24,1,3,light,0);
  label('余 '+card+' 张',x+33,y+28,11,paper,'left',true,51);
}
function drawCallCue(){
  const cue=CallTrail.cue(group);
  if(!cue)return;
  const r=Math.max(58,Math.min(W,H)*.26);
  const x=W/2+Math.cos(cue.theta)*r,y=H/2+Math.sin(cue.theta)*r;
  g.save();g.globalAlpha=cue.opacity*Math.min(1,cue.remain/1200);
  g.save();g.translate(x,y);g.rotate(cue.theta+Math.PI/2);
  g.beginPath();g.moveTo(0,-7);g.lineTo(5.5,4);g.lineTo(0,1.7);g.lineTo(-5.5,4);g.closePath();
  g.fillStyle=gold;g.fill();g.restore();
  const text=sectors[(Math.round(cue.az*4/Math.PI)+8)%8]+' · '+Math.round(cue.range)+' 米';
  g.font='11px sans-serif';g.textAlign='center';g.textBaseline='middle';
  const tw=g.measureText(text).width;
  box(x-tw/2-7,y+5,tw+14,20,'rgba(7,24,18,.4)',8,'rgba(255,230,160,.2)');
  label(text,x,y+15,11,'#ffe5a5','center');
  g.restore();
}
function fieldDraw(){
  const micro=mode==='macro',search=FieldInsects.searching,macroKit=micro||search,aiming=hold||micro;
  const x=L+3,y=Math.max(4,A-5),row=Math.max(y+44,viewport.capsule/scale+6);
  const cx=R-84,cy=B-94;
  if(cam.binocular){binocular();return}
  if(!micro&&!search&&!panel&&!cam.ride&&!FieldMap.visible)drawCallCue();
  if(cam.ride){
    joy={x:L+92,y:B-77,r:51};
    ring(joy.x,joy.y,51,tint,rim);ring(joy.x+stick.x*32,joy.y+stick.y*32,21,paper);
    zone('stick',joy.x-51,joy.y-51,102,102,idle);
    FieldMap.radar(x+28,row+38);
    pill('leaveRide','下车',x,y,68,FieldDrive.walk,false,39);
    pill('carPhoto','合影',x+78,y,68,()=>startPortrait('','vehicle'));
    if(cam.ride.seat){label('搭乘中',W/2,B-26,15,paper,'center');return}
    pill('summit',FieldDrive.route,R-142,cy-85,117,FieldDrive.toPeak,false,40);
    button('brake','停车',R-134,cy-24,100,FieldDrive.brake,true,55);
    label(FieldDrive.speed+' km/h',W/2,B-26,17,paper,'center',true);
    return;
  }
  if(raised>0&&!micro){
    const z=zones.length;
    g.save();g.globalAlpha=Handheld.phase(raised,CameraKit.mode==='dot').seat;
    if(g.globalAlpha>0)finder();
    if(travel)zones.length=z;
    g.restore();
  }
  if(!aiming){
    const topRight=Math.min(R,viewport.menuLeft/scale-6);
    glyph('pin',x+10,y+20,19,1);
    label(habitats[site][0],x+25,y+20,16,paper,'left',true,93);
    glyph('down',x+104,y+20,15);
    zone('home',x,y,118,39,home);
    const deg=(Math.round(cam.yaw*180/Math.PI)%360+360)%360;
    const dir=['北','东北','东','东南','南','西南','西','西北'][Math.round(deg/45)%8];
    const end=topRight-213;
    if(end>x+200)label(dir+'    '+String(deg).padStart(3,'0')+'°   '+Math.round(cam.y-1.62-Trail.floor(cam.x,cam.z,site))+' m',Math.min(W/2,end-44),y+20,11,paper,'center',true,84);
    chip('guide','book',total('b')+'  /  '+birds.length,topRight-207,y,99,()=>guideOpen(),false,38);
    for(const [i,id,name,fn] of [[0,'audio',ambient?'audio':'silent',toggleAmbience],
      [1,'help','help',()=>{helpBack='';openPanel('help')}],[2,'more','settings',()=>openPanel('more')]]){
      const u=topRight-108+i*36;
      glyph(name,u+18,y+19,20);zone(id,u,y,36,38,fn);
    }
    chip('album','image','相册  '+album.state.photos.length,R-86,row,86,()=>openPanel('album'));
    chip('kit','camera','器材',R-160,row,68,openGear);
    chip('gyro','gyro',connecting?'连接中':gyro?'陀螺仪 开':'陀螺仪 关',R-261,row,95,toggleGyro,gyro);
    if(search){
      pill('prime',prime+' mm 微距',x,row,118,openGear,true,40);
      const cue=FieldInsects.cue;
      if(cue){const u=cue.x/scale,v=cue.y/scale;ring(u,v,16,null,'rgba(255,232,151,.82)');
        label(cue.close?'点按特写':cue.d.toFixed(1)+' 米',u,v-28,13,gold,'center',true)}
    }else{
      box(x,row,130,40,tint,20,rim);ring(x+18,row+20,14,'#3e5046',rim);
      const im=World.portraitImage(target);
      if(im?.width)g.drawImage(im,x+5,row+7,26,26);
      label(birds[target].name,x+38,row+20,12,paper,'left',true,74);glyph('next',x+115,row+20,15);
      zone('track',x,row,130,40,()=>openPanel('targets'));
      if(songHint&&x+265<R-270){
        const id=songHint.id;
        chip('lockSong','waves',birds[id].name+' · 追踪',x+136,row+2,129,()=>{
          songHint=null;const msg=CallTrail.fromSong(id,group);if(msg)toast(msg,1500);
        },false,36);
      }
      const px=x+(site>=2?65:0);
      const status=scoreLabel();
      if(status)pill('score',status,px,row+47,148,()=>openPanel('score'),false,30);
      const teamX=px+(status?153:0);
      if(site!==6)pill('peers',LiveRoom.self?(LiveRoom.self.team?'红队':'蓝队')+' · '+LiveRoom.players.length+'/6':LiveRoom.active?'连接中':ai.length?'队伍 · '+(1+ai.length)+' 人':'AI 队友',
        teamX,row+47,85,()=>openPanel(LiveRoom.active?'live':'team'),false,30);
      if(site===6){
        pill('boat',Ferry.action,px,row+47,77,Ferry.toggle);
        if(Ferry.aboard)pill('look','看船头',px+161,row+47,66,Ferry.look);
      }
      if(FieldDrive.available())pill('motor',FieldDrive.nearbyBike()?'骑车':'载具',teamX+90,row+47,60,()=>FieldDrive.nearbyBike()?FieldDrive.select('bike'):openPanel('motor'),false,30);
      chip('listen','waves',CallTrail.label,teamX+(FieldDrive.available()?155:90),row+47,65,listen,false,30);
    }
    if(liveRace()&&!search&&!FieldMap.visible){
      pill('scopeOpen','双筒',x+154,row+84,64,openScope);
      const count=reports().length;
      pill('intelOpen','鸟讯'+(count?' '+count:''),x+223,row+84,73,()=>openPanel('intel'));
    }
    if(site>=2)FieldMap.radar(x+28,row+73);
    if(LiveRoom.self&&!panel&&!raised&&!search&&!FieldMap.visible)drawNames();
  }else{
    zoomBar(Math.max(y+59,viewport.capsule/scale+23),micro);
    if(!micro)roundKey('lower','收镜',cx-85,cy-37,()=>setAim(false));
    else{
      pill('backField','放下',x,B-55,80,()=>{toggleMacro();FieldInsects.search(true)});
      pill('fly',spot.start==null?'起飞':spot.phase,x+86,B-55,76,()=>{spot.start=clock});
      chip('kit','camera','器材',x,y,73,openGear);
      chip('more','settings','设置',x+78,y,73,()=>openPanel('more'));
    }
  }
  if(!micro&&(!Ferry.aboard||site!==6)){
    joy={x:L+92,y:B-77,r:51};
    ring(joy.x,joy.y,51,'rgba(12,33,27,.33)','rgba(255,255,240,.6)',1);
    ring(joy.x,joy.y,48,null,'rgba(255,255,240,.19)',5);
    for(let i=0;i<4;i++){
      g.save();g.translate(joy.x,joy.y);g.rotate(Math.PI*i/2);glyph('down',0,39,15);g.restore();
    }
    ring(joy.x+stick.x*32,joy.y+stick.y*32,21,'rgba(255,253,240,.72)',paper);
    zone('stick',joy.x-51,joy.y-51,102,102,idle);
    roundKey('jump','跳跃',joy.x,joy.y-74,jumpUp);
    roundKey('crouch',cam.crouched?'起身':'下蹲',L+21,B-26,()=>{cam.crouched=!cam.crouched},cam.crouched);
  }
  // Keep the entire hit area on the outer rail, away from a rising thumb.
  const railY=aiming?Math.max(y+59,viewport.capsule/scale+23)+49:row+48;
  box(R-46,railY,46,50,tint,15,rim);
  glyph('swap',R-23,railY+15,18,1);
  label('装备',R-23,railY+36,11,paper,'center',true);
  zone('loadout',R-46,railY,46,50,()=>openPanel('loadout'));
  const compact=railY+53>cy-97;
  cardMeter(R-(compact?144:91),cy-97);
  if(!micro&&search&&hold)roundKey('more','设置',cx-58,cy+72,()=>openPanel('more'));
  if(!micro&&!search){
    pill('auto',autoBurst?'自动 · '+CameraPower.left:'自动拍摄',cx-20,cy+59,81,toggleAutoBurst,!!autoBurst,34);
    if(hold){
      ring(cx-48,cy+75,18,tint,rim);glyph('settings',cx-48,cy+75,20);zone('more',cx-67,cy+56,38,38,()=>openPanel('more'));
    }
  }
  ring(cx,cy,50,'rgba(34,34,20,.45)',aiming?paper:gold,2.5);ring(cx,cy,44,aiming?paper:gold);
  const pan=autoBurst&&hold,t=pan&&[...touches.values()].find(t=>t.pan);
  const u=cx+(t?t.vx*18:0),v=cy+(t?t.vy*18:0);
  glyph(pan?'drag':'camera',u,v-10,30,2);
  label(pan?'移镜':aiming?(burst.burst?.n>1?'连拍 '+burst.burst.n:flightSubject()?'连拍':'拍摄'):'举镜',u,v+17,13,ink,'center',true);
  if(Endurance.locked)label('体力 '+Math.ceil(Endurance.energy??100)+'%',W/2,B-21,12,gold,'center',true);
  if(LiveRoom.race?.phase==='running'&&lock!=null){
    const b=group.find(o=>o.key===lock);
    if(b)pill('report','报鸟',L+4,A+90,65,()=>LiveRoom.report(b));
  }
  if(!CameraPower.left){
    pill('battery',CameraPower.changing?'更换中…':CameraPower.summary().second?'电池耗尽 · 返回首页':'换电池',W/2-68,B-42,136,CameraPower.summary().second?home:CameraPower.change,true,38);
  }
  zone('shutter',cx-52,cy-52,104,104,()=>{if(!aiming){if(search)closeUp();else setAim(true)}});
  if(hold&&Pursuit.flying){
    const v=Pursuit.frame(),r=v.size/scale;
    box(v.x/scale-r/2,v.y/scale-r*.39,r,r*.78,null,6,'#ffdf8999');
  }
  if(hold&&acquire!=null&&lock==null){
    const [x,y]=World.sight();box(x/scale-21,y/scale+20,42*progress,3,gold,1);
  }
  if(focus){
    const fx=focus[0]/scale,fy=focus[1]/scale;
    box(fx-14,fy-14,28,28,null,4,'#83ffa8');
  }else if(aiming){
    const [ax,ay]=World.sight(),u=micro?W/2:ax/scale,v=micro?H/2:ay/scale;
    box(u-19,v-15,38,30,null,1,'#b9f1ff');label('+',u,v,18,'#b9f1ff','center');
  }else ring(W/2,H/2,2.5,paper);
}
function gearDraw(){
  const w=Math.min(364,R-L-12),x=R-41-w,y=B-77-99-126;
  const micro=mode==='macro'||FieldInsects.searching;
  box(x,y,w,126,'rgba(9,31,26,.96)',15,rim);
  const long=teleKit?.kit||kit;
  label('A 长焦    '+long.body.mark+' '+long.body.model+'   '+long.optic.name,x+14,y+19,12,paper,'left',true,w-28);
  label('B 微距    '+macroBody.mark+' '+macroBody.model+'   '+prime+' mm F2.8 微距',x+14,y+42,12,paper,'left',true,w-28);
  const pack=CameraPower.summary();
  label('电池 ×2    ① '+pack.first+'     ② '+pack.spare+'     存储卡余 '+pack.card+' 张     可拍 '+pack.total+' 张',x+14,y+62,11,gold,'left',true,w-28);
  const choices=[['long','camera','长焦套装',!micro&&!cam.thermal],['macro','butterfly','微距套装',micro],['heat','waves','热成像',cam.thermal]];
  const width=(w-24)/3;
  for(const [i,[id,icon,text,on]] of choices.entries()){
    chip(id,icon,text,x+8+i*(width+4),y+77,width,()=>{
      openPanel('');
      if(Endurance.locked&&id!=='long')return toast('战术赛期间器材已锁定');
      if(id==='heat'&&!isGL2)return toast('此设备暂不支持热成像');
      if(id==='macro'&&(cam.aboard||LiveRoom.active))return toast('上岸或退出房间后再使用微距');
      const change=()=>{
        if(micro!==(id==='macro'))toggleMacro();
        if(id==='heat'&&hold)setAim(false);
        cam.thermal=id==='heat';
      };
      if(micro!==(id==='macro')&&mode==='field'&&!hold)startSwap(change);else change();
    },on,42);
  }
}
