# 云存档本地联调

## 回环模拟

安装 Go 1.22、支持 CGO 的 C 编译器和 Python 3.6 或更高版本。从仓库根目录运行。

```sh
python3 deploy/cloud-save-sim.py --health-only
python3 deploy/cloud-save-sim.py
```

第一条命令构建并启动 room 和 relay，检查 `/healthz` 返回 200、微信 relay 拒绝 Web 相册路径以及日志里的状态记录，然后退出。第二条命令打印两条动态分配的 `127.0.0.1` URL 和私有文件路径，持续运行直至退出。两个进程仅使用临时 SQLite、启动时生成的密钥和两组合成身份。程序退出时删除测试目录。加 `--web-dir /path/to/candidate/web` 可加载指定的网页构建。通过 Web URL 及 `fixtures.json` 中的同组账号登录。该文件包含一次性测试账号的登录口令、恢复码和 Cookie，仅在本机读取。

把脚本打印的 relay URL 赋给 `relay_url`。微信模拟入口要求 `X-WX-APPID: fixture-local` 和 `X-Cloud-Fixture: a` 或 `b`。

```sh
curl --fail "$relay_url/healthz"
curl --fail -H 'X-WX-APPID: fixture-local' -H 'X-Cloud-Fixture: a' "$relay_url/api/cloud/v1/status"
```

状态接口需要含 A handler 的集成提交。在集成提交上运行完整 HTTP 场景。

```sh
python3 deploy/cloud-save-sim.py --verify
python3 deploy/cloud-save-sim.py --verify-client
node --test minigame/test/cloud.test.cjs
(cd room && go test -race -count=1 ./...)
(cd minigame/cloudrun && go test -race -count=1 ./...)
```

完整场景通过真实 room handler、回环 relay 和 SQLite 执行绑定、旧档导入、跨设备读写、相册墓碑、响应丢失后重试、版本冲突和重启恢复。模拟响应丢失时，客户端收到状态头后放弃响应体，再通过另一会话重试同一请求。两个样本来自 0.2.11 存档结构，包含合成鸟片、微距、肖像元数据。relay 日志记录路由名、HTTP 状态或固定错误代码，场景检查合成身份、口令、短码、会话和 relay 密钥未进入日志。

`--verify` 当前输出 22 条不同的 PASS 记录，包含健康检查、日志脱敏和重启恢复。以命令退出码判断是否通过。

`--verify-client` 使用独立临时库自动运行 `tests/cloud-save-local.cjs`，无需手工传递端口和账号。需要 Node.js 22 或更高版本，且本地 Git 对象库中已有冻结提交 `2e012d4adb03684c60e0fa5c33aea5dc22724ed7`。脚本会逐一比对当前 `web/cloudsave.js` 和 `minigame/src/cloud.js` 与该提交中各自的源码，遇到版本差异即停止。此场景重复一次健康检查，再单独报告三组客户端结果，覆盖账号绑定与旧会话撤销、导入丢包重试与跨端读取、版本冲突重试与删除同步。小游戏单元测试另行报告。

两个场景各自启动回环服务，退出时清理测试账号和 SQLite 文件。模拟进程仅在本地启用测试用云存档，发布环境保持默认关闭。

## 隔离入口约定

隔离 Web server 的 Nginx 使用 [精确 location 示例](cloud-save-isolated.locations.conf.example)，同时保留通用 Web API 配置。对 Web Cookie 入口精确开放 `/api/cloud/v1/link/preview`、`/api/cloud/v1/link/confirm`、`/api/cloud/v1/web/album`。配置拒绝其余 `/api/cloud/v1/` 路径。

安装 Docker 后运行 `sh deploy/cloud-save-nginx-check.sh`，在容器内用合成上游验证 Nginx 配置、精确路径匹配和内部头剥离。

微信 relay 的 HTTP 转发默认关闭。仅在已建立可信身份注入的私有入口启用 `CLOUD_SAVE_ENABLED=true`，并给 relay 和 room 配置相同的 `CLOUD_RELAY_SECRET`。relay 的 `CLOUD_ROOM_URL` 指向隔离 room 的私有代理源地址。room 仍用回环监听，`-db` 指向网页根目录之外的私有文件。

采用 `gateway` 模式时，`CLOUD_GATEWAY_OPENID_HEADER` 必须选用网关清理客户输入后注入的身份头，`WX_APPID` 必须匹配网关所确认的应用。relay 通过内部 `X-Cloud-Wechat-OpenID` 和 `X-Cloud-Relay-Secret` 头转发。真实微信网关提供的身份头和隔离部署需要单独验收。联调脚本仅使用回环模拟入口。

## SQLite 迁移前备份与恢复

关闭云存档时，room 会让新建库和原有 v1 网页库保留 v1 格式。护林协议只需要新增 `park_driver` 表。启用云存档后才迁移到 v2，已迁移的库在关闭云存档后仍保持 v2。正式切换前需用副本核验现有统计服务和回滚程序能读目标版本，特别是旧版 SQLite 能否读取云存档所用的部分索引。只有进程状态正常不能证明登录可用，需同时核对 `/api/me` 返回值和 `/live/status`。

使用 SQLite CLI 的在线备份接口生成独立快照。为两个输出各使用一个新的路径。示例命令中的文件路径应替换为隔离实例的实际路径。

```sh
sh deploy/cloud-save-db.sh backup /private/cloud/accounts.sqlite /private/backups/accounts-v1.sqlite
sh deploy/cloud-save-db.sh restore /private/backups/accounts-v1.sqlite /private/cloud/restored.sqlite
```

备份包含源 WAL 中已提交的写入。脚本验证完整性和外键后才发布副本，目标文件权限为 0600。恢复使用新路径，避免与旧库的 WAL/SHM 混用。恢复切换前停止隔离实例，再以新的 `-db` 路径启动。需要用旧二进制回滚时，使用迁移前的 v0/v1 快照并以旧版本启动。继续保留 v2 文件可追溯迁移后写入。只需关闭云档时，可继续使用支持 v2 的 room 并关闭云档开关。
