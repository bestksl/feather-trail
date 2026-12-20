# 云存档 HTTP 接口契约（P1-1B-1，冻结稿 v2）

- 2026-12-20 · 后端A 起草；开发与后端B 12-20 均确认（含 v2 复核与 B 最终 helper 清单），**已冻结**（早于 12-21 18:00 节点）。后续字段变更需递增契约版本。
- 基线：`codex/fieldcraft` @ `55cd3f6a5b9122711178216ad981748b2d9b9548`（0.2.11）；服务端 `room/`。
- 依据：工作项 20 e157（云档最小规格）、e211（Plan B 首切片）、22 附件 backend-handoff.md、开发 12-20 答复、后端B 冻结的 v2 表与存储函数边界。

## 1. 总则

- 路由组：`/api/cloud/v1/*`，独立 ServeMux 组（room 现有账号路由旁）；不改旧 `/api/*` 与 `/live`。
- 鉴权：
  - 微信端接口：`Authorization: Bearer <token>`（64 位小写 hex，独立云会话，不使用 Cookie）。
  - Web 确认接口（`/link/preview`、`/link/confirm`）：沿用 Web Cookie 会话 + `apiOrigin`/Origin 同源检查 + `accountFor`；云 token 不能代替 Cookie。
- 公共响应头（全部含错误）：`Content-Type: application/json; charset=utf-8`、`Cache-Control: private, no-store`、`X-Content-Type-Options: nosniff`；不输出 `Access-Control-Allow-Origin`。
- JSON 约定：沿用 room `{"enabled":bool,"error":"中文短句"}`，云接口额外带 `code`（稳定机器码，便于客户端分支与测试；不影响旧 `/api/*` 仅 `enabled/error` 的格式）；成功可省略 `code`。`/api/me` 无会话时仍是 `{"enabled":true,"user":null,"birds":[]}`，云接口不改变旧接口行为。
- 请求体校验（沿用 room）：`POST` 需 `Content-Type: application/json`（否则 415）；`http.MaxBytesReader` 48 KiB（超出 413）；`DisallowUnknownFields()`；只允许单个 JSON 文档；字段范围/正则校验；失败 400。
- 校验、限流、Origin、`code2session` 等外呼全部在 SQLite 事务之前完成；事务内只做 SQLite 读写（room 单连接 `MaxOpenConns(1)`）。外呼超时 4s、限制响应大小，不打印 code/secret/openid 全文。
- 版本字段：
  - `schemaVersion`：云存档 JSON 协议版本，**常量 1**（与 DB `PRAGMA user_version=2` 无关）。所有 `POST` 请求体必带且 `==1`，否则 400 `schema_version_mismatch`。
  - `revision`：账号级单调修订号，SQLite `cloud_revisions.revision` 初始 0；每个成功提交且非幂等重放的 save/import 写事务 +1（即使合并后 changed=0，回执已落）；Web 现有 `/api/journal`、`/api/preferences`、`/api/reset`、`/api/undo` 成功写事务 +1。幂等重放、link/session/challenge/身份写入不递增；`generation_stale`/`revision_stale`/校验失败不落回执不递增。
  - `generation`：沿用 `accounts.generation`（注册=1，仅 `resetJournal` +1，`undoJournal` 不回退）。所有 `POST save`（含迁移）必带 `generation` 且等于当前值，否则 409 `generation_stale`，不落数据/回执、不增 revision；客户端收到后先 `GET save` 重拉再重放。

## 2. Endpoint 一览

| 方法 | 路径 | 鉴权/入口 | 用途 |
| --- | --- | --- | --- |
| POST | `/api/cloud/v1/session` | 微信端（cloudrun 可信入口） | 校验微信身份（网关注入 openid 或 `wx.login` code→code2session），按 `(provider='wechat', open_id)` 稳定映射账号；无则建微信账号；签发云会话 |
| GET | `/api/cloud/v1/status` | 微信端（可无 token） | 功能开关/协议版本/绑定账号摘要/revision/generation |
| POST | `/api/cloud/v1/link/start` | 云会话（微信端） | 发起绑定既有 Web UID：生成一次性短码/挑战 |
| GET | `/api/cloud/v1/link/state` | 云会话（微信端） | 只读查询挑战状态，供微信端等待页轮询 |
| POST | `/api/cloud/v1/link/preview` | Web Cookie + 同源（公网） | Web 确认页展示：被绑微信身份摘要 + 目标 Web 账号 + 是否可绑 |
| POST | `/api/cloud/v1/link/confirm` | Web Cookie + 同源（公网） | Web 端确认绑定码（三态第二态） |
| POST | `/api/cloud/v1/link/final` | 云会话（微信端） | 微信端完成绑定，换取目标 UID 的新云会话 |
| GET | `/api/cloud/v1/save` | 云会话（微信端） | 读取当前账号快照（图鉴摘要/偏好/相册元数据） |
| POST | `/api/cloud/v1/save` | 云会话（微信端） | 提交同账号增量或旧档迁移（幂等 opId / sourceId+migrationId） |
| POST | `/api/cloud/v1/logout` | 云会话（微信端） | 只撤销当前云会话，不影响其他设备会话与 Web Cookie |

