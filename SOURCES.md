# 旷野之翼 · 素材与录音授权

## 许可范围

[MIT + NO CLAUDE License（MITNC-1.0）](LICENSE)适用于本项目原创代码：MIT 式授权，但 Anthropic, PBC 及其关联方、代理与 Claude 相关系统被明确排除，且不授予文本与数据挖掘权；它是 source-available 许可，不是 OSI 认证的开源许可。录音、图像、模型、点云、截图、海报和第三方库按各自的许可或声明使用。这里列出素材来源、参考资料和制作方式。生成提示词与出处说明本身不授予额外的素材使用权。未注明开放许可的素材如需单独提取或另行分发，请先向权利人确认授权。品牌和商标归各自权利人所有。

- 内置 [Three.js 0.160.1](web/three.js) 保留原有 MIT 许可及署名。
- 真人房的 Go 依赖及校验值见 [go.mod](room/go.mod) 和 [go.sum](room/go.sum)。[Gorilla WebSocket v1.5.4-0.20250319132907-e064f32e3674](https://github.com/gorilla/websocket/blob/e064f32e3674/LICENSE) 使用 BSD-2-Clause 许可，[go-sqlite3 v1.14.22](https://github.com/mattn/go-sqlite3/blob/v1.14.22/LICENSE) 使用 MIT 许可。[x/crypto v0.25.0](https://github.com/golang/crypto/blob/v0.25.0/LICENSE)、[x/net v0.26.0](https://github.com/golang/net/blob/v0.26.0/LICENSE) 和 [x/sys v0.22.0](https://github.com/golang/sys/blob/v0.22.0/LICENSE) 使用 BSD-3-Clause 许可。
- 项目保留《寻羽》原版的两处程序场景和早期飞行素材。[游戏截图](docs/screenshots/README.md)来自游戏渲染和本机浏览器联调。[扫码海报](docs/poster.jpg)收录了游戏画面及原试玩入口。
- 下方[同种实录](#同种实录)中的 358 个片段有逐条署名与许可，含 99 个限非商业使用的片段。

## 摄影与环境

以下素材来自 [Poly Haven](https://polyhaven.com/license)，使用 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。此实验将不同来源的三维对象组合成一条虚拟步道。各素材的原始拍摄地点和拍摄条件不同。

| 来源 | 作者 | 本地处理 |
|---|---|---|
| [River Walk 1](https://polyhaven.com/a/river_walk_1) | Greg Zaal | 远处 360° 森林，转为 4K WebP，触控设备限制背景纹理尺寸 |
| [Tree Stump 02](https://polyhaven.com/a/tree_stump_02) | Rob Tuytel | 按表面积采样树桩，生成贴合表面的高斯椭球 |
| [Dead Tree Trunk](https://polyhaven.com/a/dead_tree_trunk) | Rob Tuytel | 调整弯曲与粗细，生成高斯栖枝及鸟脚落点 |
| [Rock Moss Set 01](https://polyhaven.com/a/rock_moss_set_01) | Kless Gyzen | 采样苔石，烘焙颜色与高斯方向 |
| [Jacaranda Tree](https://polyhaven.com/a/jacaranda_tree) | Rico Cilliers、Rob Tuytel | 取原 glTF 中的主干和粗分枝，合并邻近顶点 |
| [Fern 02](https://polyhaven.com/a/fern_02) | Rico Cilliers、Rob Tuytel | 两种植株，基础色与透明度合并，重复实例化 |
| [Stony Dirt Path](https://polyhaven.com/a/stony_dirt_path) | eye-candy.xyz | 土路漫反射贴图 |
| [Leafy Grass](https://polyhaven.com/a/leafy_grass) | Charlotte Baglioni | 草地漫反射贴图 |

渲染方法参考 [3D Gaussian Splatting](https://repo-sam.inria.fr/fungraph/3d-gaussian-splatting/)。本版高斯数据仅使用上表中的树桩、倒木和苔石生成。

## 鸟与长焦器材

领角鸮和斑头鸺鹠的背身回望模型使用内置 imagegen 生成的多角度羽色素材（`art/owl27.webp`、`art/owl28.webp`）。运行 `node scripts/owl-plumage.cjs` 可重新生成游戏贴图。头部转动、瞳孔位置和可见性由游戏实时计算。

鸟类与手持相机图由内置 imagegen 生成。第一人称手持图使用 `art/pov0.png` 至 `art/pov6.png` 及同名提示词，28 个视角按机身和镜头外形分组。部分搭配共用图像，铭文和按钮位置有简化，具体型号以器材菜单为准。原版提示词见 `art/prompts.json`，新增提示词见 `art/rest-prompts.json`、`art/field-prompts.json` 和 `art/flight-prompts.json`。新图集经透明轮廓分离、眼位与爪位校准后转为 WebP。鸟类外观与行为按游戏体验模拟。器材按原厂系统和焦段筛选，模型尺寸、取景画面和色调只用于游戏，无法复现实物的全部细节或光学性能。

- 镜头逐项规格链接、画幅和重量取值见[尼康 Z 与索尼 E](art/camera-sources-ns.md)、[佳能 RF 与 M.ZUIKO](art/camera-sources-co.md)。原始资料表还包含未在游戏中开放的短焦型号。游戏使用 `scripts/equipment.cjs` 和 `web/rig.js` 筛选长焦组合。
- 机身与一体机资料参考[尼康 Z70](https://www.nikon.com.cn/sc_CN/product/mirrorless/z70)、[佳能](https://www.canon.com.cn/info/products/2800.html)、[索尼 α7 V](https://www.sony.com.hk/en/electronics/interchangeable-lens-cameras/ilce-7m5)、[OM-1 Mark II](https://explore.omsystem.com/c/en/all-cameras/om-1-mark-ii)、[索尼 RX10 V](https://www.sony.com.cn/content/sonyportal/zh-cn/cms/newscenter/product/2026/20260709.html)、[尼康 P1000](https://imaging.nikon.com/imaging/lineup/coolpix/p/p1000/index.html) 与 [P1100](https://www.nikonusa.com/p/coolpix-p1100/26541/overview)。
- 取景器参考[尼康](https://onlinemanual.nikonimglib.com/z9/en/camera_displays_323.html)、[佳能](https://cam.start.canon/en/C017/manual/html/UG-10_Reference_0100.html)、[索尼](https://helpguide.sony.net/ilc/2440/v1/en/contents/211h_iconlist_stl.html)、[OM SYSTEM](https://learning.omsystem.com/OM-1MarkII/zz_html_manual/en/switching_shooting_displays_18.html) 的说明书。游戏对显示内容和布局作了简化。

## 金秋湖畔

观鸟地图的湖畔封面用内置 imagegen 根据用户提供的秋日长椅图片生成，移除了人物、背包和标牌。天际线和湖面背景参考同一构图与光线，落叶草地为生成的平铺纹理。提示词位于 `art/autumn-prompts.json`，生成原稿为 `art/autumn.png`、`art/lakesky.png` 和 `art/goldfloor.png`。游戏使用压缩 WebP，服务器发布包不包含原始人物图片。树皮纹理复用上表中的 Jacaranda Tree。树枝、长椅和岸石均用程序生成三维几何。

## 合肥观鸟地图

- [合肥发布的大蜀山航拍资料图及火山瀑介绍](https://www.thepaper.cn/newsDetail_forward_15389268) 用于对照孤山轮廓、山顶塔和玄武岩石流形态。[大蜀山发射塔历史照片](https://commons.wikimedia.org/wiki/File:合肥市-安徽电视台-大蜀山发射塔_-_panoramio.jpg) 与[公园线路介绍](https://m.hf.bendibao.com/tour/56601.shtm) 用作地标和景观参考。蜀峰湾与主山景观在游戏中连接成紧凑的路线。
- 鸟类参考[大蜀山仙八色鸫的观测报道](https://tidenews.com.cn/news.html?id=2478414)、[合肥灰翅鸫新记录](https://orientalhefei.zainanjing365.com/siteapp/gdmm/jsp?appscheme=&id=81536&method_name=shareJsp&service_name=gdmmArticle)、[合肥鸟种资料](https://www.queyueapp.com/regions/china/anhui/hefei)和[合肥小微湿地鸟类调查附表](https://www.biodiversity-science.net/fileup/1005-0094/SUPPL/supplFile_art_20220809104850.pdf)。灰翅鸫曾是当地新记录，游戏中提高了遇见它的机会。
- 牛角大圩取景参考[巢湖观鸟报道](https://www.ctdsb.net/c1741_202407/2206453.html)、[包河田园秋色](https://www.cnr.cn/ah/tp/20221020/t20221020_526038835.shtml)和[牛角大圩介绍](https://m.hf.bendibao.com/jingdian/niujiaoda/content/)。
- 巢湖姥山岛的岸线、岛内路径与高程取自 OpenStreetMap 和 Tilezen Terrarium（见[下节](#姥山岛-11-重构数据2026-12-24)），码头、文峰塔、酒店与游船由程序建模。选图页的 `laoshan.webp` 和 `menulaoshan.webp` 取自游戏画面。实景参考与出处见[场景与图鉴](docs/laoshan.md#场景与图鉴)。


### 地图扩建参考资料（2026-12-20）

扩建牛角大圩、金秋湖畔、姥山岛与横排头时，真实照片与网页资料只用于核对地标、尺度感和景观气质；没有下载或打包网页照片，地物、步道、站点和鸟类活动位置均为游戏设计。

- 牛角大圩：[百度百科 · 牛角大圩](https://wapbaike.baidu.com/item/%E7%89%9B%E8%A7%92%E5%A4%A7%E5%9C%A9/15905815)（四季花海、蓝莓采摘、横城湖垂钓、环形水系与“水中有岛”的圩田格局）、[牛角大圩秋日风光](https://weibo.com/2/detail/5346989547194321?utm_source=travel)（稻田、硫华菊、百日草、向日葵）、[包河田园秋色](https://www.cnr.cn/ah/tp/20221020/t20221020_526038835.shtml)、[牛角大圩介绍](https://m.hf.bendibao.com/jingdian/niujiaoda/content/)、[风车花海与葡萄园参考](https://zhongguowangshi.com.cn/doc-view-281989.html)。
- 金秋湖畔（游戏设计场景）：秋景与林相参考合肥实景 [秋染翡翠湖](https://epaper.ahgrrb.cn/index/article/articleinfo?doc_id=38575)、[天鹅湖畔秋色浓](http://mp.weixin.qq.com/s?__biz=MzIyMzQwNzQ4Ng==&mid=2247612597&idx=3&sn=c01806fbf2d63aa356b6eb1f2b3e58d7)、[合肥滨湖国家森林公园](https://baike.baidu.com/item/%E5%90%88%E8%82%A5%E6%BB%A8%E6%B9%96%E5%9B%BD%E5%AE%B6%E6%A3%AE%E6%9E%97%E5%85%AC%E5%9B%AD/15390950)（银杏、枫林、芦苇与荷塘）。
- 姥山岛：[巢湖市人民政府 · 中庙—姥山岛景区](https://www.chaohu.gov.cn/wzq/zfgbmwzdh/swlj/qyly/mlch/fjms/10076527.html)（昭忠祠、圣妃庙/华藏净寺、文峰塔）、[百度百科 · 姥山岛旅游度假区](https://baike.baidu.com/item/%E5%A7%A5%E5%B1%B1%E5%B2%9B%E6%97%85%E6%B8%B8%E5%BA%A6%E5%81%87%E5%8C%BA/5787246)、[安徽省风景园林行业协会 · 姥山岛](https://www.ahfjyl.cn/nzcms_show_news.asp?id=6742)、[南船塘/南塘遗址游记](https://www.meipian.cn/5cl3p6t3)、[临湖栈道与听涛台](https://www.meipian.cn/5iwr7zzp)、[环岛步道与圣妃庙路线](https://www.xiaohongshu.com/discovery/item/662f4f2e000000001e0225d6)。
- 横排头：[裕安区人民政府 · 横排头风景区](https://www.yuan.gov.cn/zwzx/ztzl/zhwl/xcly/25343311.html)（淠史杭水利枢纽、千米长堤、丰源湖）、[横排头导游词](http://mp.weixin.qq.com/s?__biz=MjM5MTI1ODAxMQ==&mid=2650974283&idx=3&sn=aff3078cef4bc7991418deab78994ad2)、[苏家埠战役纪念园与淠史杭工程展览馆](http://wxrb.luaninfo.com/p/a.aspx?time=2019-05-06&id=14493&t=4)、[清源楼与丰源湖](https://www.xiaohongshu.com/discovery/item/69d7746a000000002101197a)。
- 以上均为外部参考资料；部分页面可能需登录或已改版。游戏内对这些地标作了压缩、组合与艺术化处理，站位、路线与生态数据不代表真实情况。

- 以上资料仅供参考。网上照片没有打包进游戏。地标、地形比例、日夜鸟点和季节划分均为游戏创作。无真实鸟巢位置、个人定位或群聊数据。
- 内置 imagegen 生成的封面、天际线、树丛、樱花素材见 `art/{shushan,coolridge,night,mountsky,bough,blossom}.png` 和对应的 `*-prompt.json`。圩田远景见 `art/poldersky.png`、`art/polder-prompts.json`。新增鸟种见 `art/rest6.png` 至 `rest9.png`、`art/flight6.png` 至 `flight9.png` 和 `rest30-prompts.json`、`flight30-prompts.json`。游戏中使用压缩后的资源。

### 姥山岛 1:1 重构数据（2026-12-24）

- 林地范围来自 © OpenStreetMap contributors（[ODbL](https://www.openstreetmap.org/copyright)）的 [7241720](https://www.openstreetmap.org/relation/7241720) 和 [7241721](https://www.openstreetmap.org/relation/7241721)。转为岛上局部米制坐标，保留内环空地，用于地表和林下植被分布。茶垄、近岸步道的微调为游戏表现。

- 岸线：[OpenStreetMap relation 9657093](https://www.openstreetmap.org/relation/9657093)（`name=姥山岛景区`，外环 way 493245443）经 [Overpass API](https://overpass-api.de/) 于 2026-12-24 获取（`timestamp_osm_base` 2026-12-24T15:12:05Z）。原始 171 个节点，去掉首尾闭合重复 1 点后为 170 点，作为 `web/laoshan.js` 的 `shore`。数据 © OpenStreetMap contributors，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/) 使用。
- 岛内路径：同批 Overpass 查询的岛内 `highway` 路径 25 条、592 点（service、steps、footway 与 pedestrian），并入 `lanes`（`osmRoutes`）。含村道 405675200、1503289824、405675205，以及环岛路 1503282351、1503282458。只取线位与节点；路上标注的名称、设施等未进入游戏。
- 高程：[Tilezen Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/) 的 Terrarium z15 瓦片，x 27072–27075、y 13352–13354 共 12 块（例如 `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/15/27072/13352.png`），每 14 米采样为 101×80 网格，按 `max(0,(dem−5)×1.04)` 换算后写入 `web/laoshanheight.js`。署名和来源见 [Tilezen joerd attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)；SRTM data courtesy of the U.S. Geological Survey.
- 影像核验：[Esri World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer) z17 瓦片（本地存于 `work/osm-laoshan/sat/17`，版权归 Esri 及数据提供方）只用于核对酒店长轴朝向（约 128.7°）、三处小弯、26 栋村舍与小水库的位置，没有打包进游戏。
- 文峰塔（姥山塔）：七层、约 51 米；[维基百科 · 姥山塔](https://zh.wikipedia.org/wiki/姥山塔)。OSM 节点 13758105522 标注 `name=姥山塔`、`alt_name=文峰塔`、`tower:type=pagoda`、`wikidata=Q85878540`。同批 OSM 节点还给出望姑亭、状元亭、月亮亭、观音亭、露天观湖台、组合亭和姥山岛景区游客中心的位置，按同一变换换算后仅供核对；除文峰塔、圣妃庙外没有单独建模。

## 微距昆虫

昆虫、植物、翅纹与叶脉由 `web/insects.js` 和 `web/microflora.js` 在本机生成。图鉴缩略图来自同一套三维模型。地点、数量、标称尺寸与惊飞行为为游戏设定。以下资料仅供核对自然史和摄影概念，游戏未打包这些网站的图像。

- 柑橘凤蝶的寄主和菜粉蝶的学名参考[中国科学院华南植物园蝶类名录](https://scbg.cas.cn/wz/ylyy/202307/t20230706_6806626.html)。小红蛱蝶的名称参考[崇明湿地生物多样性数据库](https://www.cmwetlands.com/index.php?classid=12997&t=show&z_id=1910)。
- 红蜻的体色参考[台湾生命大百科](https://taieol.tw/pages/108575)。黑蚱蝉的发音器参考[上海自然博物馆](https://www.snhm.org.cn/cpjc/info.htm?eid=954)。中华大刀螳的形态与名称参考[澳门生物多样性资料库](https://www.macaubiodiversity.org/tenodera-sinensis/)。
- 独角仙与铜绿丽金龟的分类参考[台湾生命大百科](https://taieol.tw/pages/236027)和[国家农业科学数据中心](https://trop.catas.cn/contents/1399/111895.html)。
- 放大倍率与景深的关系参考[尼康微距拍摄指南](https://www.nikonusa.com/learn-and-explore/c/tips-and-techniques/easy-macro-photography-with-the-af-s-dx-micro-nikkor-40mm-f-2-8g-lens)。取景器采用简化的薄透镜与景深模拟，焦段和光圈不对应某一款商品。

## 过场鸟类小知识

过场短句写在 `web/atlas.js`，按游戏中的地图和季节选取。下列资料用于核对真实鸟类的习性与外形，游戏不会联网读取，部分行为仅在文字里介绍。

- 林间与溪边可参考英国皇家鸟类保护协会的[普通翠鸟吞鱼](https://members.rspb.org.uk/how-do-kingfishers-hunt/)和[大斑啄木鸟敲击](https://www.rspb.org.uk/whats-happening/news/valentines-day)、香港观鸟会的[白鹡鸰](https://avifauna.hkbws.org.hk/species/0440/053830)、[北红尾鸲](https://avifauna.hkbws.org.hk/species/410/051100)、[戴胜](https://avifauna.hkbws.org.hk/species/0200/027600)，以及京都大学的[远东山雀叫声研究](https://diwpa.ecology.kyoto-u.ac.jp/wp-content/uploads/2021/03/diwpa_news-letter_no35.pdf#page=10)。
- 花径鸟类可参考香港观鸟会的[暗绿绣眼鸟](https://avifauna.hkbws.org.hk/species/0360/043400)、[红嘴蓝鹊](https://avifauna.hkbws.org.hk/species/0260/033400)、[白头鹎](https://avifauna.hkbws.org.hk/species/0290/035900)、[红嘴相思鸟](https://avifauna.hkbws.org.hk/species/0370/044000)，以及[树麻雀](https://www.rspb.org.uk/birds-and-wildlife/tree-sparrow/)和[红耳鹎](https://www.lcsd.gov.hk/tc/green/birds/overview/bird_6.html)的识别资料。
- 水鸟行为可参考[小白鹭觅食观察](https://www.wwt.org.uk/uploads/documents/2020-09-16/little-egret-abundance-wwt-washington-2019-2020.pdf#page=9)、[鸳鸯出巢](https://www.wildlifetrusts.org/wildlife-explorer/birds/waterfowl/mandarin-duck)、[绿头鸭叫声](https://www.allaboutbirds.org/guide/mallard/sounds)、[苍鹭](https://www.nwt.org.uk/wildlife-explorer/birds/herons-egrets-spoonbill-and-crane/grey-heron)、[黑翅长脚鹬](https://avifauna.hkbws.org.hk/species/0080/009800)、[白琵鹭](https://www.wildlifetrusts.org/visit/where-see-wildlife/where-see-summer-wildlife/where-see-spoonbill)、[东方白鹳](https://tsgw.taian.gov.cn/art/2026/1/21/art_363607_10320277.html)、[反嘴鹬](https://www.wildlifetrusts.org/wildlife-explorer/birds/wading-birds/avocet)和[普通鸬鹚](https://www.allaboutbirds.org/guide/Great_Cormorant/lifehistory)。
- 山林鸟类可参考[仙八色鸫](https://www.forest.gov.tw/asrs_intro/news/0078351)、[银喉长尾山雀](https://tsgw.taian.gov.cn/art/2026/1/21/art_363607_10320243.html)、[灰翅鸫](https://wiki.biodiversity.cern.ac.cn/index.php/灰翅鸫)、[黑枕黄鹂](https://avifauna.hkbws.org.hk/species/0250/032400)和南京大学团队的[乌鸫模仿警报声](https://life.nju.edu.cn/lzq1/list.htm)与[灰喜鹊水位实验](https://www.nju.edu.cn/info/3191/217121.htm)。
- 夜观鸟类可参考香港观鸟会的[领角鸮](https://avifauna.hkbws.org.hk/species/0190/027100)和[斑头鸺鹠](https://avifauna.hkbws.org.hk/species/0190/026900)，以及康奈尔鸟类学实验室的[鸮类耳羽](https://academy.allaboutbirds.org/feathers-article/)、[夜鹭活动规律](https://www.allaboutbirds.org/guide/black-crowned_night-heron)与[幼鸟羽色](https://www.allaboutbirds.org/guide/Black-crowned_Night-Heron/id)。

## 设备方向

摇拍的后摄方向推导参考 [W3C 设备方向示例](https://w3c.github.io/deviceorientation/#worked-example)。授权流程参考 [MDN 的 requestPermission 说明](https://developer.mozilla.org/en-US/docs/Web/API/DeviceOrientationEvent/requestPermission_static)。网页在用户点击后按需请求相对方向事件。

## 420 种鸟图鉴

- 图鉴 361 至 420 以及 14 种额外羽色的游戏图稿由 ImageGen 生成。编号、形态线索、眼位和足部锚点见 [field420.json](art/field420.json)。图鉴包括异地访客，不可当作当地观测记录。新增鸟种未配同种实录。

### 原有 360 种

- 新增鸟种名与学名从[雀跃合肥鸟种表](https://www.queyueapp.com/regions/china/anhui/hefei)筛选与整理，保留游戏原有的编号和用名。实际鸟类名录随观测和分类更新。另参阅[合肥鸟类名录 2.0 报道](https://ah.ifeng.com/c/8q5d20jyxQ5)。游戏收集表不等于当地完整鸟类名录。
- 形态线索参考[中科院昆明动物研究所黄臀鹎资料](https://datacenter.kiz.ac.cn/DataBase/BirdDetail/532)，以及香港观鸟会的[青头潜鸭](https://avifauna.hkbws.org.hk/species/0020/002800)、[针尾沙锥](https://avifauna.hkbws.org.hk/species/0100/014000)、[灰纹鹟](https://avifauna.hkbws.org.hk/species/0400/047500)等资料。线索为游戏内寻鸟提示。生境、大小、出现概率、季节及昼夜分组均为游戏设定。
- 游戏示意图使用内置 ImageGen 生成。透明原图在 `art/field30.png` 至 `art/field310.png`（步长 20）及 `art/fieldCorrections.png`，对应提示词在 `art/field*-prompt.json`。每个鸟种都有独立的停栖图。[飞行模型](web/flight.js)通过本种图像的轮廓和眼位构建鸟体，展开的双翼从图中收拢的翅膀取色。羽色和形态可能有偏差，不能用作野外鉴定依据。
- 这次补入的 30 种鸟和对应生境见 [hefei.json](art/hefei.json) 与 [hefei-ecology.json](art/hefei-ecology.json)。观测资料另参考[合肥新增鸟种报道](https://ah.people.com.cn/n2/2025/0129/c227131-41123509-2.html)、[白冠长尾雉](https://finance.sina.com.cn/jjxw/2026-04-05/doc-inhtmsuv5175394.shtml)和[黄腹山鹪莺](https://www.sohu.com/a/1005852176_121106832)。
- 新增图稿由内置 imagegen 生成，见 `art/field330.png`、`field334.png`、`field340.png`、`field350.png` 与对应提示词。仙八色鸫和银喉长尾山雀的独立大图为 `art/hero-18.png`、`hero-19.png`，提示词和眼位、足位处理在 [hero-birds.cjs](scripts/hero-birds.cjs)。
- 早期飞行图集见 `art/flight10.png` 和 `art/flight10-prompts.json`。当前版本沿用[飞行分组](art/flight-models.json)调整翼形、翼展和振翅节奏，飞行时不再加载旧图集。大蜀山近景纹理及提示词见 `art/shushan-detail.png` 和 `art/shushan-detail-prompt.json`。

## 同种实录

游戏收录 [iNaturalist](https://www.inaturalist.org/) 的 329 段和 [Xeno-canto](https://xeno-canto.org/) 的 29 段野外录音。每种鸟对应一个片段，青头潜鸭和花脸鸭暂缺，不替换为相近鸟种的叫声。来源按发布记录的学名匹配，涉及分类变动的条目另附 `taxonomyUrl`。未逐段进行人工听辨，录音可能含有其他鸟声或环境声。录音地点也可能在合肥以外。

[逐条署名及许可清单](art/recordings.json) 记录作者、原始页面、来源学名、许可链接、剪辑起点和时长、原文件与片段的 SHA-256。文件名 `web/assets/call{id}.m4a` 中的编号对应清单的 `id`。游戏内的署名和授权信息由 [recordings.js](web/recordings.js) 提供，可从图鉴详情访问原始页面。片段经截取、低频噪声抑制、音量调整和首尾淡化，转为 32 kHz 单声道 AAC，保留原始速度和音高。处理方法见 [soundclips.py](scripts/soundclips.py)。

| 原录音的许可或公共领域声明 | 片段数 |
| --- | ---: |
| [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 118 |
| [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 140 |
| [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) | 69 |
| [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) | 29 |
| [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/) | 1 |
| [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 1 |

剪辑后的录音沿用各自原许可，包括相同方式共享条款。当前版本按免费非商业用途制作。分发时保留录音署名、许可链接和编辑说明。若计划将游戏用于商业场景，应先处理含 NC 条款的录音。

## 宣传物料

[2026 年 12 月 18 日更新图](docs/media/update-2026-12-18.jpg)、[短片封面](docs/media/field-highlights.jpg)和[30 秒游戏实录](docs/media/field-highlights.mp4)均取自本仓库 `5dce883` 版本的三维游戏。短片以脚本控制走位、运镜和快门，按每秒 30 帧录制游戏渲染画面。同行角色为 AI 队友，照片与评分取自游戏相册。配乐和环境声为本片合成，快门与合焦音使用[游戏音效代码](web/sound.js)，未混入第三方鸟鸣录音。

宣传图主视觉和生成提示词在 `art/publicity/shushan.png` 与 `art/publicity/key-art.json`。排版使用 `poster.html`，配图使用同目录的 `day.jpg` 和 `flight.jpg`。二维码 `qr.svg`、`qr.png` 指向已发布的[游戏入口](https://180.184.86.243:8443/)。本地构建不会更改该入口的版本。

[联机与换镜海报](docs/poster.jpg)使用[图文排版](art/publicity/field-guide.html)与[样式表](art/publicity/field-guide.css)。[配图目录](art/publicity/guide/)收录游戏器材预览模型的渲染图和翠鸟摇拍序列。封面使用[大蜀山插画](art/shushan.png)，实拍画面见[截图集](docs/screenshots/README.md)。八人房、AI 组队和换镜示例均来自游戏。联机测试使用临时昵称，部分画面在本机浏览器中安排角色站位和镜头方向后拍摄。

### 北门半边街与西南麓动物园

半边街的长度与街巷布局参考[项目介绍](https://www.binhugroup.cn/display.php?id=2171)、[改造方案报道](https://ah.anhuinews.com/hf/wzlz/xx/201708/t20170808_2820447.html)和[设计案例](https://www.archina.com/index.php?a=show&g=works&id=2243&m=index)。店名为游戏创作。

合肥野生动物园参考[区位介绍](https://you.ctrip.com/sight/hefei196/66990/s3-c0-d-p1.html)、[入口照片](https://www.sohu.com/a/464997397_100071690)及[园区游览规划报道](https://news.sina.com.cn/o/2012-08-21/101825006703.shtml)。园内选取三处展区缩景，路径、动物活动和场景细节为游戏设计。所有建筑和动物模型均由游戏代码生成。

[北门石牌坊实拍](https://www.sohu.com/a/486719914_121124436)和[林道照片](https://ameblo.jp/jh9irl/entry-12508490301.html)用于核对门头、竹林与进山铺装。[半边街游记](https://cj.sina.com.cn/articles/view/7247916532/1b0026df400100syg1)用于核对水景、亭廊与铁画。游戏里的山水铁画和楹联为原创。[动物园实拍](https://www.sohu.com/picture/312791279)和[展区照片](https://gs.ctrip.com/html5/you/sight/hefei196/66990.html)用于参考松鼠猴体色、木桩和悬索。地图宽和长各扩大到前版的 1.5 倍，使用游戏距离，边界和游览路线不作实地导航依据。

### 大蜀山 5.0 的道路和林缘围栏

大蜀山与西扩园的外缘参考[仓库内的 5.0 目标图](docs/dashushan-5-target/)、[大蜀山国家森林公园范围](https://www.openstreetmap.org/way/558931547)与[环山路](https://www.openstreetmap.org/way/195687409)。长江西路参考[西段](https://www.openstreetmap.org/way/37004152)和[东段](https://www.openstreetmap.org/way/526613136)之间的走向插值，北麓天桥下按游戏地形衔接。© OpenStreetMap contributors，派生路网和轮廓数据按 [ODbL](https://www.openstreetmap.org/copyright) 提供，见 `web/dashu5.js`。外围四条道路的相对位置另据[合肥公交环山旅游专线](https://m.thepaper.cn/newsDetail_forward_30347630)核对。围栏位置、材质、退距与通行口为游戏设计，未实测现实围栏。

### 大蜀山西脊、湖城远景和来访鸟

单人和 AI 地图的山体采用 [Mapzen Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/) 的 Terrarium 高程数据，参见 [Tilezen 数据来源与署名](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)。SRTM data courtesy of the U.S. Geological Survey.

取样范围包含 [13/6762/3330](https://s3.amazonaws.com/elevation-tiles-prod/terrarium/13/6762/3330.png) 和 [13/6762/3331](https://s3.amazonaws.com/elevation-tiles-prod/terrarium/13/6762/3331.png)。在项目根目录运行 `node scripts/dashu-height.cjs 3330.png 3331.png` 可重新生成离线网格。网格以山顶附近的最高采样点为基准，经过平滑、缩放、局部整平和坡度限制。林道、湖岸、寺院位置和城市轮廓按游玩需要近似设计。

山体轮廓与林带分层参考[安徽师范大学生命科学学院的植物调研](https://biology.ahnu.edu.cn/info/1061/4360.htm)和[合肥蜀山森林公园资源调查研究](https://m.fx361.com/news/2021/0701/11887126.html)。西脊步道、林下栖枝和临湖街区均为程序化缩景。没有使用实景扫描或真实鸟巢坐标。

大蜀山的林鸟和季节背景参考[中安在线的合肥观鸟报道](https://ah.anhuinews.com/hf/wzlz/xx/201710/t20171023_2820869.html)。来访权重是玩法参数，不代表野外观测频率。地图与季节先限定可出现的鸟种，再按原稀有度抽档。同档内，适合当前生境的候选权重为 3.5，其他候选为 1 或 0.65，过境鸟在春秋乘 1.35，未收集鸟乘 2.5。游戏保留指定目标保底与连续遇不到稀有鸟时的补偿。

### 开福寺与玉兰大道

[山门殿地址](https://www.amap.com/place/B0FFL4DB6J)、[开福寺公交站点和玉兰大道路口报道](https://ah.anhuinews.com/hf/ms/202609/t20260908_9564558.html)和[开福寺实景组图](https://www.sohu.com/picture/634846687)用于核对寺院在路旁的位置和山门朝向。参考[大蜀山峰顶](https://mapcarta.com/N2720857095)、[蜀峰湾公园](https://mapcarta.com/zh/W1528058081)与[山顶远景照片](https://www.iwame.cn/photo_show.php?id=3583)检查向东的视线。模型采用游戏内相对比例，过街线、候车亭、观景台和道路弯折按通行与取景需要布置。没有打包第三方照片或地图瓦片。

扩展版开福寺结合玩家提供的正面、俯视及临街照片，参考[天王殿周边建筑位置](https://mapcarta.com/W437580065)、[开福寺实景游记](https://you.ctrip.com/travels/196/4034863.html)和[钟鼓楼资料](https://fo.ifeng.com/news/200712/1212_14_47788.shtml)布置五进中轴、双池、钟鼓楼和两翼院落。天王殿至大雄宝殿、藏经楼在游戏中分别取约 120 米、180 米。台地高差、岸线、车位及配殿细部根据视角与通行需求简化，未采用实测建筑图纸。

#### 开福寺至山顶的地形剖面

用上述两张原始 Terrarium 瓦片运行 `node scripts/kaifu-profile.cjs 3330.png 3331.png`，可输出地形与游戏的相对高差。以[天王殿](https://mapcarta.com/W437580065)为定位点，向高程栅格的峰顶取样，横向每隔 18 米取一点，共五点求平均。门前路面用天王殿前约 179 米处的剖面值近似。以此为零点，天王殿、大雄宝殿和藏经楼附近依次约高 11、26、33 米。数据只能表达周边地势，无法分辨单栋建筑基底、屋顶或每级石阶。

游戏取玉兰大道为局部坐标 Y=20。保留[山顶海拔约 284 米](https://news.cri.cn/uc-eco/20161107/3275ad42-debd-2405-578a-21bf55c53722.html)的实景参考。为改善远景轮廓，游戏中距峰顶 610 米内逐渐抬升，峰顶局部坐标由 250 调至 262，与玉兰大道相对高差由 230 调至 242 游戏米，地图边界不变。藏经楼之后的山路按游戏长度线性对齐峰顶，东南坡每 40 游戏米设置一处平滑过渡的高程修正。坡道和寺内台阶兼顾步行与骑行，街对面保留游戏观景点。模型未按工程测量精度复刻。

东坡参照[央广网对火山瀑的报道](https://www.cnr.cn/ah/news/20180624/t20180624_524280232.shtml)，在山腰与环山路之间布置连续的玄武岩石流。开福寺的视线参考用户提供的正面航拍，动物园参考[中安在线的园区介绍](https://api.app.anhuinews.com/content/8574811.html)。步道、动物展区和观景台按游玩需要近似布置，未将照片直接用作游戏贴图。

#### 山顶发射台

参照 [World Radio Map 的合肥发射台照片](https://worldradiomap.com/cn/hefei)、[大蜀山发射台地图位置](https://mapcarta.com/W870616144)和玩家提供的山顶航拍与塔下仰拍图，重画了格构塔、微波天线、方形检修平台和白色机房。图片只用于核对外形。大地图中塔尖距基面 96 游戏米，是根据远近景轮廓选取的近似高度。18 米观景台与螺旋楼梯为游戏游览设施。

#### 大蜀山选图页 · 三栏五景

默认封面 `dashutrip.webp` 和小卡 `menudashu.webp` 均由游戏 WebGL 实拍画面分栏排版。左栏是发射台和城市，中栏是开福寺，右栏从上到下三等分展示松鼠猴、动物园正门和长颈鹿。五张图都在新版发射台场景中拍摄（模型版本 `f923faa`，塔尖相对高度 96 游戏米）。使用 16∶9 自由相机，在第 12 秒直接截取游戏画布。小卡保留发射台、开福寺、长颈鹿三景，避免缩小时看不清。

| 实拍内容 | 季节 | 相机位置 | 朝向 | World.wide 倍率 |
| --- | --- | --- | --- | --- |
| 发射台与合肥天际线 | 秋 | (−216, 324, −127) | 看向 (−62, 292, −9) | 1.04 |
| 开福寺中轴 | 春 | Shushan.axis(0, −39)，离地 61 米 | 顺寺院中轴，俯角 0.175 弧度 | 1.11 |
| 松鼠猴园 | 夏 | (−820, 39.18, 803.12) | 看向 (−815.9, 39.64, 803.27) | 2.05 |
| 野生动物园正门 | 夏 | (−855, 38.62, 894) | 看向 (−855, 41.36, 875) | 1 |
| 长颈鹿园 | 夏 | (−896, 40.5, 818) | 看向 (−894.3, 40.8, 830) | 2.17 |

### 横排头路网与水系（2026-12-26）

[横排头附近的地图数据](https://www.openstreetmap.org/#map=16/31.5952/116.3566) © OpenStreetMap contributors。原始数据与 `web/heng.js` 中的派生坐标表 `survey` 按 [ODbL 1.0](https://www.openstreetmap.org/copyright) 提供。游戏离线使用坐标表，不加载地图瓦片。

- 以堰线 471587970 东端为局部原点，按纬度换算米制距离并旋转至坝轴。OSM 两端点间距约 502 米，过水面沿用[六安市水利局的工程资料](https://slj.luan.gov.cn/zczx/slyw/5356860.html)中的 500 米。
- [淠河桥](https://www.openstreetmap.org/way/900949129)、[连接堤路](https://www.openstreetmap.org/way/563137246)、跨渠桥 1157968549 与 563137252、两岸道路 563137256 与 563137254 用于确定桥头、转弯和道路走向。水系参考 293642201、243273765 和 384282944。
- [东岸公路](https://www.openstreetmap.org/way/563137254)在靠近闸楼前转向山侧，[西岸通行路](https://www.openstreetmap.org/way/563137256)沿渠延伸。东岸分岔后的临水段缺少可核实的车道标注，游戏参照航拍将其处理为约 2.36 米宽的堤岸步道。铺装、林带密度和树位均为美术估算。
- 桥面取两端点间的直线，弯堤按节点折线连接。闸楼附近根据航拍参照衔接游戏原有游览区。入口朝向、支路、岸坡高度、沙洲、树木和院落为游戏建模，未作测绘校准。

可在 [Overpass Turbo](https://overpass-turbo.eu/) 执行下列查询，导出原始 JSON 后运行 `node scripts/heng-osm.mjs data.json --check` 核验。去掉 `--check` 只会重建坐标表，更新后需重新检查桥头和岸线。初次提取的 OSM 数据时间为 2026-12-26 05:37:42 UTC。

```overpass
[out:json][timeout:35];
way(id:471587970,900949129,563137246,1157968549,563137252,563137256,563137254,293642201,243273765,384282944);
out body geom(31.581,116.349,31.599,116.367);
```
