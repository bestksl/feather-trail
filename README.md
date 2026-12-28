# 旷野之翼 | Wings of the Wild

[![3D Gaussian Splatting](docs/badges/3dgs.svg)](docs/technical.md#高斯林荫步道) [![WebGL 2](docs/badges/webgl2.svg)](web/gaussian.js) [![Three.js](docs/badges/threejs.svg)](web/world.js) [![Web Audio](docs/badges/web-audio.svg)](web/sound.js)

**《旷野之翼》是[光证实验室](https://github.com/light-witness-lab)出品的第一人称 3D 生态摄影游戏。** 在合肥大蜀山循声找鸟，去巢湖坐船看鸬鹚，或在牛角大圩的草叶间找一只红蜻。游戏收录了 **420 种鸟**和 **18 种昆虫**。你拍下的照片会成为两本图鉴的插图。

**[网页版 · 在线游玩](https://180.184.86.243:8443/)**　支持单人探索、AI 组队和最多 6 人联机体验赛，红蓝各 3 席。项目免费开放，无广告、内购或付费内容。

> **最近更新 · 2026.12.25**　大蜀山 5.0 成为默认入口：44 站、254 条路网、29 个水体按统一 0.75× 目标精确对位，新增 365 m 诺亚方舟观景桥；姥山岛 1:1 岸线与山体修正岸线闪边与湖面大方块，姥山水库回到台地浅塘。旧版可加 `?v=4` 回看大蜀山 4.0。随后修复大蜀山电视塔与旧酒店悬空、4.0 西扩旧湖叠层、入口铺装闪纹，以及姥山岛上岛主路空气墙；第二轮把祥云广场 25 号站纠偏到枫林路入口实地、电视塔螺旋梯与 229 m 塔顶环形瞭望台恢复可走。<br>
> [大蜀山 5.0 说明](docs/dashushan-5-preview.md)　·　[大蜀山与西扩公园 · 4.0 历史地图](docs/media/shushan-overview.jpg)　·　[西扩公园与桃花岛航拍](docs/media/shushan-wetland.jpg)

## 最新实拍 · 2026.12.24

| [![大蜀山北门实况：新牌楼与半边街入口](docs/media/update-2026-12-24-01-gate.jpg)](docs/media/update-2026-12-24-01-gate.jpg) | [![开福寺观景台：五进院落与山顶电视塔同框](docs/media/update-2026-12-24-02-kaifu.jpg)](docs/media/update-2026-12-24-02-kaifu.jpg) | [![大蜀山与西扩公园 4.0 最新游戏地图：44 个站点与完整路网](docs/media/shushan-overview.jpg)](docs/media/shushan-overview.jpg) |
| --- | --- | --- |
| **大蜀山 · 北门**　新牌楼、半边街和一起进山的队友 | **开福寺观景台**　山下是五进院落，山上是电视塔 | **大蜀山与西扩公园**　4.0 最新游戏地图 |
| [![东坡登山道实况：新石阶与路标](docs/media/update-2026-12-24-03-stairs.jpg)](docs/media/update-2026-12-24-03-stairs.jpg) | [![长颈鹿园实况](docs/media/update-2026-12-24-04-giraffe.jpg)](docs/media/update-2026-12-24-04-giraffe.jpg) | [![松鼠猴园实况](docs/media/update-2026-12-24-05-monkey.jpg)](docs/media/update-2026-12-24-05-monkey.jpg) |
| **东坡登山道**　新石阶、木栏和路标 | **长颈鹿园**　合肥野生动物园 | **松鼠猴园**　合肥野生动物园 |
| [![观光车直达：地图选站后的三个出行选项](docs/media/update-2026-12-24-06-shuttle.jpg)](docs/media/update-2026-12-24-06-shuttle.jpg) | [![图鉴总榜与真人鸟赛榜示意：首屏十位，昵称全部匿名](docs/media/update-2026-12-24-07-rank.png)](docs/media/update-2026-12-24-07-rank.png) | [![新启动页：真实读取进度与鸟类小知识](docs/media/update-2026-12-24-08-start.jpg)](docs/media/update-2026-12-24-08-start.jpg) |
| **观光车直达**　选好站约 3 秒到附近路边，每次乘车后冷却 30 秒 | **图鉴总榜 / 真人鸟赛榜**　首屏十位；示意截图中的昵称已全部匿名 | **新启动页**　真实读取进度、发布记录与鸟类小知识 |
| [![大蜀山新选图封面：电视塔、开福寺与动物园](docs/media/update-2026-12-24-10-cover.jpg)](docs/media/update-2026-12-24-10-cover.jpg) | [![姥山岛新选图封面：中庙码头与游船](docs/media/update-2026-12-24-09-laoshan.jpg)](docs/media/update-2026-12-24-09-laoshan.jpg) | [![西扩公园与桃花岛游戏地图航拍](docs/media/shushan-wetland.jpg)](docs/media/shushan-wetland.jpg) |
| **大蜀山 · 新选图封面**　电视塔 / 开福寺 / 动物园三联 | **姥山岛 · 新选图封面**　中庙码头与游船 | **西扩公园与桃花岛**　游戏地图航拍 |

*以上均为 2026.12.24 版本的游戏内实况截图；[查看 12 月 24 日更新长图](docs/media/update-2026-12-24.jpg) · [更多实拍与相机原片](docs/screenshots/README.md).*

**往期记录**　[30 秒游戏实录（12 月 18 日）](https://raw.githubusercontent.com/light-witness-lab/feather-trail/main/docs/media/field-highlights.mp4)　·　[18 张游戏实拍（12 月 20 日）](docs/media/field-notes-2026-12-20.jpg)　·　[12 月 18 日更新图](docs/media/update-2026-12-18.jpg)　·　[三张相机原片](docs/screenshots/README.md#三次快门)

跟 AI 队友登上蜀山之巅，等灰喜鹊落在枝头。到横排头，把镜头抬向坝顶盘旋的黑鸢。最后搭船去姥山岛，拍下巢湖木桩上的鸬鹚。

**[运行最新源码](#在本机运行)**　[乘船去姥山岛](docs/laoshan.md)，骑车登上[大蜀山之巅](docs/fieldcraft.md#骑上蜀山之巅)，或带上两套器材，在长焦拍鸟和[微距拍虫](docs/guide.md#微距拍虫)之间一键切换。

**[离线下载 · 原名《寻羽》 · v0.1.0-beta.1](https://github.com/light-witness-lab/feather-trail/releases/tag/v0.1.0-beta.1)**　[Windows x64](https://github.com/light-witness-lab/feather-trail/releases/download/v0.1.0-beta.1/feather-trail_0.1.0-beta.1_windows_x64.exe) · [Mac（Apple 芯片）](https://github.com/light-witness-lab/feather-trail/releases/download/v0.1.0-beta.1/feather-trail_0.1.0-beta.1_macos_arm64.dmg) · [Mac（Intel）](https://github.com/light-witness-lab/feather-trail/releases/download/v0.1.0-beta.1/feather-trail_0.1.0-beta.1_macos_x64.dmg) · [Android 测试版 APK](https://github.com/light-witness-lab/feather-trail/releases/download/v0.1.0-beta.1/feather-trail_0.1.0-beta.1_android_universal.apk) · [Web 离线版 ZIP](https://github.com/light-witness-lab/feather-trail/releases/download/v0.1.0-beta.1/feather-trail_0.1.0-beta.1_web_offline.zip)

> 已发布的 v0.1.0-beta.1 离线包包含五张地图；当前版本已加入姥山岛、双机双镜、昆虫飞版和大蜀山 5.0（`?v=4` 可回看 4.0）。

[试玩 3DGS 步道](https://180.184.86.243:8443/?map=woods) · [渲染笔记](docs/technical.md#高斯林荫步道) · [48 张实拍](docs/screenshots/README.md) · [操作指南](docs/guide.md) · [扫码海报](docs/poster.jpg) · [English](README.en.md)

## 从鸟眼到复眼

| [![春樱花径的柑橘凤蝶，复眼已经合焦](docs/screenshots/macro-papilio.jpg)](docs/screenshots/macro-papilio.jpg) | [![牛角大圩的红蜻，四片翅膀在叶面上展开](docs/screenshots/macro-dragon.jpg)](docs/screenshots/macro-dragon.jpg) |
| --- | --- |
| 春樱花径 · 柑橘凤蝶 | 牛角大圩 · 红蜻 |

打开「器材」，给 A 机装上长焦，给 B 机选一支微距定焦。点「微距」或按 **Z** 换机，点一下蝴蝶的复眼。蝴蝶起飞时，滑动跟住它。等对焦框变绿，轻点拍一张，按住持续连拍。切回长焦，镜头会回到刚才的焦段和朝向。

在八个场景里，昆虫各有自己的落脚点。白天去花间找凤蝶，入夜再到大蜀山的树干上找独角仙。[查看双机双镜和微距实拍](docs/screenshots/README.md#双机双镜与微距拍虫)

## 从 3D 高斯泼溅到长焦景深

| 高斯中心点 · 调试视图 | 同机位 · 游戏实拍 |
| --- | --- |
| [![按深度着色的横枝和苔石高斯点云](docs/rendering/gaussian-centers.jpg)](docs/rendering/gaussian-centers.jpg) | [![同一机位下，翠鸟停在渲染后的横枝上](docs/rendering/woodland-render.jpg)](docs/rendering/woodland-render.jpg) |

沿着翠鸟脚下的横枝往右看。左图每个点标出一个三维高斯的中心，横枝一直延伸到画面边缘。右图中，树干挡住了横枝的末端。鸟、树干和远处的树林由游戏单独绘制。

**渲染林地**　步道上的树桩、倒木和苔石由[扫描模型采样](scripts/forest.cjs)生成。浏览器先加载 **16,785 个高斯点**，高清档再分两批补到 **320,174 个**。[WebGL 2 渲染器](web/gaussian.js)剔除视野外的点，将其余高斯投影成椭圆，按从远到近的顺序混合。按 **G** 或点「3DGS」可以切换画质。

下图中，大斑啄木鸟停在步道右侧的横枝上。游戏里，举镜对准鸟眼，点光圈值或按 **I** 切换光圈。收小光圈时，鸟眼依然清晰，背景的枝叶也逐渐显出轮廓。

| 林荫步道 · 3DGS 近景 | 大斑啄木鸟特写 |
| --- | --- |
| [![林荫步道上方的横枝上停着翠鸟和大斑啄木鸟](docs/screenshots/woodland-trail.jpg)](docs/screenshots/woodland-trail.jpg) | [![大斑啄木鸟的眼睛清晰，身后的枝叶虚化](docs/screenshots/great-spotted-woodpecker.jpg)](docs/screenshots/great-spotted-woodpecker.jpg) |

**模拟镜头**　高斯点、三维模型和鸟的羽毛共用一张深度图。[镜头着色器](web/world.js)结合每个像素的深度、对焦距离、焦距和光圈，算出画面各处的虚化程度。详见[渲染笔记](docs/technical.md#高斯林荫步道)和[技术演进](#技术演进)。

*除高斯中心点调试图外，本页和[画廊](docs/screenshots/README.md)中的场景均为游戏内实拍。*

## 同一只鸟，两支镜头

一只仙八色鸫停在 11.3 米外的倒木上。下面两张取景器截图使用同一台佳能 EOS R5 Mark II，机位和鸟的姿态完全相同。从 200 mm 变焦端换到 600 mm 定焦，画面的重心也从林地转向了鸟本身。

| RF 200–800 mm · 200 mm 端 | RF 600 mm F4 · 定焦 |
| --- | --- |
| [![200 mm 取景，倒木与周围林地完整入画](docs/screenshots/pitta-200mm.jpg)](docs/screenshots/pitta-200mm.jpg) | [![600 mm 取景，仙八色鸫的眼纹和蓝色翼斑清晰可见](docs/screenshots/pitta-600mm.jpg)](docs/screenshots/pitta-600mm.jpg) |
| **1/1250 秒 · F6.3 · ISO 800**<br>保留林地、倒木和栖枝，交代鸟与环境的关系。 | **1/1250 秒 · F4 · ISO 320**<br>视野收窄，枝叶逐渐虚化，眼纹和蓝色翼斑更醒目。 |

长焦系统模拟了 **17 款相机、72 款可换镜头，共 254 种搭配**。点击「器材」或按 **K**，选定机身后就能按型号或焦段搜索兼容镜头。变焦镜头可以直接调整取景范围，定焦镜头则需要摄影师自己走位。

| [![按卡口选择镜头并旋转器材模型](docs/screenshots/kit-tele.jpg)](docs/screenshots/kit-tele.jpg) | [![红点瞄具保留取景框外的视野](docs/screenshots/finder-red-dot.jpg)](docs/screenshots/finder-red-dot.jpg) |
| --- | --- |
| **挑选器材** · 拖动模型查看机身与镜头的组合，确认后点「装备两套器材」。 | **选择取景方式** · EVF 可切换对焦点，红点瞄具让你在追飞时也能看见画框外的动静。 |

<details>
<summary>查看 17 款模拟相机和各系统的镜头选择</summary>

| 系统 | 游戏内机身 | 每台可选镜头 |
| --- | --- | --- |
| 尼康 Z | Z9、Z8、Z70 | Z9 和 Z8 各 14 支，Z70 有 17 支 |
| 佳能 RF | EOS R5 Mark II、EOS R1、EOS R7、EOS R10、EOS R6 Mark II、EOS R8 | 17 支 |
| 索尼 E | α1 II、α1、α7 V、α9 III | 22 支 |
| OM SYSTEM | OM-1 Mark II | 16 支 |
| 一体长焦 | 索尼 RX10 V、尼康 COOLPIX P1000、P1100 | 各自的内置变焦镜头 |

14 款可换镜头机身共有 251 种兼容搭配，另有 3 款一体机。型号、取景效果和手持表现均为游戏模拟。详见[器材与操作指南](docs/guide.md#选择器材)。

</details>

## 从听见鸟鸣到按下快门

| [![对焦框落在仙八色鸫的眼睛上](docs/screenshots/finder-evf.jpg)](docs/screenshots/finder-evf.jpg) | [![飞行中的翠鸟与摇拍形成的金色拖影](docs/screenshots/kingfisher-flight.jpg)](docs/screenshots/kingfisher-flight.jpg) |
| --- | --- |
| **停栖** · 对焦点落在鸟眼上，收小光圈，观察身后的枝叶如何变得清晰。 | **飞版摇拍** · 跟住起飞的翠鸟，让鸟眼在画面中的位置尽量保持稳定。 |

- **听声辨位**　358 种鸟配有同种野外录音。选定在场的目标后，点「听声」或按 **H**，左侧箭头持续显示同一只鸟的方位和距离。野外鸟鸣随距离和朝向变化，切换或停止追踪会保留原声。点刚叫过的鸟名可切换追踪对象，再点「停止」或按 **H** 可收起。连续 20 秒没有寻鸟操作也会自动解除。
- **连拍与对焦**　换装后首次举镜，取景器左上角短暂显示模拟连拍速度和镜头对焦档位。自动拍摄每次合焦最多拍 3 张。手动按下即拍，按住快门按机身节奏持续连拍，松手即停。相机先识别鸟身，眼睛可见时再细化对焦。取景器的 15 格缓存表显示剩余空间，每保存一张就恢复一格。红灯亮起时，「写卡」旁的数字是还在保存的张数。缓存满后连拍会随设备的写入速度放慢，收镜后等写卡灯熄灭再关闭页面。
- **长焦景深**　举镜后点光圈数值或按 **I**。[镜头着色器](web/world.js)根据焦距、光圈、对焦距离和画面里每个像素的深度估算虚化程度。
- **飞行追焦**　鸟在[起飞、转弯和降落](web/flight.js)时会改变振翅、侧倾和展尾动作。鸟起飞时滑屏或转动支持陀螺仪的手机跟拍，合焦后按住快门持续连拍。追踪飞行中的燕和雨燕时，快门自动切到 **1/3200 秒**。其他飞鸟沿用 **1/80 秒** 慢门摇拍。取景器和相册使用同一组快门与自动 ISO 参数。[摇镜速度](web/pursuit.js)决定背景拖影，鸟眼在画面中的漂移影响跟焦得分。

**飞行对照**　[查看示例](docs/rendering/flight-preview.png) · 运行 `npm run build:flight`，在浏览器打开 `dist/flight-preview.html`。选一只鸟，把停栖原图与飞行中的头纹、喙和尾羽放在一起看。可以拖动视角、暂停，或用四分之一速度观察转弯时两翼的变化。飞行外形由每种鸟的停栖图生成，翼下花纹和背面细节是近似效果。

## 结伴观鸟与鸟种赛

你可以独自探索，也可以约朋友或带上 AI 摄影师，到大蜀山比一比谁能在限时内拍到更多鸟种。

### 真人联机 · 在地图上找到彼此

[![大蜀山盛夏，八名玩家在环山路上会合。蓝队第一人称视角](docs/screenshots/live-eight.png)](docs/screenshots/live-eight.png)

*早期版本的盛夏大蜀山。当前版本每队最多 3 人。*

点「进入游戏 → 组队游戏 → 真人房」，用账号昵称或临时取一个房内唯一的昵称，加入红队或蓝队。所有玩家共用大蜀山盛夏日间的一间房，每队最多 3 人。打开小地图能看见双方的位置，点击名单中的名字，视角就会转向那位摄影师。

| [![红蓝两队各有四人，房主选择三分钟鸟赛](docs/screenshots/live-roster.png)](docs/screenshots/live-roster.png) | [![大蜀山地图标出联机玩家的位置与朝向](docs/screenshots/live-map.png)](docs/screenshots/live-map.png) |
| --- | --- |
| **房间名单** · 看谁正在举镜，谁离你最近。 | **队伍地图** · 从环山路到蜀峰湾，分头找鸟，随时会合。 |

只要双方都有队员，房主就能发起 **1、3 或 10 分钟**的鸟种赛。假如蓝队三人都拍到了仙八色鸫，蓝队的记录只增加一种。红队也能独立记录这个鸟种。比赛结束时，记录的鸟种更多的一队获胜。平种数即平局。用双筒望远镜给队友报点，让队友去拍本队还缺的鸟。10 分钟赛还要分配体力和机身电量，出发前记得挑好装备。

[![蜀峰湾木栈道，七名队员面向镜头，湖面映着夕阳](docs/screenshots/live-lake.png)](docs/screenshots/live-lake.png)

*蜀峰湾 · 八名摄影师在栈道会合。[Go 房间服务](room/)通过 WebSocket 同步位置、朝向、举镜动作和比分。同场玩家能看到常驻鸟一起起飞，轮换访客由各端生成。*

### AI 摄影师 · 从单人练习到 3 对 3

在地图页点「进入游戏」。单人游戏默认有 1 名 AI 同行，也可以独自出发或带 2 名 AI。组队游戏默认 2 对 2，也可以选择 3 对 3，限时 3 分钟。平时，蓝队跟着你找鸟。开赛后，松风优先观察你的目标，其他队员各自寻找本队尚未记录的鸟种。

| [![AI 组队面板中可单独选择蓝红两队成员](docs/screenshots/ai-squad.jpg)](docs/screenshots/ai-squad.jpg) | [![三位 AI 队友在夕阳下的环山路集合](docs/screenshots/ai-teammates.jpg)](docs/screenshots/ai-teammates.jpg) |
| --- | --- |
| **自选阵容** · 选择 2 对 2 或 3 对 3，也可以只带队友。 | **集合队友** · 转身后召集蓝队，举镜可以拍下队友和载具。 |
| [![两队拍到的鸟种和首次记录者](docs/screenshots/bird-race-result.jpg)](docs/screenshots/bird-race-result.jpg) | [![八名摄影师在大蜀山环山路上排队合影](docs/screenshots/ai-portrait.jpg)](docs/screenshots/ai-portrait.jpg) |
| **赛后回顾** · 查看每个鸟种是谁先拍到的。 | **留张合影** · 换上极地服、羽绒服或绣眼玩偶装，和队友在山顶合影。 |

每位 AI 摄影师都要停稳、举镜，持续瞄准至少 **1.15 秒**。计分前，游戏还会检查它和鸟之间有没有遮挡。[选位](web/aiflock.js)和[计分](web/birdrace.js)都在本机完成，离线也能比赛。AI 的成绩只在当局有效，相册和图鉴只收录你自己的作品。

## 七处观鸟地，八个场景

| [![从大蜀山电视塔观景廊向东看合肥](docs/media/shushan-gallery-east.jpg)](docs/media/shushan-gallery-east.jpg) | [![从大蜀山电视塔观景廊向南看雪后的开福寺](docs/media/shushan-gallery-south.jpg)](docs/media/shushan-gallery-south.jpg) |
| --- | --- |
| **观景廊东侧** · 栏杆外是合肥的天际线。 | **观景廊南侧** · 冬天举起长焦，能在雪林里找到开福寺。 |

**大蜀山 · 入园与观鸟**　单人和 AI 模式默认从北门进山，也可选南门或西入口。展开小地图，轻点目的地，按住可用放大镜微调。知道地名也可以点「选站」搜索。选「自己走」跟着金色箭头前进，或点「自动骑行」让小电驴沿路骑行，途中可以随时下车。也可走近路边的黄色共享单车，点「骑单车」。到西扩公园可走过滨水林和桃花岛的栈桥。

**大蜀山 · 开福寺**　沿电视塔外侧的螺旋梯登上观景廊，就能找到上面两个机位。想把山和寺院一起拍进画面，可以去「开福寺观景台」。从「开福寺山门」还能步行进殿。

**地图总览**　[大蜀山与西扩公园 · 4.0 历史游戏地图](docs/media/shushan-overview.jpg)　·　[西扩公园与桃花岛 · 航拍](docs/media/shushan-wetland.jpg)　·　[大蜀山 5.0 说明与截图](docs/dashushan-5-preview.md)

上述总览是 4.0 的历史游戏地图；5.0 自 2026.12.25 起为默认入口，说明与截图见[大蜀山 5.0](docs/dashushan-5-preview.md)。西扩公园航拍和海报中标有「航拍」的画面用开发相机拍摄，为看清远处地形拉长了视距、减淡了远雾。

**地图尺度**　5.0 全山按统一的 0.75× 目标地图精确对位：44 站、254 条路网与 29 个水体不再对片区做额外移位。4.0 旧版可加 `?v=4` 回看；旧版的西脊七站与西岭步道为游戏原创。详见[大蜀山地图尺度说明](docs/dashushan-map.md)。

单人和 AI 模式下，大蜀山 5.0 有 44 个站点，可穿过半边街到北门，或在西南麓的合肥野生动物园游览百鸟园、松鼠猴园和长颈鹿园，北门至主峰的地面高差约 175 米。环山路全长约 3.06 公里，可沿支路抄近道。小地图每条等高线相差 20 米。4.0 的 44 站、8.06 公里主盘山路与 226 米高差可加 `?v=4` 回看。

大蜀山可切换四季和昼夜。单人图鉴中有 29 种常驻鸟和 391 种轮换来访的鸟。不同地点会遇到相同鸟种，图鉴按物种去重。在「我的图鉴 → 新增」查看第 361 至 420 种，进地图点「拍摄目标 → 今日鸟情」可直接守候推荐鸟种。下表中的季节、栖点与出没规律均为游戏设定。

| [![横排头 · 新选图封面：溢流坝、放水闸与红鸢](docs/media/update-2026-12-24-11-hengpaitou.jpg)](docs/media/update-2026-12-24-11-hengpaitou.jpg) | [![牛角大圩 · 新选图封面：风车花海](docs/media/update-2026-12-24-12-niujiao.jpg)](docs/media/update-2026-12-24-12-niujiao.jpg) |
| --- | --- |
| 横排头 · 新选图封面（溢流坝与红鸢） | 牛角大圩 · 新选图封面（风车花海） |
| [![金秋湖畔 · 新选图封面：秋日长椅与金色银杏](docs/media/update-2026-12-24-13-autumn.jpg)](docs/media/update-2026-12-24-13-autumn.jpg) | [![姥山岛 · 新选图封面：中庙码头与游船](docs/media/update-2026-12-24-09-laoshan.jpg)](docs/media/update-2026-12-24-09-laoshan.jpg) |
| 金秋湖畔 · 新选图封面（秋日长椅） | 姥山岛 · 新选图封面（中庙码头与游船） |

[更多实拍与相机原片](docs/screenshots/README.md)

| 观鸟地 | 寻鸟线索 |
| --- | --- |
| [大蜀山 · 日间](https://180.184.86.243:8443/?map=shushan) · 132 种 | 春夏在环山路的倒木旁找仙八色鸫。登顶向东跟拍猛禽，向西沿林道找树冠里的来访鸟。 |
| [大蜀山 · 夜观](https://180.184.86.243:8443/?map=night) · 33 种 | 听林间的领角鸮低鸣，在月下栈道等夜鹭。 |
| [巢湖姥山岛](docs/laoshan.md) · 124 种 | 从中庙老街走到芦湾，乘船穿过鸬鹚停落的水域。登岛后穿过渔村上文峰塔，沿环山步道找鸟。岛岸、山体与村道按 OSM 和 Terrarium 数据重构，两岸共 16 处鸟点。 |
| [横排头](https://180.184.86.243:8443/?map=hengpaitou) · 99 种 | 从北侧桥头穿过牌坊，左侧是总干渠，右侧是淠河。从渠坡到楼前找觅食的鹊鸲。绕过树林走到白色闸楼，右转上坝跟拍黑鸢和鹗，或去听瀑滩等白鹭落上砾石洲。 |
| [牛角大圩](https://180.184.86.243:8443/?map=niujiao) · 144 种 | 穿过丙子河拱桥，西看风车花海，东逛果园。沿横城湖向南翻过派河大堤，从观鸟廊拍白鹭涉水。 |
| [金秋湖畔](https://180.184.86.243:8443/?map=autumn) · 96 种 | 从西湾栈桥沿湖走到望湖亭，再穿过银杏长廊、红枫岗和芦苇湾，绕镜秋湖一圈。 |
| [林荫步道](https://180.184.86.243:8443/?map=woods) · 71 种 | 循着敲击声，寻找大斑啄木鸟。 |
| [春樱花径](https://180.184.86.243:8443/?map=orchard) · 71 种 | 在花枝间追踪红嘴蓝鹊的长尾和暗绿绣眼鸟的白眼圈。 |

**大蜀山 2.0**　可行走范围约 6.0 万平方米，是原来的 5 倍。环山路约 293 米，南湖另有一条约 180 米的环湖步道，可以绕湖走一圈。新增「南湖栈桥」「西峰云台」「北岭松风」三个站点：南湖里有鱼群、睡莲和荷叶，普通翠鸟会从木桩俯冲叼鱼，白鹭在浅水啄鱼；西峰和北岭各有观景木台、长椅和常驻鸟。原来的蜀峰湾、湖城远景和西脊林道保留。

**大蜀山 3.0**　主峰向西、北、南再扩 5 倍，可行走范围约 30 万平方米（初版的约 25 倍），主峰加高到 56 米，山顶改成有起伏的峰脊和约 240 平方米的椭圆观景台。新增「蜀峰亭」「大蜀山电视塔」「西岭远眺」三个站点：蜀峰亭是半山腰的四角歇脚亭，大蜀山电视塔有 112 级螺旋梯可上环形观景廊，塔顶天线也能落鸟，西岭远眺在延伸后的山脊尽头。山顶平台添了环栏、路灯、长椅和五个树池；远景城市改成多层天际线，蜀峰湾对岸也补上能看出远近的街区。

**大蜀山 4.0**　山体重新塑形：东坡的陡壁改成 40 多米宽的缓坡，南北山脊展宽到约 84 米，并加出西南、西北两处山肩；南湖岸坡重新整坡并加密网格，岸边的锯齿和竖向拉丝不再出现。新增半山云径环线，以及北麓杉谷—西岭茶亭—西谷驿站—南麓花坡—南湖的外环步道；西脊延到林海尽头。蜀峰亭搬到半山腰，与西峰云台分开；新增半山云径、北麓杉谷、南麓花坡、西岭茶亭、杉岭古道、林海尽头、西谷驿站 7 个站点，每站有常驻鸟与休息设施；南麓花坡添了野花地，杉岭古道有石坊，林海尽头有观景台。

**大蜀山 5.0**　全山按统一的 0.75× 目标地图重新对位：44 站、254 条路网、29 个水体；主峰 213 米，环山路 3.06 公里。入口按实拍重做：北门是雪霁山庄旁的四柱三门灰石牌坊「蜀山森林公园」，配雪霁山庄、半边街铺面、入园须知与石铺前场；南门是望江西路旁高石挡墙夹窄道、木岗亭与登山石阶（跨道招牌「大蜀山国家森林公园 · 南门」），西入口是「大蜀山西出入口」蓝牌、圆岗亭与黄色道闸。北门另有大入口大道、掉头环道和加宽的林荫入口。西扩祥云广场扩成带游客服务木屋的石铺广场，月季园改多色月季花丛，桃花岛补粉桃花林，苇荡渔音添密芦苇、香蒲穗和观鸟木台。开福寺五进院落与山顶电视塔回迁到 5.0 站点，石牌坊、岗亭入口、六处登山路标与全山 44 站站牌补齐。合肥野生动物园按 64 点边界围栏，新增 365 米诺亚方舟观景桥，百鸟园扩容至 30×26 米；西扩公园按 44 站坐标重落。5.0 现在为默认入口，`?v=4` 回看 4.0。电视塔与发射台大厅整平到 211 m 坪台，撤掉 4.0 WestPark 旧湖叠层（29 个水体按公开水体边界核对），三处入口叠层铺装拉开高差、消除地面闪纹；祥云广场 25 号站从西扩步道林地纠偏到枫林路入口的实地广场（两片荷塘旁），电视塔恢复 18 m 高差的螺旋梯与塔顶环形瞭望台；山顶蜀山之巅新增观景小广场、小卖铺与许愿架；诺亚方舟桥两头补平台与解说，桥下添黑熊、狼、白虎和水池；动物园入口添泰国风孔雀园，长颈鹿与松鼠猴加科普牌，环山路路肩添野花、长凳与灯柱，西扩小湖岸线添睡莲、香蒲、岸石和桃花岛亲水木台。

**其他地图 2.0**　牛角大圩扩至约 6.6 万平方米、金秋湖畔约 5.6 万平方米，各是原来的 5 倍；横排头可步行区域约 25 万平方米，姥山岛约 6.6 万平方米（16 处鸟点）。四图都新增了可以绕行的湖与环湖步道/栈桥、观景亭和真实地标：牛角大圩的横城湖、四季花海、葡萄长廊；金秋湖畔的镜秋湖、红枫岗、银杏林道；横排头的丰源湖、千米长堤、淠史杭工程展览馆；姥山岛的昭忠祠、红石矶、望姥亭、圣妃庙、南塘遗址。湖里有鱼群、睡莲，翠鸟和白鹭会俯冲或低头叼鱼。参考的实景照片与资料见 [SOURCES.md](SOURCES.md)。

**横排头**　从北侧桥头穿过牌坊，沿堤顶走到林荫路的转弯处，溢流坝才在右手边展开。从芦苇浅湾向西南望，沙洲边缘偶尔有白鹡鸰觅食。去淠河西滩可走北侧 S330 桥。走到听瀑滩附近，打开小地图，点「选站」里的「小坝放水」，留意水流下方有没有白鹭在等鱼。穿过白色闸楼，沿渠向南走到清渠桥，能望见林间的七层清源楼。新增分流堤凉亭，地图共 19 个站点，可选四季。地形和距离按游戏步行节奏缩放。

| [![大蜀山与西扩公园 · 4.0 历史游戏地图](docs/media/shushan-overview.jpg)](docs/media/shushan-overview.jpg) | [![西扩公园与桃花岛 · 航拍](docs/media/shushan-wetland.jpg)](docs/media/shushan-wetland.jpg) |
| --- | --- |
| 大蜀山与西扩公园 · 4.0 历史游戏地图 | 西扩公园与桃花岛 · 航拍 |

## 网页版录像和照片

点「录像」开始，点计时按钮停止并下载。每段最长 60 秒，视频仅在本机临时保留。鸟类、风景和微距照片均可双指放大、拖动查看和下载原图。[查看保存方法](docs/guide.md#网页版录像和照片下载)

## 登录与存档

游客可以直接拍照。服务器启用账号功能后，点「登录 → 注册账号」，可以点骰子生成登录名、昵称和密码。注册后单独保存恢复码。可选的私人账号卡含明文密码，请勿转发或放进共享相册。登录后可改昵称、同步图鉴进度和最高分，在个人资料里合并本机游客档。所有已同步的图鉴种数自动上榜，默认匿名，可选择显示打码昵称。真人鸟赛仍须自愿公开。榜单不展示登录名、账号编号或照片。

微信首发使用本地档并保留最近 36 张照片，清除小游戏数据或换机后不能自动恢复。微信与网页各自保存本地档。**原片保存在拍摄设备。** 换设备、更换离线文件或清理网站数据前，先在「我的图鉴 → 备份与恢复」导出鸟类完整备份，再到「微距相册 → 备份」单独导出昆虫记录。新版可导入《寻羽》导出的鸟类备份。[查看存档说明](docs/guide.md#我的图鉴和存档)

## 技术演进

当前版本以 Three.js 和 WebGL 渲染场景，Go 服务管理六人房。以下方向仍在评估中。

| 方向 | 下一步要验证的问题 |
| --- | --- |
| 移动端渲染 | 在同一条步道上反复行走、举镜和连拍，分开测量点云排序、显存占用与首张照片的延迟。 |
| Rust / WebAssembly | 如果测量表明高斯点筛选与排序占用大量 CPU 时间，先移植这两个计算步骤。把数据传输也计入耗时，再与现有 JavaScript 实现比较。 |
| 微信小游戏 | 先用一张地图验证触控行走、举镜拍照、相册和图鉴存档，再评估其余地图与联机功能的适配成本。 |
| 多人观鸟 | 测试弱网和断线重连时常驻鸟的起飞与落点能否保持一致，再评估轮换来访鸟的同步。 |

## 离线游玩

**v0.1.0-beta.1** 以《寻羽》发布，包含五张地图、野外录音和 AI 鸟赛。当前源码还支持姥山岛、山顶载具、微距拍虫与飞版连拍。离线存档保存在本机，登录同步和真人组队需联网。

- **Windows 和 Mac**　用 WASD 行走。按 Q 举镜或收镜，也可以按住右键或 F 临时举镜。举镜后移动鼠标、滑动触控板或按方向键跟拍，按住 Shift 微调。滚轮或双指上下滑变焦，双指横滑平移。轻按左键或空格拍一张，按住连拍。
- **Android**　横握手机，左手推摇杆走动，右手滑动取景。轻点「举镜」，等对焦框变绿再点快门。当前 APK 使用临时测试签名。
- **Web 离线版**　解压 ZIP 后，用支持 WebGL 的浏览器打开 `index.html` 即可游玩，无需启动服务器。

[测试版下载与签名说明](https://github.com/light-witness-lab/feather-trail/releases/tag/v0.1.0-beta.1) · [SHA-256](https://github.com/light-witness-lab/feather-trail/releases/download/v0.1.0-beta.1/SHA256SUMS.txt) · [安装与存档说明](packaging/README.md) · [构建记录](https://github.com/light-witness-lab/feather-trail/actions/workflows/release.yml)

## 在本机运行

**单人和 AI 组队**只需要 Node.js。游戏资源已包含在 `web/` 中，克隆仓库后即可启动。

```sh
git clone https://github.com/light-witness-lab/feather-trail.git
cd feather-trail
npm start
```

打开 [本机游戏首页](http://127.0.0.1:8765/)。手机从加载页开始横屏，轻点加载页或选图页即可在支持的浏览器中请求全屏，左手推摇杆，右手滑屏。电脑上单击场景或按 V 环视，按 Esc 释放鼠标。用 WASD 行走，按 Q 切换举镜，按住左键或空格连拍。按 B 查看图鉴，按 P 打开相册。

**真人房**需要 Go 1.22 或更新版本。在仓库根目录执行 `npm run room`，然后用两个浏览器窗口访问 [本机联机入口](http://127.0.0.1:18769/)，用不同的昵称加入。此命令同时提供游戏页面和房间服务。详见[组队、测试与部署说明](preview/README.md)。

**启用账号**需安装 C 编译器并开启 CGO。用 `npm run room:accounts` 启动，打开[本机试玩](http://127.0.0.1:60778/)。SQLite 文件放在 `work/players.sqlite3`，记录账号、图鉴摘要、偏好和联机成绩，原片留在浏览器。详见[试玩方式、计分与存档](docs/fieldcraft.md)。

**Web 离线版**可用 `npm run offline` 生成单文件 `旷野之翼.html`，直接打开即可游玩。已安装 Python 3 时，运行 `npm run package:web` 可在 `dist/` 中生成含游戏和许可说明的 ZIP。

## 开发与测试

游戏客户端用 Three.js 和 WebGL 渲染，真人房通过 Go 和 WebSocket 同步玩家动作与赛况。

推荐 Node.js 22.13 或更新版本。`npm test` 运行本机静态服务、来访鸟、鸟赛和持机测试。要重新生成资源清单和运行触控回归测试，可执行以下命令。

```sh
npm ci
npx playwright install chromium
npm run build
npm run test:flight
npm run test:browser
npm run test:touch
npm run test:macro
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

本项目原创代码采用 [MIT + NO CLAUDE License（MITNC-1.0）](LICENSE)：在 MIT 式宽松授权之上，明确把 Anthropic, PBC 及其关联方、代理、Claude 系列爬虫/模型/服务和相关训练、评估行为排除在授权之外（同时保留文本与数据挖掘权）。它是 source-available 许可，不是 OSI 认证的开源许可。第三方库、素材、录音和截图的许可单独说明，详见 [SOURCES.md](SOURCES.md) 与[逐条录音清单](art/recordings.json)。其中 99 段录音含非商业性使用条款。请在分发或复用前查阅对应条目。
