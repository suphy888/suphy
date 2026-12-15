# Multiplication Master 乘法表

中英双语互动乘法表网站，帮小学生记乘法。Bilingual interactive multiplication table website for primary school students.

- 线上地址 Live site: 门户 https://suphy.pages.dev/ → 数学 → 乘法（`/#multiplication` 直接打开；旧地址 `/math/multiplication/` 跳转到这里）
- 位置：门户 `index.html` 的 `view-multiplication` 栏目，脚本 `assets/portal/multiplication.js`，样式 `assets/portal/multiplication.css`，手指法图片 `assets/portal/multiplication/`。

## 这是什么 What it is

- **互动乘法表**：点格子高亮行列，显示中文口诀、中英文读法，可藏答案自测。
- **背口诀**：按表选择，分段背诵。
- **9 的手指法**：背口诀页顶部的可控动画，用十根手指演示 9 的表（选 9×n，第 n 根手指弯下，左边是十位、右边是个位）。
- **个位数的圆圈图**：记忆小窍门区的一张卡，0–9 排成圆圈、按个位顺序连线；只做 5 张图（×1 或 9、×2 或 8、×3 或 7、×4 或 6、×5），补数对图形相同。
- **小测验**：10 道题，三档难度，星星评级；每答一题（答对、答错、超时都算）都播正确答案——先中文口诀再英文读法，另有「再听一遍」重播；答错的进错题复习，打乱顺序再过一遍，再错继续留在错题堆里循环，直到某一轮全部答对才出结果；分数和星星只按第一轮算。
- **跟着唱 Sing Along**：Numberblocks 乘法歌，10 首歌卡各有「播放音频 · Play」按钮、站内直接播 R2 上的音频（只截取了唱歌部分的音频）；另有 YouTube 外链看视频，1–10 连播卡只有 YouTube 链接。
- **练习范围切换**：9×9 / 11–19 × 1–9 / 19×19 三档，默认 9×9；表格、背口诀、小测验、3D 筹码塔都跟着所选范围走。
- **11–19 × 1–9 的竖式推导格**：只在这一档，格子放大，每格按竖式对齐（6 列，右边三列是百位、十位、个位）：第一行十位上写第二个因子（10×b 的十位），第二行写个位相乘「u × b = 积」，第三行把第一行与积的十位相加、结果的个位对在十位上，横线下是最终结果（例 17×9：十位 9；7×9=63；9+6=15；横线下 153）。积的个位、第三行的和与最终结果用珊瑚色强调。藏起答案时只藏横线下的结果，显示为「?」。
- **选中格子的行列标题变橙**：点某格时，对应行标题与列标题变成橙色（珊瑚色文字、加粗、浅珊瑚底），悬停别的格子时标题跟随悬停格、移开恢复选中格；例点 3×3=9，行头与列头的两个 3 都变橙。
- **11 × (11–19) 的规律**：在 19×19 档点 11×(11–19) 的格子，详情区出现「11 的规律」一块：另一因子拆成 10 + n，11×m = 11×n + 110，加法用竖式表达（例 18×11 = 11×8 + 110，竖式 88 + 110 = 198）；不是 11 的格子不显示。
- **3D 筹码塔**：平面乘法表平台上每格一摞圆柱筹码，个数就是乘积；拖动旋转、缩放，点筹码看算式口诀并听发音。
- 手机、电脑自适应，深色模式。

## 技术结构 Tech

- 乘法是门户里的一个栏目页，与加法等栏目共用导航、账号与主题。纯静态，无构建步骤、无框架、无打包。
- 样式全部限定在 `#view-multiplication` 内；与门户同名的类改了 `mul-` 前缀（`mul-panel`、`mul-opts`、`mul-quiz-meta`、`mul-quiz-actions`、`mul-stars`）。颜色沿用门户色板和全局外观的强调色。
- 3D 筹码塔用的 three.js（`assets/vendor/three-0.128.0.min.js`）在第一次打开筹码塔时才加载；手指法图片在第一次打开乘法页时预载。
- 音频是预录 MP3，放在 Cloudflare R2（不在本仓库里），页面通过 R2 公开地址引用。
- 部署：Cloudflare Pages，项目名 `suphy`（与门户同一个项目）。推到 suphy 的 `main` 自动部署。

## 音频 Audio

