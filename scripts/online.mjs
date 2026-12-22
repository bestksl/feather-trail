// node scripts/online.mjs creates a self-contained static HTTP deployment.
// Hash the actual inputs, including CSS, images and the watcher itself.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,readdirSync,statSync,renameSync,existsSync,mkdtempSync,rmSync} from 'node:fs';
import path from 'node:path';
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
const sources=files.map(f=>[f,hash(read(f))]);
const build=hash(JSON.stringify([sources,watch,reload,http,routes,hash(readFileSync(fileURLToPath(import.meta.url)))])).slice(0,16);
mkdirSync(path.dirname(dest),{recursive:true});
const temp=mkdtempSync(dest+'.stage-');
try{
  for(const [name,id] of sources){
    let data=read(name);
    if(hash(data)!==id)throw Error('Source changed while building '+name);
    if(name==='index.html'){
      const html=data.toString().replace(/((?:href|src)="[\w.-]+\.(?:js|css))"/g,'$1?v='+build+'"');
      if(!html.includes('</body>')||!html.includes('src="game.js?v='))throw Error('Unexpected web entry');
      if(!html.includes('<body>')||files.includes('web-update.js'))throw Error('Invalid update entry');
      // Production allows same-origin scripts but blocks inline JavaScript.
      // The speculative HTML scanner can queue every game script before the
      // first script executes on HTTP/1.1. Declare the same-origin GET first.
      // Only the online build may prefetch an account response.
      const session='<script src="session.js?v='+build+'"></script>';
      if(html.split(session).length!==2)throw Error('Expected one session script');
      data=html.replace('</head>','<link rel="preload" href="/api/me" as="fetch" crossorigin="anonymous" fetchpriority="high">\n</head>')
        .replace(session,session+'\n<script src="web-update.js?v='+build+'"></script>');
      writeFileSync(path.join(temp,'web-update.js'),watch);
      writeFileSync(path.join(temp,'web-reload.js'),reload.replace('__BUILD__',build));
    }
    const out=path.join(temp,name);
    mkdirSync(path.dirname(out),{recursive:true});
    writeFileSync(out,data);
  }
  writeFileSync(path.join(temp,'version.json'),JSON.stringify({game:'feather-trail',build})+'\n');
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
  writeFileSync(dest+'-version.conf',http.replaceAll('__BUILD__',build));
  writeFileSync(dest+'-routes.conf',routes);
  console.log('Web build',build,dest);
}finally{rmSync(temp,{recursive:true,force:true})}
