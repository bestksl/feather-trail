// Only the rendered field and its own audio mix are recorded. No display or
// microphone permission, frame backlog, persistent clip store or upload.
window.FieldMedia=(()=>{
  'use strict';
  const duration=60000,limit=20*1024*1024,fps=24;
  let source,controls,notice,clip,url,expiry,previousSecond=-1;
  function init(canvas){
    source=canvas;
    controls=['recordClip','finderClip','microClip'].map((id,i)=>{
      const button=document.createElement('button');
      button.type='button';button.id=id;button.className='clipButton';
      button.innerHTML='<i aria-hidden="true"></i><span>录像</span>';
      button.onclick=()=>clip?stop():start();
      if(i===0)document.querySelector('#camera header nav').append(button);
      else document.querySelector(i===1?'#camera':'.miTop').append(button);
      return button;
    });
    display();
    notice=document.createElement('aside');
    notice.id='clipSave';notice.hidden=true;notice.setAttribute('role','status');
    document.getElementById('camera').append(notice);
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)stop();
      else if(clip?.finished)finish(clip);
    });
    window.addEventListener('pagehide',stop);
  }
  function display(seconds){
    const recording=seconds!=null;
    const label=recording?'停止并下载录像':'开始录像，最长 60 秒，结束后自动下载';
    for(const button of controls){
      button.setAttribute('aria-label',label);button.title=label;
      button.setAttribute('aria-pressed',String(recording));
      button.lastElementChild.textContent=recording?
        Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):'录像';
    }
  }
  function clear(){
    clearTimeout(expiry);
    notice.hidden=true;
    notice.replaceChildren();
    if(url){URL.revokeObjectURL(url);url=null}
  }
  function message(text,ms){
    clear();
    const close=document.createElement('button');
    close.textContent='×';close.setAttribute('aria-label','关闭录像提示');
    close.onclick=clear;
    const label=document.createElement('span');label.textContent=text;
    notice.append(label,close);notice.hidden=false;
    expiry=setTimeout(clear,ms);
  }
  function save(blob){
    const file='旷野之翼-'+Date.now()+(/mp4/i.test(blob.type)?'.mp4':'.webm');
    message('录像已生成',30000);
    const link=document.createElement('a');
    link.href=url=URL.createObjectURL(blob);
    link.download=file;link.textContent='下载录像';link.target='_blank';link.rel='noopener';
    notice.lastChild.before(link);
    // The same link remains available if a browser requires a user gesture.
    link.click();
    if(navigator.share&&navigator.canShare&&window.File){
      const video=new File([blob],file,{type:blob.type});
      if(navigator.canShare({files:[video]})){
        const share=document.createElement('button');
        share.textContent='分享';
        share.onclick=()=>navigator.share({files:[video]}).catch(()=>{});
        notice.lastChild.before(share);
      }
    }
  }
  function release(c){
    clearTimeout(c.deadline);clearTimeout(c.drain);
    c.audio?.close();
    c.stream?.getTracks().forEach(track=>track.stop());
    c.canvas.width=c.canvas.height=0;
    if(c.rec)c.rec.ondataavailable=c.rec.onstop=c.rec.onerror=null;
    c.audio=c.rec=c.stream=c.ctx=null;
  }
  function finish(c,error){
    if(clip!==c)return;
    if(!c.finished){
      release(c);
      c.finished=true;
    }
    if(!error&&!c.error&&document.hidden)return; // Download on return to the tab.
    clip=null;display();
    if(error||c.error||!c.bytes||!c.frames){
      c.parts.length=0;
      message(error||(typeof c.error==='string'?c.error:'未能生成录像，请重新录制'),5000);
      return;
    }
    const blob=new Blob(c.parts,{type:c.type.split(';')[0]});
    c.parts.length=0;
    save(blob);
  }
  function stop(){
    const c=clip;
    if(!c||c.stopping||c.finished)return;
    c.stopping=true;
    clearTimeout(c.deadline);
    c.drain=setTimeout(()=>finish(c,'录像编码超时，请重试'),6000);
    try{if(c.rec.state!=='inactive')c.rec.stop()}catch{finish(c,'录像中断，请重试')}
  }
  function encoder(stream){
    const formats=stream.getAudioTracks().length?
      ['video/mp4;codecs=avc1.42E01F,mp4a.40.2','video/webm;codecs=vp8,opus']:
      ['video/mp4;codecs=avc1.42E01F','video/webm;codecs=vp8'];
    for(const mimeType of [...formats,'video/mp4','video/webm']){
      if(!MediaRecorder.isTypeSupported(mimeType))continue;
      try{return new MediaRecorder(stream,{mimeType,videoBitsPerSecond:2200000,audioBitsPerSecond:96000})}catch{}
    }
    throw Error('No compatible encoder');
  }
  function start(){
    if(clip)return;
    if(!window.MediaRecorder||!source.captureStream){
      message('此浏览器不支持游戏录像，可使用系统录屏',5000);return;
    }
    clear();
    const out=document.createElement('canvas');
    const c=clip={canvas:out,parts:[],bytes:0,frames:0,next:0};
    try{
      const scale=Math.min(1,1280/source.width,720/source.height);
      out.width=2*Math.max(1,Math.floor(source.width*scale/2));
      out.height=2*Math.max(1,Math.floor(source.height*scale/2));
      c.ctx=out.getContext('2d',{alpha:false});
      if(!c.ctx)throw Error('No canvas');
      c.stream=out.captureStream(fps);
      c.audio=window.BirdSound?.capture?.();
      if(c.audio)c.stream.addTrack(c.audio.track);
      const rec=c.rec=encoder(c.stream);
      c.type=rec.mimeType;
      rec.ondataavailable=({data})=>{
        if(!data.size||c.error)return;
        // Allow space for the final muxed chunk. Never offer a truncated file.
        if(c.bytes+data.size>limit){c.error='录像超出大小上限，请缩短后重试';stop();return}
        c.parts.push(data);c.bytes+=data.size;
        if(data.type)c.type=data.type;
        if(c.bytes>=limit-1024*1024)stop();
      };
      rec.onerror=()=>{c.error=true;stop()};
      rec.onstop=()=>finish(c);
      rec.start(500);
      c.begin=performance.now();c.deadline=setTimeout(stop,duration);
      previousSecond=0;display(0);
    }catch{finish(c,'此浏览器无法启动录像，请使用系统录屏')}
  }
  // Called immediately after the WebGL draw, before the back buffer can be
  // discarded. Skip missed samples instead of queuing frames on a slow phone.
  function frame(now,x,y,w,h,locked){
    const c=clip;
    if(!c||c.stopping||c.finished||now<c.next)return;
    const elapsed=now-c.begin;
    if(elapsed>=duration){stop();return}
    const seconds=Math.max(0,Math.floor(elapsed/1000));
    if(seconds!==previousSecond){previousSecond=seconds;display(seconds)}
    const period=1000/fps;
    c.next=now+period-(c.next?(now-c.next)%period:0);
    const {ctx,canvas:{width,height}}=c;
    try{
      ctx.drawImage(source,0,0,width,height);
      if(w>0&&h>0){
        ctx.lineWidth=Math.max(1.5,height/360);
        ctx.strokeStyle=locked?'#9cff9e':'#ffdc7c';
        ctx.strokeRect((x-w/2)*width,(y-h/2)*height,w*width,h*height);
      }
      c.frames++;
    }catch{c.error=true;stop()}
  }

  // Work in the unrotated photo's coordinates, including the landscape UI
  // rendered inside portrait browsers. The midpoint stays over the same pixel.
  function zoom(view){
    const img=view.querySelector('img'),points=new Map();
    let scale=1,x=0,y=0,base,dragged=false;
    img.draggable=false;
    function apply(s,tx,ty){
      scale=Math.min(6,Math.max(1,s));
      const width=img.clientWidth,height=img.clientHeight;
      const fit=Math.min(width/img.naturalWidth,height/img.naturalHeight);
      const dx=Math.max(0,(img.naturalWidth*fit*scale-view.clientWidth)/2);
      const dy=Math.max(0,(img.naturalHeight*fit*scale-view.clientHeight)/2);
      x=Math.min(dx,Math.max(-dx,tx));y=Math.min(dy,Math.max(-dy,ty));
      img.style.transform=scale===1?'':'translate('+x+'px,'+y+'px) scale('+scale+')';
      view.classList.toggle('zoomed',scale>1);
    }
    function pose(){
      const [a,b=a]=points.values(),r=view.getBoundingClientRect();
      const u=(a.x+b.x-r.left-r.right)/2,v=(a.y+b.y-r.top-r.bottom)/2;
      const turned=document.documentElement.classList.contains('turned');
      return {u:turned?v:u,v:turned?-u:v,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),scale,x,y};
    }
    const reset=()=>apply(1,0,0);
    view.addEventListener('pointerdown',e=>{
      if(!img.naturalWidth||e.button!==0)return;
      if(!points.size)dragged=false;
      points.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(points.size>1)dragged=true;
      view.setPointerCapture(e.pointerId);
      base=pose();
    });
    view.addEventListener('pointermove',e=>{
      const point=points.get(e.pointerId);
      if(!point)return;
      point.x=e.clientX;point.y=e.clientY;
      const {u,v,d}=pose();
      if(!dragged&&Math.hypot(u-base.u,v-base.v)<5)return;
      dragged=true;
      const s=Math.max(1,Math.min(6,base.scale*d/base.d));
      apply(s,u-(base.u-base.x)*s/base.scale,v-(base.v-base.y)*s/base.scale);
    });
    function end(e){
      if(points.delete(e.pointerId)&&points.size)base=pose();
    }
    for(const type of ['pointerup','pointercancel','lostpointercapture'])view.addEventListener(type,end);
    view.addEventListener('click',e=>{
      if(dragged&&e.detail){e.preventDefault();e.stopImmediatePropagation();return}
      if(scale>1){reset();e.stopImmediatePropagation()}
    },true);
    if(view.id==='photoZoom'||view.id==='lessonReview')view.onclick=()=>{if(img.naturalWidth)apply(2,0,0)};
    if(window.ResizeObserver)new ResizeObserver(()=>{if(scale>1)reset()}).observe(view);
    return ()=>{points.clear();dragged=false;reset()};
  }
  return {init,zoom,stop,frame,get busy(){return !!clip},get pending(){return !!url}};
})();
