# Graph Report - suphy  (2026-12-26)

## Corpus Check
- 82 files · ~74,702 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 4 file(s) not represented in the graph (top: (none) 4)

## Summary
- 646 nodes · 1543 edges · 25 communities (23 shown, 2 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 28 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- api/account.js
- multiplication.js
- maintenance.test.mjs
- Shell.vue
- build-fonts.py
- settings/settings.js
- hanzi-data.mjs
- portal/hanzi.js
- hanzi-tree.js
- piano.js
- profile.js
- initProjects
- core.js
- steps
- hanzi-library-editor.js
- logic.js
- pinyin.js
- addition.js
- theme.js
- package.json
- Multiplication Master 乘法表
- assets/account.js
- pokemon.js

## God Nodes (most connected - your core abstractions)
1. `onRequest()` - 31 edges
2. `failure()` - 25 edges
3. `json()` - 23 edges
4. `ensureSchema()` - 22 edges
5. `authorize()` - 21 edges
6. `onRequest()` - 16 edges
7. `now()` - 15 edges
8. `render()` - 14 edges
9. `onRequest()` - 14 edges
10. `createAccount()` - 13 edges

## Surprising Connections (you probably didn't know these)
- `账号与权限` --references--> `createAccount()`  [INFERRED]
  docs/maintenance-api.md → lib/sessions.mjs
- `音频 Audio` --references--> `chant()`  [INFERRED]
  docs/multiplication.md → assets/portal/multiplication.js
- `音频 Audio` --references--> `playAudio()`  [INFERRED]
  docs/multiplication.md → assets/portal/multiplication.js
- `onRequest()` --calls--> `ensureSchema()`  [EXTRACTED]
  functions/api/hanzi-data.js → lib/schema.mjs
- `onRequest()` --calls--> `applyOperations()`  [EXTRACTED]
  functions/api/hanzi.js → lib/hanzi-data.mjs

## Import Cycles
- None detected.

## Communities (25 total, 2 thin omitted)

### Community 0 - "api/account.js"
Cohesion: 0.05
Nodes (113): actAs(), manage(), number(), onRequest(), ruleNames, title(), userView(), onRequest() (+105 more)

### Community 1 - "multiplication.js"
Cohesion: 0.08
Nodes (66): answer(), buildPicker(), buildTable(), buildTowers(), cap(), cellX(), cellZ(), chant() (+58 more)

### Community 2 - "maintenance.test.mjs"
Cohesion: 0.06
Nodes (28): out, pages, onRequest(), statements, accountStatementsV7, accountStatementsV8, LEGACY_MEDIA_BASE, MEDIA_KEY_PATTERN (+20 more)

### Community 3 - "Shell.vue"
Cohesion: 0.06
Nodes (29): dependencies, element-plus@2.14.9, @lucide/vue@1.89.0, vue@3.5.47, description, devDependencies, vite@8.4.2, @vitejs/plugin-vue@6.1.1 (+21 more)

### Community 4 - "build-fonts.py"
Cohesion: 0.06
Nodes (20): 上传示意图, 更新, 汉字共享资料维护 API, 读取, 更新记录, Agent 接入, Suphy 资料维护 API, 账号与权限 (+12 more)

### Community 5 - "settings/settings.js"
Cohesion: 0.14
Nodes (33): actButtons(), api(), auditNames, byId(), copyToken(), dashboard, fillAccountProjects(), fillPermissions() (+25 more)

### Community 6 - "hanzi-data.mjs"
Cohesion: 0.13
Nodes (31): onRequest(), applyOperations(), detach(), removeNode(), setParent(), CatalogError, DATA_PATH, EDITABLE_FIELDS (+23 more)

### Community 7 - "portal/hanzi.js"
Cohesion: 0.20
Nodes (28): buildHanziCards(), buildHanziChains(), hzCardHtml(), hzCelebrate(), hzClosePop(), hzCornerChar(), hzDetailHtml(), hzDisplayChar() (+20 more)

### Community 8 - "hanzi-tree.js"
Cohesion: 0.19
Nodes (25): applyEdit(), availableCharacters(), button(), childrenOf(), closeContextMenu(), describe(), displayed(), element() (+17 more)

### Community 9 - "piano.js"
Cohesion: 0.28
Nodes (20): advance(), buildStrip(), curSong(), demoStep(), ensureAudio(), keyDown(), keyUp(), loadSong() (+12 more)

### Community 10 - "profile.js"
Cohesion: 0.26
Nodes (18): copyToken(), historyRow(), load(), node(), notice(), openView(), permissionNames, recheckAccount() (+10 more)

### Community 11 - "initProjects"
Cohesion: 0.21
Nodes (14): defaultProjects, projectIcons, byId(), initProjects(), parentOptions(), append(), projectEditor(), projectList() (+6 more)

### Community 12 - "core.js"
Cohesion: 0.29
Nodes (16): loadPortalProjects(), openFromAddress(), openTool(), projectCard(), projectControl(), projectDescription(), projectElement(), projectIcon() (+8 more)

### Community 13 - "steps"
Cohesion: 0.12
Nodes (16): jobs, test, name, on, pull_request, push, permissions, contents (+8 more)

### Community 14 - "hanzi-library-editor.js"
Cohesion: 0.22
Nodes (13): action(), adopt(), isCharacter(), notes(), openEditor(), pageLabel(), readStorage(), rebuild() (+5 more)

### Community 15 - "logic.js"
Cohesion: 0.33
Nodes (14): initLogic(), lgAllPlaced(), lgGenPuzzle(), lgGiven(), lgHintHTML(), lgNewPuzzle(), lgPuzzle(), lgRender() (+6 more)

### Community 16 - "pinyin.js"
Cohesion: 0.35
Nodes (14): initPinyin(), pyAudioName(), pyBuildCharts(), pyEl(), pyOptions(), pyPlayElement(), pyQuizFinish(), pyQuizPool() (+6 more)

### Community 17 - "addition.js"
Cohesion: 0.31
Nodes (9): answer(), cap(), dotsHTML(), newQuestion(), randInt(), renderEq(), setSel(), startQuiz() (+1 more)

### Community 18 - "theme.js"
Cohesion: 0.33
Nodes (7): apply(), groupOf(), load(), loadFont(), luminance(), showSaved(), valid()

### Community 19 - "package.json"
Cohesion: 0.22
Nodes (8): description, engines, node, name, private, scripts, test, type

### Community 20 - "Multiplication Master 乘法表"
Cohesion: 0.25
Nodes (7): Multiplication Master 乘法表, 历史记录 History, 如何继续开发 How to continue, 技术结构 Tech, 界面细节 Features, 这是什么 What it is, 部署 Deployment

### Community 21 - "assets/account.js"
Cohesion: 0.71
Nodes (6): actingBanner(), api(), finish(), notifySessionChange(), refresh(), start()

### Community 22 - "pokemon.js"
Cohesion: 0.83
Nodes (3): initPokemon(), pkBadges(), pkCard()

## Knowledge Gaps
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@vitejs/plugin-vue` connect `Shell.vue` to `maintenance.test.mjs`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Should `api/account.js` be split into smaller, more focused modules?**
  _Cohesion score 0.053203793661808926 - nodes in this community are weakly interconnected._
- **Why does `vite` connect `Shell.vue` to `maintenance.test.mjs`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Should `multiplication.js` be split into smaller, more focused modules?**
  _Cohesion score 0.07688828584350972 - nodes in this community are weakly interconnected._
- **Why does `projectIcons` connect `initProjects` to `api/account.js`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._
- **Should `maintenance.test.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.05725490196078432 - nodes in this community are weakly interconnected._
- **Should `Shell.vue` be split into smaller, more focused modules?**
  _Cohesion score 0.06219512195121951 - nodes in this community are weakly interconnected._