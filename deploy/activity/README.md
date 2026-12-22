# 手机 Web 活跃统计

在游戏服务器本机执行以下命令，输出最近七天的汇总。可用 `--days 2` 只看今天、昨天。报表没有公网入口。

```sh
python3 -B /srv/xunyu/activity-v1/players.py report
```

- 北京时间自然日。进入地图且有前台操作的页面才上报，首次操作后延迟至空闲时段，单页相邻上报至少间隔 60 秒。后台、离线、自动化标识、禁止跟踪和游戏设置中关闭的浏览器不报。没有动作的挂机页面不会一直续期。接口故障时丢弃当次上报。
- `active` 为当天去重活跃。账号按有效会话对应的账号编号去重。游客按同一站点、同一浏览器的随机编号去重，换浏览器、清除网站数据会产生新编号。同一浏览器当天从游客转为登录并上报后撤掉游客计数。共享浏览器也可能少计。排除的账号绑定初始化时的唯一编号，后续改名仍排除。未登录时无法识别本人。
- `last_5m` 和 `last_30m` 表示窗口内有活动的账号、游客数量，跨日去重。旧的 `activity.py` 仍是 IP 访问统计，不能与这份报表相加。
- `first_seen` 是保留窗口内初次出现的活跃身份，与新注册数不同。`returned_next_day` 是当天活跃且次日回访数，`new_retained_d1` 只算首次活跃并在次日回访的身份，`retention_pct` 为后者除以首次活跃数。观察日未开始或分母为零时为空。`partial` 标记不足一天的数据。次日结束后 `d1_final` 才成立。
- 统计库仅存 90 个自然日的伪名化记录和初始化配置。账号库以只读方式打开。统计库不存会话、IP、原始游客编号、照片、具体动作或昵称。保护统计库和备份。禁止将其放在静态目录或提交到仓库。

## 部署

先运行 `npm run build:online`。运行 `node tests/activity.cjs`、`python3 -B tests/activity.py`、`node tests/isolated.cjs tests/activity-browser.cjs`。在有 nginx 的主机运行 `python3 -B tests/activity-nginx.py` 和 `python3 -B tests/online-nginx.py`。这些测试使用模拟数据。

正式环境通过 HTTPS 同源 Nginx 在 8443 提供入口。服务只监听 127.0.0.1:18772。部署前核对现有账号服务的文件位置、Cookie 名和服务用户，按需调整 systemd 单元。只在首次安装时执行初始化，参数使用要排除账号的唯一当前昵称。重装时保留原统计库和密钥。脚本和服务单元由 root 持有，数据目录仅服务用户可读写。

```sh
install -d -m 755 /srv/xunyu/activity-v1
install -m 644 deploy/activity/players.py /srv/xunyu/activity-v1/
install -m 644 deploy/activity/xunyu-activity.service /etc/systemd/system/
install -d -o xunyu-room -g xunyu-room -m 700 /var/lib/xunyu/activity
runuser -u xunyu-room -- python3 -B /srv/xunyu/activity-v1/players.py init --exclude "$EXCLUDED_NICKNAME"
systemctl daemon-reload
systemctl enable --now xunyu-activity.service
```

确认服务可用再切换新网页及其两份 Nginx include，验证旧链接刷新、账号、联机和过滤。更新前后均核对两份 include 的摘要。回滚时先恢复旧版网页和两份 include，再停用独立统计服务，保留私有数据目录。游戏账号服务无需重启。
