// Local outfits use the same geometry as group photos. No game camera, render
// target, controls, textures or player preferences are shared with the preview.
const Wardrobe=(()=>{
  const skins=[
    {id:'pine',name:'松林巡护',description:'松绿工装与复古鸭舌帽',color:'#518762',
      hat:'cap',crown:0x355d49,trim:0x1d3f32,hair:0x352823,cut:'short',
      coat:0x427459,sleeve:0x79a07c,pants:0x384639,strap:0x604633,accent:0xe8b45c,collar:0xede0b2,gear:'field'},
    {id:'dune',name:'沙丘远足',description:'宽檐遮阳帽与琥珀镜',color:'#c59653',
      hat:'safari',crown:0xd4ad74,trim:0x795136,hair:0x41342b,cut:'short',glasses:0x855027,
      coat:0xc09358,sleeve:0xe4cb9a,pants:0x655943,strap:0x563728,accent:0xffd084,collar:0x716750,gear:'field'},
    {id:'lake',name:'湖蓝追光',description:'湖蓝防风衣与偏光镜',color:'#408fb0',
      hat:'visor',crown:0xe9e9d9,trim:0x205c75,hair:0x322c2b,cut:'pony',glasses:0x1a7188,
      coat:0x247ba1,sleeve:0x63b7c7,pants:0x354956,strap:0x193e52,accent:0xb1e7e0,collar:0xf3efd9,gear:'shell'},
    {id:'ember',name:'暖橙山野',description:'罗纹毛线帽与绗缝夹克',color:'#de743d',
      hat:'knit',crown:0xe67f38,trim:0xac4228,hair:0x483222,cut:'wavy',
      coat:0xcc5730,sleeve:0xe88847,pants:0x393e3b,strap:0x313f42,accent:0xffc266,collar:0x24434a,gear:'quilt'},
    {id:'mist',name:'雾紫行者',description:'雾紫渔夫帽与米白围巾',color:'#a28ac5',
      hat:'bucket',crown:0xa989be,trim:0x6a5684,hair:0x49302a,cut:'braid',
      coat:0x8469a1,sleeve:0xbba8cf,pants:0x4c485d,strap:0x574365,accent:0xf6d297,collar:0xffefcd,gear:'scarf'},
    {id:'night',name:'夜林潜行',description:'夜观头灯与深靛软壳衣',color:'#485f77',
      hat:'lamp',crown:0x34485b,trim:0x182836,hair:0x251f20,cut:'short',
      coat:0x2c415b,sleeve:0x52667a,pants:0x222e39,strap:0x152532,accent:0xf5b354,collar:0x1e303f,gear:'night'},
    {id:'polar',name:'极地远征',description:'冰蓝长风衣 · 绒边兜帽与极光雪镜',color:'#82dcff',
      hat:'hood',crown:0x67bdea,trim:0x205179,hair:0x312733,cut:'short',glasses:0x12a3cb,
      coat:0x84d9f3,sleeve:0xf1fbff,pants:0x203757,strap:0x254b68,accent:0xff9324,collar:0xfaf1d9,gear:'polar',signature:true},
    {id:'puffer',name:'日落绒光',description:'晚霞渐变羽绒服 · 羊毛针织帽',color:'#ff592a',
      hat:'beanie',crown:0x253247,trim:0x142333,hair:0x30221b,cut:'short',
      coat:0xde361b,sleeve:0xff5d23,pants:0x323744,strap:0x303445,accent:0xffc43e,collar:0x222837,gear:'puffer',signature:true},
    {id:'plush',name:'绣眼团子',description:'绣眼鸟连体服 · 白眼圈和橘子小嘴',color:'#b4de39',
      hat:'bird',crown:0xabd82b,trim:0x567711,hair:0x433223,cut:'short',
      coat:0x98c532,sleeve:0xb9db50,pants:0x80a426,strap:0x5b7c2a,accent:0xff921f,collar:0xfff5d5,gear:'plush',signature:true}
  ];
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
      const gear=typeof PeerDemo!=='undefined'&&CameraKit.body&&CameraKit.optic?
        PeerDemo.equipment():{white:true,long:true};
      body.update([{x:0,z:0,yaw:Math.PI+(skin.signature?.23:.4),pitch:0,team,pose:0,posed:true,portrait:true,
        mine:true,skin:skin.id,...gear}],()=>0);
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
  return {skins,preview,release};
})();