- 路径统一用斜杠：`/api/cloud/v1/session`、`/status`、`/link/start`、`/link/state`、`/link/final`、`/save`、`/logout`、`/link/preview`、`/link/confirm`（连字符写法作废）。
- 入口隔离（cloudrun/Nginx）：微信端 7 个路径（`session`/`status`/`link/start`/`link/state`/`link/final`/`save`/`logout`）只经由微信私有入口 cloudrun 转发到 room（cloudrun 校验 `X-WX-APPID == WX_APPID`、剥离客户端 Cookie/身份头，转发云会话 Authorization 与可信 openid；room 侧以部署环境变量 `CLOUD_RELAY_SECRET` 校验来自 cloudrun 的转发，公网 Nginx 屏蔽这些路径）。`/link/preview`、`/link/confirm` 是公网 Web 同源接口，走现有 `/api/` 转发与同源/Cookie 校验。relay 到 room 使用 `X-Cloud-Relay-Secret` 和 `X-Cloud-Wechat-OpenID`。本地模拟注入合成身份，部署通过环境变量配置密钥。
- 功能开关：room 配置项 `CLOUD_SAVE_ENABLED`（环境变量，默认关闭）。关闭或无账号库时：`GET status` 返回 200 `{"enabled":false,"error":"云存档暂未开放。"}`（同 `/api/me` 无库风格）；其余云接口返回 503 `{"enabled":false,"error":"云存档暂未开放。","code":"cloud_disabled"}`。

## 3. 身份与会话

- 身份模式（部署环境变量选择，客户端不可指定）：
  - `gateway`：cloudrun 从可信微信网关取得调用方 openid，剥离客户端伪造头后通过 `X-Cloud-Wechat-OpenID` 转发；room 仅在 relay secret 校验通过时采信。
  - `code2session`：`/session` 用客户端 `wx.login` 临时 code 调 `https://api.weixin.qq.com/sns/jscode2session`（`WX_APPID`/`WX_SECRET` 只放部署环境变量），校验 `errcode`/openid；外呼在事务外。
- 客户端无需知道当前身份模式，可总是传 `code`（`wx.login`）：`gateway` 模式**忽略** `code` 字段（不校验、不报错、不调外网），只采信可信网关 openid；`code2session` 模式要求 `code` 有效。`gateway` 模式缺可信 openid → 403 `forbidden`/401 `unauthenticated`。
- 账号映射：`account_identities(provider='wechat', open_id, uid)`，1 openid ↔ 1 uid，1 uid 同 provider 至多 1 个微信身份。
- 云会话：随机 32 字节 hex token，只在签发响应返回一次；DB 只存 sha256（`wechat_sessions.token_hash`）；`Authorization: Bearer <token>`；默认有效期 7 天（部署可配 `CLOUD_SESSION_TTL`，默认 168h；测试可注入短 TTL/过期）；多设备可并存多个会话；`logout` 只撤销当前 token；重启后会话/撤销状态保留。每次签发的云会话都绑定账号（`wechat_sessions.uid INTEGER NOT NULL`、`WechatSession.UID int64`；不做未绑定会话/unbound helper）。
- 未绑定说明：`/session` 对未绑定 openid 立即创建微信账号（`login=wx_<随机hex>`、默认昵称"微信玩家"、稳定 `album_key`）并签发会话，未绑定也可先读写云档；之后可 `link/*` 绑定既有 Web UID（见 §4 冲突规则）。

## 4. `POST /api/cloud/v1/session`

请求：
```json
{"schemaVersion":1,"code":"<wx.login 临时 code>"}
```
（`gateway` 模式下可省略 `code`，以可信网关 openid 为准；`code2session` 模式必填。）

