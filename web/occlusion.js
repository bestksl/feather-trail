// Map occlusion only needs the first hit on a short camera-to-bird segment.
// Leave the renderer's index buffers and draw ranges untouched.
const SightIndex=(()=>{
  const T=THREE,identity=new T.Matrix4();

  function cells(){
    const bins=new Map();
    return {
      at(p){
        const key=Math.floor(p.x/8)*65536+Math.floor(p.z/8);
        let bin=bins.get(key);
        if(!bin)bins.set(key,bin={box:new T.Box3(),ids:[]});
        return bin;
      },
      finish(){
        const list=Array.from(bins.values());
        for(const bin of list)bin.box.expandByScalar(1e-7);
        return list;
      }
    };
  }
  function reaches({ray,far},box,point){
    return box.containsPoint(ray.origin)||
      (ray.intersectBox(box,point)&&point.distanceToSquared(ray.origin)<=far*far);
  }

  // Assign a triangle to only one bin, but enclose all three vertices. This
  // also covers long bridges, slopes and branches crossing multiple cells.
  function triangles(mesh,position,index){
    const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),hit=new T.Vector3();
    const vertices=index.array,grid=cells();
    for(let i=0;i<index.count;i+=3){
      a.fromBufferAttribute(position,vertices[i]);
      const bin=grid.at(a);
      bin.ids.push(i);
      bin.box.expandByPoint(a).expandByPoint(b.fromBufferAttribute(position,vertices[i+1]))
        .expandByPoint(c.fromBufferAttribute(position,vertices[i+2]));
    }
    // Within an 8 m cell, a single crown can hide thousands of faces.
    // Subdivide dense cells along their longest axis. Each child's box still
    // includes all three corners, so the final intersection stays exact.
    function split(bin,depth){
      const {box,ids}=bin;
      if(ids.length<=48||depth===8)return;
      const size=box.getSize(a);
      const axis=size.x>size.y?(size.x>size.z?'x':'z'):(size.y>size.z?'y':'z');
      const mid=(box.min[axis]+box.max[axis])*.5;
      const children=[{box:new T.Box3(),ids:[]},{box:new T.Box3(),ids:[]}];
      for(const i of ids){
        a.fromBufferAttribute(position,vertices[i]);
        b.fromBufferAttribute(position,vertices[i+1]);
        c.fromBufferAttribute(position,vertices[i+2]);
        const child=children[a[axis]+b[axis]+c[axis]<3*mid?0:1];
        child.ids.push(i);
        child.box.expandByPoint(a).expandByPoint(b).expandByPoint(c);
      }
      if(children.some(child=>!child.ids.length))return;
      bin.ids=null;bin.children=children;
      for(const child of children){
        child.box.expandByScalar(1e-7);
        split(child,depth+1);
      }
    }
    const list=grid.finish();
    for(const bin of list)split(bin,0);
    function intersects(list,probe){
      const {ray,near,far}=probe,side=mesh.material.side;
      for(const {box,ids,children} of list){
        if(!reaches(probe,box,hit))continue;
        if(children){
          if(intersects(children,probe))return true;
          continue;
        }
        for(const i of ids){
          a.fromBufferAttribute(position,vertices[i]);
          b.fromBufferAttribute(position,vertices[i+1]);
          c.fromBufferAttribute(position,vertices[i+2]);
          if(!(side===T.BackSide?ray.intersectTriangle(c,b,a,true,hit):
            ray.intersectTriangle(a,b,c,side!==T.DoubleSide,hit)))continue;
          const distance=hit.distanceTo(ray.origin);
          if(distance>=near&&distance<=far)return true;
        }
      }
      return false;
    }
    return probe=>intersects(list,probe);
  }

  // Group the tree instances, keeping their exact local-space Three raycast
  // (including non-uniform scale) only for the few boxes along the segment.
  function instances(mesh,position){
    const grid=cells(),bounds=new T.Box3().setFromBufferAttribute(position);
    const matrix=new T.Matrix4(),point=new T.Vector3(),boxes=[];
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);
      const box=bounds.clone().applyMatrix4(matrix).expandByScalar(1e-7);
      const bin=grid.at(box.getCenter(point));
      boxes.push(box);
      bin.ids.push(i);
      bin.box.union(box);
    }
    const list=grid.finish(),proxy=new T.Mesh(mesh.geometry,mesh.material),hits=[];
    return probe=>{
      proxy.material=mesh.material;
      for(const {box,ids} of list){
        if(!reaches(probe,box,point))continue;
        for(const i of ids){
          if(!reaches(probe,boxes[i],point))continue;
          mesh.getMatrixAt(i,proxy.matrixWorld);
          hits.length=0;
          proxy.raycast(probe,hits);
          if(hits.length)return true;
        }
      }
      return false;
    };
  }

  function prepare(mesh){
    const fallback=probe=>probe.intersectObject(mesh,false).length>0;
    const g=mesh.geometry,pos=g?.attributes.position,idx=g?.index,mat=mesh.instanceMatrix;
    const native=mesh.isInstancedMesh?T.InstancedMesh.prototype.raycast:T.Mesh.prototype.raycast;
    if(!mesh.isMesh||mesh.raycast!==native||!mesh.matrixWorld.equals(identity)||
      !pos||!idx||pos.usage!==T.StaticDrawUsage||idx.usage!==T.StaticDrawUsage||
      (mat&&mat.usage!==T.StaticDrawUsage)||g.morphAttributes.position||
      !mesh.material||Array.isArray(mesh.material)||g.drawRange.start||g.drawRange.count<idx.count)
      return fallback;
    const check=mat?instances(mesh,pos):triangles(mesh,pos,idx);
    const pv=pos.version,iv=idx.version,mv=mat?.version,count=mesh.count;
    return probe=>{
      if(!probe.layers.test(mesh.layers))return false;
      if(mesh.geometry!==g||g.attributes.position!==pos||g.index!==idx||
        pos.version!==pv||idx.version!==iv||mesh.instanceMatrix!==mat||
        mat?.version!==mv||mesh.count!==count||!mesh.matrixWorld.equals(identity)||
        !mesh.material||Array.isArray(mesh.material)||g.drawRange.start||g.drawRange.count<idx.count)
        return fallback(probe);
      return check(probe);
    };
  }

  function build(occluders){
    const tests=occluders.map(prepare);
    return probe=>{
      for(const test of tests)if(test(probe))return true;
      return false;
    };
  }
  return {build};
})();