- R2 桶：`multiplication-master-audio`
- 页面地址：同域 `/media/<文件名>`，由 Pages Function 通过 R2 绑定 `SUPHY_MEDIA` 读取（未绑定时跳转到桶的 r2.dev 公开地址 `https://pub-a886d783a3d846509b925a6f46147540.r2.dev/`）。
- 文件名规则：`{kind}-{a}-{b}.mp3`，kind 为 `chant`（中文短口诀）/ `full`（中文整句）/ `en`（英文短版）。
- 1–9：243 个文件（chant/full/en 各 81），嗓音 `avocado_v2:MAI_03`。注意：这个嗓音 ID 在 MiniMax 查无此人，所以 1–9 的原录音不是 MiniMax 做的，具体出自哪家 TTS 未知。
- 10–19：560 个文件（只有 chant + en，不录 full——因为 10–19 的 chant 与 full 文本完全相同，录两份是重复），嗓音 MiniMax `female-shaonv`（年轻女声），模型 `speech-02-hd`。覆盖 280 个新组合（1–19 中至少一个因子 >9）。
- 桶内现共 813 个 MP3（803 个口诀录音 + 10 首 Numberblocks 歌）。
- Numberblocks 歌：`nb-01-fun-times-one.mp3` … `nb-10-heroes-with-zeroes.mp3`，从 YouTube 官方 Numberblocks 频道下载音频转 MP3（2026-12-06），同日截取成只唱乘法表的部分（每首 46 秒–2 分 20 秒，10 首合计约 13MB）；同日也传了一份到 Google Drive「Numberblocks Times Tables」文件夹（文件夹 ID `12zwa7U7gpl6QC72sczpXo3Wl27E2ueqO`）。整集原版（每集 4–5 分钟、10 首合计约 62MB）仍保留在本地，未进 R2。
- 歌的播放：歌卡按钮走与口诀同一套单播器（`playAudio`），点一首会停掉正在播的另一首；按钮只管播、没有暂停，再点是重播。
- 播放规则：中文 1–9 播 `full`、10–19 播 `chant`；英文始终播 `en`。
- 英文读法是短版口诀式，例如 "Three fours are twelve"（1 倍单数用 is，其余复数用 are）。
- 10–19 中文口诀用整句，例如“十二乘十三等于一百五十六”。
- 10–19 听起来会是另一个声音（与 1–9 的 avocado 不同），用户已知并接受。
- r2.dev 是开发用域名、有限流。绑定 `SUPHY_MEDIA` 后页面不再直接访问它，之后可在 R2 中关闭 r2.dev 公开访问。

## 界面细节 Features

- **十字线**：19×19 时，10 的那一行和一列文字颜色变浅，形成十字线把画面分成 4 部分；9×9 不受影响。
- **9 的手指法**：背口诀页顶部。演示图用的是用户给的 GIF（`9-times-table-hands.gif`，10 帧）拆出的真图，存仓库 `assets/finger-frame-01..10.png`，第 n 帧即 9×n（第 n 根手指弯下，从左往右数）；选数、播放/暂停、上一步/下一步、重来、步骤圆点、进度滑杆、慢/普通/快三档，点图上手指位置也能选算式；步骤为找目标手指→弯下→数左边得十位→数右边得个位→拼出「几 个十 + 几 个一 = 答案」，9×1（十位 0）与 9×10（个位 0）有专门说明。弯下手指的指甲上有小圆徽章写着编号（找时金色、弯下后珊瑚红）；图下 1–10 编号条一选定算式就填色——选中数字左边蓝色（十位）、右边绿色（个位），未选中浅灰，选中数字本人在第 0 步浅灰、第 1 步金色、第 2 步起珊瑚红。
- **个位数的圆圈图**：背口诀页记忆小窍门区。圆周标 0–9（0 在正上方、顺时针），按 k×0、k×1、k×2……的个位顺序连线；只做第一行 5 张（补数对图形相同、方向相反，第二行不做）：乘以 1 或 9 正十边形、乘以 2 或 8 正五边形、乘以 3 或 7 十角星、乘以 4 或 6 五角星、乘以 5 直径；图下各标个位顺序（如 ×3：0→3→6→9→2→5→8→1→4→7→0）。SVG 画，浅色/深色模式都清晰。记忆小窍门区现只剩「交换律」一张卡（「5 的规律」「唱出来」与重复的「9 的手指法」小卡已删）。
- **3D 筹码塔**：第四个页签。平面乘法表平台，每格一摞圆柱筹码，个数 = 乘积（9×9 共 2,025 个、11–19 × 1–9 共 6,075 个、19×19 共 36,100 个，单个 InstancedMesh）；颜色按数值青绿→珊瑚渐变，塔向远角升高；拖动旋转、滚轮/双指缩放，带自动旋转（可关）与重置视角；点筹码与 2D 表选中格双向同步，读数面板显示算式、口诀、英文读法与筹码个数，可听中英文发音（复用 R2 预录音频）；切练习范围时重建。Three.js r128 走 jsdelivr CDN，首次打开页签才初始化（懒加载）；加载失败显示双语兜底提示，不影响页面其余部分。
- **跟着唱 Sing Along**：10 首歌卡各带站内播放按钮（音频存 R2，见「音频」一节；1–10 连播卡只有 YouTube 链接），另有 YouTube 外链看视频。
  - 1–10 连播：`Numberblocks ｜Times Tables Songs 1-10｜for kids`（`JxvX-bytrUU`），网友 Ayato 整理的合集、非官方频道，1 到 10 的乘法歌连起来一口气播完。
  - 系列（播放列表“Numberblocks Times Tables from 1-10”，`PLCqM1KMCpKRqiU03xiegvfAqxW4lV4WLP`，创建者 GlitteryLemonCookie，12 个视频中 2 个不可用、实际可用 10 个），1 到 10 的表各一个：
    - 1 Fun Times One — `0wrG2g2RnLQ`
    - 2 Two Times Shoe Shop — `MYVeEh4ncuE`
    - 3 Circus of Threes — `O7ksWrvSn5k`
    - 4 Four On The Floor — `L8pXlMXbLBo`
    - 5 Sky High Fives — `jEC-xeM4gio`
    - 6 Remix the Sixes — `MT_byjHRC78`
    - 7 Sail the Seven Seas — `mkyI5Aww1GQ`
    - 8 Super Eights Assemble — `kC5C1mx7pto`
    - 9 Nine's Time to Shine — `qbjaIN2xrx4`
    - 10 Heroes with Zeroes — `mtcTEOWcPTA`
  - 已撤掉的：1–10 合集 `Times Table Songs 1–10`（`c_nEnJLiY08`）；CBeebies 的 3 的表数数歌 `Three Times Table Counting Song`（`vpHIjYO2nrw`）。
