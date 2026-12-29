# Super Sophie — 中英双语学习门户

**Super Sophie 是一个中英双语学习门户。**

Super Sophie is a bilingual Chinese–English learning portal.

标题：`Super Sophie | Explore Beyond, Win Within`（页眉品牌 Super Sophie、口号 Explore Beyond, Win Within）。

- 数学：乘法页（门户内，表格、口诀、小测验、3D 筹码塔）+ 加法页（互动加法表与小测验）
- 音乐：钢琴页（五首 0 基础练习曲，动态指法示范）；魔方 / 折纸：占位页，内容准备中
- 中文：汉字页（220 字，主题字卡、笔顺动画、描红和演化树）
- 游戏：宝可梦（最初的伙伴图鉴）和抓娃娃机（`/#claw-machine`）。左右移动爪子（键盘 ← →），按住 Play（键盘 Enter 或空格）的时长决定下爪深度；也可以只用鼠标或手指，爪子跟随指针，在窗口里按住等于按住 Play。松手后爪子下降、张开、合拢，合拢点落在娃娃的可抓范围内就抓住。九种玩偶动作各不相同，三档难度（轻松、普通、高手），可以玩 60 秒挑战或不计时的慢慢玩。抓到的玩偶在成就墙上点亮，学习玩偶可以进入对应栏目；小猫、考拉、小鸭可以自定义中英文名称和含义。成就和设置保存在当前浏览器，与积分无关。

## 中英双语要求 · Bilingual requirements

**中英双语是全站的产品要求。** 新增或修改页面、课程和游戏时，同步提供简体中文和英文，让两种语言的用户都能找到入口、理解操作并完成任务。

- 导航、首页卡片、页面标题、按钮、操作说明、练习反馈、游戏结果、错误和空状态等面向用户的文案都应提供中英文。仅图标的控件也要有中英双语的无障碍名称。
- 新增或修改栏目时，在项目树中同步维护 `name_zh`、`name_en`，有说明时同时填写 `description`、`description_en`。内置项目树和数据库迁移中的默认文案应保持一致。
- 沿用门户中英文同屏呈现的方式，英文片段使用 `lang="en"`。提交前在桌面和手机尺寸检查两种语言是否完整可读，并走一遍主要操作及成功、失败等反馈状态。

## 线上地址与部署

- 生产地址：https://suphy.pages.dev/
- GitHub 私有仓库：`suphy888/suphy`（分支 `main`）
- Cloudflare Pages 项目 `suphy`（生产分支 `main`，框架预设“无”、构建命令与输出目录留空）；推 `main` 即 GitHub 自动触发部署，地址不变。
- 首部署 2026-11-28（部署 `374a2f3d`，全部阶段成功），已在 live 站浏览器实测通过。
- 静态页面（门户 `index.html`，各栏目都在其中）和 Pages Functions 账号、配置与维护接口。GitHub Actions 在每次推送和 PR 时运行测试（`.github/workflows/test.yml`）。它不会拦截 Pages 部署，改动宜先走 PR，测试通过后再合并到 `main`。

## 结构与内容