成功 200（新/老 openid 同结构；新 openid 自动建微信账号）：
```json
{
  "enabled": true,
  "schemaVersion": 1,
  "session": {"token": "<64hex>", "expiresAt": 1797955500},
  "user": {"id": 12, "name": "微信玩家", "albumKey": "<32hex>"},
  "preferences": {"skin": "", "body": "", "optic": "", "sight": ""},
  "revision": 0,
  "generation": 1
}
```
- 同一 openid 重复调用返回同一 `user.id`/`albumKey`（稳定映射），可签发新会话；不自动撤销旧会话。
- 错误：无效/复用/过期 code → 401 `wx_code_invalid`；微信上游超时/异常 → 503 `unavailable`；`X-WX-APPID` 不符或非可信入口 → 403 `forbidden`；限流 429。
- 响应不返回 login/密码哈希/恢复码/openid 全文；`albumKey` 为 32 位小写 hex。

## 5. `GET /api/cloud/v1/status`

- 不带 Authorization：200 `{"enabled":true,"schemaVersion":1,"authenticated":false}`。
- 带有效云会话：200 增加
```json
{"authenticated":true,"user":{"id":12,"name":"微信玩家","albumKey":"<32hex>"},"revision":0,"generation":1}
```
- 带无效/过期/撤销 token → 401。

## 6. 绑定既有 Web UID（三态：start → preview/confirm → final）

流程：微信端（已持云会话）`link/start` 显示一次性短码 → Web 已登录（Cookie+同源）端 `link/preview` 展示被绑微信身份摘要与目标 Web 账号，用户确认后 `link/confirm` → 微信端 `link/final` 完成绑定并换取目标 UID 的云会话。过期/复用/错绑均拒绝；**任何错误或冲突都不修改身份绑定，不丢失或覆盖任一端的账号与档案**。

### 6.1 `POST /api/cloud/v1/link/start`（云会话）
请求：`{"schemaVersion":1}`
- 若当前云账号已有云档数据（`accountHasCloudData` 统一口径：`journal` 有行 或 `album_meta` 有行 或 `cloud_revisions.revision>0` 或偏好任一非空），直接 409 `wechat_account_has_data`，不生成挑战；**v1 不提供两账号合并接口**（显式迁移只支持“本地旧档 → 当前会话账号”），客户端提示不可绑定并保留两账号。
- 生成一次性短码：8 位无歧义大写字母数字（字母表 `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`，加密随机拒绝采样，展示 `XXXX-XXXX`；`NormalizeLinkCode` 去空白/连字符并转大写后按 `sha256(CLOUD_LINK_PEPPER + ':' + code)` 存 `code_hash`，不存明文；pepper 来自部署环境变量/测试注入，不进代码库）；挑战 TTL 300 秒；同一 openid 新 start 同事务使旧未用挑战置 `cancelled`。
- 响应 200：
```json
{"enabled":true,"schemaVersion":1,"challengeId":"<32hex>","code":"K7Q2-M9XA","expiresAt":1797955500,"expiresIn":300}
```
- 限流：`cloud-link-start:<uid>` 10/min、`<ip>` 20/min。错误 409 `wechat_account_has_data`、429、503。

### 6.2 `POST /api/cloud/v1/link/preview`（Web Cookie + 同源）
请求：`{"schemaVersion":1,"code":"K7Q2-M9XA"}`（去空白/连字符、转大写后按 8 位字母表校验）
- 不改变挑战状态；按短码哈希 `GetLinkChallengeByCodeHash` 取最近一条并分类：无 → 404 `challenge_not_found`；`now>=expires_at` → 410 `challenge_expired`；state=web_confirmed/consumed/cancelled → 409 `challenge_used`；state=started 且未过期 → 200。`canLink` 用 `WechatIdentityByUID(target uid)` + `AccountHasCloudData(openid 当前 uid)` 判定。
- 响应 200：
```json
{
  "enabled": true,
  "schemaVersion": 1,
  "state": "started",
  "expiresAt": 1797955500,
  "wechat": {"provider": "wechat", "openidHint": "wx_****a1b2"},
  "target": {"id": 1, "name": "青鸟"},
  "canLink": true
}
```
- `wechat.openidHint` 只显示掩码（openid 末 4 位），不返回完整 openid；`target` 为当前 Web Cookie 会话账号（id/name 即可）。`canLink=false` 时带 `reason`（如 `wechat_account_has_data`、`uid_already_bound`、`already_linked`），供确认页禁用按钮；最终以 confirm/final 校验为准。
- 错误：未知短码 404 `challenge_not_found`；过期 410 `challenge_expired`；已确认/已用 409 `challenge_used`；未登录/会话无效 401；Origin/同源失败 403；限流 429。

