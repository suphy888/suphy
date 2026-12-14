# Suphy 资料维护 API

维护接口支持网页登录会话和账号 token。每个账号可以创建多个 token 给不同的 Agent 使用，token 代替该账号做管理，不能用于学习。Agent 可以通过 `GET /api` 查看自己所属的账号、权限和可用资源。目前已接入[汉字字库和演化树](hanzi-api.md)。

## 首次上线配置

以下步骤需要在有权限的 Cloudflare 帐号中完成。维护接口不再需要 GitHub 令牌。

1. 在 Cloudflare 创建名为 `suphy` 的 D1 数据库。不用手工执行 SQL：服务在首次请求时按 [lib/schema.mjs](../lib/schema.mjs) 依次应用缺少的迁移，并记录在 `schema_migrations` 表中。已经手工执行过 0001–0004 的数据库会被自动识别。`migrations/` 中的 SQL 文件与运行时迁移逐条一致（测试会核对），仅供查阅或本地调试。
2. 到 Cloudflare Pages 的 `suphy` 项目，选择 **Settings → Bindings → Production**，将该 D1 数据库绑定为 `SUPHY_DB`，并添加 R2 桶绑定 `SUPHY_MEDIA`，指向存放站点媒体的桶（即公开地址为 `pub-a886d783a3d846509b925a6f46147540.r2.dev` 的 `multiplication-master-audio`，口诀录音、汉字录音与配图、宝可梦图片都在其中）。页面通过同域的 `/media/<文件名>` 读取图片和录音。未绑定时，`/media/` 会跳转到 `SUPHY_MEDIA_BASE`（默认是桶原来的 r2.dev 公开地址）。确认绑定生效后，可在 [_headers](../_headers) 中删掉 r2.dev，并在 R2 中关闭 r2.dev 公开访问。
3. 在同一项目的 **Settings → Variables and Secrets → Production** 添加以下两个加密 Secret。

| 名称 | 值 |
| --- | --- |
| `SUPHY_API_TOKEN` | 管理 token，只能用来创建账号（含管理员账号）。可在自己的终端运行 `openssl rand -hex 32` 生成。 |
| `SUPHY_AGENT_TOKEN_ENCRYPTION_KEY` | 账号 token 加密密钥，用于让账号随时复制自己的 token。可运行 `openssl rand -base64 32` 生成，并备份到密码管理器。更换后，已创建的 token 仍可使用，但无法再复制。 |

请把密钥直接填到 Secret 设置中。配置在下一次部署后生效。若要测试预览环境，请为它配置独立的数据库、桶和凭据。

从旧版本升级时，可以在 GitHub 撤销原来的 `SUPHY_GITHUB_TOKEN`，并在 Pages 中删除这个 Secret 以及 `SUPHY_GITHUB_REPOSITORY`、`SUPHY_GITHUB_BRANCH` 变量。首次读取字库时，服务把仓库里的 [assets/hanzi-data.js](../assets/hanzi-data.js) 导入 D1。此后线上字库以 D1 为准，这个文件只在 D1 为空或不可用时作为初始和备用数据。

## 账号与权限

- 每个账号有学习密码（至少 8 位）和管理密码（至少 12 位），两者不能相同。登录时服务器按输入的密码进入学习模式或管理模式。学习模式会话 30 天，管理模式 12 小时。
- 学习模式可以做题得分、签到、兑换奖励、修改学习密码。管理模式另外可以设置本账号的积分规则、加减积分、确认奖励发放、修改两个密码，以及创建和复制本账号的 token。
- 权限列表（多选）只在管理模式下生效：「管理员」可以创建账号并分配权限、重置密码、撤销任何 token、查看审计日志，以及「以 TA 身份学习」或「代为管理」其他账号；「站点配置」可以修改全局外观、项目、默认积分规则、奖励和字库。不能撤掉自己的管理员权限，至少保留一个管理员。
- 代入其他账号最长 2 小时，期间不使用管理员权限，也不能改该账号的密码。积分流水会记下操作人，代入期间的写操作计入审计日志。
- 管理 token（`SUPHY_API_TOKEN`）只能调用 `POST /api/settings` 的 `createAccount`，不能读取账号、改权限或密码、调积分、改配置或字库。所有管理员都忘记密码时，用它创建新的管理员，再重置其他账号的密码。
- 留痕处（积分流水、审计日志、字库修改记录）只保存不可修改的账号 ID 和 token ID，显示时再查当前名称。

首次部署后打开 `/admin/api/`，展开「使用管理 token 创建初始管理账号」，填写管理 token、账号名、两个密码并勾选权限。之后用该账号的管理密码登录。

## 账号 token

在个人中心用管理密码登录本人账号后，可以创建、复制和撤销 token。token 的权限从「管理本账号」和账号自己拥有的权限中选择；使用时还会与账号当前的权限取交集，账号被撤销某项权限后，token 的同项权限立即失效。token 不能登录网页、不能学习、不能管理 token 或修改密码。带「管理员」权限的 token 可以加请求头 `X-Suphy-Act-As: <账号 ID>` 代为管理该账号。

`GET /api/tokens` 列出本账号的 token；`POST /api/tokens` 接收 `{"name":"内容维护","scopes":["manage","site"]}` 并返回 `{token, entry}`；`POST /api/tokens` 接收 `{"copy":"token ID"}` 返回完整 token；`DELETE /api/tokens` 接收 `{"id":"token ID"}` 撤销。这些接口只接受网页上的管理模式会话。

## Agent 接入

给 Agent 配置站点 API 地址和为它创建的令牌。

```sh
curl --fail-with-body 'https://suphy.pages.dev/api' \
  -H "Authorization: Bearer ${SUPHY_TOKEN}"
```

目录会列出当前令牌的权限和可用的 HTTP 方法。写入立即生效，不需要等待部署。
