# 北雁湖

从选图页进入北雁湖，或在游戏地址后加 `?map=beiyanhu`。出生点望蜀台面朝东北。先用肉眼辨认山脊，再举镜看山顶电视塔。沿环湖路骑到东湾，可从三座桥经过两座湖心岛。

## 数据和场景

- 坐标原点为 WGS84 北纬 31.814°、东经 117.147°。游戏内一单位约一米，东为 +X，北为 −Z。
- [湖岸与三个岛](https://www.openstreetmap.org/relation/20802743)、[公园界线](https://www.openstreetmap.org/way/875295672)、[主步道](https://www.openstreetmap.org/way/1510411865)、水坝、桥位和邻近建筑来自 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)，按 ODbL 提供。北岸补接后环线约 5.59 公里。周边 689 个建筑轮廓简化为有朝向的体块，楼高为美术估计。
- 结合[公园报道](https://ah.anhuinews.com/hf/ms/202610/t20261008_9642479.html)和[环湖规划](https://api.app.anhuinews.com/content/8886706.html)补建观鸟台、栈道和林带。岸坡、桥面、部分支路及 15 处导航点按游戏体验设计。63 种鸟为游戏四季候选池，分季节和生境出场，不能当作野外观测记录。
- 大蜀山用 [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) 的 N31E117 高程切片，每隔两个采样点读一次，生成 100 × 63 的远景网格，另建简化塔身。山体有三维视差，不能从本图登山。在线版本单独加载北雁湖场景，不引入大蜀山场景包。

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

地图测试覆盖 210 个有方向的站间组合。浏览器测试从选图进入，搜索三桥湿地，逐站骑行并验证拍摄入册。
