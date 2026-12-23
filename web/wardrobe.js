// Local outfits use the same geometry as group photos. No game camera, render
// target, controls, textures or player preferences are shared with the preview.
const Wardrobe=(()=>{
  const skins=[
    {id:'pine',name:'松林巡护',description:'松绿工装与复古鸭舌帽',color:'#526a54',
      hat:'cap',crown:0x364941,trim:0x263633,hair:0x33261e,cut:'short',
      coat:0x526a54,sleeve:0x374e42,pants:0x414440,strap:0x283632,accent:0xe5a55b,collar:0xb3aa86,gear:'field'},
    {id:'dune',name:'沙丘远足',description:'宽檐遮阳帽与琥珀镜',color:'#cab28a',
      hat:'safari',crown:0xb69c75,trim:0x74533c,hair:0x3f3028,cut:'short',glasses:0x624632,
      coat:0xcab28a,sleeve:0x99815d,pants:0x494b48,strap:0x413f35,accent:0xd48645,collar:0xf0dfb9,gear:'field'},
    {id:'lake',name:'湖蓝追光',description:'湖蓝防风衣与偏光镜',color:'#3d7181',
      hat:'visor',crown:0xede5ce,trim:0x203c4c,hair:0x372b29,cut:'pony',glasses:0x284453,
      coat:0x3d7181,sleeve:0x244b5d,pants:0x29383c,strap:0x222d34,accent:0xf0a359,collar:0xdcdcc9,gear:'shell'},
    {id:'ember',name:'暖橙山野',description:'罗纹毛线帽与绗缝夹克',color:'#b55735',
      hat:'knit',crown:0xba5733,trim:0x793f2b,hair:0x483026,cut:'wavy',
      coat:0xb55735,sleeve:0x7b3f2e,pants:0x3e4341,strap:0x323937,accent:0xf1b65e,collar:0x293c3f,gear:'quilt'},
    {id:'mist',name:'雾紫行者',description:'雾紫渔夫帽与米白围巾',color:'#978598',
      hat:'bucket',crown:0x907988,trim:0x5c505d,hair:0x41312b,cut:'braid',
      coat:0x978598,sleeve:0x65596e,pants:0x393745,strap:0x373239,accent:0xd79266,collar:0xf4e5cb,gear:'scarf'},
    {id:'night',name:'夜林潜行',description:'夜观头灯与深靛软壳衣',color:'#303d4b',
      hat:'lamp',crown:0x303942,trim:0x1d2830,hair:0x28211d,cut:'short',
      coat:0x303d4b,sleeve:0x212b34,pants:0x383d40,strap:0x171e24,accent:0xd4b679,collar:0x626f74,gear:'night'},
    {id:'polar',name:'极地远征',description:'冰蓝长风衣 · 绒边兜帽与极光雪镜',color:'#6396a9',
      hat:'hood',crown:0x5588a1,trim:0x294258,hair:0x362826,cut:'short',glasses:0x12a3cb,
      coat:0x6396a9,sleeve:0xe1e6df,pants:0x273947,strap:0x293640,accent:0xe48143,collar:0xecdabc,gear:'polar',signature:true},
    {id:'puffer',name:'日落绒光',description:'晚霞渐变羽绒服 · 羊毛针织帽',color:'#ae412b',
      hat:'beanie',crown:0x313741,trim:0x222631,hair:0x352922,cut:'short',
      coat:0xae412b,sleeve:0xd26b39,pants:0x373d46,strap:0x2e3235,accent:0xeaba7a,collar:0x292d35,gear:'puffer',signature:true},
    {id:'plush',name:'绣眼团子',description:'绣眼鸟连体服 · 白眼圈和橘子小嘴',color:'#8fae4a',
      hat:'bird',crown:0x96b346,trim:0x4e672e,hair:0x433223,cut:'short',
      coat:0x8fae4a,sleeve:0xa4bb60,pants:0x546630,strap:0x454a30,accent:0xed8c31,collar:0xfff0cd,gear:'plush',signature:true}
  ];
  // Stable indices on the wire. A missing wrap means the original lens finish.
  const wraps=[
    {name:'原厂',tones:null},
    {name:'松林',tones:[0x54604a,0x292f26,0x868363,0x444533,0xb7ac83]},
    {name:'苇荡',tones:[0xad986d,0x554334,0xe0c496,0x877350,0x73694d]},
    {name:'雪岩',tones:[0xc6ccca,0x687479,0xedece4,0xa7b0b1,0x394649]}
  ];
  let wrap=0,swatch;
  function chooseWrap(value){
    const id=Number(value);
    wrap=Number.isInteger(id)&&id>0&&id<wraps.length?id:0;
    swatch=null;
  }
  const supportsWrap=(body,optic)=>!body.fixed&&(optic.length>=265||optic.diameter>=125);
  // One small repeatable fabric sample for the equipment display and hand-held art.
  // Built on selection only. Field teammates use their existing vertex colours.
  function fabric(){
    if(!wrap)return null;
    if(swatch)return swatch;
    const canvas=document.createElement('canvas');
    canvas.width=256;canvas.height=256;
    const g=canvas.getContext('2d');
    const inks=wraps[wrap].tones.map(c=>'#'+c.toString(16).padStart(6,'0'));
    let seed=2341+wrap;
    const rand=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
    g.fillStyle=inks[0];g.fillRect(0,0,256,256);
    for(let i=0;i<330;i++){
      const x=rand()*256,y=rand()*256,r=(i<90?15:4)*(1+rand());
      g.fillStyle=inks[i%5];
      g.save();g.translate(x,y);g.rotate(rand()*2.5);
      g.beginPath();
      for(let j=0;j<14;j++){
        const a=j*Math.PI/7,m=r*(.45+rand()*.66);
        g.lineTo(Math.cos(a)*m,Math.sin(a)*m*(wrap===2?.25:.65));
      }
      g.closePath();g.fill();g.restore();
    }
    g.fillStyle='#ffffff18';
    for(let y=0;y<256;y+=3)g.fillRect(0,y,256,1);
    return swatch=canvas;
  }
  let studio=null,timer=0;
  function release(){
    clearTimeout(timer);
    if(!studio)return;
    const {scene,renderer}=studio;
    studio=null;
    scene.traverse(obj=>{
      if(obj.isInstancedMesh)obj.dispose();
      obj.geometry?.dispose();obj.material?.dispose();
    });
    renderer.dispose();
    renderer.forceContextLoss();
  }
  function create(){
    const T=THREE,scene=new T.Scene(),camera=new T.PerspectiveCamera(19.6,1,.1,8);
    const body=PeerBody.create(scene);
    scene.add(new T.HemisphereLight(0xfff7eb,0xdde8f4,1.76));
    for(const [color,power,x,y,z] of [[0xffecd4,1.95,-3,4,4],[0xbce5ff,2.4,3,2,-3],[0xffffff,.51,2,1,3]]){
      const light=new T.DirectionalLight(color,power);
      light.position.set(x,y,z);scene.add(light);
    }
    const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
    renderer.setClearColor(0,0);
    return {scene,camera,renderer,body};
  }
  function preview(canvas,skinId,team=0){
    const ctx=canvas?.getContext('2d'),w=canvas?.width,h=canvas?.height;
    if(!ctx||!w||!h)return false;
    const skin=skins.find(s=>s.id===skinId)||skins[0];
    ctx.clearRect(0,0,w,h);
    try{
      if(studio?.renderer.getContext().isContextLost())release();
      const {scene,camera,renderer,body}=studio||(studio=create());
      const width=Math.min(1040,w),height=Math.min(1000,h);
      if(renderer.domElement.width!==width||renderer.domElement.height!==height)
        renderer.setSize(width,height,false);
      camera.aspect=w/h;
      camera.position.set(-.17,1.47,3.77);
      camera.lookAt(-.17,skin.signature?1.252:1.225,0);
      camera.zoom=Math.min(1,camera.aspect/.89)*(skin.signature?.85:.89);
      camera.updateProjectionMatrix();
      const gear=typeof PeerDemo!=='undefined'?
        PeerDemo.equipment():{white:true,long:true,wrap};
      const sample=wrap&&!gear.long?{long:true,white:true,wrap}:gear;
      body.update([{x:0,z:0,yaw:Math.PI+(skin.signature?.23:.4),pitch:0,team,pose:0,posed:true,portrait:true,
        mine:true,skin:skin.id,...sample}],()=>0);
      renderer.render(scene,camera);
      ctx.drawImage(renderer.domElement,0,0,w,h);
      clearTimeout(timer);
      timer=setTimeout(release,30000);
      return true;
    }catch(error){
      release();
      console.warn('服装预览暂不可用',error);
      return false;
    }
  }
  return {skins,wraps,chooseWrap,get wrap(){return wrap},fabric,supportsWrap,preview,release};
})();
