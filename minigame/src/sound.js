// Reuse the browser's procedural atmosphere, footsteps and wingbeats. The
// native clip player is independent, so a new recording never stops the wind.
const BirdSound=(()=>{
  // Shared sound engine
  function stop(){} // The adapter owns recorded calls.
  let basic=null,broken=false;
  // Old base libraries without WebAudio can loop a small locally generated
  // PCM bed. No network, microphone or extra game subpackage is needed.
  function fallback(on){
    if(!on){try{basic?.destroy()}catch{}basic=null;return}
    if(basic)return;
    try{
      const fs=wx.getFileSystemManager();
      if(!fs.writeFileSync)return;
      const path=wx.env.USER_DATA_PATH+'/field-air-v1.wav';
      try{fs.accessSync(path)}catch{
        const rate=16000,n=rate*6,raw=new ArrayBuffer(44+2*n),v=new DataView(raw);
        const word=(i,x)=>v.setUint16(i,x,true),num=(i,x)=>v.setUint32(i,x,true);
        v.setUint32(0,0x52494646);num(4,36+2*n);v.setUint32(8,0x57415645);v.setUint32(12,0x666d7420);
        num(16,16);word(20,1);word(22,1);num(24,rate);num(28,rate*2);word(32,2);word(34,16);
        v.setUint32(36,0x64617461);num(40,2*n);
        let low=0,soft=0;
        for(let j=0;j<n;j++){
          low+=(Math.random()*2-1-low)*.22;soft+=(low-soft)*.3;
          v.setInt16(44+2*j,soft*2400*Math.min(1,j/150,(n-1-j)/150),true);
        }
        fs.writeFileSync(path,raw);
      }
      const a=basic=wx.createInnerAudioContext();
      a.loop=true;a.volume=.48;a.src=path;
      a.onError(()=>{if(basic===a)fallback(false)});
      a.play();
    }catch{fallback(false)}
  }
  function power(on){
    if(!broken)try{
      if(on&&!ctx)ctx=wx.createWebAudioContext();
      unlocked=enabled=on;
      sync();
      return;
    }catch{
      broken=true;
      try{bus?.disconnect();ctx?.close?.()?.catch?.(idle)}catch{}
    }
    fallback(on);
  }
  function safe(fn){return (...args)=>{
    if(!broken&&(fn===scene||enabled&&bus))try{fn(...args)}catch{/* A missing native effect must not interrupt a frame. */}
  }}
  return {enable:power,scene:safe(scene),footstep:safe(footstep),takeoff:safe(takeoff)};
})();
