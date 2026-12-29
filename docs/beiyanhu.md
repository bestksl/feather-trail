# 北雁湖

从选图页进入北雁湖，或在游戏地址后加 `?map=beiyanhu`。出生点望蜀台面朝东北。先用肉眼辨认山脊，再举镜看山顶电视塔。沿环湖路骑到东湾，可从三座桥经过两座湖心岛。

## 数据和场景

- 坐标原点为 WGS84 北纬 31.814°、东经 117.147°。游戏内一单位约一米，东为 +X，北为 −Z。
- [湖岸与三个岛](https://www.openstreetmap.org/relation/20802743)、[公园界线](https://www.openstreetmap.org/way/875295672)、[主步道](https://www.openstreetmap.org/way/1510411865)、水坝、桥位和邻近建筑来自 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)，按 ODbL 提供。北岸补接后环线约 5.59 公里。周边 1,428 个建筑轮廓简化为有朝向的体块。其中 25 个依据高度或楼层字段换算高度，其余按街区、建筑用途和轮廓估高。
- 结合[公园报道](https://ah.anhuinews.com/hf/ms/202610/t20261008_9642479.html)和[环湖规划](https://api.app.anhuinews.com/content/8886706.html)补建观鸟台、栈道和林带。岸坡、桥面、部分支路及 15 处导航点按游戏体验设计。63 种鸟为游戏四季候选池，分季节和生境出场，不能当作野外观测记录。
- 大蜀山用 [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) 的 N31E117 高程切片，每隔两个采样点读一次，生成 100 × 63 的远景网格，另建简化塔身。山体有三维视差，不能从本图登山。在线版本单独加载北雁湖场景，不引入大蜀山场景包。

## 实景对照

- [安徽文旅的北雁湖组照](https://www.sina.cn/news/detail/5120542392456074.html)用于核对山脊、塔下小楼、冬季芦穗和树带。山腰浅色小径只作远景细节。
- [湖岸和楼群航拍](https://k.sina.com.cn/article_5965899569_16398673100101getw.html)用于调整住宅组团和山脚低层屋顶的比例。
- [秋季公园现场照片](https://k.sina.com.cn/article_5965899569_16398673100101j8rk.html)用于还原题名石和花带、红灰跑道、草帽形遮阳棚和坝上临水亭。局部点位及东湾桥栏、观鸟屋外形均为游戏近似。游戏包不使用这些摄影作品。
- [北雁湖四岸航拍](https://www.sohu.com/a/774530792_120776757)用于区分西岸住宅群和北岸低层街区。园外主干道和路缘按 OSM 道路中心线与车道数估宽、合面、裁边，不接入玩家导航。行道树为示意布置。
- [北雁湖杉林近景](https://kandian.sina.cn/article_1732739184_6747807002001m4fd.html?from=travel)用于核对林下石板、树形与临水芦苇。游戏把这一段布置在睡莲塘西岸，约 102 米。对照[坝下农业景观公园花田](https://www.sohu.com/a/1072134272_121106991)，保留草帽棚向东北望山的开阔视野。两处植被和花期为近似还原。
- 湖区按约 26 × 31 米的原始高程网格取样，在林地和草坡上生成 10 米间距的缓坡网格。岸边、设施、车道和步道附近压平，过滤楼顶及树冠造成的高差。玩家和植物高度按同一组三角面插值，实际坡度和高程并非测绘精度。
- 地面和水面共用一张建图时生成的静态纹理，记录浅水带、树荫和路肩。实景照片仅用于核对，游戏运行时无需请求摄影网站或地图服务。
- 湖面用一张 512 × 256 的纹理缓存岸边轮廓。视角变化较大或移动约两米后才重绘。近处水鸟的倒影单独跟随姿态，波纹和天气使用场景时钟与季节参数。

## 重建与验证

仓库已包含生成的 `web/beiyangeo.js`。只有更新地理数据时才需要 Python 3、NumPy 和 Shapely 2。在 [Overpass](https://overpass-api.de/api/interpreter) 执行以下查询，保存为 `osm.json`。建图快照时间为 2026-12-28 20:36:08 UTC。

```overpass
[out:json][timeout:38][bbox:31.795,117.125,31.835,117.167];
(way[natural];way[water];way[waterway];way[leisure];way[landuse];way[building];
 way[highway];nwr[amenity];nwr[tourism];nwr[railway];nwr[bridge];relation[natural=water];);
out body geom;
```

将 [N31E117.hgt.gz](https://s3.amazonaws.com/elevation-tiles-prod/skadi/N31/N31E117.hgt.gz) 保存为 `terrain.gz`。更新快照时先核对水体成员、步道节点次序和桥位，支路按环线节点接入。

```sh
python3 scripts/beiyanhu.py osm.json terrain.gz
node scripts/entry.mjs
node tests/beiyanhu.cjs
npm run build:online
node tests/isolated.cjs tests/online-scenes.cjs
```

地图测试覆盖 210 个有方向的站间组合，逐段检查路面高度与水域边界。浏览器测试对照全部缓坡三角面和玩家脚下高度，验证静止时倒影复用和转头时刷新，并检查进入场景、搜索三桥湿地、逐站骑行和拍摄入册。
