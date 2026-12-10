# Super Sophie — 学习门户

中英双语学习门户：音乐、数学、中文、魔方、折纸。

标题：`Super Sophie | Explore Beyond, Win Within`（页眉品牌 Super Sophie、口号 Explore Beyond, Win Within）。

- 数学：乘法（站内页 `math/multiplication/`）+ 加法页（互动加法表与小测验）
- 音乐：钢琴页（五首 0 基础练习曲，动态指法示范）；魔方 / 折纸：占位页，内容准备中
- 中文：汉字页（18 字，拼音、笔顺动画、描红、单字发音）

## 线上地址与部署

- 生产地址：https://suphy.pages.dev/
- GitHub 私有仓库：`suphy888/suphy`（本地 `~/workspace/projects/suphy`，分支 `main`）
- Cloudflare Pages 项目 `suphy`（生产分支 `main`，框架预设“无”、构建命令与输出目录留空）；推 `main` 即 GitHub 自动触发部署，地址不变。
- 首部署 2026-11-28（部署 `374a2f3d`，全部阶段成功），已在 live 站浏览器实测通过。
- 纯静态站（门户 `index.html` + 乘法站 `math/multiplication/index.html`，无数据库、不是 Worker）；Deploy key 为 `suphy` 专用钥匙（`~/.ssh/id_ed25519_suphy`）。

## 结构与内容

- 整站由一份栏目数据驱动：`index.html` 里的 `CATEGORIES` 数组（顶部导航与首页卡片都按它渲染）；任何一层加新栏目/条目只需往数据里加一行。
- 数学（`math`）：乘法卡为站内链接（`type: "link"`，href 为 `/math/multiplication/`，打开乘法达人站内页）；加法为站内页（`type: "page"`，互动加法表 0–10：点格选数、圆点计数、中英双语读法、凑十法提示；三档难度 10/20/100 以内、10 题小测验）。
- 音乐（`music`）：钢琴为站内页（`type: "page"`，一个八度琴键 C–C、带 1–5 编号的右手，自动示范时手滑到正确位置、对应手指下压；五首 0 基础练习曲全在 C 大调右手五指位置内——玛丽有只小羊羔 26 音、两只老虎 32 音、欢乐颂 30 音、小蜜蜂 24 音、小星星 42 音，带自动示范与跟弹模式；琴键按下时变金黄/琥珀色高亮，黑键同样变色；发音为 Web Audio 现场合成，无外部音频文件）。iOS 静音开关修补（提交 `f7ff5ec`）：Web Audio 默认走铃声通道、静音一开就没声，补丁在首次点按时把页面切到媒体（playback）通道，静音开着也能响。
- 中文（`mandarin`）：汉字为站内页（`type: "page"`，6 组 18 字——一到十、上下、大小、人、口、日月；每字标拼音（带声调）、英文意思、笔画数；「笔顺」看逐笔动画、「跟着写」描红练习、「读一读」播单字读音）。笔顺动画用 HanziWriter 3.5，首次打开汉字页时从 jsdelivr 懒加载，加载失败回退静态大字；单字读音 18 段用 MiniMax female-shaonv 录制（每段约 1 秒，`mandarin-<拼音>.mp3`，存 R2 桶 multiplication-master-audio），字卡共用单播器（点别的字停当前、点同一张重播、离页停播），发音不依赖笔顺库。
- 魔方 / 折纸：`items` 为空，占位页显示「内容正在准备中 / Coming soon」，带回到首页按钮；首页另有「更多栏目」虚位。
- 浅色/深色模式已适配。

## 历史记录

- 2026-11-28：门户第一版上线——首页四大类（数学、音乐、魔方、折纸，中英双语），数学下乘法链接与完整加法页，其余三类先占位；代码入 GitHub 私有仓库 `suphy888/suphy`（首提交 `0e8241c`），Pages 接通 GitHub 自动部署，生产地址 https://suphy.pages.dev/，已在 live 站浏览器实测通过。
- 2026-11-29：音乐下新增钢琴栏目（提交 `843f017`）——一个八度琴键配带编号的右手，五首 0 基础练习曲（玛丽有只小羊羔 26 音、两只老虎 32 音、欢乐颂 30 音、小蜜蜂 24 音、小星星 42 音），自动示范与跟弹模式，琴键按下着色高亮；旋律已逐音核对标准版（玛丽、老虎结尾各改过一处），已在 live 站浏览器实测通过。同日修 iOS 静音开关导致钢琴没声的问题（提交 `f7ff5ec`，只改 `index.html` 27 行）：首次点按把音频切到媒体通道，静音开着也能响。
- 2026-12-08：新增中文 Mandarin 大类，下设汉字页（提交 `609ba29`，只推 `index.html`）——6 组 18 字（一到十、上下、大小、人、口、日月），拼音、英文、笔画数逐字核对；笔顺动画、跟着写描红、单字发音（18 段 MiniMax 录音，已传 R2 并逐个验过 200）都在 live 站浏览器实测通过（7 步全过：导航与汉字页、笔顺逐笔、描红识别、「读一读」有声、钢琴回归正常）。推之前发现 artifact 版丢了钢琴静音修补，已原样补回（setPlaybackSession 共 4 处），现版完整。钢琴在真机静音开着时响不响，仍待用户 iPhone 上确认。
- 2026-12-10：乘法站并入本仓库——原私有仓库 `suphy888/multiplication-master` 的全部历史用 `merge --allow-unrelated-histories` 合并进来，文件在 `math/multiplication/`（`index.html` + `assets/` 手指图 10 张 + README），门户数学分类下的乘法卡链接改为站内地址 `/math/multiplication/`；此后只维护 `suphy` 一个仓库，推 `main` 同时部署门户与乘法站。旧 Pages 项目 `multiplication-master` 已删除，旧地址 https://multiplication-master.pages.dev/ 与自定义域名 mm.suphy.win（含 DNS 记录）已停用；旧仓库待归档，需在 GitHub 网页手动操作。