- 页面已删除全部 speechSynthesis，中英文都播预录 MP3。
- 小测验出题范围跟着练习范围走：9×9 档简单 1–5、中等与挑战 1–9；11–19 × 1–9 档简单 11–19 × 1–5、中等与挑战全范围；19×19 档简单 1–9、中等与挑战 1–19。

## 部署 Deployment

- Cloudflare Pages 项目：`suphy`（与门户同一个项目）
- 生产地址：https://suphy.pages.dev/#multiplication
- Cloudflare 账户：Suphy888，账户 ID `48815845641a41abfcd9560a8f78c3f7`
- Git 集成：已接通（仓库 `suphy888/suphy`，生产分支 `main`）；推到 `main` 分支自动部署。构建设置：无构建命令，输出目录为仓库根目录（门户 `index.html` 所在目录）；本站在 `math/multiplication/` 下，文件相对路径不变（手指图用 `assets/` 相对路径，音频走 R2 绝对地址）。
- 旧项目 `multiplication-master`、旧地址 https://multiplication-master.pages.dev/ 与自定义域名 mm.suphy.win 已于 2026-12-10 停用（Pages 项目与 DNS 记录已删除；旧仓库 `suphy888/multiplication-master` 待归档，需在 GitHub 网页手动操作）。
- R2 桶 `multiplication-master-audio` 与仓库分离，网站只引用其公开地址。
- 注意：muse.ai 上另有一个公开链接（artifact 分享），仍是最初的旧版本；只有用户明确要求时才重新分享，不要主动提议公开/重发。

## 如何继续开发 How to continue

- 页面结构改门户 `index.html` 的 `view-multiplication` 栏目，逻辑改 `assets/portal/multiplication.js`，样式改 `assets/portal/multiplication.css`。
- 提交并推到 suphy 的 `main`，Cloudflare Pages 自动部署，生产地址约 30–40 秒后更新。
- 改 Sing Along：视频链接只改门户 `index.html` 里乘法栏目的 Sing Along 版块；站内播的歌音频在 R2（`nb-01`…`nb-10`），换音频要重新上传 R2，文件名不变可直接覆盖。
- 加/换音频：用 MiniMax TTS 生成（新录音用 `female-shaonv` + `speech-02-hd`），按 `{kind}-{a}-{b}.mp3` 命名上传到 R2 桶 `multiplication-master-audio`，再按需改页面播放逻辑。
- 不要把 R2 的密钥、Cloudflare API 令牌、MiniMax Key 提交进仓库。密钥只走安全渠道。

## 历史记录 History

