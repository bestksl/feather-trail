// The visible gate on the wide red-dot sight corresponds to the actual
// telephoto crop. The HUD itself is never included in World.expose().
let sightMode=getSettings().sight==='dot'?'dot':'evf',reflexImage,swap=null;
assets.image('reflex.png').then(im=>{reflexImage=im;dirty=true}).catch(idle);
function dotFinder(){
  const w=Math.min(W*.56,H*.87),x=W/2,y=H/2,fraction=Math.min(1,cam.mm/tele);
  if(reflexImage)g.drawImage(reflexImage,x-w/2,y-w*.36,w,w);
  if(fraction<=.98){
    const a=W*fraction/2,b=H*fraction/2,edge=Math.min(11,b*.5);
    g.lineWidth=1.4;g.strokeStyle='#fff6d7';
    for(const i of [-1,1])for(const j of [-1,1]){
      g.beginPath();g.moveTo(x+i*(a-edge),y+j*b);g.lineTo(x+i*a,y+j*b);g.lineTo(x+i*a,y+j*(b-edge));g.stroke();
    }
  }
  ring(x,y,2.1,'#ff2c10','#fee4ca',.65);
  if(fraction>.066)ring(x,y,7,null,'#fc3b29',1.1);
  box(L+4,A+5,154,32,glass);
  label('红点  ·  '+Math.round(tele)+' mm  ·  F'+CameraKit.aperture(tele),L+81,A+21,12,paper,'center',true);
}
function setSight(value){
  sightMode=value;save({sight:value});cam.focusThird=0;clearFocus();
  if(hold){cam.mm=CameraKit.view();cam.frame=value==='dot'?1:World.finderFrame;World.project()}
  dirty=true;
}
function startSwap(change){
  if(swap)return;
  cancelInput();swap={start:performance.now(),change};dirty=true;
}
function dipAt(now){
  if(!swap)return 0;
  // Shared swap timing
  const elapsed=Math.max(0,now-swap.start);
  if(elapsed>=down&&swap.change){
    const fn=swap.change;swap.change=null;fn();
    if(!cam.thermal)toast((teleKit?'微距套装':'长焦套装')+' · '+kit.body.mark+' '+kit.body.model+' · '+kit.optic.name);
  }
  if(elapsed>=down+up){swap=null;dirty=true;return 0}
  const t=elapsed>=down?1-(elapsed-down)/up:elapsed/down;
  return t*t*(3-2*t);
}
