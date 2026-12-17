const sharp=require('sharp');
(async()=>{
  for(const [source,key,width,q] of [
    ['art/autumn.png','autumn',1024,78],['art/lakesky.png','lakesky',2048,88],
    ['art/goldfloor.png','goldfloor',768,79],['web/assets/woods-small.webp','menuwoods',416,72],
    ['web/assets/orchard.webp','menuorchard',416,72],['web/assets/marsh.webp','menumarsh',416,72],
    ['web/assets/stream.webp','menustream',416,72]
  ]){
    const file='web/assets/'+key+'.webp';
    const result=await sharp(source).resize({width,withoutEnlargement:true}).webp({quality:q,effort:5}).toFile(file);
    console.log(key,result.width,result.height,result.size);
  }
})();
