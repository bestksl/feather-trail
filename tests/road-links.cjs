// Run with python3 tests/loopback.py tests/road-links.cjs.
// Check the actual walker in both directions AND the junction beyond each end.
// Sampling the centre of every road alone cannot catch disconnected spurs.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const maps=['woods','orchard','niujiao','autumn','shushan','night','laoshan','hengpaitou'];
(async()=>{
  const browser=await chromium.launch();
  const errors=[];
  try{
    const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390},serviceWorkers:'block'});
    page.on('pageerror',e=>errors.push(e.message));
    for(const site of maps){
      if(process.env.MAPS&&!process.env.MAPS.split(',').includes(site))continue;
      const id=maps.indexOf(site);
      await page.goto(new URL('/?map='+site+'&v=5&season=summer',process.argv[2]).href,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(p=>typeof ready!=='undefined'&&ready&&!dialog.open&&cam.place===p,id,{timeout:90000});
      const report=await page.evaluate(id=>{
        const T=Trail,lines=[],mountain=id===4||id===5,{hypot,abs,PI}=Math;
        const add=(points,name='',width=2.4)=>lines.push({points,name,width});
        const samples=(a,b,f,step=1)=>{
          const n=Math.ceil((b-a)/step);
          return Array.from({length:n+1},(_,j)=>f(a+(b-a)*j/n));
        };
        if(!id&&TrailGS.active)add([[0,2.4],[0,14]],'林荫步道');
        else if(id<2)for(const line of T.creekLines(id,samples))add(line);
        else if(id===2){
          for(const line of T.outerPaths2)add(line);
          for(const f of [T.path,z=>T.far(z,2)+2.45,()=>-20.4,()=>21.4])add(samples(-98,100,z=>[f(z),z],.4));
          for(const z of T.bridgesAt(2))add([[-49,z],[z===-5?21.4:49,z]]);
          add(T.paiWalk);add([[0,100.2],[0,118]],'横城湖栈桥');
          add(samples(0,PI*2,t=>T.lake2.point(t,1.1),.03));
        }else if(id===3){
          for(const line of T.outerPaths3)add(line);
          for(const f of [T.lakeRoad,T.parkRoad,T.inland])add(samples(-122,122,x=>[x,f(x)],.4));
          for(const s of [-1,1]){
            add(samples(9.7,196,z=>[s*T.avenue(z),z],.4));
            add([[s*26,9.7],[s*26,104]]);
            add([[s*48,10],[s*48,-17]],'湖畔码头');
          }
          add([[0,9.7],[0,116]]);add([[0,167.5],[0,196]]);
          add(samples(104,196,z=>[T.redTrail(z),z],.5));
          add(samples(0,PI*2,t=>T.lake3.point(t,1.12),.03));
          add([[0,115.2],[0,132]],'荷风栈道');
        }else if(mountain){
          const surfaces=new Set();
          for(const road of Shushan.roads){
            add(road.points,road.name||road.kind,road.width);
            surfaces.add(road.points);
          }
          // Navigation also crosses the zoo plaza and the Kaifu courtyards.
          for(const path of Shushan.network)if(!surfaces.has(path))add(path,'院内通道');
        }else if(id===6){
          for(const line of [...Laoshan.lanes,Laoshan.ringRoad])
            add(line.map(([x,z])=>[x,Laoshan.worldZ(z)]));
          for(const line of Laoshan.shoreRoutes())add(line);
        }else{
          Heng.chart({g:document.createElement('canvas').getContext('2d'),line(){},
            route:p=>add(p),samples,px:x=>x,pz:z=>z,dots:false});
        }
        const inside=([x,z])=>!mountain||x> -2459.95&&x<1419.95&&z> -1159.95&&z<899.95;
        const near=([x,z],[a,b],r)=>hypot(x-a,z-b)<r;
        function destination(p,name){
          if(!id&&TrailGS.active)return true; // linear photo scan, fixed camera bounds
          if(id===2||id===3)return T.board(...p,id);
          if(mountain){
            // The gate aisles empty onto broad paving. The ramp connects
            // to the temple's local grid and the zoo drive to its forecourt.
            if(Shushan.stations.some(o=>near(p,[o.x,o.z],1)))return true;
            if(name==='山门前场'&&Shushan.court(...p))return true;
            return name==='院内通道'&&near(p,Shushan.axis(0,266),.1); // main hall
          }
          if(id===6){
            const ends=[[-234,-672],[-431,-292],[-247,-285],[40,-150],[-8,-807],[-451,-131],[-121,30],[20,88]];
            return ends.some(([x,z])=>near(p,[x,Laoshan.worldZ(z)],1));
          }
          return id===7&&T.parks[7].stations.some(o=>near(p,[o.x,o.z],1));
        }
        function joins(x,z,self){
          for(const line of lines)if(line!==self){
            for(let j=1;j<line.points.length;j++){
              const [a,b]=line.points[j-1],[u,v]=line.points[j],dx=u-a,dz=v-b;
              const f=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
              if(hypot(x-a-f*dx,z-b-f*dz)<line.width/2+.45)return true;
            }
          }
          return false;
        }
        let meters=0,terminals=0;
        const gaps=[],blocks=[];
        for(const [i,line]of lines.entries()){
          const {points,name}=line;
          if(!near(points[0],points.at(-1),.5))for(const p of [points[0],points.at(-1)]){
            // Figure-eight tracks sometimes end at their own interior junction.
            if(points.slice(1,-1).some(q=>near(p,q,.01)))continue;
            if(!inside(p)||joins(...p,line))continue;
            if(destination(p,name))terminals++;
            else gaps.push([i,name,p]);
          }
          for(const route of [points,[...points].reverse()]){
            let start=true;
            for(let j=1;j<route.length;j++){
              const [x,z]=route[j-1],[u,v]=route[j],dx=u-x,dz=v-z,d=hypot(dx,dz),n=Math.ceil(d/.24);
              for(let k=0;k<n;k++){
                const a=x+dx*k/n,b=z+dz*k/n,c=x+dx*(k+1)/n,h=z+dz*(k+1)/n;
                if(!inside([a,b])||!inside([c,h])){start=true;continue}
                if(start)Object.assign(cam,{x:a,z:b,y:World.footing(a,b)+1.62,blocked:false});
                cam.yaw=Math.atan2(dx,-dz);
                World.walk(0,1,d/n/(TrailGS.active?1.94:3.05)/ParkRoute.units(cam.place),false);
                if(hypot(cam.x-c,cam.z-h)>.003){
                  if(blocks.length<12)blocks.push([i,name,+cam.x.toFixed(2),+cam.z.toFixed(2),cam.steep]);
                  start=true;
                }else{meters+=d/n;start=false}
              }
            }
          }
        }
        return {routes:lines.length,meters:Math.round(meters),terminals,gaps,blocks};
      },id);
      console.log(site,JSON.stringify(report));
      if(!report.routes||!report.meters||report.gaps.length||report.blocks.length)errors.push(site);
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
