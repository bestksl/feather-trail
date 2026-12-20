# 云存档 HTTP v2 增补 · Web 相册元数据

本增补定义 Web 相册入口，共享 [云存档 HTTP v2](cloud-save-http-v2.md) 的账号、相册、版本和回执语义。生效路径为 `GET /api/cloud/v1/web/album` 和 `POST /api/cloud/v1/web/album`。

两种请求均须通过现有 Web Cookie 会话、`apiOrigin` 同源检查和 `accountFor`。使用 Cookie 对应的账号读写。公网 Nginx 精确放行该路径，微信私有 relay 的七条路径沿用 v2。响应头、请求体限制、功能开关和错误格式沿用 v2；Web GET 在开关关闭或无库时返回 503 `cloud_disabled`。

## GET

带 Web Cookie 读取当前账号完整相册。响应为 200。

```json
{
  "enabled": true,
  "schemaVersion": 1,
  "revision": 4,
  "generation": 1,
  "user": {"id": 1},
  "album": {
    "guide": {},
    "lakeRecords": [],
    "islandRecords": [],
    "mountainRecords": [],
    "photos": [{"id": "1734656000000-123456", "key": "b18", "name": "普通翠鸟"}],
    "deletedPhotos": []
  }
}
```

## POST

请求体只接受 `schemaVersion`、`generation`、`opId`、`uid`、`album` 和可选 `baseRevision`。必填的 `uid` 用于校验发起写入时页面所处的账号。若 Cookie 已切换账号，返回 409 `account_changed`，提示刷新页面。服务端从 Cookie 取得写入账号。

```json
{
  "schemaVersion": 1,
  "generation": 1,
  "opId": "web-album-0001",
  "baseRevision": 4,
  "uid": 1,
  "album": {"deletedPhotos": ["1734656000000-123456"]}
}
```

`album` 的字段、照片元数据白名单、删除墓碑、排序、保留数量和 `applied.album` 计数沿用 v2 §8。照片和墓碑的写入可从两端读取。图片字段、原片与缩略图、其它数据 section 和旧档迁移键会被拒绝。

账号级 `revision` 和 `generation` 与微信 `save` 和旧 Web 写接口共享。非重放的成功写入在同一事务中合并并推进一次 `revision`。回执以 `(uid, opId)` 查询并按 `kind=web_album` 与请求摘要判定。回执种类或摘要不同会返回 409 `op_conflict`。一致且 `generation` 仍有效时返回首次 `applied`、`duplicate:true` 和当前 `revision`/`generation`，版本与数据保持原值。旧轮次或普通新操作的 `baseRevision` 已变化时分别返回 409 `generation_stale` / `revision_stale`，附当前版本。

成功响应为 200。

```json
{
  "enabled": true,
  "schemaVersion": 1,
  "revision": 5,
  "generation": 1,
  "opId": "web-album-0001",
  "duplicate": false,
  "applied": {
    "album": {"guide": 0, "records": 0, "photos": 0, "deletedPhotos": 1}
  }
}
```

| HTTP | code | 场景 |
| --- | --- | --- |
| 400 | `bad_input` / `schema_version_mismatch` | JSON、字段或协议版本校验失败 |
| 401 | `unauthenticated` | Web Cookie 会话无效或缺失 |
| 403 | `forbidden` | 同源校验失败 |
| 409 | `account_changed` / `op_conflict` / `generation_stale` / `revision_stale` | 账号、回执或版本冲突 |
| 413 | `payload_too_large` | 请求体超过 48 KiB |
| 415 | `bad_content_type` | POST 缺少 JSON 媒体类型 |
| 429 | `rate_limited` | 超出账号每分钟 120 次相册请求 |
| 503 | `cloud_disabled` / `unavailable` | 云存档未开启、无账号库或存储不可用 |

## 本地验证

使用两位合成 Web 账号和两个合成微信身份，经测试 relay 和真实临时 SQLite 走绑定流程。用账号 A 的 Web Cookie 新增、删除照片元数据并从微信拉取，再由微信新增、删除并从 Web 拉取。检查账号 B 的快照、账号切换后提交旧页 `uid` 的 409、微信与 Web 复用 `opId` 的 409、同一操作重放和同源失败。删除后从另一端重发该照片，确认墓碑仍生效。
