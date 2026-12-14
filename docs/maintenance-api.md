# Suphy 资料维护 API

维护接口支持管理员登录会话、备用站点管理员令牌和多个可单独撤销的 Agent 令牌。Agent 可以通过 `GET /api` 查看自己有权操作的资源。目前已接入[汉字字库和演化树](hanzi-api.md)。

## 首次上线配置

以下步骤需要在有权限的 Cloudflare 帐号中完成。维护接口不再需要 GitHub 令牌。

1. 在 Cloudflare 创建名为 `suphy` 的 D1 数据库。不用手工执行 SQL：服务在首次请求时按 [lib/schema.mjs](../lib/schema.mjs) 依次应用缺少的迁移，并记录在 `schema_migrations` 表中。已经手工执行过 0001–0004 的数据库会被自动识别。`migrations/` 中的 SQL 文件与运行时迁移逐条一致（测试会核对），仅供查阅或本地调试。
2. 到 Cloudflare Pages 的 `suphy` 项目，选择 **Settings → Bindings → Production**，将该 D1 数据库绑定为 `SUPHY_DB`，并添加 R2 桶绑定 `SUPHY_MEDIA`，指向存放站点媒体的桶（即公开地址为 `pub-a886d783a3d846509b925a6f46147540.r2.dev` 的 `multiplication-master-audio`，口诀录音、汉字录音与配图、宝可梦图片都在其中）。页面通过同域的 `/media/<文件名>` 读取图片和录音。未绑定时，`/media/` 会跳转到 `SUPHY_MEDIA_BASE`（默认是桶原来的 r2.dev 公开地址）。确认绑定生效后，可在 [_headers](../_headers) 中删掉 r2.dev，并在 R2 中关闭 r2.dev 公开访问。
3. 在同一项目的 **Settings → Variables and Secrets → Production** 添加以下两个加密 Secret。

| 名称 | 值 |
| --- | --- |
| `SUPHY_API_TOKEN` | 站点总管理员令牌。可在自己的终端运行 `openssl rand -hex 32` 生成。 |
| `SUPHY_AGENT_TOKEN_ENCRYPTION_KEY` | API Key 加密密钥。可运行 `openssl rand -base64 32` 生成。请将这一值备份到密码管理器，以便持续复制已创建的 Key。 |

请把密钥直接填到 Secret 设置中。配置在下一次部署后生效。若要测试预览环境，请为它配置独立的数据库、桶和凭据。

从旧版本升级时，可以在 GitHub 撤销原来的 `SUPHY_GITHUB_TOKEN`，并在 Pages 中删除这个 Secret 以及 `SUPHY_GITHUB_REPOSITORY`、`SUPHY_GITHUB_BRANCH` 变量。首次读取字库时，服务把仓库里的 [assets/hanzi-data.js](../assets/hanzi-data.js) 导入 D1。此后线上字库以 D1 为准，这个文件只在 D1 为空或不可用时作为初始和备用数据。

## 管理 Agent 令牌

首次部署后，用站点管理员密钥进入 `/admin/api/`，在「账号」中创建具有「管理」权限的账号。需要操作 Agent 密钥的账号还应获得「密钥管理」。使用站点管理员密钥或具有这两项权限的账号登录后，可以打开「API 密钥」。输入名称，为字库和演化树分别选择「无权限」「只读」或「读写」，至少授予一项权限。创建后可在列表里点「复制 API Key」，把它配置给相应的 Agent。列表返回尾号和权限，完整 Key 在主动复制时读取。撤销会使令牌无法通过后续请求的验权，并清除其可恢复密文。

此前只保存哈希的令牌仍可用于已授权的请求。为这些 Agent 创建新令牌并替换凭据后，即可在列表中复制新 Key。若更换加密密钥，旧密文需要原密钥才能解开，宜先为受影响的 Agent 安排替换。

管理页的 `GET /api/tokens` 返回令牌元数据，`POST /api/tokens` 接收 `{"name":"资料维护","permissions":{"library":"write","tree":"read"}}`，`DELETE /api/tokens` 接收 `{"id":"令牌 ID"}` 并撤销目标令牌。权限值为 `none`、`read`、`write`，读写包含读取。`POST /api/tokens/copy` 接收 `{"id":"令牌 ID"}` 并返回管理员可复制的完整 Key。

## Agent 接入

给 Agent 配置站点 API 地址和为它创建的令牌。

```sh
curl --fail-with-body 'https://suphy.pages.dev/api' \
  -H "Authorization: Bearer ${SUPHY_AGENT_TOKEN}"
```

目录会列出当前令牌的权限和可用的 HTTP 方法。写入立即生效，不需要等待部署。
