// Finder optics live above the sensor. No HUD pixels are written to the JPEG.
const Finder=(()=>{
  const get=id=>document.getElementById(id);
  const styles={
    canon:      ['SERVO','L','IS','H+'],
    nikon:      ['AF-C','FINE','VR','CH'],
    sony:       ['AF-C','J-FINE','OSS','Hi+'],
    om:         ['C-AF','L F','S-IS','SH'],
    panasonic:  ['AFC','FINE','O.I.S.','H']
  };
  const icon=(d,css='')=>'<svg class="'+css+'" viewBox="0 0 24 20" stroke="currentColor" fill="none" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="'+d+'"/></svg>';
  const bird=icon('M2 17c4-2 4-6 7-10 2-4 7-5 10-1l4 2-5 1c-1 6-6 9-16 8Zm1-1 8-5m4-5h.4','fvBird');
  const af=icon('M2 7V2h5m10 0h5v5m0 6v5h-5M7 18H2v-5 M9 7h6v6H9Z','fvArea');
  const fine=icon('M2 3h20v14H2z M5 14l5-6 4 4 2-2 3 4 M16 6h1','fvFine');
  const single=icon('M3 4h18v12H3z','fvSingle');
  const burst=icon('M2 7h15v11H2z M5 4h15v11 M8 1h15v11','fvBurst');
  const meter=icon('M2 3h20v14H2z M8 6a5 5 0 0 0 0 8m8 0a5 5 0 0 0 0-8 M12 9a1 1 0 1 0 .01 0','fvMeter');
  const scale='<div class="fvScale"><div>−3<span>2</span><span>1</span><span>0</span><span>1</span><span>2</span>3+</div><i></i></div>';
  // The sight window is centred exactly at (250,180). Reflections use
  // translucent fills, so moving branches are visible through the optic.
  const sight=`<svg class="fvSight" viewBox="0 0 500 500" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="fvAlloy" x1="0" x2="0.18" y1="0" y2="1">
        <stop stop-color="#595f61"/><stop offset=".055" stop-color="#303537"/><stop offset=".42" stop-color="#14171b"/><stop offset=".9" stop-color="#0a0d0f"/><stop offset="1" stop-color="#30363a"/>
      </linearGradient>
      <linearGradient id="fvLip" x2=".82" y2=".9">
        <stop stop-color="#b3b8b3"/><stop offset=".23" stop-color="#555b5d"/><stop offset=".44" stop-color="#0b0d0f"/><stop offset=".77" stop-color="#191d20"/><stop offset="1" stop-color="#666d71"/>
      </linearGradient>
      <linearGradient id="fvBlue" x1=".16" x2=".84" y2="1">
        <stop stop-color="#aafaff" stop-opacity=".35"/><stop offset=".34" stop-color="#007585" stop-opacity=".12"/>
        <stop offset=".68" stop-color="#075b79" stop-opacity=".08"/><stop offset="1" stop-color="#867bee" stop-opacity=".25"/>
      </linearGradient>
      <radialGradient id="fvGlass">
        <stop offset=".53" stop-color="#045052" stop-opacity="0"/><stop offset=".95" stop-color="#03605d" stop-opacity=".09"/><stop offset="1" stop-color="#001822" stop-opacity=".45"/>
      </radialGradient>
      <linearGradient id="fvKnurl">
        <stop stop-color="#0b0e10"/><stop offset=".11" stop-color="#42484c"/><stop offset=".38" stop-color="#232629"/><stop offset=".85" stop-color="#101215"/><stop offset="1" stop-color="#383d40"/>
      </linearGradient>
      <pattern id="fvRib" width="5" height="5" patternUnits="userSpaceOnUse">
        <path d="M0 0v5" stroke="#000" stroke-width="3" opacity=".65"/><path d="M2 0v5" stroke="#ccc" stroke-width=".65" opacity=".32"/>
      </pattern>
      <g id="fvScrew">
        <circle r="10" fill="black" stroke="#51595c"/>
        <circle r="7" fill="url(#fvLip)"/><circle r="5.6" fill="#262a2e"/>
        <path d="M-3 0h6 M0 3v-6" stroke="#080a0c" stroke-width="2.2" transform="rotate(29)"/>
      </g>
      <g id="fvWheel">
        <rect rx="5" width="90" height="34" fill="url(#fvKnurl)" stroke="#060709" stroke-width="2"/>
        <rect rx="3" width="90" height="28" fill="url(#fvRib)"/>
        <path d="M2 2H88M1 28H89" stroke="#dfe7ea" stroke-width=".7" opacity=".3"/>
      </g>
      <path id="fvArch" d="M70 318L56 130Q54 91 90 72C173 29 327 29 410 72Q446 91 444 130L430 318Z"/>
      <clipPath id="fvWindow"><use href="#fvArch"/></clipPath>
    </defs>
    <use href="#fvArch" fill="url(#fvBlue)"/>
    <use href="#fvArch" fill="url(#fvGlass)"/>
    <g clip-path="url(#fvWindow)">
      <path d="M17 98L274 0 13 233Z" fill="#cbfdfd" opacity=".095"/>
      <path d="M0 263L315-21 0 275Z" fill="#dcffff" opacity=".08"/>
      <path d="M423 138L223 353 456 321Z" fill="#79c3ff" opacity=".055"/>
      <path d="M61 132Q54 86 117 68L79 94Z" fill="#deffff" opacity=".38"/>
    </g>
    <g fill="none" stroke-linejoin="round">
      <use href="#fvArch" stroke="#07090a" stroke-width="27"/>
      <use href="#fvArch" stroke="url(#fvLip)" stroke-width="25"/>
      <use href="#fvArch" stroke="url(#fvAlloy)" stroke-width="21"/>
      <use href="#fvArch" stroke="#090e12" stroke-width="9"/>
      <use href="#fvArch" stroke="#8ad3d4" stroke-opacity=".34" stroke-width="3"/>
    </g>
    <path d="M101 401H399L431 500H69Z" fill="url(#fvKnurl)" stroke="#06070a" stroke-width="4"/>
    <path d="M78 448H422M72 463H428" stroke="#070a0c" stroke-width="6"/>
    <path d="M80 452H420M74 467H426" stroke="#525558"/>
    <g transform="translate(460 317) rotate(90) scale(.87)"><use href="#fvWheel"/></g>
    <path d="M47 321L54 290Q55 283 62 283H80L100 305H400L420 283H438Q445 283 446 290L453 321V383L408 428H92L47 383Z" fill="url(#fvAlloy)" stroke="#07090b" stroke-width="4"/>
    <path d="M52 322L59 290H77L98 310H402L423 290H441L448 322" stroke="#808788" opacity=".62" stroke-width="2" fill="none"/>
    <path d="M115 305L145 280H355L385 305Z" fill="#161b1f" stroke="#06090a" stroke-width="2"/>
    <path d="M145 283H355" stroke="#80878b" opacity=".6"/>
    <path d="M202 302L220 287H280L298 302Z" fill="#050609"/>
    <path d="M242 297H258" stroke="#8b201b" stroke-width="3"/>
    <path d="M51 330H449V376L410 413H90L51 376Z" fill="url(#fvKnurl)" stroke="#050607" stroke-width="2"/>
    <path d="M55 333H445M91 415H409" stroke="#666e71" opacity=".42"/>
    <use href="#fvScrew" x="74" y="354"/><use href="#fvScrew" x="426" y="354"/>
    <use href="#fvWheel" x="106" y="349"/><use href="#fvWheel" x="304" y="349"/>
    <path stroke="#e4e1db" stroke-width="2" d="M151 343v6M349 343v6"/>
    <path stroke="#abafa9" d="M111 344h9m61 0h9m-4 -4v8M309 344h9m61 0h9m-4 -4v8"/>
    <g fill="#acb2af" font-family="Arial,sans-serif" text-anchor="middle" font-weight="bold">
      <text x="250" y="368" font-size="13" letter-spacing="2">DOT</text>
      <text x="250" y="383" font-size="9" letter-spacing="2.2">SIGHT</text>
    </g>
  </svg>`;
  let root,layer,model,brand,modeName,quality,stabilizer,drive,gate;
  let previous=-1, fallback=200;
  function mount(){
    root=get('camera');
    layer=document.createElement('div');
    layer.id='finderHud';
    layer.setAttribute('aria-hidden','true');
    layer.innerHTML=`
      <div class="fvStamp"><strong></strong><span></span></div>
      <div class="fvCup">
        <i class="fvBrow"></i>
        <div class="fvScreen">
          <div class="fvTop">
            <div class="fvLeft"><b class="fvM">M</b><b class="fvAF"></b>${af}${bird}<span class="fvDrive">${single}${burst}<b></b></span></div>
            <div class="fvRight"><span class="fvAWB">AWB</span><span class="fvIS"></span><span class="fvQuality">${fine}<b></b></span><i class="fvCell"></i></div>
          </div>
          <div class="fvGuides"><i></i><i></i><i></i><i></i></div>
        </div>
      </div>
      <div class="fvReflex">${sight}<div class="fvGate"><i></i><i></i><i></i><i></i></div><i class="fvDot"></i></div>`;
    // Insert below the original reticle, AF meter, and touch controls.
    get('finderGlass').after(layer);
    const find=s=>layer.querySelector(s);
    model=find('.fvStamp span');brand=find('.fvStamp strong');modeName=find('.fvAF');
    quality=find('.fvQuality b');stabilizer=find('.fvIS');drive=find('.fvDrive b');gate=find('.fvGate');
    get('speed').insertAdjacentHTML('beforebegin','<b class="fvMode">M</b>'+meter);
    get('iso').insertAdjacentHTML('beforebegin',scale+'<span class="fvEV">±0.0</span>');
  }
  function sync(body,optic,mode){
    if(!root)mount();
    const family=styles[body.family]?body.family:'canon';
    root.style.setProperty('--fv-frame',World.finderFrame);
    root.dataset.family=family;
    root.dataset.finder=mode==='dot'?'dot':'evf';
    brand.textContent=body.mark;model.textContent=body.model;
    const [tracking,file,is,hi]=styles[family];
    modeName.textContent=tracking;quality.textContent=file;stabilizer.textContent=is;drive.textContent=hi;
    fallback=optic.min||optic.max||200;
    previous=-1;
    update();
  }
  function update(){
    if(!root||root.dataset.finder!=='dot'||!root.classList.contains('aiming'))return;
    // World.project() sets camera.zoom=cam.mm/wide. The saved frame uses
    // tele/wide with the same centre, aspect and FOV, even on turned phones.
    const target=typeof tele==='number'&&tele>0?tele:fallback;
    const zoom=typeof World!=='undefined'?World.cam.mm:target;
    const fraction=Math.min(1,zoom/target);
    if(fraction===previous)return;
    previous=fraction;
    gate.style.setProperty('--fv-ratio',fraction);
    gate.hidden=fraction>.98;
    gate.classList.toggle('fvNarrow',fraction<.066);
  }
  return {sync,update};
})();