### 6.3 `POST /api/cloud/v1/link/confirm`（Web Cookie + 同源）
请求：`{"schemaVersion":1,"code":"K7Q2-M9XA"}`
- 校验挑战 `started` 且未过期；目标为当前 Web 账号 uid；若该 Web 账号已绑定其他微信 openid → 409 `uid_already_bound`（保留两账号与档案）；若当前微信 openid 已绑定该 uid → 409 `already_linked`；否者置 `web_confirmed` + `web_confirmed_at` + uid。
- 同一挑战同 uid 重复 confirm 幂等返回 200（不再改状态）；被其他 Web 账号抢先确认 → 409 `challenge_taken`。
- 响应 200：
```json
{"enabled":true,"schemaVersion":1,"state":"web_confirmed","expiresAt":1797955500,
 "wechat":{"provider":"wechat","openidHint":"wx_****a1b2"},"target":{"id":1,"name":"青鸟"}}
```
- 错误：404 `challenge_not_found`、410 `challenge_expired`、409 `challenge_used`/`challenge_taken`/`uid_already_bound`/`already_linked`、401/403（同源/Cookie 同 Web 接口）。

### 6.4 `POST /api/cloud/v1/link/final`（云会话）
请求：`{"schemaVersion":1,"challengeId":"<32hex>"}`
- 校验：云会话有效；挑战存在且 `open_id` == 当前会话 openid（否则 403 `challenge_mismatch`；未知 404）；`state=web_confirmed`（`started` → 409 `not_confirmed`；已用/取消 → 409 `challenge_used`；过期 → 410 `challenge_expired`）；目标 uid 为挑战确认的 Web UID。
- 事务内冲突判定（任一冲突整体回滚，绑定不变、两账号两档案原样）：
  1. 目标 Web UID 已绑其他微信 openid → 409 `uid_already_bound`。
  2. 当前 openid 已绑其他 uid_w：若 uid_w == 目标 uid → 幂等成功（消费挑战，签发新会话）；若 `accountHasCloudData(uid_w)` 为真（与 start/preview 完全同口径，含 start 之后新写入的数据）→ 409 `wechat_account_has_data`（两账号两档案原样保留，不合并）；若 uid_w 为空微信账号（无数据）→ 允许把身份迁移到目标 uid（`account_identities.uid` 更新；空账号行保留不删）。
  3. 当前 openid 未绑定 → 写入 `(wechat, openid, target uid)`。
  4. 挑战原子置 `consumed`；签发目标 uid 新云会话；撤销发起 final 的当前会话 token（旧 token 立即 401；若发生空账号 rebind，存储层已将空账号 uid_w 的全部云会话置撤销）；不 bump revision/generation。
- 成功 200：
```json
{"enabled":true,"schemaVersion":1,"state":"linked",
 "user":{"id":1,"name":"青鸟","albumKey":"<32hex>"},
 "session":{"token":"<new 64hex>","expiresAt":1797955500},
 "revision":0,"generation":1}
```
- 说明：final 成功但响应丢失时，客户端本地旧 token 已撤销；重调 final 因挑战已消费返回 409；客户端直接重新调用 `/session`（openid 已映射到目标 uid）即可拿新会话继续。
- 错误：401（会话过期/撤销）、403 `challenge_mismatch`、404、409、410、429、503。

### 6.5 `GET /api/cloud/v1/link/state?challengeId=<32hex>`（云会话，只读轮询）
- 微信端 start 后等待页轮询此接口获知 Web 是否已确认（替代反复 final）。
- 校验云会话有效；挑战存在（否则 404 `not_found`）且 `open_id` == 当前会话 openid（否则 403 `challenge_mismatch`）；只读不改状态，不 bump revision。
- 200 响应：
```json
{"enabled":true,"schemaVersion":1,"state":"started","expiresAt":1797955500}
```
  `state` 取值：`started` / `web_confirmed` / `consumed` / `cancelled` / `expired`（DB 中 started/web_confirmed 但 `expires_at<=now` 时返回 `expired`；过期不报 410，便于客户端轮询判断）。`web_confirmed` 后客户端调用 `link/final`；`consumed` 后若仍持旧 token 可重新 `/session`。
- 限流：`cloud-link-state:<uid>` 120/min。错误：401、403、404、429、503。

## 7. `GET /api/cloud/v1/save`（云会话）

