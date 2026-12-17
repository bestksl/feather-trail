// Offline forest build. Pass a source directory with the glTF scans from Poly Haven.
// A Gaussian tangent disc is sampled on the real surface of each scan.
// This step does not run during gameplay.
const T=require('../web/three.js'),fs=require('node:fs'),sharp=require('sharp'),path=require('node:path');
const source=process.argv[2], V=T.Vector3, Q=T.Quaternion;
const up=new V(0,1,0),axisZ=new V(0,0,1),v=new V(),vn=new V(),rot=new Q(),base=new Q();
const {max,min,round,abs,log,exp,sqrt,sin,cos}=Math;
let seed=7871;
function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
const bins=[[],[]],out=[[],[]],spots={},shadows=[],obstacles=[],masks=[],stems=[];
const boxMin=[-14,-2,-8],boxMax=[14,14,23];
const logs=x=>Math.sign(x)*Math.log1p(abs(x)),mins=boxMin.map(logs),maxs=boxMax.map(logs);
const scales=Array.from({length:256},(_,i)=>exp(-12+i/24)),sbyte=x=>max(0,min(255,round((log(x)+12)*24)));
const encoded=(x,i)=>max(0,min(65535,round((logs(x)-mins[i])*65535/(maxs[i]-mins[i]))));
const byte=x=>max(0,min(255,round(x)));
function batch(label,capacity){
 const buffer=[Buffer.alloc(16*capacity),Buffer.alloc(16*capacity)];
 const sizes=[0,0],bounds=new T.Box3();
 const components=new Float64Array(4);
 function add(p,q,sx,sy,sz,r,g,b,a,level){
   if(p.y<-.055||p.y>13.5)return;
   bounds.expandByPoint(p);
   const data=buffer[level],k=16*sizes[level]++;
   data.writeUInt16LE(encoded(p.x,0),k);data.writeUInt16LE(encoded(p.y,1),k+2);data.writeUInt16LE(encoded(p.z,2),k+4);
   data[k+6]=sbyte(sx);data[k+7]=sbyte(sy);data[k+8]=sbyte(sz);
   const w=components;w[0]=q.w;w[1]=q.x;w[2]=q.y;w[3]=q.z;
   let omit=0;for(let i=1;i<4;i++)if(abs(w[i])>abs(w[omit]))omit=i;
   const factor=Math.sign(w[omit])*Math.SQRT1_2;
   for(let i=0,j=k+9;i<4;i++)if(i!==omit)data[j++]=byte(255*(.5+w[i]*factor));
   data[k+12]=byte(r);data[k+13]=byte(g);data[k+14]=byte(b);data[k+15]=(byte(a)&252)|omit;
 }
 function finish(){
   if(bounds.isEmpty())return;
   const s=bounds.getBoundingSphere(new T.Sphere());
   for(let level=0;level<2;level++)if(sizes[level]){
     const count=sizes[level];
     bins[level].push({label,count,center:s.center.toArray(),radius:s.radius+.25});
     out[level].push(buffer[level].subarray(0,count*16));
   }
 }
 return {add,finish};
}
const cache=new Map();
async function asset(name){
 if(cache.has(name))return cache.get(name);
 const root=path.join(source,name);
 const gltf=fs.readdirSync(root).find(p=>p.endsWith('.gltf'));
 const doc=JSON.parse(fs.readFileSync(path.join(root,gltf)));
 const bin=fs.readFileSync(path.join(root,doc.buffers[0].uri));
 const get=index=>{
   const a=doc.accessors[index],b=doc.bufferViews[a.bufferView],C={5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[a.componentType];
   if(b.byteStride||!C)throw Error('Unexpected component layout');
   return new C(bin.buffer,bin.byteOffset+(b.byteOffset||0)+(a.byteOffset||0),a.count*({SCALAR:1,VEC2:2,VEC3:3}[a.type]));
 };
 const files=fs.readdirSync(path.join(root,'textures'));
 const texture=await sharp(path.join(root,'textures',files.find(f=>f.includes('_diff_')||f.includes('diffuse')||f.includes('col_')))).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const models=doc.meshes.map(m=>{
   const prim=m.primitives[0];
   const index=get(prim.indices),uv=get(prim.attributes.TEXCOORD_0),pos=get(prim.attributes.POSITION),norm=get(prim.attributes.NORMAL);
   const cdf=new Float64Array(index.length/3);
   const x=new V(),y=new V(),z=new V();
   let total=0;
   for(let i=0;i<index.length;i+=3){
      x.fromArray(pos,3*index[i]);y.fromArray(pos,3*index[i+1]);z.fromArray(pos,3*index[i+2]);
      total+=y.sub(x).cross(z.sub(x)).length()*.5;cdf[i/3]=total;
   }
   return {pos,norm,index,uv,total,cdf,texture};
 });
 cache.set(name,models);return models;
}
const stump='tree_stump_02',rock='rock_moss_set_01',logName='dead_tree_trunk';
async function surface(name,id,center,angles,scale,num,light,anchors=[],tint=[1,1,1],width=.84){
 const {pos,norm,index,uv,texture,total,cdf}=(await asset(name))[id];
 const q=new Q().setFromEuler(new T.Euler(...angles,'YXZ'));
 const start=new V(...center),cloud=batch(name,num);
 const size=sqrt(total/num)*scale*width*(name===logName?.83:1);
 const coord=(buf,i,d)=>buf[ia*d+i]*ta+buf[ib*d+i]*tb+buf[ic*d+i]*tc;
 const out=anchors.map(([name,x])=>({name,x,h:-100,p:null}));
 let ia,ib,ic,ta,tb,tc;
 for(let k=0;k<num;k++){
   const target=rand()*total;
   let lo=0,hi=cdf.length-1;
   while(lo<hi){const m=(lo+hi)>>1;if(cdf[m]<target)lo=m+1;else hi=m}
   ia=index[lo*3];ib=index[lo*3+1];ic=index[lo*3+2];
   const s=sqrt(rand());ta=1-s;tb=rand()*s;tc=s-tb;
   const px=coord(pos,0,3);
   v.set(px,coord(pos,1,3),coord(pos,2,3));
   if(name===logName){
     const thin=.59+.18*sin(px*1.9);
     v.y=v.y*thin+.086*sin(px*3)-.058*px*px;v.z=v.z*thin+.075*sin(px*2);
   }
   v.multiplyScalar(scale).applyQuaternion(q).add(start);
   if(v.y<-.055||v.y>13.5)continue;
   vn.set(coord(norm,0,3),coord(norm,1,3),coord(norm,2,3)).normalize().applyQuaternion(q);
   const tx=((coord(uv,0,2)%1+1)%1*texture.info.width)|0,ty=((coord(uv,1,2)%1+1)%1*texture.info.height)|0;
   const t=4*(ty*texture.info.width+tx),d=texture.data;
   if(d[t+3]<80)continue;
   // Soft skylight plus oblique sunlight and ground contact attenuation.
   const sun=max(0,vn.x*.49+vn.y*.81-vn.z*.31);
   const illum=light*(.73+.22*vn.y+.28*sun)*(.61+.39*min(1,max(0,v.y*4.5)));
   rot.setFromUnitVectors(axisZ,vn);
   cloud.add(v,rot,size,size,size*.235,d[t]*illum*tint[0],d[t+1]*illum*tint[1],d[t+2]*illum*tint[2],245,rand()<.5?0:1);
   for(const a of out)if(abs(px-a.x)<.026&&v.y>a.h){a.h=v.y;a.p=v.toArray()}
 }
 cloud.finish();
 for(const a of out){
   if(!a.p)throw Error('Unreachable anchor '+a.name);
   spots[a.name]=a.p;
 }
}
async function build(){

 const trees=[[2.46,5.17,1.33,.84],[-2.74,2.63,-1.41,.82],[-3.25,7.48,-1.89,.91],[3.22,9.72,.45,1.04],
   [-3.26,14.32,.16,1.02],[2.6,-1.62,2,.71],[-4.85,4.69,-2.75,1.23],[5.78,12.62,-1.42,1.08],
   [-3.65,-3.32,-2.62,.81],[4.28,1.69,.1,1.05],[2.52,15.13,2.05,.76],[-6.8,11.8,.88,1.23]];
 for(const [x,z,angle,t] of trees){
    shadows.push([x,z,1.44*t,1.41*t,.77]);obstacles.push([x,z,.38*t]);
 }
 const log=async(x,y,z,yaw,tilt,scale,num,anchor,at=0)=>{
   await surface(logName,0,[x,y,z],[0,yaw,tilt],scale,num,1.04,[[anchor,at]],[1,.97,.91],.84);
   const q=new Q().setFromEuler(new T.Euler(0,yaw,tilt,'YXZ'));
   let prev;
   for(let j=0;j<=10;j++){
     const px=-1.33+j*.268;
     const center=new V(px,.059+.086*sin(px*3)-.058*px*px,-.018+.075*sin(px*2)).multiplyScalar(scale)
       .applyQuaternion(q).add(new V(x,y,z)).toArray();
     if(prev)stems.push([...prev,...center,.042*scale]);
     prev=center;
   }
   shadows.push([x,z,1.35*scale,.62*scale,.47]);
 };
 const root=async(x,z,s,angle,num)=>{
   await surface(stump,0,[x,.125*s,z],[0,angle,0],s,num,1.24);
   shadows.push([x,z,1*s,.86*s,.62]);obstacles.push([x,z,.43*s]);
 };
 await root(2.1,5.25,1.25,-.8,31000);
 await log(1.91,1.17,5.4,.29,-.28,1.04,48500,0,-1.08);
 await root(-2.28,2.72,1.29,1.7,21000);
 await log(-2.15,1.94,2.89,-.22,-.23,1.16,37500,1,1.09);
 await log(2.93,1.84,10.32,1.13,.29,1.02,18500,2,-1.1);
 await root(2.77,9.58,1.03,.55,17000);
 await log(-2.58,.48,13.88,-.65,.24,1.12,20500,3,.46);
 await root(-2.76,13.92,1.58,.52,22000);
 await log(1.84,.37,-1.2,-.78,.28,1,19500,4,.74);
 await root(1.52,-1.2,1.5,-.8,17000);
 await log(-3.15,1.76,7.62,-1.54,.22,1.13,27500,5,1.08);
 await root(-3.58,8.08,1.03,-.4,14000);
 for(const [i,x,z,s,a,n,j] of [[3,-1.78,5.73,.54,.22,16500,6],[1,2.04,13.25,.61,-.54,12500,7],
   [0,3.2,2.02,.91,-.01,17200,8],[4,-2.48,10.25,.59,-.54,11000,9],[5,-.08,16.65,.85,.1,13000,10],
   [2,2.16,8.55,.53,.62,11500,11]]){
   await surface(rock,i,[x,-.04,z],[0,a,0],s,n,1.03,[[j,0]],[.83,1.06,.82]);
   shadows.push([x,z,s*1.6,s*1.66,.58]);obstacles.push([x,z,s*.9]);masks.push([x,.04,z,s*.83,s*.48,s*.97]);
 }
 // Give the first frame a uniform sample of every rock, perch and stump.
 const low=bins[0].reduce((t,o)=>t+o.count,0);
 const first=[],rest=[],firstData=[],restData=[];
 let preview=0;
 bins[0].forEach((g,i)=>{
   const count=Math.ceil(g.count*.105),cut=count*16;
   first.push({...g,count});rest.push({...g,count:g.count-count});
   firstData.push(out[0][i].subarray(0,cut));restData.push(out[0][i].subarray(cut));preview+=count;
 });
 const groups=[...first,...rest,...bins[1]];
 let count=0;
 for(const g of groups){g.offset=count;count+=g.count}
 const json={trees,stems,preview,count,low,mins,maxs,scales,groups,perches:Object.values(spots),shadows,obstacles,masks};
 console.log({count,low,perches:json.perches.map(a=>a.map(v=>+v.toFixed(2)))});
 fs.writeFileSync('web/assets/grove.gs',Buffer.concat(firstData));
 fs.writeFileSync('web/assets/grove2.gs',Buffer.concat(restData));
 fs.writeFileSync('web/assets/grove3.gs',Buffer.concat(out[1]));
 fs.writeFileSync('web/grove.js','// Generated locally by scripts/forest.cjs\nconst GROVE='+JSON.stringify(json)+';\n');
}
module.exports=asset;
if(require.main===module)build().catch(e=>{console.error(e);process.exitCode=1});
