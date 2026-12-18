'use strict';
// Local static preview. AI teammates run entirely inside each browser.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const host='127.0.0.1',root=fs.realpathSync(path.join(__dirname,'../web'));
const mime={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',gs:'application/octet-stream',webp:'image/webp',m4a:'audio/mp4'};
function local(req){
  const port=req.socket.localPort;
  return req.headers.host===host+':'+port||req.headers.host==='localhost:'+port;
}
async function serve(req,res){
  const fail=code=>res.writeHead(code).end();
  if(!local(req))return fail(403);
  if(!['GET','HEAD'].includes(req.method))return fail(405);
  const raw=req.url.split('?')[0];
  if(['/ai','/ai/','/ai/index.html'].includes(raw)){
    res.writeHead(302,{'Location':'/'+req.url.slice(raw.length),'Cache-Control':'no-cache'}).end();
    return;
  }
  if(raw==='/api/me')return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end('{"enabled":false}');
  const url=raw==='/'?'/index.html':raw.replace(/^\/ai\//,'/');
  if(!/^\/(?:index\.html|[\w-]+\.(?:js|css)|assets\/[\w-]+\.(?:gs|webp|m4a))$/.test(url))return fail(404);
  const file=root+url;
  try{
    if(await fs.promises.realpath(file)!==file)return fail(404);
    const stat=await fs.promises.stat(file);
    if(!stat.isFile())return fail(404);
    res.writeHead(200,{'Content-Type':mime[path.extname(file).slice(1)],'Content-Length':stat.size,
      'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'});
    if(req.method==='HEAD')return res.end();
    fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  }catch{return fail(404)}
}
function createServer(){
  const server=http.createServer(serve);
  // Force IPv4 loopback even when an embedding test calls listen(0).
  server.listen=function(port,...args){
    const n=typeof port==='object'?port.port:port;
    return http.Server.prototype.listen.call(this,Number(n),host,args.find(a=>typeof a==='function'));
  };
  server.on('upgrade',(_req,socket)=>{
    socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
  });
  return server;
}
module.exports={createServer};
if(require.main===module){
  const server=createServer();
  server.listen(process.env.PORT??8765,()=>console.log('http://'+host+':'+server.address().port+'/?map=shushan&season=summer'));
}