- 读取当前会话账号的完整快照（`user` 为当前会话 uid；按 uid 隔离，绝不返回他人数据）。
- 响应 200：
```json
{
  "enabled": true,
  "schemaVersion": 1,
  "revision": 4,
  "generation": 1,
  "user": {"id": 1, "name": "青鸟", "albumKey": "<32hex>"},
  "preferences": {"skin": "night", "body": "nikon", "optic": "640", "sight": "evf"},
  "journal": [{"bird": 18, "score": 92, "site": 2}],
  "album": {
    "guide": {"b18": 2, "i2": 1},
    "lakeRecords": [19],
    "islandRecords": [],
    "mountainRecords": [18, 19],
    "deletedPhotos": [],
    "photos": [
      {"id":"1734656000000-123456","key":"b18","name":"普通翠鸟","site":4,
       "body":"Z-8","lens":"Z_180-600","mm":600,"score":92,"sharp":40,"compose":28,"size":24,
       "fstop":6.3,"iso":800,"speed":"1/1250","sight":"evf","gyro":true,"flying":false,
       "guest":false,"time":1734656000000}
    ]
  }
}
```
- 客户端始终拉全量快照（不提供 `?section` 分节；不提供 `since` 增量推送，可用会话/status 返回的 `revision` 判断是否需要拉取）；快照上限由 §8 数据上限保证（journal ≤360 条、photos ≤36 条、guide ≤378 键、records 各 ≤360 个、单条照片 ≤1 KiB），全量响应约 35–40 KiB、按 48 KiB 预留余量；服务端不截断数据，也不对响应体套用 48 KiB 请求上限。
- `album` 含 `deletedPhotos`（删除墓碑 id 数组，≤64；未使用删除时返回 `[]`）。
- 错误：401（无/无效/过期/撤销会话）、429、503。

## 8. `POST /api/cloud/v1/save`（云会话；增量写入与旧档迁移共用）

请求体（至少一个数据 section；`opId`、`schemaVersion`、`generation` 必填）：
```json
{
  "schemaVersion": 1,
  "generation": 1,
  "opId": "wx-install-a-20261222-0001",
  "baseRevision": 4,
  "journal": [{"bird": 18, "score": 92, "site": 1}],
  "preferences": {"skin": "night"},
  "album": {
    "guide": {"b18": 2, "i2": 1},
    "lakeRecords": [18],
    "islandRecords": [],
    "mountainRecords": [18],
    "photos": [{"id":"1734656000000-123456","key":"b18","name":"普通翠鸟","site":4,"body":"Z-8","lens":"Z_180-600","mm":600,"score":92,"sharp":40,"compose":28,"size":24,"fstop":6.3,"iso":800,"speed":"1/1250","sight":"evf","gyro":true,"flying":false,"guest":false,"time":1734656000000}]
  },
  "sourceId": "wx:install-a:feather-trail-wx-1",
  "migrationId": "wx-legacy-install-a-20261222-0001"
}
```
- 通用字段：
  - `opId`：必填，`^[A-Za-z0-9._:-]{8,64}$`；同 uid 下幂等键。
  - `baseRevision`：普通增量写入（无 `sourceId`/`migrationId`）可选；填写时 `!= 当前 revision` → 409 `revision_stale`（响应带当前 `revision`/`generation`，不写数据、不落回执、不增 revision）；`== current` 或省略才合并。客户端收到 409 `revision_stale` 后先 `GET save`、合并本地待同步数据再用新 revision 重放（409 未落回执，可复用该 opId 或新开；已成功写入的 opId 不可改内容）。迁移导入（带 `sourceId`+`migrationId`）忽略 `baseRevision` 过期检查（合并语义保守单调，靠迁移回执幂等）。
  - `sourceId`/`migrationId`：可选但必须成对出现；迁移导入用。`sourceId` 标识旧档来源（`^[A-Za-z0-9._:-]{1,128}$`），`migrationId` 标识本次迁移请求（`^[A-Za-z0-9._:-]{8,64}$`）。
