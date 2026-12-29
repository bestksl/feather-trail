// Screen labels sit below the controls and never enter the camera's WebGL captures.
window.LiveTags=(()=>{
  const root=document.createElement('div'),pool=new Map(),overlap=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
  root.id='liveTags';root.hidden=true;
  document.querySelector('.shade').after(root);
  let width=0,height=0,blocked=[],last=-1;
  function hide(){if(!root.hidden)root.hidden=true}
  function controls(cam,t){
    // Offset coordinates stay aligned with the game even on rotated phones.
    // Only measure the HUD on entry, resize or after a badge changes size.
    if(root.hidden||width!==cam.w||height!==cam.h||t<last||t-last>1){
      last=t;width=cam.w;height=cam.h;blocked=[];
      for(const id of ['fieldSocial','minimap','stick']){
        const e=document.getElementById(id);
        if(e?.offsetWidth)blocked.push({x:e.offsetLeft-3,y:e.offsetTop-3,w:e.offsetWidth+6,h:e.offsetHeight+6});
      }
    }
    return blocked.slice();
  }
  function tag(p){
    let el=pool.get(p.id);
    if(!el){
      el=document.createElement('div');el.className='liveTag';
      el.append(document.createElement('span'),document.createElement('small'));
      root.append(el);pool.set(p.id,el);
    }
    if(el.firstChild.textContent!==p.name){
      el.firstChild.textContent=p.name;el.check=-1;
    }
    if(el.dataset.team!==String(p.team))el.dataset.team=p.team;
    return el;
  }
  function frame(visible,cam,t){
    if(!visible.length)return hide();
    const f=World.scale(),c=Math.cos(cam.yaw),s=Math.sin(cam.yaw),cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch);
    const used=controls(cam,t),small=cam.h<501,ht=small?20:24;
    root.hidden=false;
    for(const el of pool.values())el.used=false;
    for(const p of visible){
      const dx=p.x-cam.x,dz=p.z-cam.z,ground=Shushan.floor(p.x,p.z),dy=ground+1.83-.56*(p.stance||0)-cam.y-cam.bob;
      const forward=dx*s-dz*c,depth=forward*cp+dy*sp;
      if(depth<.95)continue;
      const x=cam.w*.5+f*(dx*c+dz*s-cam.sway)/depth;
      const y=cam.h*.5-f*(dy*cp-forward*sp)/depth-ht-4;
      if(x<5||x>cam.w-5||y<cam.h*.18||y>cam.h*.77)continue;
      const el=tag(p);
      if(t<el.check||t-el.check>.4+(p.id%5)*.017){
        el.clear=World.peerSight(cam,{x:p.x,y:ground+1.66-.56*(p.stance||0),z:p.z});el.check=t;
      }
      if(!el.clear)continue;
      const dist=Math.max(1,Math.round(World.metres(Math.hypot(dx,dz))))+' m';
      const w=(small?59:72)+p.name.length*(small?10:12);
      const box={x:Math.max(4,Math.min(cam.w-w-4,x-w/2)),y,w,h:ht+2};
      for(let i=0;i<2&&used.some(a=>overlap(a,box));i++)box.y-=box.h;
      if(box.y<cam.h*.18||used.some(a=>overlap(a,box)))continue;
      used.push(box);
      if(el.lastChild.textContent!==dist)el.lastChild.textContent=dist;
      const transform='translate('+Math.round(box.x+w/2)+'px,'+Math.round(box.y)+'px) translateX(-50%)';
      if(el.style.transform!==transform)el.style.transform=transform;
      el.used=true;
    }
    for(const el of pool.values())if(el.hidden===el.used)el.hidden=!el.used;
  }
  function map(g,players,px,pz){
    g.save();g.font='bold 26px sans-serif';g.textBaseline='middle';g.textAlign='center';
    const points=players.map(p=>({p,x:px(p.x),y:pz(p.z)}));
    const self=World.cam,boxes=[{x:px(self.x)-22,y:pz(self.z)-22,w:44,h:44}];
    for(const {x,y} of points)boxes.push({x:x-14,y:y-14,w:28,h:28});
    // Leave the station names and all arrowheads readable in a tight group.
    Shushan.stations.forEach((s,i)=>boxes.push({
      x:px(s.x)+(i===2?86:-82)-51,y:pz(s.z)+(i===0?65:-57)-30,w:102,h:39
    }));
    const labels=[];
    for(const {p,x,y} of points){
      const w=Math.min(170,g.measureText(p.name).width)+18;
      const side=x>360?-1:1;
      let best=null,cost=Infinity;
      for(let i=0;i<=9;i++){
        for(const dir of [0,side,-side]){
          for(const sign of [-1,1]){
            const box={x:x+dir*(w/2+26)-w/2,y:y+sign*40*i-18,w,h:36};
            if(box.x<5||box.x+w>715||box.y<5||box.y>679||boxes.some(a=>overlap(a,box)))continue;
            const distance=Math.hypot(dir*(w/2+26),40*i);
            if(distance<cost){best=box;cost=distance}
          }
        }
        if(cost<40*(i+1))break;
      }
      if(!best)continue;
      boxes.push(best);
      const tx=best.x+w/2,ty=best.y+18,color=p.team?'#ff9076':'#84dcff';
      labels.push({p,box:best,tx,ty,color});
      g.strokeStyle=color;g.lineWidth=2;g.beginPath();g.moveTo(x,y);g.lineTo(tx,ty);g.stroke();
    }
    // Draw every leader line before the names so no line crosses the text.
    for(const {p,box,tx,ty,color} of labels){
      g.fillStyle='#0b211ef5';g.fillRect(box.x,box.y,box.w,box.h);
      g.fillStyle=color;g.fillText(p.name,tx,ty,170);
    }
    g.restore();
  }
  return {frame,map,hide};
})();