- 2026-11-22：为香港一所小学的小学生建中英双语互动乘法表网站（互动表 + 小测验）。
- 2026-11-23：定下“音频放 R2、代码走 git、网站放 Cloudflare Pages”；243 个 1–9 音频上传 R2 并核对；英文读法改成短版口诀式并重录。
- 2026-11-24：加 Numberblocks“跟着唱 · Sing Along”；加 9×9 / 19×19 切换；加十字线；补齐 10–19 录音 560 条并全部点亮上线。
- 2026-11-24：Sing Along 换成 Numberblocks 系列 10 个视频 + 1–10 连播，撤掉旧合集与 CBeebies 数数歌。
- 2026-11-24：代码入 GitHub，私有仓库 `suphy888/multiplication-master`，提交 `5b7b1b5` 已在 `main`；同日 Pages 接通 GitHub 自动部署（生产分支 `main`），推 main 即自动部署。
- 2026-11-24：加“3D 筹码塔”页签（提交 `7fe65ed`，部署 `96c5eeeb`），已在 live 站浏览器实测通过。
- 2026-11-27：小测验改成每答一题都播正确答案（先中文口诀再英文读法）+「再听一遍」重播，错题打乱顺序循环复习直到全部答对，分数和星星只按第一轮算（提交 `1ca1a8d`，部署 `42fe3a7f`），已在 live 站浏览器实测通过。
- 2026-11-27：加「9 的手指法」可控动画（提交 `06e6263`）；后按用户给的双手插画改扁平卡通造型（提交 `d8c60e0`），再换成用户 GIF 的 10 张真帧图、取代 SVG 手指（提交 `baf0431`）；指甲数字定为小圆徽章版（提交 `4d700b6` 撤回纯数字版），编号条颜色改为一选定算式就填蓝/绿（提交 `5a30c1f`），已在 live 站浏览器实测通过（9×4 左 3 右 6 = 36，9×1 与 9×10 两只拇指均对）。
- 2026-11-27：加「个位数的圆圈图」记忆卡（提交 `5e30e5b`），已在 live 站浏览器实测通过；同日精简记忆小窍门区，删「5 的规律」「唱出来」与重复的「9 的手指法」小卡（提交 `96567f1`、`bebb610`），只剩「交换律」一张卡。
- 2026-11-28：加「11–19 × 1–9」练习范围，与 9×9、19×19 并列（提交 `ae91b8e`）；同日该档格子改成两步推导（提交 `e26369e`），再精简为只留两行公式加最后结果、强调色数字拼成答案（提交 `a1caa0f`），已在 live 站浏览器实测通过。
- 2026-11-28：详情区去掉圆点图与交换提示，三档都去（提交 `b028980`），详情区只留算式、口诀、发音按钮，已在 live 站浏览器实测通过。
- 2026-12-06：跟着唱区 10 首 Numberblocks 歌加站内播放（提交 `2a9b40b`）：音频从 YouTube 官方频道下载转 MP3、传 R2（`nb-01`…`nb-10`），每张歌卡加「播放音频 · Play」按钮，点一下站内直接播；同日 10 首 MP3 也传到 Google Drive「Numberblocks Times Tables」文件夹；已在 live 站浏览器实测通过。同日又把 10 首截取成只唱乘法表的部分（每首 46 秒–2 分 20 秒），R2 与 Drive 里的文件已原地换成截取版，站内说明也同步改了（提交 `3a1666d`）。
- 2026-12-10：跟着唱播放加暂停/继续（提交 `3b20d3a`）：点正在播的暂停、按钮变“继续播放”，再点从断处续；换歌或点口诀/测验发音会停歌并复位。
- 2026-12-10：乘法站并入 suphy 仓库——全部历史用 `merge --allow-unrelated-histories` 合并，文件移到 `math/multiplication/`；门户数学分类下的乘法卡链接改为站内地址 `/math/multiplication/`；此后只维护 `suphy` 一个仓库。旧仓库 `suphy888/multiplication-master` 待归档、旧 Pages 项目与自定义域名 mm.suphy.win 已删除、旧地址停用。
- 2026-12-11：选中格子行列标题变橙 + 详情区加 11×(11–19) 规律（提交 `a26eff5`，只推 `math/multiplication/index.html`）——点某格时对应行标题与列标题变橙色（珊瑚色文字、加粗、浅珊瑚底），悬停时跟随悬停格、移开恢复选中格（行列标题加 data-hrow / data-hcol 定位）；19×19 档点 11×(11–19) 的格子，详情区出现「11 的规律」一块：11×m = 11×n + 110（n 是另一因子的个位数），加法用竖式表达（18×11 = 11×8 + 110，竖式 88 + 110 = 198），非 11 的格子不显示。本地核对：11×(11–19) 全部组合算对、非 11 格子不显示、脚本语法通过。已在 live 站浏览器实测通过（默认 3×4 行头 3 列头 4 变橙、点 3×3 两个 3 都橙、点 7×8 行头 7 列头 8 变橙、悬停 2×5 跟随再恢复、18×11 竖式 88+110=198、11×15 竖式 55+110=165、12×13 无规律块、无可见错误）。