- 事务内处理顺序：1) 参数/大小校验 → 2) `opId`/迁移回执查询：摘要不一致 → 409 `op_conflict`/`import_conflict`；摘要一致 → 仍校验请求 `generation` 是否等于当前 `accounts.generation`：不等 → 409 `generation_stale`（旧轮次不重放、不写数据、不 bump）；相等 → 返回 `duplicate:true`（`revision`/`generation` 填**当前值**，不写数据、不 bump、不重写回执）→ 3) `generation` 校验（≠ 当前 `accounts.generation` → 409 `generation_stale`）→ 4) 普通 save 的 `baseRevision` 校验（≠ 当前 → 409 `revision_stale`）→ 5) 合并写入 journal/preferences/album → 6) `BumpCloudRevision` 一次 → 7) 读最新快照组装 `result_json` 与 `result_revision`/`result_generation` 并写 `cloud_ops`/`cloud_imports` 回执 → commit；任一步失败整体回滚。
- 数据校验与合并规则（请求校验在事务前完成，合并写入在单个 SQLite 事务内完成；任一步失败整体回滚，不写数据、不落回执、不增 revision）：
  - `journal`：≤360 条；每条 `bird` 0..359、`score` 0..100、`site` 0..7；合并语义同现有 `journalConflict`：`score=max(旧,新)`、`site=旧|新`（位：1 lake、2 mountain、4 island）；可交换幂等。Web `/api/me`、`/api/journal` 与云接口读写同一 `journal` 表，跨端立即可见；Web 现有写入同事务 bump revision。
  - `preferences`：一个 POST 可同时带两组（或只带其中一组），但每个出现的组必须完整；只给半组、未知键或非法值 400：
    - 皮肤组：`skin` ∈ 白名单 `pine/dune/lake/ember/mist/night/polar/puffer/plush`；
    - 相机组：`body`、`optic`、`sight` 三键齐全（`body`/`optic` 匹配 `^[A-Za-z0-9_-]{1,48}$`，`sight ∈ {evf,dot}`）；校验同 room `updatePreferences`，失败文案沿用“请单独选择有效的皮肤或完整的器材组合。”/400。
    - 普通 save：所给组按**分组级 LWW**（按服务器接受顺序）整组覆盖；两组互不覆盖；响应回传服务器当前完整偏好（未设置组为空串）+ revision；客户端不用空串覆盖本地。迁移导入（带 `sourceId`+`migrationId`）：每组若目标账号该组已设置（skin 非空；或 body/optic/sight 任一非空）则保留目标值，否则采用导入的完整组；绝不混组。客户端映射（已核对 0.2.11 代码）：minigame `settings.body`/`settings.lens`/`settings.sight`/`settings.skin` 本来就是与 web 共用的器材/皮肤 **ID**（如 `nikon`/`640`/`evf`/`pine`，满足 `equipmentID`/白名单），只需字段名映射 `settings.lens`→`optic`；**不要**发送 `settings.macroBody`/`prime`，也不要把照片 meta 的 `body/lens` 显示名（如 `Z9`、`NIKKOR Z ...`，含空格/斜杠）发到 preferences；缺项或不合法则不上传该组；其它本机设置不上传。
  - `album.guide`：对象，总键数 ≤378；键按解析校验：`b` 后整数 0..359、`i` 后整数 0..17，禁止前导零（"0" 除外），杜绝 `b01` 与 `b1` 重复；值为整数 0..100000；合并取**每键最大值（max）**，绝对计数幂等、重放不翻倍。
  - `album.lakeRecords` / `islandRecords` / `mountainRecords`：各 ≤360 个去重整数，鸟 0..359；合并取**并集**并去重；同时把每个记录鸟按位镜像进 `journal.site`（lake=1、mountain=2、island=4，`score` 不抬高，已有分数保留），使 Web 端 `overlay` 可见。
  - `album.photos`：数组 ≤36 条（本次请求提交最多 36 条，id 去重、请求内同 id 后到为准）；每条仅元数据，**除 `id` 外全部可选**（鸟片/微距片/肖像的 meta 字段不同，缺省字段不补、不输出）：`id`（`^[A-Za-z0-9._~-]{1,64}$`，必填）、`key`（`^[bi]\d{1,3}$` 或 `""`，鸟 `b0..b359`、虫 `i0..i17`）、`name`（≤40 字符）、`site`（0..7）、`body`（≤48）、`lens`（≤48）、`mm`（1..3000）、`score`（0..100）、`sharp`（0..45）、`compose`（0..30）、`size`（0..25）、`fstop`（0.5..64）、`iso`（1..204800）、`speed`（≤16）、`sight`（`evf|dot`）、`gyro`（bool）、`flying`（bool）、`guest`（bool）、`note`（≤80 字符）、`pan`（bool）、`habitat`（bool）、`flight`（bool，与 `flying` 是两个字段）、`time`（整数毫秒时间戳，可选，缺省按 0 参与排序）；字符串按 rune 数限长。**显式给出**的数值字段按范围校验（handler 用指针 DTO 区分缺省与显式 0：显式 mm/fstop/iso=0 或越界 → 400；缺省字段不补值）。未知字段（含 `data`/`thumb`/`src`/`image`/`base64`/任何路径字段）一律 400 拒绝；**禁止上传原片/缩略图/二进制**，原片只留本机。合并：先处理删除墓碑，再按 `id` upsert（墓碑中的 id 跳过不复活；同 id 重发幂等，内容不一致以后到请求为准）；合并后按 `time` 降序（同 time 按 `id` 降序）保留最新 **36** 条。
  - `album.deletedPhotos`：删除墓碑 id 数组（≤36 个/请求，id 去重）。服务端把墓碑持久化在 album 元数据 `deletedPhotos`（上限 64，超出淘汰最旧、新墓碑追加到尾部），并从 `photos` 中删除对应 id；**墓碑中的 id 不允许被后续 upsert 复活**；`GET save` 的 album 始终返回 `deletedPhotos` 数组（无则 `[]`）；无 album 行时默认 `{"guide":{},"lakeRecords":[],"islandRecords":[],"mountainRecords":[],"photos":[],"deletedPhotos":[]}`，空 album 不建行、不算 has-data。`applied.album` 计数口径：`guide`=值变大的键数、`records`=新增 site 位的鸟数（三列表去重）、`photos`=本次实际 upsert 的去重 id 数（墓碑跳过不计）、`deletedPhotos`=本次新增墓碑的 id 数（重复删除不计）；`applied.preferences` 为固定顺序 `["skin","camera"]` 的子集（未应用为空数组）。
  - 旧档迁移（`sourceId`+`migrationId` 存在时）：
    - `migrationId` 幂等：同 uid 同 `migrationId` 且 payload 摘要一致 → 返回首次回执的 `applied` 和 `duplicate:true`，`revision`/`generation` 使用当前值，不重复合并、不增 revision；同 `migrationId` 不同内容 → 409 `import_conflict`。
    - `sourceId` 去重：同 uid 同 `sourceId` 已在回执表中 → 同 migrationId/摘要返回重放结果；不同 migrationId 或不同内容 → 409 `import_conflict`（旧档重复迁移只生效一次）。
    - 迁移请求 payload 预期 ≤48 KiB（脱敏样本约 <30 KiB）；若确实超出，客户端先发若干普通 `POST save` 批次（不同 `opId`，合并语义幂等可安全重试），最后用 `migrationId`+`sourceId` 发剩余/确认批次记录完成回执；**最后迁移批次的规范化内容必须固定**（重试同 migrationId 摘要一致才幂等），客户端收到成功回执前保留本地旧档/原片/本地写入，不标记迁移完成。
    - 偏好映射由客户端完成：`settings.skin`→skin；`settings.body`+`settings.lens`(→optic)+`settings.sight` 作为完整相机组；其它本机设置不上传。
