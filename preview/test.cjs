'use strict';
const assert=require('node:assert/strict'),http=require('node:http'),{once}=require('node:events');
const {createServer}=require('./server.cjs');
async function run(){
  const server=createServer();
  server.listen(0);
  await once(server,'listening');
  try{
    const {port,address}=server.address(),origin='http://127.0.0.1:'+port;
    assert.equal(address,'127.0.0.1');
    const check=(path,expected,headers={},method='GET')=>new Promise((resolve,reject)=>{
      const req=http.request({host:address,port,path,headers,method},res=>{
        res.resume();
        res.on('end',()=>resolve(res.statusCode));
      });
      req.on('upgrade',(_res,socket)=>{
        socket.destroy();
        reject(Error('Unexpected upgrade on '+path));
      });
      req.on('error',reject);
      req.end();
    }).then(status=>assert.equal(status,expected,method+' '+path));
    await check('/?map=shushan',200);
    for(const legacy of ['/ai','/ai/','/ai/index.html']){
      const response=await fetch(origin+legacy+'?map=shushan&season=summer',{redirect:'manual'});
      assert.equal(response.status,302);
      assert.equal(response.headers.get('location'),'/?map=shushan&season=summer');
    }
    await check('/ai/assets/18.webp',200);
    await check('/assets/0.webp?v=1',200);
    await check('/game.js',200);
    await check('/style.css',200,{Host:'localhost:'+port},'HEAD');
    await check('/../README.md',404);
    await check('/assets/%2e%2e/server.cjs',404);
    await check('/preview/server.cjs',404);
    await check('/',403,{Host:'other.invalid:'+port});
    await check('/',405,{},'POST');
    await check('/peers',404);
    const upgrade={Origin:origin,Connection:'Upgrade',Upgrade:'websocket',
      'Sec-WebSocket-Version':'13','Sec-WebSocket-Key':'dGhlIHNhbXBsZSBub25jZQ=='};
    await check('/peers',403,upgrade);
    await check('/',403,upgrade);
    console.log('Loopback static preview, file boundaries and blocked upgrades passed.');
  }finally{
    server.close();
  }
}
const timeout=setTimeout(()=>{console.error('Preview tests timed out');process.exit(1)},12000);
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>clearTimeout(timeout));
