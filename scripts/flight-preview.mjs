// Build a standalone viewer with the same mesh, pose sampler and bird sources as the game.
import {mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const root=new URL('../',import.meta.url);
const read=file=>readFileSync(new URL(file,root),'utf8');
const scripts=['three','catalog','wildlife','flight','world'].map(name=>read('web/'+name+'.js'));
const images={};
const assets=new URL('web/assets/',root);
for(const file of readdirSync(assets)){
  if(!/^\d+\.webp$/.test(file))continue;
  images[parseInt(file,10)]='data:image/webp;base64,'+readFileSync(new URL(file,assets)).toString('base64');
}
const bundle=[...scripts,'window.FLIGHT_IMAGES='+JSON.stringify(images)+';'].join('\n;\n');
const html=read('preview/flight.html').replace('<!-- bundled flight engine and plumage -->',()=>'<script>'+bundle+'</script>');
mkdirSync(new URL('dist/',root),{recursive:true});
const output=new URL('dist/flight-preview.html',root);
writeFileSync(output,html);
console.log('Built '+fileURLToPath(output)+' ('+Object.keys(images).length+' species)');
