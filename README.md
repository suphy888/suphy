# Multiplication Master 乘法表

中英双语互动乘法表网站，帮小学生记乘法。Bilingual interactive multiplication table website for primary school students.

- 线上地址 Live site: https://multiplication-master.pages.dev/
- 仓库就是网站本身：改 `index.html`，推到 `main` 分支，Cloudflare Pages 自动部署。

## 这是什么 What it is

- **互动乘法表**：点格子高亮行列，显示中文口诀、中英文读法、圆点图，可藏答案自测。
- **背口诀**：按表选择，分段背诵。
- **小测验**：10 道题，三档难度，星星评级；每答一题（答对、答错、超时都算）都播正确答案——先中文口诀再英文读法，另有「再听一遍」重播；答错的进错题复习，打乱顺序再过一遍，再错继续留在错题堆里循环，直到某一轮全部答对才出结果；分数和星星只按第一轮算。
- **跟着唱 Sing Along**：Numberblocks 乘法歌（YouTube 外链，不存音频）。
- **表格大小切换**：9×9 / 19×19，默认 9×9。
- **3D 筹码塔**：平面乘法表平台上每格一摞圆柱筹码，个数就是乘积；拖动旋转、缩放，点筹码看算式口诀并听发音。
- 手机、电脑自适应，深色模式。

## 技术结构 Tech

- 整个网站就是一个文件：`index.html`。纯静态，无构建步骤、无框架、无打包。
- 音频是预录 MP3，放在 Cloudflare R2（不在本仓库里），页面通过 R2 公开地址引用。
- 部署：Cloudflare Pages，项目名 `multiplication-master`。已接 GitHub，推到 `main` 自动部署。

## 音频 Audio

- R2 桶：`multiplication-master-audio`
- 公开地址：`https://pub-a886d783a3d846509b925a6f46147540.r2.dev/`
- 文件名规则：`{kind}-{a}-{b}.mp3`，kind 为 `chant`（中文短口诀）/ `full`（中文整句）/ `en`（英文短版）。
- 1–9：243 个文件（chant/full/en 各 81），嗓音 `avocado_v2:MAI_03`。注意：这个嗓音 ID 在 MiniMax 查无此人，所以 1–9 的原录音不是 MiniMax 做的，具体出自哪家 TTS 未知。
- 10–19：560 个文件（只有 chant + en，不录 full——因为 10–19 的 chant 与 full 文本完全相同，录两份是重复），嗓音 MiniMax `female-shaonv`（年轻女声），模型 `speech-02-hd`。覆盖 280 个新组合（1–19 中至少一个因子 >9）。
- 桶内现共 803 个 MP3。
- 播放规则：中文 1–9 播 `full`、10–19 播 `chant`；英文始终播 `en`。
- 英文读法是短版口诀式，例如 "Three fours are twelve"（1 倍单数用 is，其余复数用 are）。
- 10–19 中文口诀用整句，例如“十二乘十三等于一百五十六”。
- 10–19 听起来会是另一个声音（与 1–9 的 avocado 不同），用户已知并接受。
- 注意：r2.dev 是开发用域名、有限流，生产建议以后绑自定义域名。

## 界面细节 Features

- **十字线**：19×19 时，10 的那一行和一列文字颜色变浅，形成十字线把画面分成 4 部分；9×9 不受影响。
- **3D 筹码塔**：第四个页签。平面乘法表平台，每格一摞圆柱筹码，个数 = 乘积（9×9 共 2,025 个、19×19 共 36,100 个，单个 InstancedMesh）；颜色按数值青绿→珊瑚渐变，塔向远角升高；拖动旋转、滚轮/双指缩放，带自动旋转（可关）与重置视角；点筹码与 2D 表选中格双向同步，读数面板显示算式、口诀、英文读法与筹码个数，可听中英文发音（复用 R2 预录音频）；切 9×9 / 19×19 时重建。Three.js r128 走 jsdelivr CDN，首次打开页签才初始化（懒加载）；加载失败显示双语兜底提示，不影响页面其余部分。
- **跟着唱 Sing Along**（均为 YouTube 官方/外链，只跳转不存音频）：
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
- 小测验出题范围：简单 1–9，中等与挑战 1–19。

## 部署 Deployment

- Cloudflare Pages 项目：`multiplication-master`
- 生产地址：https://multiplication-master.pages.dev/
- Cloudflare 账户：Suphy888，账户 ID `48815845641a41abfcd9560a8f78c3f7`
- Git 集成：已接通（仓库 `suphy888/multiplication-master`，生产分支 `main`）；推到 `main` 分支自动部署。构建设置：无构建命令，输出目录为仓库根目录（`index.html` 所在目录）。
- R2 桶 `multiplication-master-audio` 与仓库分离，网站只引用其公开地址。
- 注意：muse.ai 上另有一个公开链接（artifact 分享），仍是最初的旧版本；只有用户明确要求时才重新分享，不要主动提议公开/重发。

## 如何继续开发 How to continue

- 直接改 `index.html`（单文件，改完即是全部改动）。
- 提交并推到 `main`，Cloudflare Pages 自动部署，生产地址约 30–40 秒后更新。
- 改 Sing Along 视频：只改 `index.html` 里的 Sing Along 版块（YouTube 链接），不存音频。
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
