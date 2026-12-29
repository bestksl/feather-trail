// Local browser regression for the default ?v=5 0.75x world.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const site=new URL(process.argv[2]);assert.equal(site.hostname,'127.0.0.1');
(async()=>{
  const browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:1100,height:720},serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(/Shader Error|GL_INVALID|CONTEXT_LOST|VALIDATE_STATUS/.test(m.text()))errors.push(m.text().slice(-800))});
  try{
    await page.goto(new URL('/?map=shushan&season=summer&v=5',site).href,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>typeof ready!=='undefined'&&ready&&!dialog.open,null,{timeout:120000});
    const data=await page.evaluate(()=>{
      const S=Shushan,out=[];
      const start={x:World.cam.x,z:World.cam.z,yaw:World.cam.yaw,entrance:World.cam.entrance};
      const entrance=S.entranceSpawn(22),spawnPlan=ParkRoute.plan(entrance.x,entrance.z,22);
      const spawns=S.gateSites.map(g=>{
        const sp=S.entranceSpawn(g.i);
        return {i:g.i,walk:S.walkable(sp.x,sp.z),clear:World.clear(sp.x,sp.z,.35),
          plan:!!ParkRoute.plan(sp.x,sp.z,g.i),x:+sp.x.toFixed(2),z:+sp.z.toFixed(2)};
      });
      // Check the actual rendered flow. A placeholder with a visibility
      // flag used to hide an empty rock list on the 5.0 grid.
      const {scene}=World.field,flow=scene.getObjectByName('火山瀑');
      const matrix=new THREE.Matrix4(),down=new THREE.Vector3(0,-1,0),station=S.stations[1];
      // Foot contacts should use the same diagonal as the raised paving,
      // including where the road underneath has a different elevation.
      const pads=scene.children.filter(m=>m.name==='入口前场铺装');
      for(const gate of S.gateSites)for(const u of [-1.24,.03,1.05])for(const d of [5.17,7.36]){
        const c=Math.cos(gate.yaw),s=Math.sin(gate.yaw);
        const x=gate.x+u*c-d*s,z=gate.z+u*s+d*c;
        const hit=new THREE.Raycaster(new THREE.Vector3(x,S.floor(x,z)+3,z),down,0,6).intersectObjects(pads)[0];
        const y=World.footing(x,z);
        if(!hit||y==null||Math.abs(hit.point.y-y)>.001)throw Error('detached shoe at gate '+gate.i+' '+[x,z,y,hit?.point.y]);
      }
      const surfaces=[];
      scene.traverse(o=>{
        if(o.isMesh&&/^(林地|远山|山路|山径石阶|入口前场|南门登山石阶|北门林荫道|望江西路)/.test(o.name))surfaces.push(o);
      });
      // Compare feet with actual geometry, independently of the grade used for routing.
      for(const [x,z] of [[459.107,-772.464],[-51.505,564.002],[-76.402,551.151],[-1800.302,-889.151],
                          [-664.659,236.823],[527.4,473]]){
        const h=World.footing(x,z),probe=new THREE.Raycaster(new THREE.Vector3(x,h+4,z),down,0,8);
        const hit=probe.intersectObjects(surfaces,false)[0];
        if(!hit||Math.abs(hit.point.y-h)>.025)throw Error('walking surface '+[x,z,h,hit?.point.y,hit?.object.name]);
      }
      // The 5.0 exhibits sit at different elevations. Aim back through
      // the rendered lettering, including the rotated giraffe enclosure.
      const signs=scene.getObjectByName('山麓牌匾'),labels=signs.userData.labels;
      const faces=signs.geometry.attributes.position;
      if(faces.count!==4*labels.length||signs.material.map.image.height>512)throw Error('zoo atlas');
      signs.parent.updateWorldMatrix(true,true);
      const boxes=signs.parent.children.flatMap(g=>g.children)
        .filter(o=>o.isInstancedMesh&&o.geometry.type==='BoxGeometry');
      const corner=i=>signs.localToWorld(new THREE.Vector3().fromBufferAttribute(faces,i));
      const heights=new Map();
      labels.forEach((label,i)=>{
        const a=corner(i*4),b=corner(i*4+1),d=corner(i*4+3);
        const normal=b.sub(a).cross(d.sub(a)).normalize(),center=a.lerp(corner(i*4+2),.5);
        const origin=center.clone().addScaledVector(normal,.45);
        const hit=new THREE.Raycaster(origin,normal.negate(),0,.5).intersectObjects(boxes,false)[0];
        if(!hit||Math.abs(hit.distance-.453)>.005)throw Error('unseated zoo sign '+[label,hit?.distance]);
        heights.set(label,center.y-S.floor(center.x,center.z));
      });
      for(const [name,height] of [['松鼠猴园',2.12],['长颈鹿园',1.09],['百鸟园',3.53],['请勿投喂',1.36]])
        if(!heights.has(name)||Math.abs(heights.get(name)-height)>.08)throw Error(name+' wrong datum');
      const rail=S.stations[43],platform=scene.getObjectByName('松鼠猴园 · 林间索桥').parent;
      const deck=new THREE.Raycaster(new THREE.Vector3(rail.x,rail.H+1,rail.z+42),down,0,1.1)
        .intersectObjects(platform.children,false)[0];
      if(!deck||Math.abs(deck.point.y-S.floor(rail.x,rail.z+42))>.04||
        S.walkable(rail.x+8,rail.z+42))throw Error('floating or unguarded monkey viewing deck');
      const birds=S.stations[41],deer=S.stations[42];
      if(S.ground(birds.x,birds.z-26)>=birds.H-.23||
        S.walkable(deer.x+8*Math.sin(deer.yaw),deer.z-8*Math.cos(deer.yaw)))throw Error('zoo enclosure');
      // Fly under the ellipsoid at the real render times. Compare the
      // head direction with the ellipse tangent and both tips to the net.
      {
        const camera=World.field.camera.clone();
        camera.position.set(birds.x,birds.H+1.62,birds.z);
        const body=scene.getObjectByName('百鸟园 · 飞鸟'),head=scene.getObjectByName('百鸟园 · 飞鸟头');
        const wings=scene.getObjectByName('百鸟园 · 飞鸟翼');
        if(!body.isInstancedMesh||wings.count!==2*body.count)throw Error('aviary batches');
        const at=(m,i,z=0)=>{
          m.getMatrixAt(i,matrix);
          return new THREE.Vector3(0,0,z).applyMatrix4(matrix);
        };
        // Measure the two size extremes at 30 fps through a few glides.
        const beats=[0,0],prev=[0,0];
        for(let j=0;j<=120;j++){
          World.field.prepare(j/30,[],camera);
          for(const [k,i] of [0,4].entries()){
            const height=at(wings,2*i).y-at(body,i).y;
            if(prev[k]<0&&height>=0)beats[k]++;
            prev[k]=height;
          }
        }
        if(!(beats[0]>beats[1]&&beats[1]>=8))throw Error('aviary beat counts '+beats);
        // The old crossing ellipses put birds 5 and 10 only 7 cm apart at 407 s.
        for(const t of [0,4,7,11,15,18,23,407,1100,3600]){
          World.field.prepare(t,[],camera);
          if(!wings.visible||!body.visible)throw Error('aviary hidden near entrance');
          for(let i=0;i<body.count;i++){
            const c=at(body,i),v=at(head,i).sub(c);
            for(let j=0;j<i;j++)if(c.distanceTo(at(body,j))<1.2)throw Error('aviary collision '+[t,i,j]);
            if((c.x-birds.x)*v.z-(c.z-birds.z+26)*v.x<1)throw Error('backwards aviary bird');
            for(const side of [-1,1]){
              const p=at(wings,2*i+(side>0?1:0),side*.37);
              const d=Math.hypot((p.x-birds.x)/30,(p.y-birds.H-4)/18,(p.z-birds.z+26)/26);
              if(!(d<1))throw Error('wing through net '+[i,t,d]);
            }
          }
        }
      }
      if(!flow?.isInstancedMesh||!S.anchors.rock.length)throw Error('empty lava field');
      let inView=0;
      for(let i=0;i<flow.count;i++){
        flow.getMatrixAt(i,matrix);
        const [x,,z]=matrix.elements.slice(12),dx=x-station.x,dz=z-station.z,d=Math.hypot(dx,dz);
        if(d<35&&dx*Math.sin(station.yaw)-dz*Math.cos(station.yaw)>.82*d)inView++;
        if(S.trail(x,z,true)<Math.hypot(...matrix.elements.slice(0,3))*.86)
          throw Error('lava over trail '+[x,z]);
      }
      if(inView<18)throw Error('火山瀑 faces away from the flow');
      for(const [x,y,z] of S.anchors.rock){
        const hit=new THREE.Raycaster(new THREE.Vector3(x,y+1,z),down,0,1.1).intersectObject(flow,false)[0];
        if(!hit||Math.abs(hit.point.y-y)>.004)throw Error('invalid basalt perch '+[x,y,z]);
      }
      // Use the rendered lane triangles to catch double-width avenues
      // and parking on the carriageway, regardless of the road centreline.
      const lanes=scene.children.filter(o=>o.name==='玉兰大道');
      if(!lanes.length)throw Error('missing avenue');
      const gate=S.stations[21];
      const aboveLane=(x,z)=>new THREE.Raycaster(new THREE.Vector3(x,gate.H+9,z),down,0,18)
        .intersectObjects(lanes,false).length>0;
      if(aboveLane(gate.x,gate.z))throw Error('temple stop in traffic');
      for(const side of [-1,1])for(const u of [9,19,31])for(const q of [-13,-7]){
        const [x,z]=S.axis(side*u,q);
        if(aboveLane(x,z)||Math.abs(S.floor(x,z)-gate.H)>.02)throw Error('invalid temple parking slab');
      }
      for(let q=-20;q<=54;q+=.5){
        const [x,z]=S.axis(0,q);
        if(!World.clear(x,z,.35)||!S.walkable(x,z))throw Error('blocked temple approach at '+q);
      }
      for(const side of [-1,1])for(const [u,q] of [[4.6,9],[4.6,28],[4.6,47],[15,28]]){
        const [x,z]=S.axis(side*u,q);
        if(World.clear(x,z,.25)||S.walkable(x,z))throw Error('open causeway edge '+[side*u,q]);
      }
      const materials=scene.children.filter(m=>['林地','山径石阶','山路'].includes(m.name));
      // Look for buried stone at the centre and both sides of every tread.
      const treads=scene.getObjectByName('南门登山石阶');
      treads.updateWorldMatrix(true,false);
      for(let i=0;i<treads.count;i++){
        treads.getMatrixAt(i,matrix);
        matrix.premultiply(treads.matrixWorld);
        for(const u of [-1.6,0,1.6]){
          const origin=new THREE.Vector3(u,2,0).applyMatrix4(matrix);
          const ray=new THREE.Raycaster(origin,down,0,4);
          const foot=ray.intersectObject(treads,false)[0],bed=ray.intersectObjects(materials,false)[0];
          if(!foot||foot.instanceId!==i||!bed||foot.distance>=bed.distance)
            throw Error('missing or buried stone tread '+[i,u]);
        }
      }
      // The south wall once spanned the adjacent carriageway.
      const avenue=scene.children.filter(o=>o.name==='望江西路');
      const walls=[];
      scene.traverse(o=>{if(o.name==='南门沿路石挡墙'||o.name==='南门石挡墙')walls.push(o)});
      if(!avenue.length||!walls.length)throw Error('missing gate or road');
      for(const wall of walls){
        wall.updateWorldMatrix(true,false);
        const p=wall.geometry.attributes.position;
        for(let i=0;i<p.count;i++){
          const v=new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(wall.matrixWorld);
          v.y+=5;
          if(new THREE.Raycaster(v,down,0,10).intersectObjects(avenue,false).length)
            throw Error('south wall on asphalt '+[v.x,v.z]);
        }
      }
      const scatter=new Set();
      for(const mat of new Set(materials.map(o=>o.material))){
        const shader={uniforms:{},vertexShader:THREE.ShaderLib.lambert.vertexShader,
          fragmentShader:THREE.ShaderLib.lambert.fragmentShader};
        mat.onBeforeCompile(shader);
        const {mossMap,duff,canopy:mask}=shader.uniforms;
        if(!mossMap?.value?.image||!duff?.value?.image||!mask?.value?.image)
          throw Error('ground lost its shaded surface');
        scatter.add(duff.value);
      }
      if(scatter.size!==1)throw Error('paths and forest must share leaf litter');
      // Both side halls face into the courtyard. A world-aligned sign
      // will clip through a beam when the wing turns a quarter circle.
      for(const [name,side] of [['弥陀殿',1],['药师殿',-1]]){
        const plaque=scene.getObjectByName('开福寺 · '+name);
        if(!plaque||Math.abs(plaque.rotation.y-side*Math.PI/2)>.001)throw Error(name+' plaque turned away');
      }
      const stonework=new Set();
      let boards=0;
      scene.getObjectByName('开福寺 · 五进院落').traverse(o=>{
        if(o.name.startsWith('开福寺 · ')&&o.material?.map&&o.geometry?.parameters?.width){
          if(!(o.geometry.parameters.depth>.08))throw Error('flat temple sign '+o.name);
          const {normal,uv}=o.geometry.attributes;
          for(let i=0;i<normal.count;i++)if(normal.getZ(i)<-.5&&uv.getY(i)>.14)
            throw Error('mirrored title behind '+o.name);
          boards++;
        }
        if(!o.geometry?.getAttribute('ornament'))return;
        const shader={uniforms:{},vertexShader:THREE.ShaderLib.lambert.vertexShader,
          fragmentShader:THREE.ShaderLib.lambert.fragmentShader};
        o.material.onBeforeCompile(shader);
        const texture=shader.uniforms.kWear?.value;
        if(!texture?.generateMipmaps||texture.image.width>256)throw Error('temple surface tile');
        stonework.add(texture);
      });
      if(stonework.size!==1)throw Error('the two temple models must share one surface tile');
      if(boards!==10)throw Error('expected ten mounted temple signs, got '+boards);
      const arch=scene.getObjectByName('北门牌坊');
      // The photograph shows three unobstructed bays with four tall,
      // flat-topped pillars. Check the actual model and collision separately.
      arch.updateWorldMatrix(true,false);
      const point=(u,y,d)=>arch.localToWorld(new THREE.Vector3(u,y,d));
      const forward=new THREE.Vector3(0,0,-1).transformDirection(arch.matrixWorld);
      const through=(u,y)=>new THREE.Raycaster(point(u,y,2),forward,0,4).intersectObject(arch).length;
      for(const u of [-3.68,0,3.68]){
        if(through(u,1.4)||!through(u,4.44)||through(u+.4,4.88))throw Error('arch proportions '+u);
        for(let d=-2;d<=2;d+=.25){
          const {x,z}=point(u,0,d);
          if(!World.clear(x,z,.42))throw Error('blocked portal '+[u,d]);
        }
      }
      for(const u of [-5.14,-2.22,2.22,5.14]){
        const {x,z}=point(u,0,0),h=Math.abs(u)<3?10.52:9.65;
        if(World.clear(x,z,.3)||!through(u,h-.05)||through(u,h+.05))throw Error('misplaced pillar '+u);
      }
      const gateShader={uniforms:{},vertexShader:THREE.ShaderLib.lambert.vertexShader,
        fragmentShader:THREE.ShaderLib.lambert.fragmentShader};
      arch.material.onBeforeCompile(gateShader);
      if(!stonework.has(gateShader.uniforms.gateGrain?.value))throw Error('gate and temple should share stone grain');
      // The inn used to have a window sill across its front door and
      // floating lanterns across the sign. Check the rendered solids.
      const finishes=new Set();
      for(const [name,sign] of [['雪霁山庄','雪霁山庄匾'],['半边街 · 街口铺面','半边街牌']]){
        const shell=scene.getObjectByName(name);
        const board=shell.parent.children.find(o=>o.name===sign&&o.geometry.type==='PlaneGeometry');
        const map=shell.material.map;
        if(!board||!map||map.image.width>512||map.image.height>512)throw Error(name+' finish atlas');
        finishes.add(map);
        const attrs=shell.geometry.attributes;
        if(attrs.position.count!==attrs.uv.count||!attrs.uv.array.every(q=>q>0&&q<1))
          throw Error(name+' missing or invalid UVs');
        const front=board.getWorldDirection(new THREE.Vector3()).negate();
        for(const u of [-.4,.4]){
          const local=new THREE.Vector3(u*board.geometry.parameters.width,0,.6);
          const ray=new THREE.Raycaster(board.localToWorld(local),front,0,.7);
          const hits=ray.intersectObjects(shell.parent.children,false);
          if(hits[0]?.object!==board||!hits.some(h=>h.object!==board&&Math.abs(h.distance-.6)<.014))
            throw Error(sign+' hidden or floating at '+u);
        }
        // At handle height, look just outside either pull. No sill or
        // horizontal bar should jut out through the glass.
        for(const x of [-.3,.3]){
          const eye=shell.localToWorld(new THREE.Vector3(x,name==='雪霁山庄'?1.72:1.48,3.4));
          const hit=new THREE.Raycaster(eye,front,0,2).intersectObject(shell,false)[0];
          const d=name==='雪霁山庄'?2:2.26;
          if(!hit||Math.abs(shell.worldToLocal(hit.point).z-d-.093)>.005)throw Error(name+' door blocked');
        }
      }
      if(finishes.size!==1)throw Error('north gate facades must share one atlas');
      const wildflowers=scene.getObjectByName('山路花境');
      for(let i=0;i<wildflowers.count;i++){
        wildflowers.getMatrixAt(i,matrix);
        if(S.entranceYard(matrix.elements[12],matrix.elements[14]))throw Error('wildflowers in paved gate');
      }
      scene.traverse(o=>{
        if(o.name!=='入口须知')return;
        const frame=o.parent.children.find(c=>c.name==='入口须知框');
        if(!frame||Math.abs(o.position.y-frame.position.y)>.01)throw Error('notice off its frame');
      });
      // The circular paving and the service kiosk need a wider pad than
      // the ordinary station pin. Check both legs, including on slopes.
      const visitor=S.stations[25];
      for(let i=0;i<36;i++)for(const r of [3,5.38,8,11]){
        const angle=i*Math.PI/18;
        if(Math.abs(S.ground(visitor.x+r*Math.cos(angle),visitor.z+r*Math.sin(angle))-visitor.H)>.01)
          throw Error('uneven visitor plaza');
      }
      const monument=new THREE.Box3().setFromObject(scene.getObjectByName('祥云广场 · 石碑'));
      let legs=0;
      scene.traverse(o=>{
        if(o.name==='祥云广场 · 长凳'&&monument.intersectsBox(new THREE.Box3().setFromObject(o)))
          throw Error('seat intersects plaza monument');
        if(!/^西扩 · .* · 牌柱$/.test(o.name))return;
        const foot=o.localToWorld(new THREE.Vector3(0,-o.geometry.parameters.height/2,0));
        if(foot.y>S.ground(foot.x,foot.z))throw Error(o.name+' suspended above verge');
        legs++;
      });
      if(legs!==16)throw Error('missing western sign supports');
      const features={};
      for(const n of ['入口前场铺装','入口须知','入口花境','入口灯座','入口主标识','入口服务亭牌',
        '北门牌坊','北门牌坊题字','雪霁山庄匾','半边街牌','北门石球',
        '南门岗亭墙','南门蓝色遮阳棚','南门绿色铁栅','南门石挡墙','南门登山石阶','南门登山扶手',
        '南门标识牌面','南门岗亭牌',
        '西入口蓝牌','西入口蓝牌背板','西入口圆岗亭','西入口门亭','西入口道闸','西入口门亭牌','西入口林缘护栏',
        '祥云广场 · 服务木屋','祥云广场 · 花池','月季园 · 月季花丛','桃花岛 · 花冠','南坡花谷 · 林下花带','苇荡渔音 · 芦苇','苇荡渔音 · 观鸟木台'])features[n]=0;
      scene.traverse(o=>{
        if(!(o.name in features))return;
        const stairPart=o.name==='南门登山石阶'||o.name==='南门登山扶手';
        features[o.name]+=stairPart&&o.isInstancedMesh?o.count:1;
      });
      // Walk both landings, the zoo connectors and the fork under the arch.
      const footpaths=['北麓林廊','动物园南接道','动物园门下石径','园内石径','松鼠猴园观赏步道'];
      const paths=S.roads.filter(r=>footpaths.includes(r.name));
      if(new Set(paths.map(r=>r.name)).size!==footpaths.length)throw Error('missing park path');
      for(const road of paths){
        let prev;
        for(let i=1;i<road.points.length;i++){
          const [x,z]=road.points[i-1],[u,v]=road.points[i];
          const n=Math.ceil(Math.hypot(u-x,v-z)/.2);
          for(let j=0;j<=n;j++){
            const a=x+(u-x)*j/n,b=z+(v-z)*j/n,y=S.floor(a,b);
            if(!S.walkable(a,b)||!World.clear(a,b,.35))throw Error(road.name+' blocked '+[a,b,road.id]);
            if(prev!==undefined&&Math.abs(prev-y)>.18)throw Error(road.name+' ledge '+[a,b,prev,y]);
            prev=y;
          }
        }
      }
      for(const p of S.lookouts){
        const name='山顶眺台 · '+p.bearing+'°';
        const mesh=World.field.scene.getObjectByName(name);
        if(!mesh?.isInstancedMesh||mesh.count<21)throw Error('missing viewing deck '+name);
        if(!World.clear(p.x,p.z,.35)||Math.abs(S.floor(p.x,p.z)-p.y)>.08)throw Error('blocked '+name);
      }
      const top=S.stations[5],plaza=[];
      for(let i=0;i<40;i++){
        const t=i*Math.PI/20;
        plaza.push(S.floor(top.x+5.75*Math.cos(t),top.z+5.75*Math.sin(t)));
      }
      // The 4.0 rail used to cut the new stone compass in half.
      const crossing=[];
      const shore=S.stations[27],a=-.35;
      for(let i=3;i<=15;i++){
        const x=shore.x+i*Math.cos(a),z=shore.z+i*Math.sin(a);
        const rise=S.floor(x+Math.sin(a),z-Math.cos(a))-S.floor(x-Math.sin(a),z+Math.cos(a));
        if(Math.abs(rise)>.65)throw Error('桃花岛 path slopes into water at '+i);
      }
      for(let u=-5;u<=3;u+=.2)crossing.push(World.clear(top.x+u,top.z,.3));
      const oldWest={};
      for(const n of ['西扩湿地','木栈道桥面','祥云广场亲水栈道','桃花岛木栈道','祥云广场小木屋']){
        oldWest[n]=0;World.field.scene.traverse(o=>{if(o.name===n)oldWest[n]++});
      }
      for(let i=0;i<S.stations.length;i++){
        const s=S.stations[i],f=S.floor(s.x,s.z),t=S.trail(s.x,s.z,true);
        out.push({x:s.x,z:s.z,H:s.H,f,w:S.walkable(s.x,s.z),zone:S.zone(s.x,s.z),t,c:ParkRoute.clear(s.x,s.z,.24)});
      }
      const from=S.stations[22],bad=[];
      for(let i=0;i<S.stations.length;i++){
        const q=ParkRoute.plan(from.x,from.z,i),s=S.stations[i];
        if(!q||Math.hypot(q.at(-1)[0]-s.x,q.at(-1)[1]-s.z)>.6)bad.push(i);
      }
      const shuttleBad=[],rideBad=[];
      for(let i=0;i<S.stations.length;i++){
        const st=S.stations[i],h=Waypoint.shuttleStop(st);
        if(!h||Math.hypot(h.x-st.x,h.z-st.z)>128)shuttleBad.push(i);
        if(!ParkRoute.rideTo(from.x,from.z,[st.x,st.z],i))rideBad.push(i);
      }
      for(const i of [41,42,43]){
        for(const [a,b] of [[36,i],[i,36]]){
          const src=S.stations[a],dst=S.stations[b];
          const ride=ParkRoute.rideTo(src.x,src.z,[dst.x,dst.z],b);
          if(!ride||Math.hypot(ride.at(-1)[0]-dst.x,ride.at(-1)[1]-dst.z)>.6)
            throw Error('zoo ride stops short '+[a,b,ride?.at(-1)]);
        }
      }
      // A single total tree count misses large empty stretches in the west park.
      // Sample an 8 m grid, excluding roads, water, plazas and summit viewpoints.
      // This measures proximity to rendered trunks, not botanical canopy cover.
      const coverage=(()=>{
        const x0=-2456,z0=-1152,nx=485,nz=256,near=new Uint8Array(nx*nz);
        const matrix=new THREE.Matrix4();
        for(const o of World.field.scene.children)if(o.name==='乔木')for(let i=0;i<o.count;i++){
          o.getMatrixAt(i,matrix);
          const m=matrix.elements;
          if(Math.hypot(m[4],m[5],m[6])<=2.4)continue;
          const a=(m[12]-x0)/8,b=(m[14]-z0)/8;
          for(let u=Math.max(0,Math.ceil(a-1.2));u<nx&&u<=a+1.2;u++)
            for(let v=Math.max(0,Math.ceil(b-1.2));v<nz&&v<=b+1.2;v++)
              if(Math.hypot(a-u,b-v)*8<9.5)near[u+v*nx]=1;
        }
        const park=[0,0],slope=[0,0];
        for(let u=0;u<nx;u++)for(let v=0;v<nz;v++){
          const x=x0+8*u,z=z0+8*v,h=S.floor(x,z);
          const area=x< -980&&h<=52?park:h>80&&h<=185?slope:null;
          if(!area||S.basin(x,z,1.02)||S.yard(x,z)||S.board(x,z)||S.trail(x,z,true)<1||S.entranceYard(x,z))continue;
          area[0]++;area[1]+=near[u+v*nx];
        }
        return {park,slope};
      })();
      let ntree=0,canopy=0,ferns=0;
      for(const o of World.field.scene.children){if(o.name==='乔木')ntree+=o.count;if(o.name==='林冠')canopy+=o.count;if(o.name==='林下蕨丛')ferns+=o.count;}
      const c=World.cam;Object.assign(c,{x:from.x,z:from.z,y:1.62+S.floor(from.x,from.z)});
      let steps=0,stalled=0;const q=ParkRoute.plan(from.x,from.z,21);
      for(let t=0;t<420/ParkRoute.units(c.place)&&steps<q.length-1;t++){
        while(steps<q.length-1&&Math.hypot(q[steps][0]-c.x,q[steps][1]-c.z)<.8)steps++;
        if(steps>=q.length-1)break;
        c.yaw=Math.atan2(q[steps][0]-c.x,c.z-q[steps][1]);
        if(World.walk(0,1,1/30,false)<1e-5)stalled++;
      }
      const bb=S.zooBridge,bi=bb.mast,bp0=bb.pts[0],bp1=bb.pts[bb.pts.length-1];
      const bridgePlan=ParkRoute.planTo(bp0[0],bp0[1],bp1);
      const bridge={deck:+((bb.ys[bi]+.04)/S.scale).toFixed(2),len:+bb.total.toFixed(0),n:bb.pts.length,rise:+(bb.ys[bi]-S.ground(bb.pts[bi][0],bb.pts[bi][1])).toFixed(1),
        floor:+(S.floor(bb.pts[bi][0],bb.pts[bi][1])-bb.ys[bi]).toFixed(2),plan:bridgePlan?bridgePlan.length:0};
      const tt=S.tower,ta=tt.start-.09,tb=tt.start+5.42;
      const tg=[tt.x+Math.cos(ta)*(tt.stairOut+.5),tt.z+Math.sin(ta)*(tt.stairOut+.5)];
      const td=[tt.x+Math.cos(tb)*3.6,tt.z+Math.sin(tb)*3.6];
      const towerClimb={gate:S.walkable(tg[0],tg[1]),gateFloor:+S.floor(tg[0],tg[1]).toFixed(1),top:S.walkable(td[0],td[1]),topFloor:+S.floor(td[0],td[1]).toFixed(1),topY:tt.top};
      return {coverage,plaza,crossing,lava:[flow.count,S.anchors.rock.length,inView],n:S.stations.length,peak:S.peak,floorPeak:S.floor(S.stations[5].x,S.stations[5].z),out,bridge,towerClimb,xiangyun:[S.stations[25].x,S.stations[25].z,S.stations[25].H],
        range:[Math.min(...S.stations.map(s=>s.H)),Math.max(...S.stations.map(s=>s.H))],
        names:S.stations.slice(12,20).map(s=>s.name),bad,ntree,canopy,ferns,
        route:+S.roadMetres.toFixed(0),bounds:[S.westEdge,S.bank(0),S.north,S.limit],tower:S.tower.x+','+S.tower.z,
        walked:{steps,stalled,stopped:steps>=q.length-1},shuttleBad,rideBad,
        towerGap:+(S.tower.base-S.floor(S.tower.x,S.tower.z)).toFixed(2),oldWest,
        start,entrance,spawnPlan:!!spawnPlan,spawnClear:World.clear(entrance.x,entrance.z,.35),features,
        spawns,gatesH:S.gateSites.map(g=>+S.floor(g.x,g.z).toFixed(1)),
        gates:S.gateSites.length,avenue:S.roads.find(r=>r.name==='北门入口大道')?.width,
        approach:S.roads.find(r=>r.kind==='approach')?.width,southGate:S.southGate};
    });
    assert.deepEqual(errors,[]);
    assert.equal(data.n,44);assert.equal(data.peak,213);assert.equal(data.floorPeak,213);
    assert.deepEqual(data.names,['西岭远眺','山塝','北山塝','月季园','山冲','银杏路','塘稍小郢','苇荡渔音']);
    assert.deepEqual(data.range,[29.4,213]);assert.deepEqual(data.bad,[]);assert.equal(data.route,3059);
    const {park,slope}=data.coverage;
    console.log('Dashu trunk proximity [total, near]',data.coverage);
    assert.ok(park[1]>.82*park[0]&&slope[1]>.89*slope[0],'large gaps between forest stands');
    assert.ok(data.ntree>=20000&&data.canopy>=80000&&data.ferns>=4000,'forest density');
    assert.ok(data.walked.steps>30&&data.walked.stalled===0,'walk '+JSON.stringify(data.walked));
    assert.deepEqual(data.shuttleBad,[],'shuttle stops');assert.deepEqual(data.rideBad,[],'bike routes');
    assert.equal(data.bridge.n,61);assert.ok(data.bridge.len>=360&&data.bridge.len<=380,'bridge length');assert.equal(data.bridge.deck,81.5,'tower deck elevation');assert.ok(data.bridge.rise>10&&data.bridge.rise<12,'deck clearance at tower');assert.equal(data.bridge.floor,0);assert.ok(data.bridge.plan>100,'bridge plan');
    for(const s of data.out){assert.ok(s.w&&s.zone!=null&&s.c&&Math.abs(s.f-s.H)<.15);assert.ok(s.t<2);}
    for(let i=0;i<44;i++)assert.ok(data.out[i].zone===i,i);
    assert.ok(data.tower);assert.ok(data.bounds[1]-data.bounds[0]===3880);
    assert.deepEqual(data.xiangyun,[-1485.9,-245.3,39.2],'祥云广场 is at the real 枫林路 entrance');
    assert.deepEqual(data.towerClimb,{gate:true,gateFloor:211,top:true,topFloor:229,topY:229},'TV tower spiral stair + ring lookout are walkable');
    // TV tower/service hall now sit on the 5.0 211 m pad, not the old 213 m
    // (4.0 262 m) datum; the 4.0 WestPark lake/boardwalk overlay is gone.
    assert.equal(data.towerGap,0,'TV tower base sits on the ground');
    for(const [k,v] of Object.entries(data.oldWest))assert.equal(v,0,k+' old 4.0 WestPark leftover');
    assert.equal(data.start.entrance,22);
    assert.ok(Math.hypot(data.start.x-data.entrance.x,data.start.z-data.entrance.z)<.05,'default spawn is the forecourt entrance');
    assert.ok(Math.abs(data.start.yaw-data.entrance.yaw)<.001,'default spawn faces the gate');
    assert.ok(data.spawnPlan&&data.spawnClear,'entrance is path-plannable and clear');
    assert.equal(data.gates,3);assert.equal(data.avenue,8.4);assert.equal(data.approach,6.4);
    assert.equal(data.southGate.x,-60.6);assert.equal(data.southGate.z,557.5);assert.equal(data.southGate.y,57.5);
    assert.deepEqual(data.gatesH,[38,57.5,39.2]);  // north 38.0, south 57.5 (back on its DEM point), west 39.2
    for(const sp of data.spawns)assert.ok(sp.walk&&sp.clear&&sp.plan,'entrance spawn '+sp.i);
    // Real north arch, 雪霁山庄 and 半边街 replace the invented uniform gate.
    assert.equal(data.features['北门牌坊'],1);
    assert.ok(data.features['北门牌坊题字']>=2,'蜀山森林公园 inscription front/back');
    assert.ok(data.features['雪霁山庄匾']>=2,'雪霁山庄 plaque');
    assert.ok(data.features['半边街牌']>=1,'半边街 shopfront');
    assert.equal(data.features['北门石球'],4);
    // South is a narrow climbing lane flanked by high stone banks, with the
    // booth on the right retaining wall and a name sign over the lane.
    assert.equal(data.features['南门岗亭墙'],1);
    assert.equal(data.features['南门蓝色遮阳棚'],0,'park-style canopy removed');
    assert.equal(data.features['南门绿色铁栅'],0,'old open rail removed');
    assert.ok(data.features['南门石挡墙']>=10,'stone banks flank both sides');
    assert.ok(data.features['南门登山石阶']>=24,'stone stairs climb behind the gate');
    assert.ok(data.features['南门登山扶手']>=16,'stair handrails');
    assert.ok(data.features['南门标识牌面']>=2);
    assert.ok(data.features['南门岗亭牌']>=1);
    // West is the real 大蜀山西出入口: blue tree sign, round kiosk, gate booth,
    // raised yellow barrier and green fence.
    assert.ok(data.features['西入口蓝牌']>=2,'大蜀山西出入口 blue sign');
    assert.ok(data.features['西入口蓝牌背板']>=1);
    assert.ok(data.features['西入口圆岗亭']>=1);
    assert.ok(data.features['西入口门亭']>=1);
    assert.ok(data.features['西入口道闸']>=1);
    assert.equal(data.features['西入口林缘护栏'],1,'one instanced western fence');
    // West-expansion upgrades: 祥云广场 visitor cabin/planters, rose garden,
    // peach blossom grove and the reed-wetland viewing deck.
    assert.ok(data.features['祥云广场 · 服务木屋']>=1,'祥云广场 visitor cabin');
    assert.ok(data.features['祥云广场 · 花池']>=1,'祥云广场 flower beds');
    assert.ok(data.features['月季园 · 月季花丛']>=1,'月季园 rose clusters');
    assert.ok(data.plaza.every(y=>Math.abs(y-data.peak)<.01),'unsupported plaza rim');
    assert.ok(data.crossing.every(Boolean),'summit boardwalk cut by old railing');
    assert.equal(data.features['南坡花谷 · 林下花带'],1);
    assert.ok(data.features['桃花岛 · 花冠']>=1,'桃花岛 blossom crowns');
    assert.ok(data.features['苇荡渔音 · 芦苇']>=1,'苇荡渔音 reeds');
    assert.ok(data.features['苇荡渔音 · 观鸟木台']>=1,'苇荡渔音 viewing deck');
    assert.ok(data.features['入口前场铺装']>=3,'forecourt paving at three entrances');
    assert.ok(data.features['入口须知']>=4,'notice boards remain at north and west');
    assert.ok(data.features['入口灯座']>=6,'entrance lamps');
    assert.ok(data.features['入口花境']>=1,'entrance flower beds');
    assert.equal(data.features['入口主标识'],0,'invented main sign removed');
    assert.equal(data.features['入口服务亭牌'],0,'invented kiosk removed');
    // Test the occupied spans between posts, not just the obvious pillars.
    // Place the player at each approach and advance the same control loop
    // as the joystick. Keep these after the checks of the initial camera.
    await page.evaluate(()=>{
      const S=Shushan,scene=World.field.scene,avenue=scene.children.filter(o=>o.name==='望江西路');
      const wall=scene.getObjectByName('南门沿坡护栏'),matrix=new THREE.Matrix4(),down=new THREE.Vector3(0,-1,0);
      for(const name of ['北门石基铁艺护栏','南门沿坡护栏','西入口林缘护栏']){
        const rail=scene.getObjectByName(name);
        if(!rail?.isInstancedMesh||rail.count<100||rail.count>1300)throw Error('gate batch '+name+' '+rail?.count);
      }
      for(let k=0;k<wall.count;k++){
        wall.getMatrixAt(k,matrix);
        const pos=new THREE.Vector3().setFromMatrixPosition(matrix).applyMatrix4(wall.matrixWorld);
        pos.y+=4;
        if(new THREE.Raycaster(pos,down,0,10).intersectObjects(avenue)[0])throw Error('south rail on avenue');
      }
      // Exercise both sides of Fenglin and all four outer roads. Every
      // break away from the three authored gates must land on a real path.
      const fences=scene.children.filter(o=>o.name==='大蜀山 · 林缘围栏');
      if(!fences.length||fences.length>145||fences.some(o=>!o.isInstancedMesh)||
         fences.reduce((n,o)=>n+o.count,0)>22000)throw Error('perimeter batch budget');
      let length=0,prev,gates=0;
      for(const {x,z,a,b,d} of S.perimeter){
        if(prev){
          const gap=Math.hypot(x-prev[0],z-prev[1]);
          if(gap>50)gates++;
          else if(gap>11||gap>.05&&S.trail((x+prev[0])/2,(z+prev[1])/2,true)>.8)
            throw Error('unmapped fence break '+[x,z,gap]);
        }
        prev=[x+a,z+b];
        const len=Math.sqrt(d);
        length+=len;
        for(let k=0;k<len;k+=.75){
          const u=x+a*k/len,v=z+b*k/len;
          if(S.trail(u,v)<1.8||S.basin(u,v,1.01)||World.clear(u,v)||ParkRoute.clear(u,v,.5))
            throw Error('perimeter on water, blocks path or missing collision '+[u,v]);
        }
      }
      if(gates!==2||length<12000||length>12600)throw Error('incomplete park perimeter '+[gates,length]);
      for(const name of ['望江西路','枫林路','玉兰大道','长江西路']){
        if(!scene.children.some(o=>o.name===name))throw Error('missing perimeter road '+name);
      }
      const bike=S.defaultBike();
      if(!World.clear(bike.x,bike.z,.65)||S.carriageGap(bike.x,bike.z)<.65)throw Error('bike blocks north gate');
      for(const [i,threshold,sideU,sideD] of [[22,0,6.67,3],[23,0,4.5,13],[24,1,8,5],[36,-19,20.37,-15]]){
        const g=S.gateSites.find(g=>g.i===i)??{...S.stations[i],yaw:0,spawn:0};
        const c=Math.cos(g.yaw),s=Math.sin(g.yaw);
        const point=(u,d)=>({x:g.x+c*u-s*d,z:g.z+s*u+c*d});
        const depth=()=>c*(cam.z-g.z)-s*(cam.x-g.x);
        const place=(u,d)=>{
          const {x,z}=point(u,d);
          if(!World.clear(x,z))throw Error('test approach blocked '+[i,u,d]);
          Object.assign(cam,{x,z,yaw:g.yaw,y:World.footing(x,z)+1.62,blocked:false});
        };
        // The narrow centre stays open in both directions, even on slopes.
        for(let d=g.spawn;d>=threshold-4;d-=.15){
          const {x,z}=point(0,d);
          if(!World.clear(x,z,.52))throw Error('gate lane blocked '+[i,d]);
        }
        for(const sign of [-1,1]){
          place(sign*sideU,sideD);
          for(let k=0;k<50;k++)World.walk(0,1,.05,false);
          if(depth()<threshold-.2)throw Error('walked through rail '+[i,sign,depth()]);
        }
        place(0,g.spawn);
        for(let k=0;k<(g.spawn-threshold+3)*7/ParkRoute.units(cam.place);k++)World.walk(0,1,.05,false);
        if(depth()>threshold-2)throw Error('walk stopped short '+i);
        place(0,g.spawn);
        FieldDrive.navigate({...point(0,threshold-5),name:'门内'});
        let frames=0;
        while(FieldDrive.cruise&&++frames<110)FieldDrive.step(0,0,.05);
        if(!frames||FieldDrive.cruise||!cam.ride||cam.blocked||Math.abs(depth()-threshold+5)>.05)
          throw Error('gate detour '+[i,frames,depth()]);
        place(sideU,sideD);
        for(let k=0;k<62&&!cam.blocked;k++)FieldDrive.step(0,1,.05);
        if(!cam.blocked||depth()<threshold-.2)throw Error('rode through rail '+[i,depth()]);
        $('tripWalk').click();
      }
    });
    // The first fork used to look like the end of the road even when
    // routing succeeded. Verify the top surface beyond all three gates.
    const survey=await page.evaluate(()=>{
      const S=Shushan,drive=[],other=[];
      World.field.scene.traverse(o=>{
        if(!o.isMesh||!/^(山路|林地|远山)$/.test(o.name))return;
        (o.material.customProgramCacheKey().startsWith('summitRoad-')?drive:other).push(o);
      });
      const pavement=Trail.pathIndex(THREE,drive),bed=Trail.pathIndex(THREE,other);
      function walk(points,surfaced=false){
        const [x,z]=points[0];
        Object.assign(cam,{x,z,y:World.footing(x,z)+1.62,blocked:false});
        let total=0;
        for(const [u,v] of points.slice(1)){
          const length=Math.hypot(u-cam.x,v-cam.z),n=Math.ceil(length/.8);
          cam.yaw=Math.atan2(u-cam.x,cam.z-v);
          // Same substeps, sliding, terrain and collider checks as the joystick.
          for(let j=0;j<n;j++){
            const y=cam.y;
            World.walk(0,1,length/n/(3.05*ParkRoute.units(cam.place)),false);
            if(Math.abs(cam.y-y)>.85)throw Error('abrupt height change '+[cam.x,cam.z,y,cam.y]);
            if(surfaced&&pavement(cam.x,cam.z,-999)<=bed(cam.x,cam.z,-999))
              throw Error('lost paved approach '+[cam.x,cam.z]);
          }
          if(Math.hypot(cam.x-u,cam.z-v)>.005)throw Error('stopped '+[cam.x,cam.z]+' towards '+[u,v]);
          total+=length;
        }
        return total;
      }
      const north=S.roads.find(r=>r.kind==='approach').points;
      for(const branch of [[[420.3,-773.7],[400.13,-736.8]],[[436.26,-801.61],[447.35,-818.67]]])
        walk([...north,...branch],true);
      walk([[-85.4,544.5],[-132.38,519.29]],true);
      walk([[-1787.2,-867.8],[-1778.23,-852.52],[-1756.57,-828.47]],true);
      // Keep the map bounds solid. Trim only points on the outer limit.
      const inside=([x,z])=>x> -2460&&x<1420&&z> -1160&&z<900;
      let metres=0;
      for(const r of S.roads){
        const points=r.points.filter(inside);
        if(points.length<2)throw Error('empty path '+[r.id,r.name]);
        try{metres+=walk(points)}catch(e){throw Error([r.id,r.name,r.kind]+' '+e.message)}
      }
      // Check both levels at the same coordinates, including auto-ride.
      walk([[192.7,-1078],[192.9,-1057]]);
      if(cam.y<34||World.clear(194,-1067))throw Error('lost upper deck or railing');
      // Compare visual tyre contact to the actual boards, not to the
      // walking grade hidden underneath. The same x,z also has a road.
      const span=World.field.scene.getObjectByName('北麓林廊 · 三向步阶');
      const axleX=192.8,axleZ=-1067;
      const deck=new THREE.Raycaster(new THREE.Vector3(axleX,35,axleZ),new THREE.Vector3(0,-1,0),0,4).intersectObject(span)[0];
      if(!deck||Math.abs(FieldDrive.surface(axleX,axleZ)-deck.point.y)>.002)throw Error('vehicle contact inside bridge');
      walk([[176,axleZ],[axleX,axleZ]]);
      if(Math.abs(FieldDrive.surface(axleX,axleZ)-World.footing(axleX,axleZ))>.001)throw Error('deck offset below bridge');
      walk([[axleX,axleZ],[210,axleZ]]);
      FieldDrive.navigate({name:'桥下',x:176,z:-1067});
      let frames=0;
      while(FieldDrive.cruise&&++frames<200){
        FieldDrive.step(0,0,.05);
        if(cam.y>33||cam.blocked)throw Error('ride jumped to bridge or blocked');
      }
      if(!frames||!cam.ride||Math.hypot(cam.x-176,cam.z+1067)>.25)throw Error('bridge underpass '+[frames,cam.x,cam.z]);
      $('tripWalk').click();
      return {roads:S.roads.length,metres:Math.round(metres),frames};
    });
    console.log('Dashu road walk',survey);
    await page.evaluate(()=>document.getElementById('minimap').click());
    await page.waitForSelector('#walkMap',{timeout:5000});
    assert.ok(await page.locator('#walkChart').isVisible());
    await page.click('#mapStops');
    await page.waitForSelector('[data-stop]',{timeout:5000});
    assert.equal(await page.locator('[data-stop]').count(),44,'station picker list');
    assert.equal(await page.evaluate(()=>!!World.field.scene.getObjectByName('夏夜 · 林缘流萤')),false);
    await page.goto(new URL('/?map=night&season=winter&v=5',site).href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.XY_ENTERED&&ready&&!dialog.open,null,{timeout:90000});
    assert.ok(await page.evaluate(()=>cam.place===5&&!!World.field.scene.getObjectByName('入口暖光')),'winter night entrance');
    assert.equal(await page.evaluate(()=>!!World.field.scene.getObjectByName('夏夜 · 林缘流萤')),false);
    for(const reduced of [false,true]){
      await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});
      await page.goto(new URL('/?map=night&season=summer&v=5',site).href,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.XY_ENTERED&&ready&&!dialog.open,null,{timeout:90000});
      const report=await page.evaluate(async()=>{
        const {scene}=World.field,grass=scene.getObjectByName('林缘 · 风草');
        const lights=scene.getObjectByName('夏夜 · 林缘流萤');
        const {x,z}=Shushan.stations.find(s=>s.name==='西扩北塘');
        Object.assign(cam,{x,z,y:World.footing(x,z)+1.62,yaw:.415,pitch:.025,bob:0,sway:0});
        const veil=scene.getObjectByName('林间 · 光束与流雾');
        const patches=veil.geometry.attributes.root;
        if(veil.material.depthWrite||!veil.material.depthTest||patches.count>81)
          throw Error('unbounded or opaque woodland light');
        const level=(frame,mm=World.wide,capture=false)=>{
          Object.assign(cam,{frame,mm});
          World.draw(6,World.flock(6),null,1,capture);
          const value=lights.visible?lights.material.uniforms.level.value:0;
          if(veil.visible!==lights.visible||veil.visible&&veil.material.uniforms.level.value!==value)
            throw Error('woodland light leaked into the finder');
          return value;
        };
        const outside=level(1),revision=grass.geometry.attributes.anchor.version;
        // The forest only submits the mist quad at night. The daylight
        // shafts must not be drawn under the moon.
        if(veil.geometry.index.count!==6)throw Error('visible shafts at night');
        const shader={uniforms:{},vertexShader:THREE.ShaderLib.lambert.vertexShader,
          fragmentShader:THREE.ShaderLib.lambert.fragmentShader};
        scene.getObjectByName('林地').material.onBeforeCompile(shader);
        const map=shader.uniforms.trunkMatte.value,texels=map.image.data,revisionAtRest=map.version;
        if(texels.length!==65536||!texels.some(k=>k>190))throw Error('missing tree contact shadows');
        const original=texels.slice();
        const first=patches.array.slice(),initial=patches.version;
        const lifting=level(.84),finder=level(World.finderFrame,100),zoom=level(1,600);
        const shutter=level(1,World.wide,true),back=level(1);
        const stable=revision===grass.geometry.attributes.anchor.version;
        const shared=grass.geometry.attributes.anchor===lights.geometry.attributes.anchor;
        const time=lights.material.uniforms.seconds.value;
        if(initial!==patches.version)throw Error('stationary player regenerated the mist grid');
        if(map.version!==revisionAtRest)throw Error('tree shadows rebuilt while raising the lens');
        if(outside){
          cam.x+=36;cam.y=World.footing(cam.x,z)+1.62;level(1);
          if(map.version===revisionAtRest||!texels.some((v,k)=>v!==original[k]))throw Error('stationary trunk shadows after walking');
          if(patches.version===initial)throw Error('mist grid failed to follow the walk');
          cam.x=x;cam.y=World.footing(x,z)+1.62;level(1);
          if(texels.some((v,k)=>v!==original[k]))throw Error('trunk shadows moved on return');
          if(first.some((v,k)=>v!==patches.array[k]))throw Error('return to clearing moved the light');
        }
        cam.y+=20;
        const above=level(1);
        cam.y-=20;
        const shot=await World.expose(6,null,100,false,null).image;
        return {outside,lifting,finder,zoom,shutter,back,above,stable,shared,time,jpeg:shot.src.startsWith('data:image/jpeg')};
      });
      const on=reduced?0:1;
      assert.ok(Math.abs(report.lifting-.48*on)<1e-5);
      assert.deepEqual(report,{outside:on,lifting:report.lifting,finder:0,zoom:0,shutter:0,back:on,above:0,stable:true,shared:true,time:6*on,jpeg:true});
      if(!reduced){
        // Sample the rendered scene without HUD, hands or birds. These wide
        // bounds guard against both crushed foliage and a blue daylight cast.
        const light=await page.evaluate(()=>{
          const thumbnail=document.createElement('canvas');
          thumbnail.width=160;thumbnail.height=100;
          const ctx=thumbnail.getContext('2d',{willReadFrequently:true});
          function read(name,yaw,pitch,forward,right){
            const s=Shushan.stations.find(s=>s.name===name);
            const x=s.x+forward*Math.sin(s.yaw)+right*Math.cos(s.yaw);
            const z=s.z-forward*Math.cos(s.yaw)+right*Math.sin(s.yaw);
            Object.assign(cam,{x,z,y:World.footing(x,z)+1.62,yaw,pitch,frame:1,mm:World.wide,bob:0,sway:0});
            World.project();World.draw(6.5,[],null);
            ctx.drawImage(canvas,0,0,160,100);
            const data=ctx.getImageData(0,0,160,100).data;
            let sum=0,black=0,blue=0;
            for(let i=0;i<data.length;i+=4){
              const y=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2];
              sum+=y;if(y<10)black++;
              blue+=data[i+2]-data[i];
            }
            const count=data.length/4;
            return {mean:sum/count,shadow:black/count,cast:blue/count};
          }
          return {woods:read('西峰云台',.25,.018,7,0),pond:read('西扩北塘',.475,.038,2.5,-2.9)};
        });
        const {woods,pond}=light;
        assert.ok(woods.mean>24&&woods.shadow<.16,'lost forest detail '+JSON.stringify(light));
        assert.ok(pond.mean>44&&pond.mean<64&&pond.cast<35&&pond.mean>woods.mean+7,
          'moonlight balance '+JSON.stringify(light));
        console.log('PASS night shade and open shoreline',light);
      }
    }
    console.log('PASS summer night meadow, lift, exposure, motion preference and seasonal limits');
    assert.deepEqual(errors,[]);
    console.log('PASS Dashu 5.0 live: 44 stations, routes, walk, forest density, minimap',JSON.stringify({lava:data.lava,trees:data.ntree,canopy:data.canopy,ferns:data.ferns,route:data.route}));
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
