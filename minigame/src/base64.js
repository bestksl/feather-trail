'use strict';
// The game uses binary strings for compact bird silhouettes and point data.
// Mini Game hosts need not provide browser or Mini Program Base64 APIs.
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const values=new Int16Array(128).fill(-1);
for(let i=0;i<alphabet.length;i++)values[alphabet.charCodeAt(i)]=i;
module.exports=function decodeBase64(input){
  let s=input.replace(/[\t\n\f\r ]/g,'');
  if(s.length%4===0)s=s.replace(/={1,2}$/,'');
  if(s.length%4===1)throw Error('资源编码长度异常');
  let bits=0,buffer=0,chunk='';
  const parts=[];
  for(let i=0;i<s.length;i++){
    const code=s.charCodeAt(i);
    if(code>=128||values[code]<0)throw Error('资源编码字符异常');
    buffer=(buffer<<6)|values[code];
    bits+=6;
    if(bits>=8){
      bits-=8;
      chunk+=String.fromCharCode((buffer>>>bits)&255);
      if(chunk.length===4096){parts.push(chunk);chunk=''}
    }
  }
  return parts.join('')+chunk;
};
