# 联网网页版发布

在仓库根目录运行 `npm run test:online`，已有系统 Chrome 时可以用 `CHROME_CHANNEL=chrome npm run test:online`。它会先执行 `npm run build:online`，再用隔离浏览器模拟掉线、坏响应和版本变化。

静态站点的发布目录是 **dist/online/**。构建时会同时生成 **dist/online-version.conf** 和 **dist/online-routes.conf**。每次发布都要从同一次构建取得 index.html、version.json、web-update.js、其他 JS、CSS 和素材。将站点文件放在发布目录的 web/ 下，两个 .conf 放在 web/ 同级，完整校验后原子切换站点链接。保留前一目录，回滚时整个目录一起切换。直接部署 web/ 会遗漏联网检测。

构建标识由网页文件和更新逻辑的内容摘要生成，和微信包的语义版本号相互独立。版本检测通过同源外部脚本启动，兼容生产环境禁止内联脚本的内容安全策略。HTML 为脚本和样式添加构建标识。入口和 version.json 应禁用强缓存，资源仍使用游戏原有的内容标识。部署后从旧链接读取 HTML，检查它的构建标识与同目录 version.json 一致。

页面启动、切回前台、网络恢复时检查版本，前台每 60 秒复查。发现变更时提示 5 秒，等待本机相册写入队列（最多 4 秒），再次确认版本后刷新。刷新保留 URL 里的地图、其他参数和锚点。网络错误或响应无效时继续游玩。已尝试同一版后仍收到旧 HTML 时显示缓存提示，避免无限重载。已经完全加载且没有检测代码的旧标签页，首次需重新打开或刷新。

打包下载版和微信小游戏使用各自的构建入口，不会运行网页的轮询器。

## 服务器入口

游戏专用 Nginx 的 http 块引入 online-version.conf，替换原有的 Cache-Control 规则。各 server 块设置 absolute_redirect off，在通用静态文件正则前引入 online-routes.conf，替换原有的 /ai 入口跳转。两个 include 均要跟随当前发布目录，保留原有的安全响应头、账号、联机与旧素材路由。

在装有 Nginx 的主机上执行 `python3 tests/online-nginx.py`，使用独立 Unix 套接字验证旧书签、缺少版本号、旧引导脚本和接口路由。切换发布目录后检查 Nginx 配置并平滑重载。确认根路径及旧版链接返回 302，跟随跳转可得到 200，响应头 X-Game-Build 与 version.json 一致。回滚时恢复整套目录、配置并重载。首次接入前的备份不含这两个 include，回滚到该版本时也要恢复原始 Nginx 配置。

服务器使用页面及引导脚本请求的 v 判断版本，其他请求可用同源 Referer 提供线索。X-Game-Client 标明 current、stale、unversioned 或 unknown。图片版本号只用于素材缓存。检测结果不参与认证，也不拦截存档或中断进行中的联机。旧 HTML 再次请求 files.js、game.js 或 web-update.js 时，服务器发送同源换页脚本，无需旧页面自带检测器。对于没有再发起导航或脚本请求的旧页面，单靠服务端无法改变其本地执行状态。
