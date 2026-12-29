// Crop is a property of the active sensor area. An APS-C lens on an
// APS-C body does not crop the frame twice. Tele always holds the 35 mm equivalent.
const Shelf=(()=>{
  const labels={
    nikon:['尼康','Nikon','Z',[.995,1.026,.974]],
    canon:['佳能','Canon','RF',[1.037,1,.959]],
    sony:['索尼','SONY','E',[.976,1.005,1.035]],
    om:['奥林巴斯','OM SYSTEM','M4/3',[.992,1.016,1.022]]
  };
  const bodies=[
    ['nikon','Z9','nikon'],['z8','Z8','nikon'],['z70','Z70','nikon',1.5],
    ['canon','EOS R5 Mark II','canon'],['r1','EOS R1','canon'],
    ['r7','EOS R7','canon',1.6],['r10','EOS R10','canon',1.6],
    ['r6ii','EOS R6 Mark II','canon'],['r8','EOS R8','canon'],
    ['sony','α1 II','sony'],['a1','α1','sony'],['a7v','α7 V','sony'],['a9iii','α9 III','sony'],
    ['om','OM-1 Mark II','om',2],
    ['rx10','RX10 V','sony',1,'胖卡 5'],['p1000','COOLPIX P1000','nikon',1,'125×'],['p1100','COOLPIX P1100','nikon',1,'125×']
  ].map(([id,model,family,crop=1,tag])=>{
    const [name,mark,mount,tint]=labels[family];
    return {id,name,model,mark,family,mount,tint,crop,tag,fixed:!!tag};
  });
  function lenses(b){
    const sony=b.id==='rx10';
    const source=b.fixed?[{id:'fixed',crop:1,min:24,max:sony?600:3000,f:sony?2.4:2.8,endF:sony?4:8,
      length:sony?110:172,diameter:sony?81:90,weight:sony?1100:1415,
      name:sony?'ZEISS Vario-Sonnar T* 8.8–220mm F2.4–4':'NIKKOR 4.3–539mm F2.8–8'}]:NativeLenses[b.family];
    return source.map(l=>{
      const crop=Math.max(l.crop,b.crop),near=Math.round(l.min*crop),far=Math.round(l.max*crop);
      return {...l,near,far,spec:(near===far?far:near+'–'+far)+' mm',mm:near===far?far:0,
        factor:b.fixed?(sony?600/220:3000/539):crop,sway:Math.min(1.42,.54+l.weight/4300)};
    }).filter(l=>l.far>=200);
  }
  // Simulated primes for the insect stage. Here mm is the physical focal
  // length. The camera's active sensor controls framing at a given ratio.
  function macroLenses(b){
    if(b.fixed)return [];
    return [[60,78,68,'近摄 · 花叶细节'],[100,124,79,'通用 · 花间昆虫'],[180,182,86,'远摄 · 易惊昆虫']].map(([mm,length,diameter,hint])=>{
      const equiv=Math.round(mm*b.crop);
      return {id:'macro'+mm,mm,min:mm,max:mm,length,diameter,f:2.8,
        name:mm+' mm F2.8 微距',spec:equiv+' mm',hint};
    });
  }
  function choose(id,code){
    // Only a missing body uses the starter kit. Keep existing players' mounts
    // even if their old lens is no longer sold.
    const known=bodies.find(b=>b.id===id);
    const body=known||bodies.find(b=>b.id==='z8');
    if(!known)code='863';
    const options=lenses(body);
    // Only remap the active rig. Existing photos retain their original metadata.
    const legacy=body.id==='sony'&&code==='863'?'sel400800g':null;
    const optic=options.find(l=>l.id===(legacy||code))||options[0];
    return {body,optic,legacyMM:legacy?800:0};
  }
  function asset(b,l){
    if(b.fixed)return b.id;
    const big=l.diameter>=130||l.length>=380,large=l.length>=260;
    if(b.family==='nikon'){
      if(b.id==='nikon')return big?'nikonbig':l.length<185?'nikonshort':'nikon';
      return b.id+(large?'big':'');
    }
    if(b.family==='om')return l.id==='zoom'?'omlong':l.length<142?'omshort':'ommid';
    if(b.family==='canon'){
      const white=/RF(70-200|100-500|200-800)/.test(l.name)||(/ L\b/.test(l.name)&&l.max>=400);
      if(b.id==='r1')return white?'r1':'r1short';
      if(!white)return l.f===11?'canonblack':'canonshort';
      return big?'canonbig':large?'camera':'canonmid';
    }
    const white=!l.name.startsWith('FE 100-400mm F5.6-8')&&/^FE (70-200|100-400|200-600|400-800|300mm|400mm|600mm)/.test(l.name);
    if(!white)return b.id==='a7v'?'a7v':'sonyshort';
    if(b.id==='a9iii')return large?'a9iiibig':'a9iii';
    if(b.id==='a7v'&&large)return 'a7vbig';
    if(b.id==='a1'&&!large)return 'a1';
    return big?'sonybig':large?'sony':'a1';
  }
  // Start with an angle of view, then choose among compatible lenses.
  // Point-and-shoot cameras keep their built-in lens. Distances are equivalent mm.
  const presets=[
    {id:'habitat',label:'生境',mm:140,near:70,far:200,mode:'evf',iris:8},
    {id:'detail',label:'特写',mm:600,near:600,far:600,mode:'evf',iris:0},
    {id:'flight',label:'红点',mm:380,near:100,far:400,mode:'dot',iris:0}
  ];
  function recommend(options,kind){
    const spec=presets.find(p=>p.id===kind);
    const distance=l=>Math.max(0,l.near-spec.mm,spec.mm-l.far);
    const fit=l=>Math.abs(l.near-spec.near)+Math.abs(l.far-spec.far);
    const [optic]=[...options].sort((a,b)=>distance(a)-distance(b)||fit(a)-fit(b)||a.endF-b.endF||a.weight-b.weight);
    return {...spec,optic,mm:Math.min(optic.far,Math.max(optic.near,spec.mm))};
  }
  function saved(){
    // Preloading and the live viewfinder must resolve exactly the same kit.
    // An authenticated choice is usable even when the local cache is full.
    const account=window.FieldAccount,selected=account?.camera;
    if(selected)return selected;
    const read=k=>{try{return localStorage.getItem(account?.key(k)||'xy:'+k)}catch{return null}};
    return {...choose(read('body'),read('optic')),sight:read('sight')==='dot'?'dot':'evf'};
  }
  return {bodies,lenses,macroLenses,choose,asset,saved,presets,recommend};
})();
