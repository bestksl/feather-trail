// Use the Web cartography, coordinates, team markers, clues and hit testing.
// Only event dispatch and the canvas host are specific to the WeChat runtime.
const FieldMap=(()=>{
  // Shared charts
  let visible=false,large=false,level=0,centre=null,view=null,mini,source,last='',next=0;
  function close(){visible=false;centre=null;dirty=true}
  function reset(){close();layer=mini=source=null;last='';next=0}
  function toggle(){
    if(visible)return close();
    if(!ready||panel||mode!=='field'||site<2||hold||travel)return;
    visible=true;centre=null;level=0;expires=0;dirty=true;
  }
  function zoom(n){level=clamp(n,0,levels.length-1);if(!level)centre=null;dirty=true}
  function drag(t){
    const dx=t.x-t.start.x,dy=t.y-t.start.y;
    if(!visible||!view||(!t.moved&&Math.hypot(dx,dy)<5))return;
    t.moved=true;
    if(!level)return;
    t.origin??=view;
    const k=1/(t.zone.w*levels[level]);
    centre=[t.origin[0]-dx*k,t.origin[1]-dy*k];dirty=true;
  }
  function stamp(){
    if(site<2||hold||!ready)return '';
    const time=Date.now();
    if(time>=next){
      next=time+50;
      const actors=LiveRoom.self?LiveRoom.peers:ai;
      const key=[site,cam.x,cam.z,cam.yaw,cam.aboard,Ferry.port,...actors.flatMap(p=>[p.x,p.z,p.yaw,p.team])].map(v=>typeof v==='number'?Math.round(v*64):v).join(',');
      if(key!==last){last=key;refresh=true}
    }
    return last;
  }
  let refresh=true;
  function radar(x,y){
    stamp();
    if(!mini||refresh){
      mini??=makeCanvas(144,144);
      if(site===6)Ferry.map(mini,false);else draw(mini,cam,false);
      refresh=false;
    }
    g.save();ring(x,y,28,glass);g.clip();
    g.drawImage(mini,x-28,y-28,56,56);g.restore();ring(x,y,28,null,visible?gold:rim,2);
    zone('stations',x-29,y-29,58,58,toggle);
    const name=site===6?(Ferry.aboard?Ferry.remaining:Ferry.docks[Ferry.port].name):region();
    box(x-31,y+30,68,17,glass,8);label(name,x+3,y+38,10,paper,'center',true,65);
  }
  function chart(route=false){
    source??=makeCanvas(size,size);
    if(site===6){
      if(route){Ferry.map(source,true);return}
      return Ferry.overview(source);
    }
    draw(source,cam,true);
    return [px(cam.x)/size,pz(cam.z)/size];
  }
  function sheet(){
    if(!visible)return;
    if(!ready||panel||mode!=='field'||site<2||hold||travel){close();return}
    const w=large?Math.min(B-A-56,W*.49):clamp(Math.min(H*.56,W*.30),178,380);
    const x=L+162,y=(A+B-w-42)/2;
    const here=chart(),span=1/levels[level],bound=n=>clamp(n,span/2,1-span/2);
    view=(centre||here).map(bound);
    const prev=zones.splice(0);
    g.save();box(x,y,w,w+42,'#10271f',16);g.clip();
    g.drawImage(source,(view[0]-span/2)*size,(view[1]-span/2)*size,span*size,span*size,x,y,w,w);
    g.restore();box(x,y,w,w+42,null,16,'#ffecbc87');
    pill('mapSize',large?'缩小':'展开',x+4,y+4,46,()=>{large=!large});
    pill('mapClose','×',x+w-38,y+4,34,close);
    const actions=[['mapOut','−',()=>zoom(level-1)],['mapFollow','定位',()=>{centre=null;zoom(level||1)}],
      ['mapIn','+',()=>zoom(level+1)],['mapStops',Ferry.aboard?'航线':LiveRoom.self?'队员':'站点',()=>openPanel(LiveRoom.self?'liveMap':'stations')]];
    actions.forEach(([id,title,fn],i)=>{
      label(title,x+w*(i+.5)/4,y+w+21,i%2?13:21,i===3?gold:i===1&&!centre?'#a2f8c7':paper,'center',true);
      zone(id,x+w*i/4,y+w,w/4,42,fn);
    });
    zone('walkChart',x,y,w,w,()=>zoom((level+1)%levels.length));
    zones.push(...prev);
  }
  function details(){
    const island=site===6,route=island&&(panel==='sail'||Ferry.aboard);
    const h=Math.min(B-A-4,476),d=h-63,w=Math.min(R-L-8,d+404),x=(L+R-w)/2,y=(A+B-h)/2;
    const mx=x+13,my=y+49,u=mx+d+14,width=w-d-42;
    zones.length=0;
    g.fillStyle='rgba(2,12,9,.65)';g.fillRect(0,0,W,H);
    box(x,y,w,h,'#102820',18,rim);
    label(island?(route?Ferry.aboard?'游船航线':'周船长':Ferry.port?'姥山岛导览':'中庙导览'):habitats[site][0]+'地图',mx+4,y+25,17,gold,'left',true);
    pill('close','返回',x+w-73,y+8,60,()=>openPanel(''));
    chart(route);
    g.save();box(mx,my,d,d,ink,11);g.clip();g.drawImage(source,mx,my,d,d);g.restore();
    if(route){
      const {port,docks,voyage}=Ferry;
      label(docks[port].name+'   →   '+docks[1-port].name,u,my+15,16,paper,'left',true,width);
      if(voyage){
        label(Ferry.remaining,u,my+58,14,gold);
        button('boatAction',Ferry.action,u,my+97,width,Ferry.toggle,true,44);
        button('look','看船头',u,my+152,width,()=>{openPanel('');Ferry.look()});
      }else{
        label('直达对岸，还是绕岛看看水鸟？',u,my+52,14,light);
        Ferry.routes.forEach((r,i)=>button('sail'+i,(i?'绕岛观鸟':'直达'+(port?'中庙':'姥山岛'))+'    '+Math.round(r.length)+' 米 · 约 '+Math.round(r.length/r.speed+r.speed*.33)+' 秒',u,my+77+i*57,width,()=>Ferry.sail(i),!i,48));
        pill('shore','先逛逛本岸',u,my+197,width,()=>openPanel('stations'),false,37);
      }
      return;
    }
    const info=island?null:open(cam,target),rows=island?Ferry.points:info.stations;
    const blocked=!island&&(cam.ride||BirdRace.running||LiveRoom.active);
    const near=island&&Ferry.near();
    const go=i=>{
      if(i<0||blocked)return;
      if(island)Ferry.move(i);else goStation(rows[i],info.clue(rows[i],i));
    };
    label('目标 · '+birds[target].name+'   '+(island?Ferry.hint(target):info.where),u,my+9,13,gold,'left',true,width);
    const step=(d-26-(near?40:0))/rows.length;
    rows.forEach((s,i)=>{
      const ty=my+26+i*step;
      box(u,ty,width,step-3,'#213e34',7);
      label(island?s[0]:s.name,u+8,ty+step/2-1,12,paper,'left',true,66);
      label(island?s[5]:info.clue(s,i),u+80,ty+step/2-1,11.5,light,'left',false,width-88);
      zone('item'+i,u,ty,width,step,()=>go(i));
    });
    if(near)pill('captain','和周船长对话',u,my+d-36,width,()=>openPanel('sail'),true);
    label(blocked?cam.ride?'下车后可前往站点':'比赛中仅供查看':island?'点地点在本岸移动，跨湖请乘船':'点地图或站名快速前往',u,y+25,12,light,'left',false,width-72);
    zone('parkPlan',mx,my,d,d,p=>{
      const a=(p.x-mx)/d,b=(p.y-my)/d;
      if(island)Ferry.pick(a,b);else go(nearest(a*size,b*size));
    });
  }
  return {hint,radar,close,reset,drag,sheet,details,stamp,get visible(){return visible},get level(){return level},get following(){return !centre}};
})();
