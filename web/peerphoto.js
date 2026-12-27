// A photograph of the virtual observers, separate from the bird camera and journal.
// Re-use the local 3D world. Staging a group never changes anyone's network pose.
const PeerPhoto=(()=>{
  const T=THREE;
  // The pier itself is too narrow for a whole party. Use the approach
  // on the player's shore and keep the same backdrop when changing poses.
  function backdrop(){
    if((cam.place===0&&!TrailGS.active)||cam.place===1)return {x:-1.8,z:0,yaw:0};
    // The old compact-map portrait spot now falls on a steep hillside.
    // Match the deck used for summit vehicle shots in the previous layout.
    if((cam.place===4||cam.place===5)&&Shushan.big){
      if(FieldDrive.atPeak()&&!Shushan.v5)return {x:-44.6,z:0,yaw:Math.PI/2,name:'蜀山之巅'};
      const gate=Shushan.v5?Shushan.entranceSpawn(22):Shushan.stations[22];
      return {x:gate.x,z:gate.z,yaw:gate.yaw,name:Shushan.stations[22].name};
    }
    if(cam.place===2)return {x:0,z:9,yaw:0};
    if(cam.place===7)return {...Heng.plan.spawn,yaw:Math.PI};
    if(cam.place===6)return Ferry.port
      ?{x:0,z:Laoshan.worldZ(78),yaw:0,name:'岛上码头'}
      :{x:-34,z:27,yaw:Math.PI/2,name:'中庙码头'};
    return null;
  }
  function stage(list,shot,solo,action,spot,plaza){
    const floor=(x,z)=>Trail.floor(x,z,cam.place),ordered=[...list].sort((a,b)=>a.team-b.team);
    const count=ordered.length,teams=ordered[0].team!==ordered[count-1].team;
    const {x:cx,z:cz,yaw:ang}=spot||{x:.25,z:12.6,yaw:.07},dist=solo?3.45:6.1;
    const targetY=(plaza?.(cx,cz)??floor(cx,cz))+(action?1.05:.96);
    const rx=cx-Math.sin(ang)*dist,rz=cz+Math.cos(ang)*dist;
    shot.position.set(rx,targetY+.36,rz);
    shot.lookAt(cx,targetY,cz);
    shot.aspect=solo?4/3:count>5?2.1:16/9;
    const height=solo?2.30:Math.max(2.72,(count*.815+(teams?.25:0)+(action?2.49:1.15))/shot.aspect);
    shot.zoom=1;shot.fov=2*Math.atan(height/(2*dist))*180/Math.PI;
    return ordered.map((p,i)=>{
      const side=(i-(count-1)/2)*.815+(teams?(p.team?.12:-.12):0);
      const x=cx+Math.cos(ang)*side,z=cz+Math.sin(ang)*side+side*side*.022;
      if(action){
        // Fan out from the centre, leaving room for the hoods at both edges.
        // Use the live aiming rig, including its actual hands and support point.
        const edge=count===1?1:2*Math.abs(i/(count-1)-.5);
        const yaw=ang+Math.PI+(i*2<count?1:-1)*(.54+(p.long?.47:.19)*edge);
        return {...p,x,z,yaw,pitch:[.29,.19,.34,.21][i%4],lift:1,gait:0,stance:0,hop:0,posed:false};
      }
      return {...p,x,z,yaw:Math.atan2(rx-x,z-rz),pitch:0,lift:0,gait:0,hop:0,posed:true};
    });
  }
  function render(scene,camera,renderer,flock,list,mode,kind){
    const shot=camera.clone(),staged=mode!=='view',root=new T.Group();
    const spot=staged&&backdrop();
    const people=mode==='vehicle'?FieldDrive.stageCar(root,shot,list,kind,spot):staged?stage(list,shot,mode==='solo',mode==='action',spot,scene.userData.plazaHeight):list;
    shot.updateProjectionMatrix();shot.updateMatrixWorld(true);
    const previous=renderer.getSize(new T.Vector2());
    const oldRatio=renderer.getPixelRatio(),hidden=[];
    const mobile=matchMedia('(pointer:coarse)').matches;
    const w=Math.min(mobile?2048:2560,renderer.capabilities.maxTextureSize);
    const h=Math.round(w/shot.aspect);
    scene.add(root);
    try{
      if(staged&&FieldDrive.fleet?.visible){FieldDrive.fleet.visible=false;hidden.push(FieldDrive.fleet)}
      if(staged)for(const bird of flock.values()){
        if(bird.visible){bird.visible=false;hidden.push(bird)}
      }
      PeerBody.create(root,scene).update(people,mode==='vehicle'?FieldDrive.surface:(x,z)=>Trail.floor(x,z,cam.place));
      // Give the backlit group a gentle fill without changing the forest.
      if(staged)root.getObjectByName('Photographers').material.color.setRGB(1.39,1.36,1.30);
      renderer.setDrawingBufferSize(w,h,1);
      renderer.render(scene,shot);
      return renderer.domElement.toDataURL('image/jpeg',.96);
    }finally{
      scene.remove(root);
      for(const bird of hidden)bird.visible=true;
      root.traverse(o=>{
        if(o.isInstancedMesh)o.dispose();
        o.geometry?.dispose();o.material?.dispose();
      });
      renderer.setDrawingBufferSize(previous.x,previous.y,oldRatio);
      renderer.render(scene,camera);
    }
  }
  function open(all,visible,hide,back,carShot){
    const modes={view:'现场抓拍',lineup:'排队合影',action:'举镜合影',solo:'单人照',vehicle:FieldDrive.atPeak()?'山顶合影':'车旁合影'};
    panel('拍人和合影',habitats[cam.place][0],
      '<div class="portraits"><div class="portraitView"><img id="photoFrame" alt="同场摄影者留影"></div>'+
      '<div class="portraitsSide"><div class="portraitModes">'+
      Object.entries(modes).map(([key,name])=>'<button type="button" data-shot-mode="'+key+'" id="photo'+key[0].toUpperCase()+key.slice(1)+'">'+name+'</button>').join('')+
      '</div><div id="photoCount" aria-live="polite"></div><select id="photoPerson" aria-label="选一位摄影者" hidden></select>'+
      '<select id="portraitVehicle" aria-label="合影载具" hidden>'+Object.entries(FieldDrive.kinds).map(([k,v])=>'<option value="'+k+'">'+v.name+'</option>').join('')+'</select>'+
      '<p id="photoTip"></p><button id="photoSave" class="primary">'+icon('download')+' 保存原图</button></div></div>',
      'portraitDialog',back);
    const cars=$('portraitVehicle');
    cars.value=FieldDrive.chosen;
    cars.onchange=()=>choose('vehicle');
    const picker=$('photoPerson'),frame=$('photoFrame'),save=$('photoSave'),info=$('photoCount');
    for(const p of all)picker.add(new Option((p.team?'红队 · ':'蓝队 · ')+p.name+(p.mine&&p.name!=='我'?'（我）':'')));
    if(all.length>1)picker.selectedIndex=1;
    const buttons=[...dialog.querySelectorAll('[data-shot-mode]')];
    function choose(mode){
      hide();
      const list=mode==='view'?all.filter(p=>p.inFrame):mode==='solo'?[all[picker.selectedIndex]]:all;
      const n=mode==='view'?visible:list.length;
      for(const b of buttons)b.setAttribute('aria-pressed',String(mode===b.dataset.shotMode));
      picker.hidden=mode!=='solo';
      cars.hidden=mode!=='vehicle'||cars.options.length<2;
      info.dataset.count=String(n);
      info.textContent=mode==='view'?(n?'镜头前有 '+n+' 位同伴':'镜头前暂无同伴'):mode==='solo'?'选择拍摄对象':
        '全员 '+n+' 人　·　蓝队 '+all.filter(p=>!p.team).length+'　红队 '+all.filter(p=>p.team).length;
      const summit=mode==='vehicle'&&FieldDrive.atPeak();
      const station=summit?'蜀山之巅':mode!=='view'&&backdrop()?.name;
      const here=habitats[cam.place][0]+(station?' · '+station:'');
      $('photoTip').textContent=here+' · '+({
        vehicle:summit?'在山顶与载具合影，湖城就在身后。':'在当前场景与载具合影。',
        view:'保存打开相机时的画面。想换个角度？关闭窗口，转身后再拍。',
        action:'全队抬起相机追拍。只改变合影姿势，地图位置不变。',
        solo:'选择自己或同伴，在这里拍一张纪念照。',
        lineup:'按队色排好，你也会入镜。大家在地图上的位置保持不变。'
      })[mode];
      try{
        const url=World.portrait(list,mode,FieldDrive.chosen==='cycle'?'cycle':cars.value);
        if(!url.startsWith('data:image/jpeg'))throw Error('Missing portrait');
        frame.src=url;frame.dataset.mode=mode;
        save.disabled=false;
        save.onclick=()=>{
          const link=document.createElement('a');
          link.href=url;link.download='旷野之翼-'+habitats[cam.place][0]+'-'+modes[mode]+'-'+Date.now()+'.jpg';
          document.body.append(link);link.click();link.remove();
        };
      }catch(error){
        console.error(error);save.disabled=true;frame.removeAttribute('src');
        $('photoTip').textContent='暂时无法生成照片，请关闭窗口后重试。';
      }
    }
    for(const b of buttons)b.onclick=()=>choose(b.dataset.shotMode);
    picker.onchange=()=>choose('solo');
    choose(carShot||cam.ride?'vehicle':visible?'view':'lineup');
  }
  return {open,render};
})();
