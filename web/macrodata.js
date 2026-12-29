// Adult sizes in this simulated field guide are the dimensions of our
// models. Locations are game encounters, not occurrence records.
const MacroField=(()=>{
  const names=['林荫步道','春樱花径','牛角大圩','金秋湖畔','大蜀山','大蜀山夜观','姥山岛','横排头','北雁湖'];
  const patches=['林下新叶','花径蜜源','浅滩苇岸','湖畔花草','山麓花丛','夜色树干','岛岸草甸','淠河浅滩','芦湾草甸'];
  // The order is shared by the field sites and the optional species list.
  const routes=[[0,11,10,13,17],[3,1,2,14,4],[6,7,5,12,0],[5,14,4,7,16],
    [3,0,1,11,15],[9,10,8,13,16],[1,2,6,12,17],[6,7,5,12,0],[6,5,7,0,12]];
  const species=[
    ['七星瓢虫','Coccinella septempunctata','leaf','沿着叶脉找一颗红色的小圆点。','左右鞘翅合拢时，靠近头部的两块半斑拼成一颗完整黑斑。'],
    ['中华蜜蜂','Apis cerana cerana','daisy','在白色花瓣之间寻找采粉的身影。','工蜂后足有花粉篮，采到的花粉会被整理成团带回巢中。'],
    ['菜粉蝶','Pieris rapae','pink','在淡粉色的花旁寻找白翅与黑色翅尖。','翅面的细小鳞片会散射光线，带来粉白的视觉效果。'],
    ['柑橘凤蝶','Papilio xuthus','pink','留意花盘上方的黄黑条纹和一对尾突。','后翅边缘有向后伸出的尾突，幼虫常取食柑橘等芸香科植物。'],
    ['小红蛱蝶','Vanessa cardui','gold','在暖黄花序旁找橙色翅面和白点。','这是一种能长途迁飞的蝴蝶，黑色前翅尖上的白斑很醒目。'],
    ['白尾灰蜻','Orthetrum albistylum','reed','看向水边突出的茎尖，留意腹部末端的白色。','蜻蜓幼虫在水里生活，羽化后靠两对翅在空中捕食。'],
    ['红蜻','Crocothemis servilia','reed','在朝阳的芦苇梢头找鲜红色的雄虫。','成熟雄虫体色鲜红，雌虫和刚羽化的雄虫常呈黄褐色。'],
    ['黑色蟌','Atrocalopteryx atrata','reed','在溪岸植物上找一束合拢的深色翅。','色蟌属于豆娘，两眼分居头部两侧，停栖时常把翅合在背上。'],
    ['斑衣蜡蝉','Lycorma delicatula','bark','查看树皮上灰色前翅的圆斑。','前翅平时遮住了后翅，展开时才容易看到后翅鲜艳的红色。'],
    ['独角仙','Trypoxylus dichotomus','bark','夜间检查粗糙树干，找分叉的长角。','雄虫的头角末端分叉，会用角挑起争夺树液的对手。'],
    ['扁锹甲','Dorcus titanus','bark','顺着树皮沟纹找一对向前伸出的大颚。','雄虫头部前方的钳状结构是发达的大颚，和犀金龟的角不同。'],
    ['中华大刀螳','Tenodera sinensis','leaf','寻找叶缘上方弯折的前足和三角形头部。','带刺的捕捉足能迅速合拢，头部可以灵活转动来观察猎物。'],
    ['中华稻蝗','Oxya chinensis','leaf','在近水的绿叶上找粗壮的后腿。','后足股节内有发达的肌肉，适合在草叶间跳跃。'],
    ['黑蚱蝉','Cryptotympana atrata','bark','找贴在树皮上的黑色身躯和透明翅脉。','夏日的鸣声来自雄蝉腹部的发音器，振动的发音膜产生声音。'],
    ['黑带食蚜蝇','Episyrphus balteatus','daisy','在花心找像小蜜蜂一样的黄黑条纹。','它属于双翅目，只有一对飞行用的翅。幼虫会捕食蚜虫。'],
    ['大紫蛱蝶','Sasakia charonda','leaf','换个角度看宽阔翅面上的紫色光泽。','雄蝶翅面的结构色和观察角度有关，转动视角时紫色会有变化。'],
    ['铜绿丽金龟','Anomala corpulenta','leaf','看叶片上反射铜绿色光泽的鞘翅。','坚硬的前翅能保护折叠的后翅。幼虫生活在土壤中，俗称蛴螬。'],
    ['麻皮蝽','Erthesina fullo','leaf','在树叶上找像一面小盾牌的斑驳轮廓。','它用刺吸式口器取食植物汁液，受到惊扰时可以释放气味。']
  ].map(([name,latin,kind,hint,fact],id)=>({id,name,latin,kind,hint,fact,
    sites:routes.map((ids,i)=>ids.includes(id)?i:-1).filter(i=>i>=0),
    size:Insects.sizes[id],unit:[2,3,4,5,6,15].includes(id)?'翼展':'体长'}));
  return {species,patches,names,routes};
})();
