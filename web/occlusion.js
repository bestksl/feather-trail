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
  // Skip entire neighbourhoods on a short focus ray. Group by midpoint
  // only for locality. The union includes overhanging branches, long
  // triangles and instances spanning several neighbouring cells.
  function regions(list,batch){
    for(let width=64;list.length>32&&width<=512;width*=8){
      const groups=new Map();
      for(const bin of list){
        const {min,max}=bin.box;
        const key=Math.floor((min.x+max.x)/(2*width))*65536+Math.floor((min.z+max.z)/(2*width));
        let group=groups.get(key);
        if(!group)groups.set(key,group={box:new T.Box3(),children:[]});
        group.box.union(bin.box);
        group.children.push(bin);
      }
      list=Array.from(groups.values());
    }
    // Reuse the bounds just built for these exact triangles/instances.
    if(batch)for(const bin of list)batch.union(bin.box);
    return list;
  }
  function reaches({ray,far},box,point){
    return box.containsPoint(ray.origin)||
      (ray.intersectBox(box,point)&&point.distanceToSquared(ray.origin)<=far*far);
  }

  function writeBox(values,i,box){
    box.min.toArray(values,6*i);
    box.max.toArray(values,6*i+3);
  }
  // Intersect the three slabs in place. The reciprocal direction is shared
  // by all nodes of this ray. Strict comparisons also handle a ray exactly
  // on a parallel face (zero times infinity leaves that interval open).
  function reachesPacked(values,i,{ray,far},inv,point){
    const o=ray.origin;
    let enter=0,exit=Infinity;
    i*=6;
    const x0=(values[inv.x<0?i+3:i]-o.x)*inv.x;
    const x1=(values[inv.x<0?i:i+3]-o.x)*inv.x;
    if(x0>enter)enter=x0;
    if(x1<exit)exit=x1;
    if(enter>exit)return false;
    const y0=(values[inv.y<0?i+4:i+1]-o.y)*inv.y;
    const y1=(values[inv.y<0?i+1:i+4]-o.y)*inv.y;
    if(y0>enter)enter=y0;
    if(y1<exit)exit=y1;
    if(enter>exit)return false;
    const z0=(values[inv.z<0?i+5:i+2]-o.z)*inv.z;
    const z1=(values[inv.z<0?i+2:i+5]-o.z)*inv.z;
    if(z0>enter)enter=z0;
    if(z1<exit)exit=z1;
    if(enter>exit)return false;
    return enter===0||ray.at(enter,point).distanceToSquared(o)<=far*far;
  }
  // Replace the temporary cell hierarchy with packed bounds and offsets.
  // In depth-first order a miss skips the entire subtree, a hit descends to
  // the next node. Only leaves own items, so first[i] === first[i+1] at forks.
  function pack(root,itemCount){
    let count=0;
    function measure(nodes){
      count+=nodes.length;
      for(const node of nodes)if(node.children)measure(node.children);
    }
    measure(root);
    // Keep the exact double-precision bounds, including the 1e-7 padding
    // used on long branches and transformed trees.
    const boxes=new Float64Array(count*6),after=new Uint32Array(count);
    const first=new Uint32Array(count+1),items=new Uint32Array(itemCount);
    let node=0,item=0;
    function write(nodes){
      for(const {box,children,ids} of nodes){
        const i=node++;
        writeBox(boxes,i,box);
        first[i]=item;
        if(children)write(children);
        else{items.set(ids,item);item+=ids.length}
        after[i]=node;
      }
    }
    write(root);
    first[count]=item;
    return {boxes,after,first,items};
  }
  function intersects({boxes,after,first,items},probe,inv,point,test){
    for(let i=0;i<after.length;){
      if(!reachesPacked(boxes,i,probe,inv,point)){i=after[i];continue}
      for(let j=first[i];j<first[i+1];j++)if(test(items[j],probe,inv))return true;
      i++;
    }
    return false;
  }

  // Assign a triangle to only one bin, but enclose all three vertices. This
  // also covers long bridges, slopes and branches crossing multiple cells.
  function triangles(mesh,position,index,batch){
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
    const tree=pack(regions(list,batch),Math.ceil(index.count/3));
    function test(i,{ray,near,far}){
      const side=mesh.material.side;
      a.fromBufferAttribute(position,vertices[i]);
      b.fromBufferAttribute(position,vertices[i+1]);
      c.fromBufferAttribute(position,vertices[i+2]);
      if(!(side===T.BackSide?ray.intersectTriangle(c,b,a,true,hit):
        ray.intersectTriangle(a,b,c,side!==T.DoubleSide,hit)))return false;
      const distance=hit.distanceTo(ray.origin);
      return distance>=near&&distance<=far;
    }
    return (probe,inv)=>intersects(tree,probe,inv,hit,test);
  }

  // Group the tree instances, keeping their exact local-space Three raycast
  // (including non-uniform scale) only for the few boxes along the segment.
  function instances(mesh,position,batch){
    const grid=cells(),bounds=new T.Box3().setFromBufferAttribute(position);
    const matrix=new T.Matrix4(),point=new T.Vector3(),box=new T.Box3();
    const boxes=new Float64Array(mesh.count*6);
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);
      box.copy(bounds).applyMatrix4(matrix).expandByScalar(1e-7);
      const bin=grid.at(box.getCenter(point));
      writeBox(boxes,i,box);
      bin.ids.push(i);
      bin.box.union(box);
    }
    const tree=pack(regions(grid.finish(),batch),mesh.count);
    const proxy=new T.Mesh(mesh.geometry,mesh.material),hits=[];
    function test(i,probe,inv){
      if(!reachesPacked(boxes,i,probe,inv,point))return false;
      mesh.getMatrixAt(i,proxy.matrixWorld);
      hits.length=0;
      proxy.raycast(probe,hits);
      return hits.length>0;
    }
    return (probe,inv)=>{
      proxy.material=mesh.material;
      return intersects(tree,probe,inv,point,test);
    };
  }

  function prepare(mesh,batch){
    const fallback=probe=>probe.intersectObject(mesh,false).length>0;
    const g=mesh.geometry,pos=g?.attributes.position,idx=g?.index,mat=mesh.instanceMatrix;
    const native=mesh.isInstancedMesh?T.InstancedMesh.prototype.raycast:T.Mesh.prototype.raycast;
    // Only our triangle walker needs an index. The per-instance proxy uses
    // Three's own raycast, including for unindexed rocks and leaf clusters.
    if(!mesh.isMesh||mesh.raycast!==native||!mesh.matrixWorld.equals(identity)||
      !pos||(!idx&&!mat)||pos.usage!==T.StaticDrawUsage||(idx&&idx.usage!==T.StaticDrawUsage)||
      (mat&&mat.usage!==T.StaticDrawUsage)||g.morphAttributes.position||
      !mesh.material||Array.isArray(mesh.material)||g.drawRange.start||g.drawRange.count<(idx||pos).count)
      return fallback;
    const check=mat?instances(mesh,pos,batch):triangles(mesh,pos,idx,batch);
    const pv=pos.version,iv=idx?.version,mv=mat?.version,count=mesh.count;
    return (probe,inv)=>{
      if(!probe.layers.test(mesh.layers))return false;
      if(mesh.geometry!==g||g.attributes.position!==pos||g.index!==idx||
        pos.version!==pv||idx?.version!==iv||mesh.instanceMatrix!==mat||
        mat?.version!==mv||mesh.count!==count||!mesh.matrixWorld.equals(identity)||
        !mesh.material||Array.isArray(mesh.material)||g.drawRange.start||g.drawRange.count<(idx||pos).count)
        return fallback(probe);
      return check(probe,inv);
    };
  }

  function build(occluders){
    // A forest may contain hundreds of separate terrain and tree batches.
    // Index whole batches above their triangle/instance trees. Only the map
    // builder can opt in fixed world-space geometry. Moving meshes and LOD
    // swaps retain their ordinary per-ray transform and buffer checks.
    const tests=[],fixed=[],point=new T.Vector3();
    for(const mesh of occluders){
      const box=mesh.userData.fixedOccluder&&!mesh.matrixAutoUpdate&&mesh.parent?.isScene?new T.Box3():null;
      const test=prepare(mesh,box);
      if(box){
        if(box.isEmpty())box.setFromObject(mesh).expandByScalar(1e-7);
        if(!box.isEmpty()){fixed.push({box,test});continue}
      }
      tests.push(test);
    }
    const root=regions(fixed),inv=new T.Vector3();
    function intersects(list,probe){
      for(const {box,children,test} of list){
        if(!reaches(probe,box,point))continue;
        if(children?intersects(children,probe):test(probe,inv))return true;
      }
      return false;
    }
    return probe=>{
      const d=probe.ray.direction;
      inv.set(1/d.x,1/d.y,1/d.z);
      for(const test of tests)if(test(probe,inv))return true;
      return intersects(root,probe);
    };
  }
  return {build};
})();
