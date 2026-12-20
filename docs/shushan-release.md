# 旷野之翼网页联调记录

本次网页候选基于 2e012d4。早期的 [山路走查](shushan-walk.md) 记载的是 9249872 及其前序版本，梯级、视角和西线通行情况以下文为准。测试用 Chromium 隔离环境模拟触控。

## 大蜀山

- 从环山路往北或南走，沿登山步道石板和里程牌到山顶。北线约 470 米，南线约 432 米，两线都上升 55.4 米。最陡的连续十米坡度分别为 13.17% 和 14.46%。单人和 AI 使用完整山路。真人房沿用现有服务的 64 米坐标边界，使用较短的路线，西侧塔梯和远端路线仍超出边界。
- 经山顶路口向西到电视塔东侧。沿外楼梯上六段、共 102 级，经过五处休息平台，从上层入口走向内圈。沿观景台走到东侧栏边，山下湖岸和城市位于前下方。东侧观景点仍可拍山顶合影。
- 山脚至塔顶的北线摇杆实走往返约 1,041 米，另用地形剖面、三角面射线、玩家碰撞和逆向走查覆盖双线及西侧支路。渲染器保留近景树木的裁剪距离。山顶观察用远景层单独绘制湖岸与楼群。
- 修改地形后重新对齐火山瀑、南坡花谷、横排头的昆虫点。横排头桥和坝的灯具改用实际通行面的标高。

## 会话与测试

联网打包时在样式前预加载同源 /api/me。session.js 发起的请求只由 account.js 接收一次。状态查询失败可在原页面重试或选择独立的本地档。写操作不自动重试。登录后从新身份重新读取图鉴和照片。启用真实账号需要绑定临时数据库的本地 room 服务，不可用正式服做写入回归。

| 目的 | 执行方式 |
| --- | --- |
| 地形与树脚 | `node tests/shushan-profile.cjs` 和 `node tests/shushan-west.cjs` |
| 拍摄及落点 | `node tests/bird-habitat.cjs`、`node tests/wading-rocks.cjs` 和 `node tests/insect-sites.cjs` |
| 实际登山 | `node tests/isolated.cjs tests/shushan-input.cjs http://127.0.0.1:60778/ work/check touch solo` |
| 鸟声署名 | `node tests/isolated.cjs tests/voice-credits.cjs http://127.0.0.1:60778/ work/credits.json` |
| 登录与图鉴 | 用上述本机地址运行 account-reconnect、guide-login、guide-return 和 account-cloud 测试 |
| 版本切换 | `npm run test:online`，按 [联网发布](../deploy/online.md) 处理当前版本与旧版本缓存 |

## 发布边界

本次服务器静态包只取 dist/online 和同次构建生成的两个配置片段。固定原静态目录、等待旧进程退出后再切换版本目录，回滚时同样处理。云存档联调代码仅在本地使用临时账号和 SQLite 验证，线上云存档维持关闭。微信开发包使用模拟网关，发布前仍需核对实际环境和真机表现。