- 门户导航、首页卡片和栏目来自 D1 项目树。在「配置 → 项目」编辑图标、中英文名称及说明，或移动项目。已有课程通过固定项目 ID 关联。项目服务不可用时，门户使用内置项目树。
- 数学（`math`）：乘法为门户内的栏目页（与加法等栏目一样在系统内打开，旧地址 `/math/multiplication/` 跳转到 `/#multiplication`）；加法为站内页（`type: "page"`，互动加法表 0–10：点格选数、圆点计数、中英双语读法、凑十法提示；三档难度 10/20/100 以内、10 题小测验）。
- 音乐（`music`）：钢琴为站内页（`type: "page"`，一个八度琴键 C–C、带 1–5 编号的右手，自动示范时手滑到正确位置、对应手指下压；五首 0 基础练习曲全在 C 大调右手五指位置内——玛丽有只小羊羔 26 音、两只老虎 32 音、欢乐颂 30 音、小蜜蜂 24 音、小星星 42 音，带自动示范与跟弹模式；琴键按下时变金黄/琥珀色高亮，黑键同样变色；发音为 Web Audio 现场合成，无外部音频文件）。iOS 静音开关修补（提交 `f7ff5ec`）：Web Audio 默认走铃声通道、静音一开就没声，补丁在首次点按时把页面切到媒体（playback）通道，静音开着也能响。
- 中文（`mandarin`）：站内字库（保存在 D1，页面经 `/api/hanzi-data` 读取，[assets/hanzi-data.js](assets/hanzi-data.js) 为初始和备用数据）统一提供字卡、字形链和汉字演化树的拼音、英文释义、笔画数、示例、简繁字形及已有媒体。字库收录附件《儿童早期识字启蒙：200 个基础高频汉字表》实际列出的 208 个不同汉字，以及原有的 12 个补充字，共 220 字。「少」「面」分别保留在附件中的两个主题，字库各存一条记录。字卡默认显示原有 18 字，可切换到附件的六个主题和补充字；原配图、词组、例句和录音仍可用。没有录音的字使用设备可用的中文合成语音。字卡结构固定：上方拼音按声母（橙）、介母（黄）、韵母（绿）着色，中间是 Hanzi Writer 绘制的字（滚动到可见时加载笔画数据），下方「笔顺 · 笔画数 · 跟着写」胶囊按钮。点字听读音，并在字卡旁弹出详细信息页签（组词、造句等，不遮挡当前字卡）；描红提示浮在卡片上，写对后的庆祝在页面上层播放，都不改变字卡大小。
- 汉字演化树的父子关系随字库保存，D3（本地 `assets/vendor/d3-hierarchy.min.js`）根据关系排版。层标题旁的加号将整棵树展开到该层。右键或长按点字可以添加子字或将该字从树中移除。移除时将其子字移到上一级，字仍可从字库再次添加。当前编辑按操作保存在浏览器的 `localStorage`（`suphy.hanzi-tree.v2.edit.*`），早期版本的父子记录（`suphy.hanzi-tree.v1.parent.*`）也会载入。
- 门户外框（顶栏、左侧导航）是 Vue 3 + Element Plus 写的外壳，设计取自 [project-space-ui](https://github.com/chenponph/project-space-ui)（UI Studio）的配色、圆角和布局；各学习栏目仍是原来的 HTML/JS，外壳把它们原样放进内容区。导航宽于 1120px 时可手动收起或展开（选择存在浏览器），721–1120px 只显示图标，720px 及以下改为顶部横向菜单。「登录 / 注册」在同一框架内打开个人中心（地址 `/#account`，旧地址 `/account/` 会跳转过来）。最后一项「配置」在同一框架内打开（地址 `/#settings`，旧地址 `/admin/api/` 会跳转过来），使用全局管理账号的管理密码登录；管理令牌只用于创建初始管理账号。
- 「配置 → 全局外观」可单独调整全站强调色和主按钮色，支持恢复默认。发布后配色保存在 D1，门户、个人中心和配置页打开时读取，浏览器缓存键为 `suphy.theme.v2`。
- 同页「字体」选择全站中文字体（默认 Sarasa UI SC 更纱黑体，字形链、演化树和字库表里的汉字也用它）和英文字体（默认 Ubuntu Mono），都可选「跟随系统」。汉字字卡不设字体，始终用 Hanzi Writer 自带的笔画字形（库里早先的 `font_card` 列保留但不再使用）。可选中文字体：Noto Sans SC、Noto Serif SC、Sarasa UI SC、LXGW WenKai、LXGW WenKai TC（繁体字形）、Ma Shan Zheng；英文字体：Inter、Ubuntu Mono、IBM Plex Mono、DM Sans、Source Serif 4、JetBrains Mono，Ubuntu Mono 使用 Ubuntu Font Licence 1.0，其余字体使用 SIL OFL 1.1。字体托管在本站 `assets/fonts/v2/`（不再用 Google Fonts），中文字体保留 GB 2312 全部字符、Big5 常用繁体 5401 字、站内用到的字和常用标点（霞鹜文楷缺的繁体由霞鹜文楷 TC 自动补上，马善政楷书本身只有约 3300 个常用繁体），按 unicode-range 分片，页面只下载用到的分片，只加载选中的字体；文件带一年 immutable 缓存。重建方法见 [scripts/build-fonts.py](scripts/build-fonts.py)，许可见 [assets/fonts/v2/LICENSE.md](assets/fonts/v2/LICENSE.md)。
- 「配置 → 字库管理」支持最长 10,000 字符的多行示例与详解。示意图可上传、移除或恢复内置原图。上传支持 10 MB 以内的 PNG、JPEG 和 WebP，本地缩放至最长边不超过 384 像素后随字保存。浏览器空间不足时会提示变更仅本次有效。
- 字库页面可按主题、状态、汉字、拼音或英文筛选，可添加、编辑、移除和恢复记录。本地草稿及移除操作保存在当前浏览器（`suphy.hanzi-library.v1.*`），字卡和树图会同步更新。添加和编辑时可另选「发布到全站」，确认后通过维护 API 写入 D1，立即对所有用户生效。上传新图需要 R2 绑定 `SUPHY_MEDIA`。恢复已移除的字时，它会回到原先保存的树位置。
- 魔方 / 折纸：`items` 为空，占位页显示「内容正在准备中 / Coming soon」，带回到首页按钮；首页另有「更多栏目」虚位。
- 浅色/暗色：门户顶栏有切换按钮，默认浅色，选择存在当前浏览器（`suphy.color-mode`，由 `assets/theme.js` 在页面绘制前应用到 `data-theme`）。个人中心和配置页共用此选择。

## 学习账号与系统配置

1. 站点使用 `SUPHY_DB`、`SUPHY_MEDIA` 绑定和 `SUPHY_API_TOKEN`、`SUPHY_AGENT_TOKEN_ENCRYPTION_KEY` 两个 Secret。服务在首次请求时自动执行缺少的数据库迁移（[lib/schema.mjs](lib/schema.mjs)），不需要手工执行 SQL。迁移 7 改用新的账号模型（清空了当时的账号、积分和旧 Agent 令牌）；迁移 8 保留账号，把权限合并为「全局管理」，奖励改为每个账号一份；迁移 9 为全站设置加上三项字体。绑定及密钥设置见[维护 API 部署说明](docs/maintenance-api.md)。
2. 部署后通过 HTTPS 打开门户的「配置」（`/#settings`），展开「使用管理令牌创建初始管理账号」，用 `SUPHY_API_TOKEN` 创建第一个账号并勾选「全局管理」。管理令牌只能创建账号，不能做其他操作。
3. 每个账号有学习密码和管理密码。学习密码给孩子日常登录；管理密码由家长保管，登录个人中心后就有**账号管理**：设置本账号的积分规则和每天计分轮数、加减积分、奖励与发放、可见栏目，以及创建和复制给 Agent 用的令牌。
4. **全局管理**是唯一需要单独打开的权限：在「系统配置」中创建账号和分配权限、重置密码、设置每个账号可见的栏目、注册开关、全局外观、项目和字库，或点「以 TA 身份学习」「代为管理」切换到其他账号（最长 2 小时，页面顶部提示，可随时退出）。「审计日志」记录这些操作。栏目可见性由全局管理和账号管理两层叠加，详见[维护 API 说明](docs/maintenance-api.md#账号与权限)。

游客可以继续练习。登录后开始的加法和乘法测验由服务器出题，2 小时内完成可累计积分；15 秒内交卷不计分，每天计分的轮数默认 10 轮，可在个人中心的账号管理中调整。乘法错题复习完成后按第一轮作答结算。默认每题答对 1 分，完成一轮 2 分，每日签到 2 分，从连续学习第 2 天起每天首次完成另加 3 分。日期按北京时间计算。个人中心展示可用余额、连续学习天数、可兑换奖励和最近 50 条明细。兑换时立即扣分，由家长线下发放，再用管理密码确认。其他学习栏目暂不计分。

两个密码分别使用随机盐和 PBKDF2-SHA256 保存，登录凭据使用 Secure、HttpOnly、SameSite=Strict Cookie。仅同源页面带 `X-Suphy: 1` 的请求使用会话验证。有显式 Authorization 头的请求始终按该凭据验证。账号令牌以哈希校验，另以 AES-GCM 加密保存供本人复制。

运行 `npm test`（Node.js 22.5 以上，CI 使用 24），测试通过内存 SQLite 加载真实迁移并调用 Pages Functions。本地预览整站可运行 `npx wrangler pages dev . --d1 SUPHY_DB --r2 SUPHY_MEDIA --binding SUPHY_API_TOKEN=<任意值> --binding SUPHY_AGENT_TOKEN_ENCRYPTION_KEY=<32 字节 base64>`。

## Agent 维护接口

[Suphy 维护 API](docs/maintenance-api.md) 提供鉴权和资源目录，写入保存在 D1，立即生效。每个账号可在个人中心创建、复制和撤销自己的令牌给 Agent 使用。已接入的[汉字资源](docs/hanzi-api.md)支持读取字库和默认树，并批量提交字库条目及树关系改动。

## 代码结构

- `frontend/`：门户 Vue 外壳源码（`src/Shell.vue`，设计变量在 `assets/tokens.css`（UI Studio「清爽绿」第 44 版），更新时从 [UI Studio](https://project-space-ui.chenponsh.workers.dev/tokens.css) 下载覆盖并重新构建，Element Plus 映射在 `frontend/src/element.css`）。在 `frontend/` 里 `npm ci && npm run build` 生成 `assets/shell/shell.js`、`shell.css` 并更新 `index.html` 里的版本号；构建结果随代码提交，Cloudflare Pages 无需构建步骤，CI 会核对构建结果是否最新。`core.js` 通过 `window.suphyNav` 和 `suphy:nav` 事件把项目树交给外壳，`account.js` 通过 `suphy:account` 交出账号显示文字。
- `index.html`：门户页面骨架；栏目脚本在 `assets/portal/`（`core` 导航与项目树，`addition`、`piano`、`hanzi`、`pinyin`、`pokemon`、`logic`、`claw-machine` 各一份；`claw-effects` 管抓娃娃机的抓取特效（变暗和光束是只改透明度与位置的图层，飞溅画在一张 canvas 上，由游戏时钟驱动），其中火花由 `spark-burst` 画；`star-sky` 画窗口里的星空流云（绿、蓝、紫对应三档难度，没有显卡加速或掉帧时自动改用省力模式）；`claw-rules` 是抓娃娃机的玩偶动作、爪子流程、难度数值和抓取判定（可抓范围分内中外三层，成功率在 `rings` 里设置，目前都是 100%），不碰页面，由 `tests/claw.test.mjs` 测试），样式在 `assets/portal/portal.css`（乘法与拼音另有各自的样式文件）。
- `assets/portal/multiplication.js`、`multiplication.css`、`multiplication/`：乘法页的脚本、样式（限定在 `#view-multiplication` 内）和手指法图片；`math/multiplication/index.html` 只保留跳转。
- `assets/account/`：「个人中心」的脚本和样式，首次打开时加载脚本；页面结构在 `index.html` 的 `#view-account`。
- `assets/settings/`：「配置」的脚本和样式，首次打开配置时加载脚本；页面结构在 `index.html` 的 `#view-settings`。样式只在 `.admin-ui` 内生效，个人中心也用它。
- `assets/fonts/v2/`：自托管字体（每款一个 CSS 加分片 woff2），`scripts/build-fonts.py` 生成。
- `assets/vendor/`：本地化的第三方库（d3-hierarchy、three 0.128.0、hanzi-writer 3.5.0）及许可证。全站 CSP 只允许本站脚本。
- `functions/`：Pages Functions。`/api/*` 为账号、配置和维护接口，`/media/*` 从 R2 读取媒体。
- `lib/`：服务端模块；`migrations/`：与运行时迁移一致的 SQL；`tests/`：Node 测试。

更新记录见 [docs/history.md](docs/history.md)。
