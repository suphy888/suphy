# Graph Report - suphy  (2026-12-26)

## Corpus Check
- 83 files · ~77,256 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 4 file(s) not represented in the graph (top: (none) 4)

## Summary
- 955 nodes · 2300 edges · 42 communities (39 shown, 3 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 39 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- toRgb
- multiplication.js
- shell.js
- ms
- Hr
- kc
- settings/settings.js
- toOklch
- Shell.vue
- fl
- ho
- rt
- build-fonts.py
- Ii
- api/account.js
- maintenance.test.mjs
- M
- portal/hanzi.js
- hanzi-tree.js
- e
- setup
- xe
- piano.js
- schema.mjs
- xt
- profile.js
- core.js
- steps
- hanzi-library-editor.js
- logic.js
- pinyin.js
- vt
- Ee
- .closestPointToPoint
- addition.js
- theme.js
- package.json
- _n
- assets/account.js
- pokemon.js

## God Nodes (most connected - your core abstractions)
1. `e()` - 33 edges
2. `onRequest()` - 31 edges
3. `Ii()` - 30 edges
4. `failure()` - 25 edges
5. `json()` - 23 edges
6. `ensureSchema()` - 22 edges
7. `authorize()` - 21 edges
8. `M()` - 16 edges
9. `setup()` - 16 edges
10. `onRequest()` - 16 edges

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

## Communities (42 total, 3 thin omitted)

### Community 0 - "toRgb"
Cohesion: 0.20
Nodes (10): brighten(), getBrightness(), getLuminance(), isDark(), isLight(), mix(), onBackground(), shade() (+2 more)

### Community 1 - "multiplication.js"
Cohesion: 0.06
Nodes (73): answer(), buildPicker(), buildTable(), buildTowers(), cap(), cellX(), cellZ(), chant() (+65 more)

### Community 2 - "shell.js"
Cohesion: 0.08
Nodes (14): B(), dep(), Ds(), El(), jo(), kr(), lt(), or() (+6 more)

### Community 3 - "ms"
Cohesion: 0.29
Nodes (8): gs(), hs(), is(), ms(), os(), ts(), vs(), Xo()

### Community 4 - "Hr"
Cohesion: 0.33
Nodes (6): dc(), Hr(), jl(), Xr(), Yr(), z()

### Community 5 - "kc"
Cohesion: 0.09
Nodes (29): Ac(), bc(), _c(), equals(), Fc(), Ic(), jc(), kc() (+21 more)

### Community 6 - "settings/settings.js"
Cohesion: 0.14
Nodes (33): actButtons(), api(), auditNames, byId(), copyToken(), dashboard, fillAccountProjects(), fillPermissions() (+25 more)

### Community 7 - "toOklch"
Cohesion: 0.40
Nodes (5): gl(), _l(), Pc(), toOklch(), toOklchString()

### Community 8 - "Shell.vue"
Cohesion: 0.06
Nodes (29): dependencies, element-plus@2.14.9, @lucide/vue@1.89.0, vue@3.5.47, description, devDependencies, vite@8.4.2, @vitejs/plugin-vue@6.1.1 (+21 more)

### Community 9 - "fl"
Cohesion: 0.50
Nodes (4): dl(), fl(), ml(), pl()

### Community 10 - "ho"
Cohesion: 0.50
Nodes (4): fo(), ho(), po(), vo()

### Community 13 - "build-fonts.py"
Cohesion: 0.06
Nodes (20): 上传示意图, 更新, 汉字共享资料维护 API, 读取, 更新记录, Agent 接入, Suphy 资料维护 API, 账号与权限 (+12 more)

### Community 15 - "Ii"
Cohesion: 0.08
Nodes (32): bi(), ca(), _e(), ei(), er(), fa(), Fi(), gi() (+24 more)

### Community 17 - "api/account.js"
Cohesion: 0.05
Nodes (113): actAs(), manage(), number(), onRequest(), ruleNames, title(), userView(), onRequest() (+105 more)

### Community 18 - "maintenance.test.mjs"
Cohesion: 0.05
Nodes (49): out, pages, onRequest(), onRequest(), applyOperations(), detach(), removeNode(), setParent() (+41 more)

### Community 20 - "M"
Cohesion: 0.08
Nodes (42): A(), ar(), bt(), concat(), constructor(), ct(), deleteProperty(), dt() (+34 more)

### Community 26 - "portal/hanzi.js"
Cohesion: 0.20
Nodes (28): buildHanziCards(), buildHanziChains(), hzCardHtml(), hzCelebrate(), hzClosePop(), hzCornerChar(), hzDetailHtml(), hzDisplayChar() (+20 more)

### Community 31 - "hanzi-tree.js"
Cohesion: 0.19
Nodes (25): applyEdit(), availableCharacters(), button(), childrenOf(), closeContextMenu(), describe(), displayed(), element() (+17 more)

### Community 34 - "e"
Cohesion: 0.09
Nodes (34): analogous(), Cc(), clone(), complement(), darken(), desaturate(), e(), Ec() (+26 more)

### Community 39 - "setup"
Cohesion: 0.13
Nodes (20): An(), Bs(), da(), Dn(), ea(), F(), G(), In() (+12 more)

### Community 40 - "xe"
Cohesion: 0.67
Nodes (3): lo(), uo(), xe()

### Community 46 - "piano.js"
Cohesion: 0.28
Nodes (20): advance(), buildStrip(), curSong(), demoStep(), ensureAudio(), keyDown(), keyUp(), loadSong() (+12 more)

### Community 47 - "schema.mjs"
Cohesion: 0.11
Nodes (24): defaultProjects, projectIcons, byId(), initProjects(), parentOptions(), append(), projectEditor(), projectList() (+16 more)

### Community 50 - "xt"
Cohesion: 0.22
Nodes (9): Be(), He(), notify(), pop(), push(), shift(), splice(), unshift() (+1 more)

### Community 55 - "profile.js"
Cohesion: 0.26
Nodes (18): copyToken(), historyRow(), load(), node(), notice(), openView(), permissionNames, recheckAccount() (+10 more)

### Community 61 - "core.js"
Cohesion: 0.29
Nodes (16): loadPortalProjects(), openFromAddress(), openTool(), projectCard(), projectControl(), projectDescription(), projectElement(), projectIcon() (+8 more)

### Community 66 - "steps"
Cohesion: 0.12
Nodes (16): jobs, test, name, on, pull_request, push, permissions, contents (+8 more)

### Community 67 - "hanzi-library-editor.js"
Cohesion: 0.22
Nodes (13): action(), adopt(), isCharacter(), notes(), openEditor(), pageLabel(), readStorage(), rebuild() (+5 more)

### Community 72 - "logic.js"
Cohesion: 0.33
Nodes (14): initLogic(), lgAllPlaced(), lgGenPuzzle(), lgGiven(), lgHintHTML(), lgNewPuzzle(), lgPuzzle(), lgRender() (+6 more)

### Community 73 - "pinyin.js"
Cohesion: 0.35
Nodes (14): initPinyin(), pyAudioName(), pyBuildCharts(), pyEl(), pyOptions(), pyPlayElement(), pyQuizFinish(), pyQuizPool() (+6 more)

### Community 75 - "vt"
Cohesion: 0.18
Nodes (15): entries(), every(), filter(), find(), findIndex(), findLast(), findLastIndex(), forEach() (+7 more)

### Community 80 - "Ee"
Cohesion: 0.15
Nodes (16): ba(), Ce(), ci(), De(), Ee(), hi(), Je(), mi() (+8 more)

### Community 81 - ".closestPointToPoint"
Cohesion: 0.29
Nodes (8): dirty(), Ge(), Ke(), resume(), run(), runIfDirty(), trigger(), Ue()

### Community 89 - "addition.js"
Cohesion: 0.31
Nodes (9): answer(), cap(), dotsHTML(), newQuestion(), randInt(), renderEq(), setSel(), startQuiz() (+1 more)

### Community 98 - "theme.js"
Cohesion: 0.33
Nodes (7): apply(), groupOf(), load(), loadFont(), luminance(), showSaved(), valid()

### Community 108 - "package.json"
Cohesion: 0.22
Nodes (8): description, engines, node, name, private, scripts, test, type

### Community 109 - "_n"
Cohesion: 0.10
Nodes (31): Aa(), ai(), Bn(), dr(), fr(), ga(), gn(), Gr() (+23 more)

### Community 116 - "assets/account.js"
Cohesion: 0.71
Nodes (6): actingBanner(), api(), finish(), notifySessionChange(), refresh(), start()

### Community 128 - "pokemon.js"
Cohesion: 0.83
Nodes (3): initPokemon(), pkBadges(), pkCard()

## Knowledge Gaps
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@vitejs/plugin-vue` connect `Shell.vue` to `maintenance.test.mjs`?**
  _High betweenness centrality (0.013) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `e()` (e.g. with `constructor()` and `lr()`) actually correct?**
  _`e()` has 3 INFERRED edges - model-reasoned connections that need verification._
- **Should `multiplication.js` be split into smaller, more focused modules?**
  _Cohesion score 0.06414414414414414 - nodes in this community are weakly interconnected._
- **Why does `vite` connect `Shell.vue` to `maintenance.test.mjs`?**
  _High betweenness centrality (0.013) - this node is a cross-community bridge._
- **Should `shell.js` be split into smaller, more focused modules?**
  _Cohesion score 0.07956989247311828 - nodes in this community are weakly interconnected._
- **Why does `projectIcons` connect `schema.mjs` to `api/account.js`?**
  _High betweenness centrality (0.011) - this node is a cross-community bridge._
- **Should `kc` be split into smaller, more focused modules?**
  _Cohesion score 0.08620689655172414 - nodes in this community are weakly interconnected._