// Adult sizes in this simulated field guide are the dimensions of our
// models. Locations are game encounters, not occurrence records.
const MacroField=(()=>{
  const names=['林荫步道','春樱花径','牛角大圩','金秋湖畔','大蜀山','大蜀山夜观','姥山岛','横排头','北雁湖'];
  const patches=['林下新叶','花径蜜源','浅滩苇岸','湖畔花草','山麓花丛','夜色树干','岛岸草甸','淠河浅滩','芦湾草甸'];
  // The order is shared by the field sites and the optional species list.
  const routes=[
    [0,11,10,13,17, 28,22,38,36,42],
    [3,1,2,14,4, 18,19,20,27,46],
    [6,7,5,12,0, 30,31,34,44,43],
    [5,14,4,7,16, 21,32,35,37,47],
    [3,0,1,11,15, 22,23,26,29,45],
    [9,10,8,13,16, 24,25,39,40,42],
    [1,2,6,12,17, 28,26,33,41,46],
    [6,7,5,12,0, 32,30,34,38,45],
    [6,5,7,0,12, 31,33,35,27,36]
  ];
  // The scanned trail (0) is retained for existing saves and direct links.
  // Suggest a regular home destination first for every field-guide entry.
  const guideOrder=routes.map((_,i)=>(i+1)%routes.length);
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
    ['麻皮蝽','Erthesina fullo','leaf','在树叶上找像一面小盾牌的斑驳轮廓。','它用刺吸式口器取食植物汁液，受到惊扰时可以释放气味。'],
    // IDs are stable keys in the on-device journal and exported photographs.
    ['青凤蝶','Graphium sarpedon','pink','在花丛中追一道青绿色的弧线。','前后翅的青色斑连成一条宽带。等它展平翅膀，最容易拍到整条色带。'],
    ['斐豹蛱蝶','Argynnis hyperbius','gold','找橙黄花朵上带黑斑的橙色翅膀。','雄蝶翅面有成列的黑斑，雌蝶前翅尖端还有一道醒目的白色斜带。'],
    ['宽边黄粉蝶','Eurema hecabe','pink','粉花上停着一片小小的柠檬黄。','前翅外缘有一圈宽黑边，靠近翅尖处尤其宽。合翅后黑边就藏了起来。'],
    ['翠蓝眼蛱蝶','Junonia orithya','gold','在湖畔向阳的花草间留意蓝色闪光。','雄蝶的后翅泛蓝，圆形眼斑外面还套着一圈细环。'],
    ['碧凤蝶','Papilio bianor','leaf','在林缘找带蓝绿色鳞粉的黑色大蝶。','翅面上的鳞片能反射出蓝绿色的光，后翅还有一对短尾突。'],
    ['玉带凤蝶','Papilio polytes','pink','留意黑翅展开时露出的一弯白斑。','雄蝶后翅有一列白斑。雌蝶有不同的色型，有些与红珠凤蝶十分相似。'],
    ['柞蚕蛾','Antheraea pernyi','bark','在夜色中的树皮上找四个透亮的圆斑。','宽大的褐色翅膀各有一枚眼斑，雄蛾的触角像两片羽毛。'],
    ['绿尾大蚕蛾','Actias ningpoana','leaf','夜里看叶丛边缘，寻找两条浅绿的长尾。','后翅的尾突又细又长。前翅前缘的暗色条带衬着淡绿色翅面。'],
    ['红珠凤蝶','Pachliopta aristolochiae','daisy','白花旁留意黑翅下方的红色腹部。','后翅有白斑和一排红色弯月斑，腹部的红色在侧面尤其清楚。'],
    ['酢浆灰蝶','Pseudozizeeria maha','leaf','把镜头压低，找草叶上指甲大小的灰蓝翅。','雄蝶翅面泛淡蓝紫色，翅缘有褐色边带。它的幼虫常取食酢浆草。'],
    ['小环蛱蝶','Neptis sappho','leaf','在林下斑驳的光里找黑白相间的翅膀。','白色斑纹在展开的翅上连成数道横带。飞一小段后常会滑翔。'],
    ['咖啡透翅天蛾','Cephonodes hylas','pink','找花前悬停的绿色身影，逆光看透明的翅。','羽化后，翅上许多鳞片在振翅时脱落，翅脉和深色翅缘便格外清楚。'],
    ['黄蜻','Pantala flavescens','reed','在水边看金黄色腹部和宽阔的后翅。','它擅长借风远行。宽大的后翅基部有助于长时间滑翔。'],
    ['斑丽翅蜻','Rhyothemis variegata','reed','找一只翅膀像黄黑花窗的蜻蜓。','四翅都有深色斑纹，飞行时一张一合，远看很像一只蝴蝶。'],
    ['玉带蜻','Pseudothemis zonata','reed','留意芦苇尖上黑色腹部的一段白色。','成熟雄虫腹部靠近胸部处有一道宽白环，飞过深色水面时很显眼。'],
    ['晓褐蜻','Trithemis aurora','reed','在水边向阳的细茎上找紫红色的雄虫。','成熟雄虫的紫红色腹部和红色翅脉，是辨认它的好线索。'],
    ['东亚异痣蟌','Ischnura asiatica','reed','沿芦叶寻找一点亮蓝色，再顺着细长腹部对焦。','雄虫腹端有一节明亮的蓝色。停落时四片翅常合在背上。'],
    ['黄翅蜻','Brachythemis contaminata','reed','观察近岸的低枝，寻找四枚琥珀色的翅斑。','雄虫的翅膀带橙黄色斑块，透过翅膜还能看见细密的翅脉。'],
    ['异色瓢虫','Harmonia axyridis','leaf','翻看嫩叶，在叶面找黑底红斑的圆壳。','同一种瓢虫可以有许多斑型，这里遇见的是黑底四红斑型。'],
    ['龟纹瓢虫','Propylea japonica','leaf','在叶脉边找一颗带黑色曲纹的黄珠子。','鞘翅上的深色斑常相连成曲折的花纹。成虫和幼虫都能捕食蚜虫。'],
    ['光肩星天牛','Anoplophora glabripennis','bark','从树皮上交错的黑白长触角开始找。','黑色鞘翅散布浅色斑点，肩部光滑。取景时要给触角留足空间。'],
    ['桑天牛','Apriona germari','bark','顺着粗糙树皮找黄褐色长身和带环的触角。','体表的绒毛让鞘翅看起来有一层哑光。幼虫会在木质部蛀出隧道。'],
    ['茶翅蝽','Halyomorpha halys','leaf','观察扁平的褐色背甲和触角上的浅色环。','腹部边缘深浅相间。斑驳的体色让它在枯叶上很难被发现。'],
    ['绿蝽','Nezara viridula','leaf','找叶面上轮廓分明的绿色盾形。','背上有三角形的小盾片，其前缘附近常有几个浅色小点。'],
    ['中华草蛉','Chrysoperla sinica','leaf','侧着看薄如轻纱的翅和一对金色复眼。','翅脉交织成细网，停栖时像屋顶一样覆在背上。卵由细长的丝柄托起。'],
    ['东亚飞蝗','Locusta migratoria manilensis','leaf','芦草之间找粗大的后腿和褐色斑纹。','起跳时，粗壮的后足先发力，随后展开翅膀继续飞行。'],
    ['中华负蝗','Atractomorpha sinensis','leaf','顺着草叶的方向找一颗尖尖的绿色头。','头部向前突出，触角短而扁。从侧面能看清它倾斜的脸。'],
    ['黄脚胡蜂','Vespa velutina','gold','在金黄花序旁找深色身体和黄色脚尖。','腹部后段有一圈宽橙带，足的末段是鲜明的黄色。'],
    ['竹木蜂','Xylocopa nasalis','daisy','在白花上找一只黑亮、翅膀泛蓝的大蜂。','木蜂能用大颚咬开植物材料筑巢，竹木蜂常借用竹秆内的空腔。'],
    ['白星花金龟','Protaetia brevitarsis','daisy','留意花心里带白色碎斑的铜色甲壳。','鞘翅有不规则的浅色斑纹。花金龟飞行时，后翅能从鞘翅侧面的缺口伸出。']
  ].map(([name,latin,kind,hint,fact],id)=>({id,name,latin,kind,hint,fact,
    sites:guideOrder.filter(i=>routes[i].includes(id)),
    size:Insects.sizes[id],unit:Insects.span(id)?'翼展':'体长'}));
  return {species,patches,names,routes};
})();
