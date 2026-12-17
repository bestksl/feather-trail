// Build the native mount catalogs and extract the separate in-hand views.
const fs=require('node:fs'),sharp=require('sharp'),assert=require('node:assert/strict');
const groups=[
 ['camera','canonbig','canonshort','r1'],['nikon','nikonbig','z8','z70'],
 ['sony','sonybig','a7v','a9iii'],['ommid','omlong','p1000','rx10'],
 ['p1100','nikonshort','z8big','z70big'],['canonmid','canonblack','r1short','omshort'],
 ['a1','sonyshort','a7vbig','a9iiibig']
];
const data={};
for(const key of ['nikon','canon','sony','om']){
  const items=require('../art/'+key+'.json');
  assert.equal(new Set(items.map(x=>x.id)).size,items.length);
  assert.equal(items[0].id,'zoom');
  for(const l of items){
    assert(/^[a-z0-9-]+$/.test(l.id)&&l.name&&!/[<>&]/.test(l.name));
    assert(l.min>0&&l.max>=l.min&&l.f>0&&l.endF>=l.f&&l.crop>=1&&l.diameter>0&&l.length>0&&l.weight>0,l.name);
  }
  data[key]=items.filter(l=>l.max*Math.max(key==='nikon'?1.5:1,l.crop)>=200);
}
fs.writeFileSync('web/equipment.js','// Built from art/ by scripts/equipment.cjs\nconst NativeLenses='+JSON.stringify(data)+';\n');
(async()=>{
 for(const [i,names] of groups.entries()){
   const input=sharp('art/pov'+i+'.png');
   const info=await input.metadata();
   assert(info.hasAlpha&&info.width===1536&&info.height===1024);
   for(const [j,name] of names.entries()){
     if(!name)continue;
     const rect={left:768*(j%2),top:j>=2?514:0,width:768,height:509};
     await input.clone().extract(rect).webp({quality:89,alphaQuality:94,effort:5}).toFile('web/assets/'+name+'.webp');
   }
 }
 console.log(Object.values(data).flat().length,'native lenses and',groups.flat().filter(Boolean).length,'new hand-held views');
})().catch(e=>{console.error(e);process.exitCode=1});
