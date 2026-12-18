# 巢湖姥山岛 · 乘船拍鸟

在选图页点「姥山岛 → 前往码头」，或打开[本机试玩](http://127.0.0.1:60778/?map=laoshan)。游客也能乘船。这张图开放单人拍摄，真人和 AI 鸟赛仍从大蜀山进入。

## 两岸步行导览

在陆地上点小地图或按 N，查看本岸路线和鸟点距离。点地点可直接到达，按 R 回到本岸码头。也可以徒步探索。两岸之间需要乘船。

| 区域 | 步行路线 |
| --- | --- |
| 中庙 | 从码头穿过中庙老街登上后山眺望巢湖。沿湖岸步道往西到浅滩，往东到芦湾。 |
| 姥山岛 | 从岛上码头沿渔村小径走到文峰塔下，向北下坡到岛北林缘。环山步道串起西山观景点和东岸山径。 |

## 坐船去哪里

1. 从中庙码头向右看。点周船长头上的气泡，也可以点「和船长对话」或按 U。关掉对话后，船会继续等你。
2. 选择「直达姥山岛」或「绕岛观鸟」。前者约 18 秒，后者约 84 秒。船长沿固定航线掌舵，途中可以转身、举镜和按快门。船身随航道转弯，举镜时镜头方向由玩家控制。
3. 想拍木桩上的鸬鹚，点「请停船」。拍好后收镜，点「请继续航行」。电脑也可用 G 停船、续航或在靠岸后下船。「看船头」能把视角转回前方。
4. 船停稳后点「下船」。想返航时，点小地图里的「岛上码头」或按 R，找船长选择回中庙的路线。
5. 举镜时先收镜再点航行按钮。码头、航道和岛上的照片都记入姥山岛相册。建议从图鉴导出备份，换设备时可一并导入原片。

## 场景与图鉴

地图以[中庙和姥山岛](https://commons.wikimedia.org/wiki/File:中庙和姥山岛.jpg)、[姥山岛实景](https://commons.wikimedia.org/wiki/File:姥山岛.jpg)、[游船码头照片](https://www.imsilkroad.com/news/p/465175.html)和[文峰塔资料](https://cul.anhuinews.com/wentwj/dongtai/202503/t20250310_8308926.html)为参考。游戏用三维模型重建岛岸、码头和塔，航线、距离、耗时按玩法设置。选图封面取自游戏画面。

本地图从游戏的 360 种鸟中选出 14 种常驻鸟和 58 种轮换访客。不同地点拍到同种鸟时，全局图鉴记一次，保留最高分。姥山岛进度单独保留。这里的鸟种和分布用于玩法，不代表野外监测结果。

## 本机复验

运行 `npm run build` 生成离线页面。下列用例使用独立的无界面 Chromium。省略网址可测试构建的离线版本。设置 `XY_CAPTURE=work/trip` 可留存界面和快门原片。

```sh
node tests/isolated.cjs tests/chaohuboat.cjs
node tests/isolated.cjs tests/shorewalk.cjs
XY_PORTRAIT=1 node tests/isolated.cjs tests/shorewalk.cjs
XY_ROUND=1 node tests/isolated.cjs tests/ferry.cjs http://127.0.0.1:60778/
XY_MOBILE=1 node tests/isolated.cjs tests/ferry.cjs
XY_MOBILE=1 XY_DIRECT=1 XY_PORTRAIT=1 XY_SKIPPHOTO=1 node tests/isolated.cjs tests/ferry.cjs http://127.0.0.1:60778/
```

账号版后端启动时使用事务升级图鉴和撤销快照，新增姥山岛标记。使用新版网页时需要配套的账号后端。更换版本前先用 SQLite 的在线备份功能保存账户库，保留旧文件。
