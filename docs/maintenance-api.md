# Suphy 资料维护 API

维护接口支持管理员登录会话、备用站点管理员令牌和多个可单独撤销的 Agent 令牌。Agent 可以通过 `GET /api` 查看自己有权操作的资源。目前已接入[汉字字库和演化树](hanzi-api.md)。

## 首次上线配置

以下步骤需要在有权限的 GitHub 和 Cloudflare 帐号中完成。

1. 在 GitHub 创建细粒度访问令牌。资源所有者选 `suphy888`，仅授权 `suphy` 仓库，仓库权限 **Contents** 设为 **Read and write**。
2. 在 Cloudflare 创建名为 `suphy` 的 D1 数据库。在数据库的 SQL 控制台按顺序执行尚未应用的迁移 [0001 建表](../migrations/0001_agent_api_tokens.sql)、[0002 加密 Key 字段](../migrations/0002_recoverable_agent_keys.sql)、[0003 账号和积分](../migrations/0003_accounts.sql) 和 [0004 项目和权限](../migrations/0004_site_data.sql)。已有 0001 和 0002 的站点可直接部署，由服务在首次访问项目、账号或系统配置时自动应用 0003 和 0004。
3. 到 Cloudflare Pages 的 `suphy` 项目，选择 **Settings → Bindings → Production**，将该 D1 数据库绑定为 `SUPHY_DB`。如需 Agent 上传示意图，再在同一处添加 R2 桶绑定 `SUPHY_MEDIA`，指向存放站点媒体的桶（图片经其公开域名提供）。
4. 在同一项目的 **Settings → Variables and Secrets → Production** 添加以下三个加密 Secret。

| 名称 | 值 |
| --- | --- |
| `SUPHY_API_TOKEN` | 站点总管理员令牌。可在自己的终端运行 `openssl rand -hex 32` 生成。 |
| `SUPHY_GITHUB_TOKEN` | 第 1 步创建的 GitHub 访问令牌。 |
| `SUPHY_AGENT_TOKEN_ENCRYPTION_KEY` | API Key 加密密钥。可运行 `openssl rand -base64 32` 生成。请将这一值备份到密码管理器，以便持续复制已创建的 Key。 |

请把密钥直接填到 Secret 设置中。可选变量 `SUPHY_GITHUB_REPOSITORY` 和 `SUPHY_GITHUB_BRANCH` 默认分别是 `suphy888/suphy` 和 `main`。配置在下一次部署后生效。若要测试预览环境，请为它配置独立数据库、分支和凭据。

也可以用 Wrangler 对同一个远程 D1 数据库执行迁移。把 `YOUR_DATABASE` 替换为数据库名称。

```sh
wrangler d1 execute YOUR_DATABASE --remote --file migrations/0001_agent_api_tokens.sql
wrangler d1 execute YOUR_DATABASE --remote --file migrations/0002_recoverable_agent_keys.sql
wrangler d1 execute YOUR_DATABASE --remote --file migrations/0003_accounts.sql
wrangler d1 execute YOUR_DATABASE --remote --file migrations/0004_site_data.sql
```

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

目录会列出当前令牌的权限和可用的 HTTP 方法。通过 GitHub 写入的资源会返回提交编号，供查询 Cloudflare Pages 部署结果。