- 幂等（`opId`）：
- 同 uid 同 `opId` 且规范化请求体摘要一致：若请求 `generation` 仍等于当前 `accounts.generation` → 200 首次结果（`applied` 同首次），`duplicate:true`、`revision`/`generation` 填**当前值**，不写数据/不增 revision/不重复 merge；若 `generation` 已落后（期间发生 reset）→ 409 `generation_stale`（不重放旧轮次，客户端先 GET save 再处理）；同 `opId` 不同摘要 → 409 `op_conflict`。成功非重放写事务即使合并结果无变化也 bump revision 一次（回执已落）。
  - 回执与业务写入同事务提交（`cloud_ops`；迁移同时写 `cloud_imports`），任何失败回滚不含半写/孤立回执；重启后回执持久有效。
- 成功 200（响应只回小字段，不重复回传大列表）：
```json
{
  "enabled": true,
  "schemaVersion": 1,
  "revision": 5,
  "generation": 1,
  "opId": "wx-install-a-20261222-0001",
  "duplicate": false,
  "user": {"id": 1, "name": "青鸟", "albumKey": "<32hex>"},
  "preferences": {"skin": "night", "body": "nikon", "optic": "640", "sight": "evf"},
  "applied": {"journal": 1, "preferences": ["skin"], "album": {"guide": 2, "records": 2, "photos": 1, "deletedPhotos": 0}, "imported": false}
}
```
- 错误：400 `bad_input`/`schema_version_mismatch`；401；403（入口/会话）；409 `generation_stale`/`revision_stale`/`op_conflict`/`import_conflict`；413 `payload_too_large`；429；503 `unavailable`（SQLite/内部；整体回滚）。
- 限流：`cloud-save:<uid>` 120/min。

## 9. `POST /api/cloud/v1/logout`（云会话）
请求：`{"schemaVersion":1}`；成功 200 `{"enabled":true,"schemaVersion":1}`。
- 只撤销当前 Bearer token（`wechat_sessions.revoked_at=now`），保留账号、身份映射、其他设备云会话与 Web Cookie 会话；重启后仍 401；之后用同一 openid 调 `/session` 仍返回同一 UID。重复/已撤销 token 调 logout → 401 `session_revoked`。

## 10. 状态码与 code 表

