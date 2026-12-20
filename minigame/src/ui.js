// A single transparent 2D layer over the shared 3D renderer, never baked into a photo.
const hud=makeCanvas(),g=hud.getContext('2d');
const plane=new THREE.Scene(),ortho=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
const texture=new THREE.CanvasTexture(hud);
texture.colorSpace=THREE.SRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;
plane.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.MeshBasicMaterial({
  map:texture,transparent:true,depthWrite:false,depthTest:false,toneMapped:false
})));
const gold='#ffdf89',ink='#102e25',paper='#fffdf2',light='#c8d9cb',glass='rgba(8,31,27,.82)';
const covers=places.data.map(row=>row[3]);
const artwork=[],zones=[];
let W,H,L,R,A,B,scale,density,joy,guideType='b',bodyChoice=null,entry=null,guidePage=0;
function layout(){
  const {w,h,left,right,top,bottom}=viewport;
  scale=Math.min(w/710,h/368);
  W=w/scale;H=h/scale;L=left/scale;R=right/scale;A=top/scale;B=bottom/scale;
  density=Math.min(scale*devicePixelRatio,1.9,1700/W);
  // WebGL2 allocates immutable storage. Release the old GPU texture before
  // resizing the canvas, otherwise a smaller upload leaves the old edges.
  const pw=Math.round(W*density),ph=Math.round(H*density);
  if(hud.width!==pw||hud.height!==ph){
    texture.dispose();hud.width=pw;hud.height=ph;texture.needsUpdate=true;
  }
  releasePaused();resetFps();World.resize();
  if(view)view.aspect=w/h;
  dirty=true;
}
function box(x,y,w,h,bg,r=12,line){
  r=Math.min(w/2,h/2,r);
  g.beginPath();g.moveTo(x+r,y);
  g.lineTo(x+w-r,y);g.quadraticCurveTo(x+w,y,x+w,y+r);
  g.lineTo(x+w,y+h-r);g.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  g.lineTo(x+r,y+h);g.quadraticCurveTo(x,y+h,x,y+h-r);
  g.lineTo(x,y+r);g.quadraticCurveTo(x,y,x+r,y);
  if(bg){g.fillStyle=bg;g.fill()}
  if(line){g.lineWidth=1.2;g.strokeStyle=line;g.stroke()}
}
function label(value,x,y,size=14,color=paper,align='left',bold=false,max=W){
  g.font=(bold?'bold ':'')+size+'px sans-serif';g.textAlign=align;g.textBaseline='middle';g.fillStyle=color;
  const text=String(value),width=g.measureText(text).width;
  if(width<=max)g.fillText(text,x,y);
  else{g.save();g.translate(x,y);g.scale(max/width,1);g.fillText(text,0,0);g.restore()}
}
function zone(id,x,y,w,h,fn){zones.push({id,x,y,w,h,fn})}
function button(id,title,x,y,w,fn,active=false,h=35){
  box(x,y,w,h,active?gold:glass,h/2,active?'#ffefbc':'rgba(225,236,211,.32)');
  label(title,x+w/2,y+h/2,14,active?ink:paper,'center',true,w-13);zone(id,x,y,w,h,fn);
}
function ring(x,y,r,bg,line,width=1.5){
  g.beginPath();g.arc(x,y,r,0,Math.PI*2);
  if(bg){g.fillStyle=bg;g.fill()}
  if(line){g.strokeStyle=line;g.lineWidth=width;g.stroke()}
}
function cover(im,x,y,w,h){
  if(!im?.width)return;
  const m=Math.max(w/im.width,h/im.height),a=w/m,b=h/m;
  g.drawImage(im,(im.width-a)/2,(im.height-b)/2,a,b,x,y,w,h);
}
function total(prefix){return Object.keys(album.state.guide).filter(k=>k.startsWith(prefix)).length}
function quality(){
  SceneQuality.set(SceneQuality.level==='low'?'high':'low');
  save({quality:SceneQuality.level});resetFps();releasePaused();World.resize();dirty=true;
}
// Decode once after release, keeping only a scaled preview during play.
let receipt=null,fromFinder=false;
function recentShot(){
  const item=album.state.photos[0];
  receipt={item,until:Date.now()+4200};
  expires=0;dirty=true;
}
function drawRecent(now){
  const r=receipt;
  if(!r)return;
  if(now>=r.until){receipt=null;return}
  if(!ready||panel||(!hold&&mode!=='macro')||expires>now||shutterTouch!==null||LiveRoom.active)return;
  if(!r.loading){
    r.loading=true;
    const file=album.file(r.item.id);
    assets.image(file).then(im=>{
      if(receipt!==r)return;
      const pic=makeCanvas(212,104),ctx=pic.getContext('2d');
      const f=Math.min(pic.width/im.width,pic.height/im.height);
      ctx.drawImage(im,(pic.width-im.width*f)/2,(pic.height-im.height*f)/2,im.width*f,im.height*f);
      r.image=pic;dirty=true;
    }).catch(()=>{r.failed=true;dirty=true}).finally(()=>assets.release(file));
  }
  const x=L+2,y=A+72,w=Math.min(112,W*.146),h=Math.round(w*.49);
  box(x,y,w,h+21,glass,7,rim);
  if(r.image)g.drawImage(r.image,x+3,y+3,w-6,h-3);
  else label(r.failed?'点按重试':'已拍摄',x+w/2,y+h/2,11,paper,'center');
  label(r.item.score!=null?r.item.score+' 分 · 查看':'查看照片',x+w/2,y+h+10,11,gold,'center',true);
  zone('recent',x,y,w,h+21,()=>showPhoto(r.item,true));
}
function showPhoto(item,quick=false){
  fromFinder=quick;receipt=null;
  openPanel('photo');photo=item;
  if(album.hasFile(item.id))assets.image(album.file(item.id)).then(im=>{if(photo===item){preview=im;dirty=true}}).catch(()=>toast('未找到这张照片'));
}
function menuDraw(){
  g.fillStyle='rgba(3,19,14,.64)';g.fillRect(0,0,W,H);
  zones.length=0;
  const w=Math.min(620,R-L-16),h=Math.min(390,B-A-8),x=(W-w)/2,y=(H-h)/2;
  box(x,y,w,h,'rgba(15,43,36,.98)',21,'rgba(195,220,176,.42)');
  const titles={targets:'拍摄目标',motor:'大蜀山 · 选择载具',team:'同行队伍 · AI 队友',stations:habitats[site][0]+' · 选择站点',entry:'物种档案',kit:'更换器材',bodies:'选择机身',more:'野外设置',guide:'自然图鉴',album:cloudSave.current()?'相册':'本机相册',cloudSave:'云存档',photo:'照片',help:'野外手册'};
  label(titles[panel],x+22,y+29,19,gold,'left',true);
  button('close','返回',x+w-90,y+12,72,()=>{
    if(panel==='help'&&mode==='home'){openPanel('play');return}
    if(panel==='entry'){openPanel('guide');page=guidePage;return}
    openPanel(panel==='photo'?(fromFinder?'':'album'):panel==='bodies'?'kit':'');
  });
  const top=y+65,left=x+20;
  function list(items,fn,offset=0,cols=2,rows=4){
    const n=rows*cols,pages=Math.max(1,Math.ceil(items.length/n));
    const cw=(w-40)/cols,rh=(h-122-offset)/rows;
    items.slice(page*n,(page+1)*n).forEach((item,i)=>{
      const px=left+(i%cols)*cw,py=top+offset+Math.floor(i/cols)*rh;
      button('item'+i,item.label,px,py,cw-7,()=>fn(item),item.active,rh-6);
    });
    if(pages>1){
      button('back','上一页',left,y+h-47,85,()=>{page=(page+pages-1)%pages;dirty=true});
      label((page+1)+'  /  '+pages,W/2,y+h-29,14,light,'center');
      button('forward','下一页',x+w-107,y+h-47,85,()=>{page=(page+1)%pages;dirty=true});
    }
  }
  if(panel==='targets'){choices(x,y,w,h)}else if(panel==='motor'){
    const images=FieldDrive.previews(display);
    ['bike','trike','jeep'].forEach((id,i)=>{
      const cw=(w-40)/3,u=left+cw*i;
      const picture=images[id];
      box(u,top,cw-7,128,tint,12,rim);
      if(picture)g.drawImage(picture,u+5,top+4,cw-17,88);
      label(FieldDrive.kinds[id].name+'  ·  '+[2,3,4][i]+' 座',u+(cw-7)/2,top+109,13,paper,'center',true);
      zone('item'+i,u,top,cw-7,128,()=>FieldDrive.select(id));
    });
    if(LiveRoom.self){
      const drivers=LiveRoom.players.filter(p=>p.id!==LiveRoom.self.id&&p.team===LiveRoom.self.team&&p.kind&&p.driver===p.id);
      if(!drivers.length)label('同队伙伴驾车后可在这里搭乘。',left,top+165,14,light);
      drivers.forEach((p,i)=>pill('ride'+p.id,'搭乘 · '+p.name,left+i*182,top+153,170,()=>LiveRoom.transport('ride',{driver:p.id})));
    }else label('电瓶车停在树边，下车后留在原地。三蹦子和越野车可以搭载队友。',left,top+165,14,light,'left',false,w-45);
  }else if(panel==='kit'||panel==='bodies'){
    const micro=mode==='macro'||FieldInsects.searching;
    if(panel==='bodies'){
      list(Shelf.bodies.filter(b=>!micro||!b.fixed).map(b=>({b,label:b.mark+'  '+b.model+(b.crop===1.6?' · APS-C':''),active:b===bodyChoice})),
        o=>{bodyChoice=o.b;openPanel('kit')});
    }else{
      button('body',bodyChoice.mark+'  '+bodyChoice.model+'  ›',x+132,y+12,241,()=>openPanel('bodies'));
      if(!micro){
        for(const [i,k] of ['evf','dot'].entries())pill('sight'+i,i?'红点':'EVF',x+378+i*62,y+13,56,()=>setSight(k),sightMode===k);
      }
      const lenses=micro?Shelf.macroLenses(bodyChoice):Shelf.lenses(bodyChoice);
      list(lenses.map(o=>({o,label:o.name+(bodyChoice.crop>1?' · 等效 '+o.spec:''),active:micro?o.mm===prime&&macroBody===bodyChoice:o.id===kit.optic.id&&bodyChoice===kit.body})),item=>{
        if(!micro)return setKit(bodyChoice,item.o);
        prime=item.o.mm;macroBody=bodyChoice;save({prime,macroBody:macroBody.id});if(stage)chooseSpot(macroIndex);else if(FieldInsects.searching)fieldMacro(true);openPanel('');
        toast(macroBody.model+' · '+item.o.name);
      });
    }
  }else if(panel==='guide'){
    for(const [i,k] of ['b','i'].entries()){
      const all=i?MacroField.species:birds;
      button('tab'+k,(i?'昆虫 ':'鸟类 ')+total(k)+'/'+all.length,x+122+i*125,y+12,117,()=>{guideType=k;page=0;guideTier=-1;dirty=true},guideType===k);
    }
    const isBird=guideType==='b',all=isBird?birds:MacroField.species;
    const change=()=>{page=0;dirty=true};
    pill('filterSite',localGuide?habitats[site][0]:'全部地点',left,top-9,118,()=>{localGuide=!localGuide;change()},localGuide);
    pill('filterCaught',['全部状态','已拍','未拍'][filterCaught],left+124,top-9,91,()=>{filterCaught=(filterCaught+1)%3;change()},!!filterCaught);
    if(isBird)pill('filterTier',['全部类别','常驻','常见','少见','稀有','珍稀'][guideTier+1],left+221,top-9,91,()=>{guideTier=(guideTier+2)%6-1;change()},guideTier>=0);
    pill('query',guideQuery||'搜索名称',left+319,top-9,129,()=>wx.showModal({title:'搜索图鉴',editable:true,placeholderText:'中文名、学名或图鉴编号',success:v=>{
      if(v.confirm&&panel==='guide'){guideQuery=(v.content||'').trim().toLowerCase();change()}
    }}),!!guideQuery);
    pill('resetFilters','重置',left+455,top-9,67,()=>guideOpen(false));
    const filtered=all.map((o,id)=>({id,o,label:o.name,active:localGuide&&isBird?!!recorded(site,o):!!album.state.guide[guideType+id]}))
      .filter(({id,o,active})=>(!localGuide||(isBird?atSite(id,site):o.sites.includes(site)))&&
        (!filterCaught||active===(filterCaught===1))&&(!isBird||guideTier<0||(id<30?0:o.tier+1)===guideTier)&&
        (!guideQuery||(o.name+' '+o.latin+' '+String(id+1).padStart(3,'0')).toLowerCase().includes(guideQuery)))
      .sort((a,b)=>Number(b.active)-Number(a.active));
    label(filtered.length+' 种',left+553,top+7,11,light,'center');
    if(!filtered.length)label('没有符合条件的物种，试试重置筛选。',W/2,H/2,14,light,'center');
    if(isBird)birdGrid(filtered,left,top+32,w-40,h-154);
    else list(filtered,({id,o})=>{guidePage=page;entry={id,o};openPanel('entry')},32,4,4);
  }else if(panel==='entry'){
    const {id,o}=entry,micro=guideType==='i',key=guideType+id;
    const rec=micro?null:Recordings[id];
    const sites=micro?o.sites:habitats.map((_,i)=>i).filter(i=>atSite(id,i));
    label(o.name,left,top+11,24,paper,'left',true);
    label(o.latin,left,top+42,15,light);
    label('拍摄 '+(album.state.guide[key]||0)+' 次    /    '+sites.map(i=>habitats[i][0]).join(' · '),left,top+76,14,gold,'left',false,w-45);
    label(micro?o.hint:Guide.clue(o,sites.includes(site)?site:sites[0]),left,top+111,15,paper,'left',false,w-45);
    if(micro)label(o.fact,left,top+144,14,light,'left',false,w-45);
    else if(rec){
      const seconds=Number(rec.duration||0).toFixed(2);
      label('鸟鸣录音    '+rec.author+'   ·   原许可 '+rec.license,left,top+146,13,light,'left',false,w-45);
      label('实录节选 '+seconds+' 秒   ·   已调音（截取、低频降噪、音量调整、首尾淡化，沿用原许可）',left,top+166,12,light,'left',false,w-45);
      button('sound','听声',left,y+h-59,81,()=>hear(id));
      button('credits','复制录音出处',left+90,y+h-59,128,()=>wx.setClipboardData({
        data:[o.latin,rec.author,rec.url,rec.license,rec.licenseUrl,'游戏使用录音节选 '+seconds+' 秒；已调音（截取、低频降噪、音量调整、首尾淡化，沿用原许可）'].join('\n')
      }));
    }else label('暂无同种录音',left,top+146,14,light);
    const present=!micro&&(Wildlife.ids().includes(id)||Soaring.ids().includes(id)||(id>=30&&sites.includes(site)&&Wildlife.present(id,cam.season)));
    if(mode==='field'&&present)button('seek','设为拍摄目标',x+w-161,y+h-59,137,()=>{
      chooseTarget(id);
    },true);
    else if(mode==='field'&&micro&&sites.includes(site)&&!cam.aboard&&!LiveRoom.active)button('seek','寻找昆虫',x+w-161,y+h-59,137,()=>{openPanel('');FieldInsects.seek(id)},true);
    else if(!micro&&!LiveRoom.active&&!BirdRace.running)button('seek','选择观鸟地',x+w-161,y+h-59,137,()=>goBird(id),true);
    else if(mode==='home')button('seek','选择观鸟地',x+w-161,y+h-59,137,()=>{site=sites[0];openPanel('')},true);
  }else if(panel==='cloudSave'){
    const status=cloudSave.problem||(cloudSave.busy?'正在连接…':cloudSave.snapshot?.user?.name||'本机档可离线游玩');
    label(status,left,top+17,14,light,'left',false,w-44);
    if(!cloudSave.busy){
      const run=fn=>()=>cloudSave.run(fn);
      if(!cloudSave.current())button('cloudLogin','微信登录',left,top+44,110,run(cloudSave.login),true);
      else{
        button('cloudPull','同步存档',left,top+44,110,run(cloudSave.flush),true);
        button('cloudLogout','使用本机档',left+118,top+44,126,run(cloudSave.logout));
        button('cloudImport','合并本机旧档',left+252,top+44,144,()=>wx.showModal({
          title:'合并本机旧档',content:'将本机图鉴和照片记录合并到当前账号，原片留在本机。',success:r=>{
            if(r.confirm)cloudSave.run(()=>cloudSave.importLegacy(guestAlbum.state));
          }
        }));
        if(!cloudSave.challenge)button('cloudLink','绑定网页账号',left,top+94,142,run(cloudSave.startLink));
        else{
          label('请在网页版个人资料输入 '+cloudSave.challenge.code,left,top+112,14,paper);
          button('cloudState','检查绑定',left,top+140,110,run(cloudSave.linkState));
          if(cloudSave.challenge.state==='web_confirmed')button('cloudFinal','确认绑定网页账号',left+120,top+140,158,run(cloudSave.finishLink),true);
        }
      }
    }
  }else if(panel==='album'){
    const items=album.state.photos;
    if(!items.length)label('拍下第一张照片，留住这次相遇。',W/2,H/2,16,light,'center');
    albumGrid(items,left,top,w-40,h-122);
  }else if(panel==='photo'&&photo){
    const p=photo;
    const graded=Number.isFinite(p.score);
    if(graded){
      label(p.score+' 分   ·   对焦 '+p.sharp+'    构图 '+p.compose+'    '+(p.habitat?'生境':'占比')+' '+p.size,x+126,y+30,13,paper,'left',true,w-225);
      label(p.note,W/2,y+h-76,12,gold,'center',false,w-42);
    }
    if(preview){
      const factor=Math.min((w-36)/preview.width,(h-(graded?162:137))/preview.height);
      const pw=factor*preview.width,ph=factor*preview.height;
      g.drawImage(preview,(W-pw)/2,top-9,pw,ph);
    }
    label((p.name||'照片记录')+'  /  '+(habitats[p.site]?.[0]||'')+'   '+(p.body||'')+'   '+(p.mm?p.mm+' mm':''),left,y+h-54,14,paper,'left',true,w-247);
    label(p.lens+(graded?'   '+p.speed+'s   F'+p.fstop+'   ISO '+p.iso:''),left,y+h-29,12,light,'left',false,w-247);
    if(!album.hasFile(p.id))label('原片保存在拍摄设备',W/2,top+52,14,light,'center');
    if(album.hasFile(p.id))button('export','保存到手机',x+w-210,y+h-58,106,()=>wx.saveImageToPhotosAlbum({
      filePath:album.file(p.id),success:()=>toast('已保存到手机'),fail:e=>{
        if(/auth deny|auth denied|authorize|permission/i.test(e.errMsg||'')&&wx.openSetting)
          wx.showModal({title:'允许保存照片',content:'请在微信设置中允许写入相册，再点「保存到手机」。',confirmText:'去设置',success:r=>{if(r.confirm)wx.openSetting({})}});
        else toast('未导出，照片仍在游戏相册中');
      }
    }),true);
    button('erase','删除',x+w-95,y+h-58,73,()=>wx.showModal({title:'删除这张照片？',content:'图鉴记录会保留。',success:r=>{
      if(r.confirm){album.erase(p.id);openPanel('album')}
    }}));
  }
}
function paint(){
  zones.length=0;dirty=false;
  g.setTransform(density,0,0,density,0,0);
  g.clearRect(0,0,W,H);
  if(ready)fieldDraw();else homeDraw();
  if(!panel)FieldMap.sheet();
  if(privacyPrompt)privacyDraw();else if(panel==='stations'||panel==='sail')FieldMap.details();else if(panel==='loadout'){
    zones.length=0;zone('dismiss',0,0,W,H,()=>openPanel(''));gearDraw();zones.push(zones.shift());
  }else if(panel==='play')playDraw();else if(panel&&!fieldMenu())menuDraw();
  const now=Date.now();
  if(ready&&!panel&&getSettings().fps){
    box(L+1,A+165,64,23,glass);
    label((fps||'–')+' FPS',L+33,A+176,12,light,'center',true);
  }
  drawRecent(now);
  if(expires>now&&ready&&!panel){
    const width=Math.min(hold?W*.15:244,(R-L)*.38),y=hold?A+78:Math.max(A+93,viewport.capsule/scale+49);
    const lines=[];
    g.font='13px sans-serif';
    let row='';
    for(const c of notice){
      if(g.measureText(row+c).width>width-24){lines.push(row);row=''}
      row+=c;
    }
    lines.push(row);
    const w=Math.min(width,Math.max(...lines.map(l=>g.measureText(l).width))+24);
    const edge=hold?L+w:R-loadoutInset();
    box(edge-w,y,w,12+lines.length*18,glass,11);
    lines.forEach((line,i)=>label(line,edge-12,y+15+18*i,13,paper,'right',false,w-22));
  }else if(expires>now){
    const w=Math.min(W-72,notice.length*14+42,480),y=panel?B-27:ready?B-75:H*.72;
    box((W-w)/2,y-18,w,36,'rgba(6,24,19,.94)',18);
    label(notice,W/2,y,14,paper,'center',false,w-25);
  }
  if(flash>now){g.fillStyle='rgba(255,255,244,.38)';g.fillRect(0,0,W,H)}
  texture.needsUpdate=true;
  presentHud();
  if(privacyPrompt)privacyShown();
}
// The drawing buffer is transient. Re-present the existing HUD texture even
// on frames where the menu, hit boxes and labels did not change.
function presentHud(){
  display.autoClear=!ready||!!panel&&panel!=='more';
  try{display.render(plane,ortho)}finally{display.autoClear=true}
}
