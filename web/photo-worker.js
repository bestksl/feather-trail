// A frozen exposure, never the live view. Encoding off the rendering
// thread keeps JPEG work moving even when the page has no idle time.
// Cache only a single full-size canvas and a single thumbnail. Never
// overwrite one while its asynchronous JPEG conversion is still active.
const spare=new Map();
let release;
function recycle(max,c){
  if(spare.has(max)){c.width=c.height=0;return}
  spare.set(max,c);
  clearTimeout(release);
  release=setTimeout(()=>{
    for(const canvas of spare.values())canvas.width=canvas.height=0;
    spare.clear();
  },650);
}
self.onmessage=async({data:{id,frame,quality}})=>{
  let original;
  const encode=async(max,q)=>{
    const ratio=Math.min(1,max/Math.max(frame.width,frame.height));
    const w=Math.round(frame.width*ratio),h=Math.round(frame.height*ratio);
    const c=spare.get(max)||new OffscreenCanvas(w,h);
    spare.delete(max);
    if(c.width!==w)c.width=w;
    if(c.height!==h)c.height=h;
    try{
      const ctx=c.getContext('2d');
      ctx.globalCompositeOperation='copy';
      ctx.imageSmoothingQuality='high';
      if(frame.pixels&&max===2560){
        // Lens captures fit the original canvas. Draw the thumbnail
        // from it before either asynchronous conversion can recycle it.
        const data=new Uint8ClampedArray(frame.pixels.buffer);
        ctx.putImageData(new ImageData(data,w,h),0,0);
        original=c;
      }else ctx.drawImage(original||frame,0,0,c.width,c.height);
      const blob=await c.convertToBlob({type:'image/jpeg',quality:q});
      if(blob.type!=='image/jpeg')throw Error('JPEG unavailable');
      return new FileReaderSync().readAsDataURL(blob);
    }finally{recycle(max,c)}
  };
  try{
    const [src,thumb]=await Promise.all([encode(2560,quality),encode(360,.78)]);
    self.postMessage({id,src,thumb});
  }catch{self.postMessage({id,failed:true})}
  finally{frame.close?.()}
};
