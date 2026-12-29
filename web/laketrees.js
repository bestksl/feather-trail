// Autumn park trees. Keep the branch contact points independent of random
// foliage and display density so the same coordinates work for AF and physics.
const LakeTrees=(()=>{
  const T=THREE, V=T.Vector3;
  const seats=[
    [-1.94,2.42,3.70],[1.65,2.09,1.91],[6.27,2.59,4.02],
    [-5.30,1.97,9.18],[2.96,2.31,16.05]
  ];
  function perches(){return seats.map(p=>p.slice())}
  // Reuse the region of the scanned Jacaranda texture containing the bole.
  // Mirrored repeat keeps seams out of the long limbs and broad root flares.
  function bark(source){
    const c=document.createElement('canvas');c.width=384;c.height=448;
    const w=source.width/620,h=source.height/620;
    c.getContext('2d').drawImage(source,110*w,300*h,141*w,172*h,0,0,384,448);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
    tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping;tex.anisotropy=2;
    return tex;
  }
  // One cutout per spray, with an actual stem, pointed blades and a pale midrib.
  // Root of the spray is the middle of the bottom edge of the instanced plane.
  function spray(random){
    const c=document.createElement('canvas');c.width=c.height=768;
    const g=c.getContext('2d');
    const palette=['#ffb322','#ffa10c','#ffc547','#ef8b0c','#d77715','#ffdf6c','#ffbf2c'];
    const stem=(a,b,x,y,r)=>{
      g.strokeStyle='#4d3520';g.lineCap='round';g.lineWidth=r;
      g.beginPath();g.moveTo(a,b);g.lineTo(x,y);g.stroke();
    };
    function blade(x,y,angle){
      const h=39+random()*52,w=h*(.29+random()*.29);
      g.save();g.translate(x,y);g.rotate(angle);
      g.fillStyle=palette[Math.floor(random()*palette.length)];
      g.beginPath();g.moveTo(0,0);
      g.bezierCurveTo(-w*.86,-h*.34,-w*.25,-h*.62,0,-h);
      g.bezierCurveTo(w*.41,-h*.56,w*.82,-h*.29,0,0);g.fill();
      g.beginPath();g.moveTo(0,0);g.lineTo(0,-h*.89);g.lineWidth=1.6;
      g.strokeStyle='rgba(255,243,159,.68)';g.stroke();g.restore();
    }
    let x=384,y=766;
    for(let i=0;i<13;i++){
      const sx=x+random()*30-15,sy=y-47;
      stem(x,y,sx,sy,5.7-i*.35);x=sx;y=sy;
      const sign=i%2?1:-1;
      let a=x,b=y;
      const len=99+Math.sin(i*.254)*104+random()*76;
      const dy=(i>8?11:17)+random()*12;
      for(let j=0;j<6;j++){
        const ex=a+sign*len/6,ey=b-dy+random()*20;
        stem(a,b,ex,ey,3.4-j*.4);a=ex;b=ey;
        blade(a,b,sign*((j%2?1.92:.25)+random()*1.12-.56));
        if(j===5)blade(a,b,sign*(.88+random()*.46));
      }
    }
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
    return tex;
  }
  function create(scene,images,spots,obstacles,occluders){
    const coarse=matchMedia('(pointer:coarse)').matches;
    let seed=83527;
    const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const r=(a,b)=>a+(b-a)*rnd();
    const bTex=bark(images.trunk?.naturalWidth?images.trunk:images['trunk-small']);
    const leafTex=spray(rnd);
    const wood=new T.MeshLambertMaterial({map:bTex,vertexColors:true,side:T.DoubleSide});
    const foliage=new T.MeshBasicMaterial({map:leafTex,side:T.DoubleSide,alphaTest:.31});
    foliage.onBeforeCompile=s=>gladeBranches(s,scene,'crown',false,2);
    const quad=new T.PlaneGeometry(1,1).translate(0,.5,0);
    const yUp=new V(0,1,0);
    const dummy=new T.Object3D();
    spots.push(...perches());

    // [foot x, foot z, leader height, trunk radius, crown spread, foliage]
    const trees=[
      [-4.3,3.1,8.4,.36,4.55,1],[3.35,1.5,8.82,.18,3.27,.17],[9.48,3.55,8.2,.4,3.42,.92],
      [-7.8,7.3,7.07,.31,4.61,1],[5.5,15.1,9.1,.29,4.24,1],
      [-13.84,.3,8.32,.24,4.23,1],[-14.4,6.5,7.38,.24,3.65,.93],
      [13.28,.33,8.7,.26,3.52,1],[12.2,11.6,7.18,.32,3.9,.72],
      [-11,16.9,7.74,.34,4.25,1],[-4.1,17.9,7.62,.27,4.22,.76],
      [11.45,18.9,8.4,.26,4.1,1],[-14.3,22,7.24,.32,3.9,.92],
      [-7.4,24.76,8.32,.29,4.11,1],[.72,24.2,8.7,.3,4.2,.92],[7.7,24,7.95,.32,4.7,1],
      [16,15.5,8,.3,4.4,1],[-18.3,11.6,7.11,.2,3.97,.82],[17.4,5.5,8.2,.32,4.89,1]
    ];
    for(let tree=0;tree<trees.length;tree++){
      const [x,z,h,radius,span,density]=trees[tree];
      const hero=tree<5,deep=tree>11;
      const pos=[],uv=[],rgb=[],index=[],leaves=[];
      const base=new V(x,0,z);
      obstacles.push({x,z,r:radius*1.32,isTree:true});
      // Build branch rings in parallel-transported frames. The surface has
      // long vertical furrows, with more detail near the foot of a trunk.
      function limb(points,radii,sides,main=false){
        // Centripetal splines keep the fork silhouettes soft under a long lens.
        if((main||points.length===6)&&!deep){
          const curve=new T.CatmullRomCurve3(points);
          const segments=main?3:2,rr=[];
          points=curve.getPoints((points.length-1)*segments);
          for(let k=0;k<points.length;k++){
            const m=Math.floor(k/segments),u=k/segments-m;
            rr.push(radii[m]*(1-u)+(radii[m+1]||0)*u);
          }
          radii=rr;
        }
        const start=pos.length/3,phase=r(0,6.28);
        const grooves=Array.from({length:sides},()=>r(.925,1.087));
        let u=new V(1,0,0),v=new V(),distance=r(0,2);
        const tiles=Math.max(1,2*Math.round(3.15*radii[0]));
        points.forEach((p,i)=>{
          const f=points[Math.max(0,i-1)],t=points[Math.min(i+1,points.length-1)];
          const dir=t.clone().sub(f).normalize();
          if(Math.abs(dir.dot(u))>.999)u.set(0,0,1);
          v.crossVectors(dir,u).normalize();u.crossVectors(v,dir).normalize();
          distance+=p.distanceTo(f)*.87;
          const wash=main?Math.max(0,Math.min(1,(.78-p.y)*9)):0;
          for(let j=0;j<=sides;j++){
            const a=Math.PI*2*j/sides;
            const rib=1+Math.sin(phase+a*5+i*.22)*(main?.082:.027);
            const scale=grooves[j%sides]*radii[i]*rib;
            const at=p.clone().addScaledVector(u,Math.cos(a)*scale).addScaledVector(v,Math.sin(a)*scale);
            pos.push(at.x,at.y,at.z);uv.push(tiles*j/sides,distance);
            const value=(.95+wash*3.64)*(i===0&&main?.56:1);
            rgb.push(value*.91,value*(.94+wash*.25),value*(.98+wash*.51));
            if(i>0&&j>0){
              const k=start+i*(sides+1)+j;
              index.push(k-sides-2,k-sides-1,k,k-sides-2,k,k-1);
            }
          }
        });
      }
      function sprayAt(origin,drift,scale){
        const axis=drift.clone().normalize().add(new V(r(-.94,.94),r(-1.14,.65),r(-.94,.94))).normalize();
        dummy.position.copy(origin);
        dummy.quaternion.setFromUnitVectors(yUp,axis);
        dummy.rotateY(r(-Math.PI,Math.PI));
        dummy.scale.set(scale*r(.91,1.44),scale*r(.84,1.28),1);dummy.updateMatrix();
        const light=r(.31,1.24)*(origin.y>h*.74?1.16:.86);
        leaves.push([dummy.matrix.clone(),new T.Color(light,light*r(.67,1.18),light*r(.63,1.08))]);
      }
      function branch(anchor,tip,thick){
        const ray=tip.clone().sub(anchor),length=ray.length();
        const lateral=new V(-ray.z,0,ray.x).normalize();
        const path=[anchor];
        for(let j=1;j<=5;j++){
          const p=anchor.clone().addScaledVector(ray,j/5).addScaledVector(lateral,r(-.19,.19));
          p.y+=r(-.08,.09)-Math.sin(j*.628)*length*.083;path.push(p);
        }
        limb(path,[1,.83,.66,.48,.25,.045].map(a=>a*thick),hero?8:5);
        // Alternate left and right secondary growth along each leader.
        for(let j=1;j<=5;j++){
          const s=j%2?1:-1;
          const begin=path[j],side=ray.clone().multiplyScalar(r(.06,.24)).addScaledVector(lateral,s*r(.42,1.33));
          side.y+=r(.28,1.24);
          const mid=begin.clone().addScaledVector(side,.52);
          mid.y-=.105;
          const end=begin.clone().add(side);
          limb([begin,mid,end],[thick*.34,.017,.005],4);
          for(let k=0;k<(deep?1:2);k++){
            const root=k===0?mid:end;
            const tw=side.clone().multiplyScalar(.38).addScaledVector(lateral,(k?-.67:.57)*s);
            tw.y+=r(-.37,.4);
            const pt=root.clone().add(tw);
            limb([root,pt],[.012,.002],3);
            if(rnd()<density){
              sprayAt(pt,tw,r(.87,1.29));sprayAt(root,side,r(.74,1.21));
              if(!coarse||!deep)sprayAt(pt,side,r(.88,1.36));
            }
          }
          if(rnd()<density)sprayAt(mid,ray,r(.74,1.12));
        }
      }
      const bend=r(-.72,.69),depth=r(-.67,.81);
      const trunk=[-.16,.06,.29,.65,.76,.81,1.47,2.26,3.12,3.68,4.41,5.27,6.06,h-.41,h].map((y,i)=>{
        const t=Math.max(y/h,0),jitter=Math.min(t,.4);
        const offset=tree===0?[0,0,.03,.09,.12,.13,.27,.58,.81,.74,.35,-.04,.03,.49,.39][i]:
          tree===2?-1.09*t:bend*t+t*Math.sin(t*7)*.34;
        return new V(x+offset+jitter*r(-.23,.23),y,z+depth*t+jitter*r(-.24,.24));
      });
      if(hero){
        const a=trunk[7],b=trunk[8],dy=b.y-a.y;
        obstacles[obstacles.length-1].bark=[a.x,a.y,a.z,radius*.89,(b.x-a.x)/dy,(b.z-a.z)/dy,-.09*radius/dy];
      }
      limb(trunk,[1.57,1.34,1.14,1.05,1.05,1.04,.94,.89,.80,.69,.53,.37,.26,.12,.024].map(a=>a*radius),hero?16:10,true);
      for(let i=0;i<6;i++){
        const a=i*1.047+r(-.25,.25);
        const dir=new V(Math.cos(a),0,Math.sin(a));
        const foot=base.clone().addScaledVector(dir,radius*1.12);foot.y=.047;
        const outer=base.clone().addScaledVector(dir,radius*r(2.1,3.62));outer.y=-.065;
        limb([trunk[3],foot,outer],[radius*.39,radius*.35,.037],5);
      }
      if(tree<seats.length){
        const [px,py,pz]=seats[tree];
        const seat=new V(px,py-.038,pz),root=trunk[6];
        const step=seat.clone().sub(root);step.y=0;step.normalize();
        const up=root.clone().lerp(seat,.36);up.y-=.087;
        const start=seat.clone().addScaledVector(step,-.28);
        const end=seat.clone().addScaledVector(step,.34);end.y+=.016;
        const twig=seat.clone().addScaledVector(step,.62);twig.y+=tree===1?.054:.14;twig.z+=tree===0?-.22:.21;
        limb([root,up,start,seat,end,twig],[.094,.077,.049,.041,.034,.008],9);
        const fork=up.clone().addScaledVector(step,.31);fork.y+=.38;fork.z-=.32;
        limb([up,fork],[.034,.007],5);
        const fork2=fork.clone().addScaledVector(step,-.19);fork2.y+=.14;
        limb([up.clone().lerp(fork,.69),fork2],[.013,.002],4);
        const split=end.clone().lerp(twig,.41);
        const splitTip=twig.clone().addScaledVector(step,.11);splitTip.y-=.17;splitTip.z-=.17;
        limb([split,splitTip],[.009,.002],4);
      }
      const arms=hero?11:deep?6:8;
      for(let j=0;j<arms;j++){
        const start=trunk[8+j%5],a=j*2.39996+tree*.86;
        const l=span*r(.68,1.07);
        const end=new V(x+Math.cos(a)*l,start.y+r(1.16,2.23),z+Math.sin(a)*l);
        // Leave a window for the sun between the thin lakeside tree and the right one.
        if(tree===1)end.y+=.83;
        if(tree===2&&end.x<9.35)end.y+=1.87;
        if(tree===0&&j===0)end.set(-.06,5.23,2.94);
        branch(start,end,radius*r(.23,.39)*(1-.065*(j%5)));
      }
      const geom=new T.BufferGeometry();
      geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geom.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      geom.setIndex(index);geom.computeVertexNormals();geom.computeBoundingSphere();
      const treeMesh=new T.Mesh(geom,wood);
      treeMesh.receiveShadow=true;treeMesh.castShadow=true;
      scene.add(treeMesh);occluders.push(treeMesh);
      const crown=new T.InstancedMesh(quad,foliage,leaves.length);
      leaves.forEach(([matrix,color],j)=>{crown.setMatrixAt(j,matrix);crown.setColorAt(j,color)});
      crown.castShadow=true;scene.add(crown);
    }
    return {dispose(){bTex.dispose();leafTex.dispose()}};
  }
  return {create,perches,bark};
})();
