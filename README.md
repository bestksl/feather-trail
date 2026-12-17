# 寻羽 · 羽迹 | Feather Trail

**《寻羽》是一款以合肥为背景的第一人称 3D 观鸟摄影游戏。** 打开手机或电脑浏览器，戴上耳机循声找鸟，举起长焦，用自己拍的照片一点点填满 360 种鸟的图鉴。

在[林荫步道](https://180.184.86.243:8443/?map=woods)，把镜头拉到 800 mm，挡在翠鸟前面的树干也跟着放大了。往旁边挪两步，等鸟眼露出来，对焦框才变绿。这里的树桩、倒木和苔石用 **3D 高斯泼溅（3DGS）** 绘制。举镜时，连倒木上的高斯点也参与景深计算。

你可以独自在湖边等翠鸟掠过水面，也可以约上朋友或带上 AI 队友，去大蜀山参加限时鸟赛，比比哪队拍到的鸟种更多。

**[在线试玩](https://180.184.86.243:8443/)**　·　[22 张游戏截图](docs/screenshots/README.md)　·　[横屏操作指南](docs/guide.md)　·　[扫码海报](docs/poster.jpg)　·　[English](README.en.md)

[![游戏内实拍。大蜀山林间的第一人称观鸟视角与触屏操作](docs/screenshots/field-mobile.jpg)](docs/screenshots/README.md)

> 本页和[画廊](docs/screenshots/README.md)中的风景、鸟类与玩法画面均为游戏内实拍截图。

## 去哪里观鸟

游戏里有五张地图，其中大蜀山可以切换四季和昼夜。第一次来，试试在春夏的白天沿环山路走，戴上耳机听一听鸟鸣的方向。

| 观鸟地 | 取景线索 |
| --- | --- |
| 大蜀山 · 日间 75 种，夜观 20 种 | 春夏沿林下倒木找仙八色鸫。入夜后听领角鸮叫，去月下栈道等夜鹭。 |
| 牛角大圩 · 102 种 | 站在木桥边看鸳鸯游过，沿芦苇荡找反嘴鹬。 |
| 金秋湖畔 · 69 种 | 留意长椅和岸边低枝，翠鸟会从这里掠过湖面。 |
| 林荫步道 · 53 种 | 循着敲击声寻找大斑啄木鸟，留意横枝上露出的一抹红。 |
| 春樱花径 · 51 种 | 在花枝间追踪红嘴蓝鹊的长尾，找暗绿绣眼鸟的白眼圈。 |

不同观鸟地会出现相同鸟种。图鉴去重后共有 **360 种鸟**，其中 30 种常驻，330 种轮换来访。358 种有同种鸟声实录。游戏里的季节、栖点和稀有度均按玩法设定。

| 游戏内风景 | 长焦特写 |
| --- | --- |
| [![林荫步道的高斯场景](docs/screenshots/woodland-trail.jpg)](docs/screenshots/woodland-trail.jpg)<br>林荫步道 · 3DGS | [![横枝上的大斑啄木鸟](docs/screenshots/great-spotted-woodpecker.jpg)](docs/screenshots/great-spotted-woodpecker.jpg)<br>大斑啄木鸟 |
| [![金色的落叶、长椅和湖面](docs/screenshots/autumn-lake.jpg)](docs/screenshots/autumn-lake.jpg)<br>金秋湖畔 | [![普通翠鸟的游戏内特写](docs/screenshots/kingfisher.jpg)](docs/screenshots/kingfisher.jpg)<br>普通翠鸟 |

林荫步道的 [WebGL 2 渲染器](web/gaussian.js)先用 16,785 个高斯点画出首屏，再分两批补到高清档的 320,174 个点。按 **G** 或点「3DGS」就能切换画质，看看倒木表面的细节有什么变化。

## 拿起相机

在林下的倒木上找到仙八色鸫后，举起相机，把对焦框移到鸟眼上。等框变绿，按下快门，就能在相册里看到你的第一张作品。

- **选一套器材。** 13 款模拟相机、72 款可换镜头，共 186 种搭配。先用变焦镜头的短焦端找鸟，再拉近看羽毛。选定焦时，向前或向后走几步调整构图。
- **听声辨位。** 在图鉴里选好目标，等它出现后点「听声」。游戏用 Web Audio 按鸟相对镜头的方位分配左右声道。转身再听一次，试着让鸟鸣落在正中间。
- **试试景深。** 电子取景器支持左、中、右对焦点，红点瞄具则保留外围视野。对准鸟眼后按 **I** 或点光圈数值，逐档收小光圈，观察鸟身后的树枝怎样变清晰。游戏根据焦距、光圈和每个像素的深度[模拟镜头虚化](web/world.js)。
- **拍一组飞版。** 开启「飞版」，合焦倒数时按住快门。起飞后滑屏或转动手机跟拍，最多连拍三张。模拟快门为 1/80 秒，[背景拖影](web/pursuit.js)取决于你摇镜的速度，跟焦评分则看鸟眼在画面里漂移了多少。陀螺仪需要设备和浏览器支持。

| 电子取景器 | 红点瞄具 |
| --- | --- |
| [![对准仙八色鸫的鸟眼](docs/screenshots/finder-evf.jpg)](docs/screenshots/finder-evf.jpg) | [![在更宽的视野里跟踪飞鸟](docs/screenshots/finder-red-dot.jpg)](docs/screenshots/finder-red-dot.jpg) |

## 和朋友一起观鸟

点「真人组队」，取一个临时昵称，选择蓝队或红队。大蜀山盛夏日间的真人房可以容纳 **8 位玩家**，每队最多 4 人。点队友的名字就能转向对方。两队都有人时，房主可以发起鸟种赛。照片和图鉴保存在各自的浏览器里。

[![真人房的房主视角，蓝红两队准备开赛](docs/screenshots/live-room.jpg)](docs/screenshots/live-room.jpg)

## 和 AI 队友比赛

在大蜀山日间或夜观模式点「AI 组队」，可带最多 3 位队友，也可以选择 1v1 到 4v4。点「鸟赛」选择 1、3 或 10 分钟。同一队重复拍到一种鸟只计一次，鸟种多的一队获胜。队友和对手均在本机模拟，无需账号。还能换装、集合队友和拍合影。

| 集合队友 | 限时鸟种赛 |
| --- | --- |
| [![蓝队队友集合](docs/screenshots/ai-teammates.jpg)](docs/screenshots/ai-teammates.jpg) | [![鸟种赛结算](docs/screenshots/bird-race-result.jpg)](docs/screenshots/bird-race-result.jpg) |

## 在本机运行

**单人和 AI 组队**只需要 Node.js。游戏资源已包含在 `web/` 中，克隆仓库后即可启动。

```sh
git clone https://github.com/light-witness-lab/feather-trail.git
cd feather-trail
npm start
```

打开 [本机游戏首页](http://127.0.0.1:8765/)。手机横握，左手推摇杆，右手滑屏。电脑用 WASD 行走，按住鼠标右键举镜，左键拍照。按 B 查看图鉴，按 P 打开相册。

**真人房**需要 Go 1.22 或更新版本。在仓库根目录执行 `npm run room`，然后用两个浏览器窗口访问 [本机联机入口](http://127.0.0.1:18769/)，用不同的昵称加入。此命令同时提供游戏页面和房间服务。详见[组队、测试与部署说明](preview/README.md)。

**单人和 AI 的离线版**可以用 `npm run offline` 生成。直接打开生成的 `寻羽.html` 即可游玩。浏览器会按站点分别保存记录。换设备、切换入口或清理浏览器数据前，在图鉴的「备份与恢复」里导出完整备份。

## 开发与测试

游戏客户端用 Three.js 和 WebGL 渲染，真人房通过 Go 和 WebSocket 同步玩家动作与赛况。

推荐 Node.js 22.13 或更新版本。`npm test` 运行本机静态服务、来访鸟、鸟赛和持机测试。要重新生成资源清单和运行触控回归测试，可执行以下命令。

```sh
npm ci
npx playwright install chromium
npm run build
npm run test:browser
npm run test:room  # 需要 Go
```

| 路径 | 内容 |
| --- | --- |
| [web/](web/) | 游戏源码、内置 Three.js、模型、贴图、录音与点云数据。可独立部署为静态网站。 |
| [room/](room/) | Go 与 WebSocket 真人房服务。一个进程管理一间房，负责席位、计时和计分。 |
| [art/](art/) | 原始图稿、提示词、取景与鸟类数据、声音来源和镜头规格。 |
| [scripts/](scripts/) · [tests/](tests/) | 素材转换、离线构建和回归测试。部分原始素材的重建需要额外输入。 |
| [preview/](preview/README.md) · [deploy/](deploy/) | 本机预览、组队说明和通用静态服务配置示例。 |
| [技术说明](docs/technical.md) · [截图集](docs/screenshots/README.md) | 渲染与素材构建细节、实拍画廊。 |

## 代码与素材许可

原创代码采用 [MIT 许可](LICENSE)。第三方库、素材、录音和截图的许可单独说明，详见 [SOURCES.md](SOURCES.md) 与[逐条录音清单](art/recordings.json)。其中 99 段录音含非商业性使用条款。请在分发或复用前查阅对应条目。
