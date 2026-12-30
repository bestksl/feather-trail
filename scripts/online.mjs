// node scripts/online.mjs creates a self-contained static HTTP deployment.
// Hash the actual inputs, including CSS, images and the watcher itself.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,readdirSync,statSync,renameSync,existsSync,mkdtempSync,rmSync} from 'node:fs';
import path from 'node:path';
import {gzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
const base=fileURLToPath(new URL('../',import.meta.url));
const src=path.join(base,'web'),dest=path.join(base,'dist/online');
const read=f=>readFileSync(path.join(src,f));
const watch=readFileSync(new URL('web-update.js',import.meta.url),'utf8');
const reload=readFileSync(new URL('web-reload.js',import.meta.url),'utf8');
const http=readFileSync(path.join(base,'deploy/version-http.conf'),'utf8');
const routes=readFileSync(path.join(base,'deploy/version-server.conf'),'utf8');
const files=readdirSync(src,{recursive:true}).filter(f=>statSync(path.join(src,f)).isFile()).sort();
const hash=data=>createHash('sha256').update(data).digest('hex');
const license=readFileSync(path.join(base,'LICENSE'));
const sources=files.map(f=>[f,hash(read(f))]);
// The trailer belongs only to the hosted site. Never prefetch it with the game.
const filmName='together-1228.mp4';
const film=readFileSync(path.join(base,'docs/media',filmName));
const build=hash(JSON.stringify([sources,hash(film),watch,reload,http,routes,hash(readFileSync(fileURLToPath(import.meta.url))),hash(license)])).slice(0,16);
mkdirSync(path.dirname(dest),{recursive:true});
const temp=mkdtempSync(dest+'.stage-');
// Preserve classic-script order, including the early session handshake, map
// picker and version sentinels. Pack contiguous dependencies for HTTP/1.1.
// Unpacked files remain available to older pages during a release transition.
// Bind each reusable URL to the bytes at that path. The handshake, entry
// and update sentinels continue to follow the release ID.
// AF masks are only consulted by World. Keep them byte-for-byte in
// its immutable bundle instead of downloading them with every handshake.
const {af,...manifest}=JSON.parse(read('files.js').toString().split('window.XY_FILES=')[1].trim().replace(/;$/,''));
if(!af||!manifest.rev)throw Error('Missing asset or focus data');
const versions=new Map();
function resource(name){
  if(!versions.has(name)){
    const bytes=name.startsWith('boot-')?readFileSync(path.join(temp,name)):read(name);
    versions.set(name,hash(bytes).slice(0,20));
  }
  return name+'?v='+versions.get(name);
}
// Workers are fetched separately from the boot bundles. Keep them lazy
// while giving the server the same exact file/hash pairs as other scripts.
manifest.workers={flora:resource('microflora.js'),photo:resource('photo-worker.js')};
function pack(html){
  // Fishing and park routing are shared with other habitats.
  for(const id of ['fishing','parkroute','heng'])
    html=html.replace('<script src="'+id+'.js"></script>','');
  // The mountain shares fern #2 with the Gaussian forest. Ship it at boot,
  // but reserve the larger trunk and fern #1 for an actual forest visit.
  const green=JSON.parse(read('green.js').toString().split('const GREEN=')[1].trim().replace(/;$/,''));
  if(green.length!==3)throw Error('Unexpected woodland mesh layout');
  // A direct forest link may finish fetching the extra data before the
  // woodland script runs. Both paths populate the same early manifest array.
  const shared='const GREEN=window.XY_FILES.mesh;GREEN[2]='+JSON.stringify(green[2])+';';
  const emit=(name,text)=>{
    if(files.includes(name))throw Error('Reserved bundle name: '+name);
    writeFileSync(path.join(temp,name),text);
  };
  emit('forest-mesh.js','window.XY_FILES.mesh[0]='+JSON.stringify(green[0])+
    ';window.XY_FILES.mesh[1]='+JSON.stringify(green[1])+';');
  html=html.replace(/(?:<link rel="stylesheet" href="[\w.-]+\.css">\s*){2,}/,block=>{
    const styles=[...block.matchAll(/href="([^"]+)"/g)].map(m=>m[1]);
    emit('boot-ui.css',styles.map(f=>read(f).toString()).join('\n'));
    return '<link rel="stylesheet" href="boot-ui.css">\n';
  });
  // Do not pull the mountain terrain into other maps just to run the
  // ground flock. Keep one copy of the shared clock across map switches.
  const mountain=read('shushan.js').toString(),split=mountain.indexOf('const ShushanLocal=');
  if(split<1||!mountain.slice(0,split).includes('const FieldFlock='))throw Error('Missing shared flock');
  const part=f=>f==='green.js'?shared:f==='shushan.js'?mountain.slice(split):read(f).toString();
  for(const [label,from,to] of [
    ['picker','catalog','rig'],['account','account','start'],['sound','recordings','lesson'],
    ['beiyan','beiyangeo','beiyanhu'],
    ['woods','grove','lake'],['mountain','ridge','shushan'],['island','laoshanheight','ferry'],
    ['world','birdwalk','world'],['party','showcase','peers'],
    ['rescue','rescuebook','rescue'],['field','birdrace','waypoint']
  ]){
    const tag=id=>'<script src="'+id+'.js"></script>';
    const start=html.indexOf(tag(from)),end=html.indexOf(tag(to))+tag(to).length;
    const block=html.slice(start,end);
    const names=block.split(/\s*\n\s*/).map(line=>line.match(/^<script src="(\w+\.js)"><\/script>$/)?.[1]);
    if(start<0||end<=start||names.some(n=>!n))throw Error('Unexpected script range: '+label);
    if(label==='world')names.unshift('fishing.js','parkroute.js');
    const name='boot-'+label+'.js';
    const masks=label==='world'?'window.XY_FILES.af='+JSON.stringify(af)+';\n':'';
    emit(name,masks+(label==='world'?mountain.slice(0,split):'')+names.map(part).join('\n;\n'));
    html=html.replace(block,['mountain','island','beiyan','rescue'].includes(label)?'':'<script src="'+name+'" data-parts="'+names.join(' ')+'"></script>');
  }
  const scenes=['boot-mountain.js','boot-island.js','heng.js','boot-beiyan.js'].map(resource);
  return html.replace('<html ','<html data-rescue="'+resource('boot-rescue.js')+'" data-scenes="'+scenes.join(' ')+'" ');
}
try{
  for(const [name,id] of sources){
    let data=read(name);
    if(hash(data)!==id)throw Error('Source changed while building '+name);
    if(name==='files.js'){
      data='window.XY_FILES='+JSON.stringify(manifest)+';window.XY_FILES.mesh=[];window.XY_FILES.forest="forest-mesh.js"+new URL(document.currentScript.src).search;\n';
    }
    if(name==='index.html'){
      const html=pack(data.toString()).replace(/((?:href|src)=")([\w.-]+\.(?:js|css))"/g,(_,prefix,name)=>
        prefix+(/^(?:session|files|game)\.js$/.test(name)?name+'?v='+build:resource(name))+'"');
      if(!html.includes('</body>')||!html.includes('src="game.js?v='))throw Error('Unexpected web entry');
      if(!html.includes('<body>')||files.includes('web-update.js'))throw Error('Invalid update entry');
      // Production allows same-origin scripts but blocks inline JavaScript.
      // The speculative HTML scanner can queue every game script before the
      // first script executes on HTTP/1.1. Declare the same-origin GET first.
      // Only the online build may prefetch an account response.
      const session='<script src="session.js?v='+build+'"></script>';
      if(html.split(session).length!==2)throw Error('Expected one session script');
      const resources=[...html.matchAll(/(?:<link rel="stylesheet" href|<script src)="([\w.-]+\.(?:js|css))\?/g)].map(m=>m[1]);
      if(!resources.includes('game.js')||!resources.includes('boot-ui.css'))throw Error('Invalid launch manifest');
      data=html.replace('id="launch"','id="launch" data-resources="'+resources.join(' ')+'"')
        .replace('<!-- online-film -->','<a class="fieldFilm" href="'+filmName+'" target="_blank" rel="noopener noreferrer">▶ 同行篇 · 1分46秒</a>')
        .replace('id="launchBuild">本地版','id="launchBuild">'+build.slice(0,8))
        .replace('</head>','<link rel="preload" href="/api/me" as="fetch" crossorigin="anonymous" fetchpriority="high">\n</head>')
        .replace(/(<script src="(?:files|boot-picker)\.js\?[^"]+")/g,'$1 fetchpriority="high"')
        // Keep required engine downloads ahead of unselected card images.
        .replace(/(<script src="boot-woods\.js\?[^"]+")/g,'$1 fetchpriority="low"')
        .replace(session,session+'\n<script src="web-update.js?v='+build+'"></script>');
      writeFileSync(path.join(temp,'web-update.js'),watch);
      writeFileSync(path.join(temp,'web-reload.js'),reload.replace('__BUILD__',build));
    }
    const out=path.join(temp,name);
    mkdirSync(path.dirname(out),{recursive:true});
    writeFileSync(out,data);
  }
  writeFileSync(path.join(temp,filmName),film);
  writeFileSync(path.join(temp,'version.json'),JSON.stringify({game:'feather-trail',build})+'\n');
  writeFileSync(path.join(temp,'LICENSE'),license);
  // nginx can serve these directly without spending CPU compressing
  // every request. Retain the originals for hosts without gzip_static.
  for(const name of [...versions.keys(),'index.html','files.js','game.js','web-update.js']){
    const file=path.join(temp,name);
    writeFileSync(file+'.gz',gzipSync(readFileSync(file),{level:9}));
  }
  if(existsSync(dest)){
    if(JSON.parse(readFileSync(path.join(dest,'version.json'))).game!=='feather-trail')throw Error('Unexpected dist/online');
    renameSync(dest,temp+'.previous');
  }
  try{renameSync(temp,dest)}catch(error){
    if(existsSync(temp+'.previous'))renameSync(temp+'.previous',dest);
    throw error;
  }
  rmSync(temp+'.previous',{recursive:true,force:true});
  // Private server includes live beside the document root.
  writeFileSync(dest+'-version.conf',http.replaceAll('__BUILD__',build)
    .replace('# __ASSETS__',[...versions].map(([name,id])=>'"/'+name+':'+id+'" 1;').join('\n    ')));
  writeFileSync(dest+'-routes.conf',routes);
  console.log('Web build',build,dest);
}finally{rmSync(temp,{recursive:true,force:true})}
