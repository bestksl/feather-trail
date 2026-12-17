const sharp=require('sharp');
for(const name of ['soil','moss']){
  sharp(process.argv[2]+'/'+name+'.jpg').resize(1024,1024).webp({quality:84}).toFile('web/assets/'+name+'.webp');
}
