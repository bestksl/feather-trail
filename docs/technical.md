# 旷野之翼 · 技术说明

[返回项目首页](../README.md)　·　[飞行与对焦](#飞行与对焦)　·　[巢湖姥山岛](laoshan.md)　·　[真人房部署](../preview/README.md)　·　[素材与录音](../SOURCES.md)

## 手机取景性能

- 行走、举镜和微距都跟随浏览器的每次动画回调。按 32 个帧间隔的下四分位估计浏览器刷新率，另按实际绘制次数统计 FPS。切到后台时暂停并清除采样。
- 高清沿用原始像素比和纹理。持续掉帧时，预览边长可降至原来的 90% 或 80%。流畅档限制预览为 96 万像素，可再降至 85% 或 70%。连续稳定后每次恢复一档，避免频繁切换。后台、举镜过渡和快门期间不计入负载。
- 稳定举镜时跳过电子取景器不透明底座下的景深采样，给光圈和摇拍拖影留出边缘。红点、热成像、举镜过渡、录像及照片保留完整画幅。长焦原片保留完整的 16 次景深采样。连拍复用原尺寸渲染目标，编码完成前保留该次曝光的图像，后台编码失败时可从同一帧恢复。
- 静态场景用空间索引排除对焦射线碰不到的物体，保留近远裁切和三角面相交判断。地形和植被按视锥裁剪，草叶分块的包围范围包含风吹弯折的距离。小地图在手机上最多每秒刷新 20 次，关键操作立即刷新。
- 启动本地预览后，用 `XY_CPU=4 node tests/isolated.cjs tests/mobile-perf.cjs http://127.0.0.1:60778/` 比较同一设备的帧间隔、主线程提交耗时和绘制规模。默认高清，设 `XY_QUALITY=low` 测流畅。用 `node tests/isolated.cjs tests/adaptive.cjs http://127.0.0.1:60778/` 模拟掉帧并拍照。模拟结果无法反映手机 GPU、发热和长时间续航。

### 核对 120 Hz 帧耗与拍摄画质

运行 `python3 tests/loopback.py tests/field-budget.cjs`，按地图记录转向、举机、对焦、连拍、摇拍和步行时的实际绘制次数和帧间隔。120 帧对应每帧约 8.33 毫秒。测试固定高清预览和光影，禁止在计时中改变预览倍率。游戏本身仍按玩家设置运行。

对照旧版时，把旧版网页放在独立目录，设置 `XY_REFERENCE_WEB`。两版交替运行，使用独立的访客相册、同样的随机种子和机位。鸟类持续活动，锁定时长可能不同。建议在同一设备上串行运行，多测几轮。

```sh
mkdir -p work/previous
git archive 8a21e91 web | tar -xf - -C work/previous
XY_REFERENCE_WEB=work/previous/web XY_TEST_TIMEOUT=720 XY_MS=3000 XY_TOUCH=0 \
  XY_SITES=shushan,beiyanhu,laoshan,hengpaitou,night,niujiao,autumn,orchard,woods \
  python3 tests/loopback.py tests/field-budget.cjs
```

设 `XY_TOUCH=1` 可复测触屏布局。每行 JSON 记录一张地图。`fps` 统计实绘帧率，`p95` 和 `over25` 分别是帧间隔的第 95 百分位数和超过 25 毫秒的次数。`cpu95` 记录从场景更新到提交绘制的主线程耗时，单位为毫秒。脚本另查照片扣电与入库数量、预览尺寸、帧缓冲分配和渲染状态恢复。用 `python3 tests/loopback.py tests/mobile-print.cjs` 核对原片尺寸、边缘像素、缩略图和编码异常恢复。用 `python3 tests/loopback.py tests/mobile-gpu.cjs` 核对可见取景画面。

## 高斯林荫步道

选「林荫步道」进入高斯场景。沿用原在线版的相册和图鉴存储。WebGL 2 不可用或林道数据加载失败时会回到溪谷。

- 桌面和触屏首次启动均默认高清，加载 320,174 点。玩家手动改为流畅后，加载 159,755 点，使用 2K 全景。首屏只需 16,785 点，三层数据依序为 grove.gs、grove2.gs、grove3.gs，合计 5,122,784 字节。首屏完成后才请求更精细的点云与纹理。流畅档止于第二层，高清档加载到第三层。树桩、倒木和岩石采样自扫描网格，树干、蕨类和鸟独立绘制。远处使用森林全景，侧移的视差主要来自近景。素材信息见 [来源记录](../SOURCES.md)。
- web/gaussian.js 在 WebGL 2 下按视锥裁剪及深度排序。web/woodland.js 处理植被、地面与遮挡。scripts/forest.cjs、scripts/green.cjs 和 scripts/floor.cjs 是离线素材转换脚本。发布使用 web/ 下已经生成的数据，无需上传源模型或安装渲染依赖。
- 加载页显示首屏文件的估算进度。WebP、点云使用浏览器实际读到的字节数，脚本加载完成前采用预估压缩体积，完成后按浏览器资源计时修正。命中缓存也计入就绪大小。首屏优先加载所选机身和首组鸟的图像。可以开始操作后再补齐其余鸟种、精细纹理和访客。画质按钮上的百分比表示当前目标档位已取得的高斯数据比例。
- 修改 JS、WebP 或点云后执行 `node scripts/entry.mjs`，更新 files.js 版本号和字节清单。scripts/preview.cjs 负责生成预览贴图，scripts/splash.cjs 将低清底图嵌入首页，scripts/light.cjs 使用原素材目录生成轻量相机图和旧版展翅图。这三项仅在重新处理贴图时使用。
- 通过 `python3 tests/loopback.py tests/webverify.cjs` 验证本地网页入口和横屏触控。测试使用独立浏览器会话，照片只写到临时上下文。node tests/gsdepth.cjs 旷野之翼.html 复测遮挡与合焦，node tests/gswalk.cjs 旷野之翼.html 测步道往返，node tests/gsinput.cjs 旷野之翼.html 测桌面与触控拍摄。

## 图鉴资源构建与验证

- 使用已有素材时，在项目根目录依次运行 `node scripts/catalog.cjs`、`node scripts/entry.mjs` 和 `node scripts/offline.mjs`，更新图鉴、加载清单和单文件离线版。仅修改网页时可省略图鉴生成步骤。安装 sharp 后，`scripts/focus.cjs` 为 360 种鸟各生成一份 96 × 96 的透明度遮罩，写入加载清单。构建环境缺少 sharp 时，浏览器会自行读取鸟图。器材清单变更时先用 Node 和 sharp 运行 `node scripts/equipment.cjs`。
- 需要重建贴图时，运行 `node scripts/specimens330.cjs` 处理首批 300 种来访鸟，`node scripts/hefeisprites.cjs` 处理新增 30 种。两者可加 `--check` 只读校验。若重建了旧版 `specimens30.cjs`，最后再运行 `node scripts/hero-birds.cjs` 更新仙八色鸫和银喉长尾山雀。
- 已收录的声音片段随源码提供。用 `python3 tests/loopback.py tests/calls.cjs` 检查录音的物种关联、解码、试听、缓存和静音处理。原始长录音未打包，重新裁剪需另备带本地路径的来源清单、macOS 的 afconvert 与 NumPy，参数见 `scripts/soundclips.py`。
- 运行 `node tests/encounters.cjs` 检查基础概率、未拍权重和守候上限。运行 `python3 tests/loopback.py tests/arrivals.cjs` 检查 330 种来访鸟实景落点、眼部遮罩与飞行。
- 运行 `python3 tests/loopback.py tests/guide.cjs` 验证主界面、翻页、实拍、导出与新设备恢复。用 `node tests/backup.cjs` 和 `node tests/backup-offline.cjs 旷野之翼.html` 验证存档兼容、合并、失败回滚与离线恢复。
- 运行 `python3 tests/loopback.py tests/bird-notes.cjs` 检查过场科普轮换、加载重试、刷新去重和入场收起。用 `node tests/isolated.cjs tests/bird-notes.cjs` 检查离线版。

## 独立的测试浏览器

运行 `npm ci` 和 `npx playwright install chromium` 安装测试依赖。若需单独存放浏览器，可在安装和运行测试前设置 `export PLAYWRIGHT_BROWSERS_PATH="$PWD/work/browsers"`。用 `node tests/isolated.cjs tests/phone.cjs` 或 `python3 tests/loopback.py tests/pov.cjs` 运行。每次测试使用临时配置，测试结束后由 Playwright 关闭。需要验证 AAC 播放时，可在支持 `CHROME_CHANNEL` 的测试中指定 `CHROME_CHANNEL=chrome`，使用本机安装的 Chrome。

## 飞行与对焦

停栖时，鸟的透明贴图朝向镜头，脚爪对齐栖点。起飞后，[flight.js](../web/flight.js) 利用同一鸟种的轮廓和眼位构建三维鸟体，从图中收拢的翅膀上取样，绘制展开的双翼。猛禽、隼类、燕类和涉禽的翼形、尾形与动作各有差异。侧面图无法提供完整的背腹和翼下花纹，这些部位采用近似表现。

[wildlife.js](../web/wildlife.js) 根据飞行轨迹的切线计算鸟的朝向，转弯时侧倾，落地前减速抬头。举镜和合焦不会触发起飞，转动镜头也不会改变航线。[山顶猛禽](../web/soaring.js)沿各自的轨道盘旋，交替振翅和滑翔。自动对焦使用投影后的眼位，鸟迎面飞来时焦点会在两侧眼位之间平滑过渡。

运行 `npm run test:flight` 检查飞行方向、落地减速、房间时钟、猛禽盘旋和 360 种鸟的几何与眼位。需要 sharp，无需浏览器。

## 摇拍与景深回归

- 运行 `python3 tests/loopback.py tests/first-lift.cjs` 对比首次和第二次触屏举镜，并复测全屏、旋转或浏览器栏伸缩改变视口后的首次举镜，检查举镜中是否创建了 WebGL 程序、帧缓冲或临时读取鸟图像素。帧间隔取自本地浏览器，不能代表手机真机帧率。
- 运行 `python3 tests/loopback.py tests/pov.cjs` 复测第一人称手持位置、目镜与红点安装、举镜、中途收镜与失焦复位。运行 `node tests/handheld.cjs` 可单独验证所有搭配的镜筒直线度、原图比例、握持方向、惯性和回稳，无需浏览器。手持外观按机身和镜筒外形分为 28 组，部分器材共用图像。器材菜单里的型号、光圈和焦段比手持图里的细小铭文更准确。

- 在本机运行 `python3 tests/loopback.py tests/manual-pan.cjs` 验证不操作时视角保持、失焦和重新跟拍。用 `python3 tests/loopback.py tests/prints.cjs` 从相册下载 JPEG 并检查像素尺寸，样张默认写入 `work/`。
- 在项目目录运行 `node tests/gyro.cjs`、`node tests/takeoff.cjs`、`node tests/perches.cjs` 检查方向增量、飞行路径与落脚表面。
- 在有 Chrome 和 Playwright 的本机运行 `python3 tests/loopback.py tests/gyro-input.cjs`，模拟方向事件和权限状态。再运行 `python3 tests/loopback.py tests/pursuit.cjs` 验证电脑和触屏的追焦连拍、相册及日夜场景。这些模拟测试不覆盖真机惯性传感器噪声和实际授权弹窗。

## 开发与素材

- `web/atlas.js` 管理选图、封面、季节和时段。`web/shushan.js` 管理地形、植被、气候和生境。`web/ridge.js` 创建地标与栖点。`web/fieldmap.js` 复用实际山坡、栈道和水岸函数绘制地图。
- `web/waypoint.js` 管理目的地、方向提示和步行寻路。步行沿用 `World.walk` 的碰撞检测。大蜀山骑行使用 `web/parkroute.js` 的道路网络。
- `node scripts/shushan.cjs` 转换封面和林地贴图。用 `node scripts/specimens30.cjs` 处理 18 至 29 号鸟的停栖图，并核对 `art/rest30-frames.json` 和 `web/world.js` 的坐标。
- `npm run test:navigation` 验证点图标记、转向、步行与骑行接管、返回入口和手机旋转布局。
- `node tests/shushan.cjs` 验证菜单、选站导航、日夜长焦拍摄和相册。用 `python3 tests/loopback.py tests/seasons.cjs` 检查四季昼夜组合、换季提示和取消切换。

- 大蜀山的真人房按服务器时钟插值播放队友动作。每秒最多发送约 10 次常规姿态，接收端预留 145 毫秒缓冲。仅队友显示使用这段延迟，本机视角和快门继续即时响应。AI 和真人均按实际位移更新步幅，人物随画面逐帧更新，静止姿态复用已有几何数据。可用 `node tests/live-motion.cjs`、`node tests/ai-motion.cjs` 和 `node tests/peer-cadence.cjs` 分别复测网络抖动、跟随和渲染更新频率。
- 姥山岛的地形和栖点由 `web/laoshan.js` 定义，`web/chaohuboat.js` 构建游船，`web/ferry.js` 控制航行、靠岸和两岸共 36 处鸟点的步行导览。见[乘船拍鸟与测试命令](laoshan.md)。
- `web/lake.js` 负责公园、湖面、光照和落叶，`web/laketrees.js` 和 `web/lakebench.js` 提供树木及长椅的几何、遮挡和栖点。用 `node scripts/autumn.cjs` 转换贴图。发布前依次运行 `node scripts/entry.mjs` 和 `node scripts/offline.mjs`。
- `node tests/lake.cjs` 测试本地版。通过 `python3 tests/loopback.py tests/lake.cjs` 测试网页直达、菜单进入、椅背对焦、拍摄、相册、湖畔进度和返回林道。

- `web/index.html` 和 `web/style.css` 定义横版界面，web/touch.css 统一两套取景器的触控位置，`web/finder.js` 与 `web/finder.css` 绘制取景信息和红点瞄具。
- `web/three.js` 内置 Three.js 0.160.1，文件开头保留 MIT 许可。`web/trail.js` 统一定义地面、桥梁、水道和栖点。`web/habitat.js` 生成树木、草地、阳光、雾和水面。`web/canopy.js` 实现高斯树冠。
- `web/wildlife.js` 管理随机栖点、飞行、游动、鸣叫与访客的到达和离开。`web/world.js` 管理场景、相机、粒子、对焦轮廓和画面渲染。`web/game.js` 管理对焦、拍摄、评分、目标和图鉴。
- `web/album.js` 使用 IndexedDB 保存进度，存储受限时使用 localStorage 或内存。`web/sound.js` 使用 Web Audio 播放实录并处理氛围和提示音。`web/icons.js` 提供界面图标。
- `web/rig.js` 与 `web/equipment.js` 管理机身和兼容镜头，`web/kit.js` 与 `web/showcase.js` 提供器材选择和三维预览。

- 原稿和内置 imagegen 提示词见 `art/`。用 `node scripts/specimens.cjs` 和 `node scripts/field-cameras.cjs` 处理鸟图与器材图，需安装 sharp。重新裁切后请核对 `art/rest-frames.json` 与 `web/world.js` 中的落脚点和眼位，再生成加载清单和离线版。旧版飞行图集仅作为历史素材保留。
- `node tests/fieldkit.cjs` 检查器材组合和照片信息。`node tests/game.cjs` 走完桌面和触屏的原 30 种拍摄流程。`node tests/field-wildlife.cjs --audio` 检查鸟类动作和声音播放。用 `python3 tests/loopback.py tests/field-load.cjs` 可在仅限本机访问的临时站点验证单图失败重试、场景切换和 120 个眼部对焦点。
- 线上与离线版均无需连接第三方资源。需要 WebGL，WebGL2 设备支持按深度虚化。启动开发预览可在项目目录执行 `python3 -m http.server 5173 --bind 127.0.0.1 --directory web`，然后访问 [本机预览](http://127.0.0.1:5173/)。浏览器会限制 file 协议下跨文件的画布导出，因此请用本机预览或根目录单文件版拍照。
- 执行 `node scripts/offline.mjs` 重新生成单文件离线版。浏览器测试需要 Playwright 和 Chrome。运行 `node tests/phone.cjs` 与 `node tests/phone.cjs --portrait` 检查手机横屏和竖屏锁定状态。旧的几何场景测试应通过原版溪谷入口复测。