| HTTP | code（示例） | 场景 |
| --- | --- | --- |
| 200 | — | 成功、幂等重放（`duplicate:true`）、link 各阶段 200 |
| 400 | `bad_input` / `schema_version_mismatch` | JSON/字段/范围/分组校验失败、未知字段、多段 JSON、schemaVersion≠1 |
| 401 | `unauthenticated` / `session_expired` / `session_revoked` / `wx_code_invalid` | 缺/无效/过期/撤销云会话；Web 未登录；微信 code 无效 |
| 403 | `forbidden` / `challenge_mismatch` | 同源/Origin 失败、非可信入口、错 openid 用他人挑战 |
| 404 | `not_found` / `challenge_not_found` | 未知路径/挑战 |
| 409 | `generation_stale` / `revision_stale` / `op_conflict` / `import_conflict` / `wechat_account_has_data` / `uid_already_bound` / `already_linked` / `challenge_taken` / `challenge_used` / `not_confirmed` | 版本/冲突/错绑/复用（均不写数据不落回执；`generation_stale`/`revision_stale` 响应体带当前 `revision`/`generation`） |
| 410 | `challenge_expired` | 绑定挑战过期 |
| 413 | `payload_too_large` | 请求体 >48 KiB |
| 415 | `bad_content_type` | POST 非 `application/json` |
| 429 | `rate_limited` | 复用 room `allow()` 分钟窗限流（可带 `Retry-After: 60`） |
| 503 | `cloud_disabled` / `unavailable` | 功能关闭；SQLite/内部/微信上游临时不可用（回滚） |

## 11. 限流与校验复用
- 复用 `account_http.go` 的 `allow()`：`cloud-session:<ip>` 30/min、`cloud-session-fail:<ip>` 20/min、`cloud-link-start:<uid>` 10/min、`cloud-link-state:<uid>` 120/min、`cloud-link-preview:<uid>` 30/min、`cloud-link-confirm:<uid>` 20/min、`cloud-link-final:<uid>` 20/min、`cloud-save:<uid>` 120/min、`cloud-logout:<uid>` 30/min；一律先校验再查库。限流参数可调，冻结时以本表为准。
- 校验复用：`badInput`/`conflict`/`accountError`、`equipmentID`/`skins`/`namePattern`、48 KiB `MaxBytesReader`、单文档 JSON、`DisallowUnknownFields`、同源 `apiOrigin`/`checkOrigin`、IP 解析；云接口不调用 `setAccountCookie`，不写 Cookie。

## 12. 实现边界与本地联调

- 后端 A 在 `room/account_cloud.go` 接入 HTTP 路由、鉴权、响应和事务编排。后端 B 负责 SQLite v2 迁移、`room/account_cloud_store.go`、Web 写事务中的 revision 递增，以及 cloudrun/Nginx。联调顺序为 `backend-b/cloud-save` → `cloud-save-backend-a`。
- `CloudConfig` 由 `LoadCloudConfigFromEnv` 加载。微信转发使用 `X-Cloud-Relay-Secret` 和 `X-Cloud-Wechat-OpenID`；Web 公网入口只开放 `/link/preview` 和 `/link/confirm` 两条云路由。
- `WechatSession.UID` 为 `int64`，SQLite `wechat_sessions.uid` 为 `NOT NULL`。绑定通过 `GetLinkChallenge`、`GetLinkChallengeByCodeHash`、`ConfirmWechatLinkChallengeByCode`、`ConsumeWechatLinkChallenge` 和 `CancelWechatLinkChallenge` 存储边界处理；`AccountHasCloudData` 统一判断账号是否已有数据。空微信账号迁移绑定时撤销来源账号的全部云会话。
- `CloudSnapshot` 的 `user` 只含 `id`、`name` 和 `albumKey`。顶层 `preferences` 使用账号偏好结构，`album` 为 `json.RawMessage`。Go `CloudPhoto` 除 `id` 外的字段使用指针区分缺省与显式零值。
- 本地联调使用 `newCloudFixture(t)` 创建的两个 Web 账号、合成微信身份 `wx_fixture_a` 和 `wx_fixture_b`，以及 `room/testdata/cloud/legacy-storage-sample*.json` 的鸟片、微距片和肖像元数据。客户端按 §8 白名单规范化旧档。缺少照片 `id` 时按确定规则补齐或跳过。

```go
PutCloudOp(tx *sql.Tx, uid int64, opID, kind, requestHash string, status int, resultRevision, resultGeneration int64, resultJSON string, now int64) error
ApplyPreferences(tx *sql.Tx, uid int64, upd PreferencesUpdate, importMode bool, now int64) ([]string, error)
MergeAlbumMeta(tx *sql.Tx, uid int64, upd CloudAlbum, now int64) (AlbumApplied, error)
```
