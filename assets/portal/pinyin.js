/* Pinyin page (view-pinyin): initials, finals, whole syllables, tones and a syllable table,
   laid out as tappable cells like the multiplication table. Tapping a cell reads it aloud
   with the device's Chinese speech voice. Pinyin colours follow the character cards:
   initial orange, medial yellow, final green (hzPinyinParts from hanzi.js). */
"use strict";

projectPages.add("pinyin");
views.pinyin = "view-pinyin";
ICONS.pinyin = '<svg class="lucide lucide-languages" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"> <path d="m5 8 6 6" /> <path d="m4 14 6-6 2-3" /> <path d="M2 5h12" /> <path d="M7 2h1" /> <path d="m22 22-5-10-5 10" /> <path d="M14 18h6" /> </svg>';

/* Each item: [pinyin, reading character, its pinyin, example word, its pinyin, English].
   The reading character is what the teacher says for the sound (b → 玻 bō). */
var PY_INITIALS = [
  ["唇音", "Lips", [
    ["b", "玻", "bō", "爸爸", "bàba", "dad"], ["p", "坡", "pō", "苹果", "píngguǒ", "apple"],
    ["m", "摸", "mō", "妈妈", "māma", "mum"], ["f", "佛", "fó", "飞机", "fēijī", "plane"]]],
  ["舌尖音", "Tongue tip", [
    ["d", "得", "dé", "大象", "dàxiàng", "elephant"], ["t", "特", "tè", "兔子", "tùzi", "rabbit"],
    ["n", "讷", "nè", "牛奶", "niúnǎi", "milk"], ["l", "勒", "lè", "老虎", "lǎohǔ", "tiger"]]],
  ["舌根音", "Back of tongue", [
    ["g", "哥", "gē", "哥哥", "gēge", "big brother"], ["k", "科", "kē", "蝌蚪", "kēdǒu", "tadpole"],
    ["h", "喝", "hē", "花朵", "huāduǒ", "flower"]]],
  ["舌面音", "Flat tongue", [
    ["j", "基", "jī", "鸡蛋", "jīdàn", "egg"], ["q", "欺", "qī", "气球", "qìqiú", "balloon"],
    ["x", "希", "xī", "西瓜", "xīguā", "watermelon"]]],
  ["翘舌音", "Curled tongue", [
    ["zh", "知", "zhī", "蜘蛛", "zhīzhū", "spider"], ["ch", "吃", "chī", "吃饭", "chīfàn", "eat"],
    ["sh", "诗", "shī", "狮子", "shīzi", "lion"], ["r", "日", "rì", "日出", "rìchū", "sunrise"]]],
  ["平舌音", "Flat tip", [
    ["z", "资", "zī", "自己", "zìjǐ", "oneself"], ["c", "雌", "cí", "刺猬", "cìwei", "hedgehog"],
    ["s", "思", "sī", "松鼠", "sōngshǔ", "squirrel"]]],
  ["y w", "y and w", [
    ["y", "衣", "yī", "月亮", "yuèliang", "moon"], ["w", "乌", "wū", "乌鸦", "wūyā", "crow"]]]
];

var PY_FINALS = [
  ["单韵母", "Simple", [
    ["a", "啊", "ā", "妈妈", "māma", "mum"], ["o", "喔", "ō", "公鸡喔喔", "gōngjī ōō", "rooster"],
    ["e", "鹅", "é", "白鹅", "bái'é", "goose"], ["i", "衣", "yī", "衣服", "yīfu", "clothes"],
    ["u", "乌", "wū", "乌龟", "wūguī", "tortoise"], ["ü", "鱼", "yú", "小鱼", "xiǎoyú", "little fish"]]],
  ["复韵母", "Compound", [
    ["ai", "爱", "ài", "白菜", "báicài", "cabbage"], ["ei", "诶", "ēi", "飞机", "fēijī", "plane"],
    ["ui", "威", "wēi", "乌龟", "wūguī", "tortoise"], ["ao", "熬", "áo", "小猫", "xiǎomāo", "kitten"],
    ["ou", "欧", "ōu", "小狗", "xiǎogǒu", "puppy"], ["iu", "优", "yōu", "牛奶", "niúnǎi", "milk"],
    ["ie", "耶", "yē", "树叶", "shùyè", "leaf"], ["üe", "约", "yuē", "月亮", "yuèliang", "moon"],
    ["er", "耳", "ěr", "耳朵", "ěrduo", "ear"]]],
  ["前鼻韵母", "Front nasal", [
    ["an", "安", "ān", "天安门", "Tiān'ānmén", "Tian'anmen"], ["en", "恩", "ēn", "门口", "ménkǒu", "doorway"],
    ["in", "因", "yīn", "音乐", "yīnyuè", "music"], ["un", "温", "wēn", "春天", "chūntiān", "spring"],
    ["ün", "晕", "yūn", "白云", "báiyún", "white cloud"]]],
  ["后鼻韵母", "Back nasal", [
    ["ang", "昂", "áng", "太阳", "tàiyáng", "sun"], ["eng", "灯", "dēng", "台灯", "táidēng", "desk lamp"],
    ["ing", "英", "yīng", "老鹰", "lǎoyīng", "eagle"], ["ong", "东", "dōng", "红色", "hóngsè", "red"]]]
];

var PY_WHOLE = [
  ["zhi", "知", "zhī", "知道", "zhīdào", "know"], ["chi", "吃", "chī", "吃饭", "chīfàn", "eat"],
  ["shi", "诗", "shī", "老师", "lǎoshī", "teacher"], ["ri", "日", "rì", "生日", "shēngrì", "birthday"],
  ["zi", "资", "zī", "写字", "xiězì", "write"], ["ci", "词", "cí", "生词", "shēngcí", "new word"],
  ["si", "思", "sī", "四个", "sì gè", "four"], ["yi", "衣", "yī", "一二", "yī èr", "one, two"],
  ["wu", "乌", "wū", "五个", "wǔ gè", "five"], ["yu", "鱼", "yú", "下雨", "xiàyǔ", "it rains"],
  ["ye", "耶", "yē", "爷爷", "yéye", "grandpa"], ["yue", "约", "yuē", "月亮", "yuèliang", "moon"],
  ["yuan", "圆", "yuán", "公园", "gōngyuán", "park"], ["yin", "因", "yīn", "阴天", "yīntiān", "cloudy"],
  ["yun", "云", "yún", "白云", "báiyún", "white cloud"], ["ying", "英", "yīng", "老鹰", "lǎoyīng", "eagle"]
];

/* Tones: one row per syllable, columns 1st–4th tone and neutral. */
var PY_TONE_HEADS = [
  ["一声", "1st", "55", "M4 6 L20 6"], ["二声", "2nd", "35", "M4 12 L20 4"],
  ["三声", "3rd", "214", "M4 9 L11 18 L20 5"], ["四声", "4th", "51", "M4 4 L20 18"], ["轻声", "Neutral", "", ""]
];
var PY_TONES = [
  ["ma", [["mā", "妈"], ["má", "麻"], ["mǎ", "马"], ["mà", "骂"], ["ma", "吗"]]],
  ["ba", [["bā", "八"], ["bá", "拔"], ["bǎ", "把"], ["bà", "爸"], ["ba", "吧"]]],
  ["yi", [["yī", "衣"], ["yí", "姨"], ["yǐ", "椅"], ["yì", "亿"], null]],
  ["wu", [["wū", "乌"], ["wú", "无"], ["wǔ", "五"], ["wù", "雾"], null]],
  ["yu", [["yū", "迂"], ["yú", "鱼"], ["yǔ", "雨"], ["yù", "玉"], null]],
  ["da", [["dā", "搭"], ["dá", "答"], ["dǎ", "打"], ["dà", "大"], null]],
  ["shu", [["shū", "书"], ["shú", "熟"], ["shǔ", "鼠"], ["shù", "树"], null]],
  ["hua", [["huā", "花"], ["huá", "滑"], null, ["huà", "画"], null]]
];

/* Syllable table: initials × simple finals. "" means the pair is not used in Mandarin. */
var PY_GRID_COLS = ["a", "o", "e", "i", "u", "ü"];
var PY_GRID = [
  ["b", [["bā", "八"], ["bō", "波"], "", ["bī", "逼"], ["bù", "布"], ""]],
  ["p", [["pā", "趴"], ["pō", "坡"], "", ["pī", "批"], ["pū", "扑"], ""]],
  ["m", [["mā", "妈"], ["mō", "摸"], "", ["mǐ", "米"], ["mù", "木"], ""]],
  ["f", [["fā", "发"], ["fó", "佛"], "", "", ["fū", "夫"], ""]],
  ["d", [["dà", "大"], "", ["dé", "得"], ["dī", "低"], ["dú", "读"], ""]],
  ["t", [["tā", "他"], "", ["tè", "特"], ["tī", "踢"], ["tù", "兔"], ""]],
  ["n", [["ná", "拿"], "", ["nè", "讷"], ["ní", "泥"], ["nǔ", "努"], ["nǚ", "女"]]],
  ["l", [["lā", "拉"], "", ["lè", "乐"], ["lí", "梨"], ["lù", "路"], ["lǜ", "绿"]]],
  ["g", [["gā", "嘎"], "", ["gē", "哥"], "", ["gū", "姑"], ""]],
  ["k", [["kā", "咖"], "", ["kē", "科"], "", ["kū", "哭"], ""]],
  ["h", [["hā", "哈"], "", ["hē", "喝"], "", ["hū", "呼"], ""]],
  ["j", ["", "", "", ["jī", "鸡"], "", ["jū", "居"]]],
  ["q", ["", "", "", ["qī", "七"], "", ["qū", "区"]]],
  ["x", ["", "", "", ["xī", "西"], "", ["xū", "需"]]],
  ["zh", [["zhā", "扎"], "", ["zhē", "遮"], ["zhī", "知"], ["zhū", "猪"], ""]],
  ["ch", [["chā", "叉"], "", ["chē", "车"], ["chī", "吃"], ["chū", "出"], ""]],
  ["sh", [["shā", "沙"], "", ["shé", "蛇"], ["shī", "诗"], ["shū", "书"], ""]],
  ["r", ["", "", ["rè", "热"], ["rì", "日"], ["rù", "入"], ""]],
  ["z", [["zá", "杂"], "", ["zé", "责"], ["zì", "字"], ["zū", "租"], ""]],
  ["c", [["cā", "擦"], "", ["cè", "册"], ["cí", "词"], ["cū", "粗"], ""]],
  ["s", [["sā", "撒"], "", ["sè", "色"], ["sī", "丝"], ["sū", "苏"], ""]],
  ["y", [["yā", "鸭"], "", ["yē", "椰"], ["yī", "衣"], "", ["yú", "鱼"]]],
  ["w", [["wā", "蛙"], ["wō", "窝"], "", "", ["wū", "乌"], ""]]
];

var PY_TIPS = {
  initials: ["声母要读得轻、短，后面带一点点元音，比如 b 读成「玻」。", "Say an initial short and light, with a hint of a vowel: b sounds like 玻 bō."],
  finals: ["韵母是音节里声母后面的部分，单韵母口形不变，复韵母口形要滑动。", "A final is what follows the initial. Hold the mouth still for simple finals and glide for compound ones."],
  whole: ["整体认读音节不用拼，看到就直接读出来。", "Whole syllables are not blended — just read them straight away."],
  tones: ["标调口诀：有 a 不放过，没 a 找 o、e，i、u 并列标在后，i 上标调把点抹。", "Tone marks go on a first, then o or e; in iu and ui the mark goes on the second letter."],
  grid: ["小 ü 见了 j、q、x、y，去掉两点还读 ü：ju、qu、xu、yu 里的 u 其实是 ü。", "After j, q, x and y, ü drops its dots: the u in ju, qu, xu and yu is still ü."]
};

var pyBuilt = false;
var pySpeaking = false;
var pySelected = null;

function pyEl(tag, className, text) {
  var element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

/* Coloured pinyin: kind "initial" and "final" colour the whole string; a syllable is split. */
function pyColored(text, kind) {
  var wrap = pyEl("span", "py-word");
  if (kind === "initial" || kind === "final") {
    wrap.append(pyEl("span", kind === "initial" ? "hz-py-i" : "hz-py-f", text));
    return wrap;
  }
  var parts = typeof hzPinyinParts === "function" ? hzPinyinParts(text) : null;
  if (!parts) { wrap.textContent = text; return wrap; }
  if (parts.initial) wrap.append(pyEl("span", "hz-py-i", parts.initial));
  if (parts.medial) wrap.append(pyEl("span", "hz-py-m", parts.medial));
  if (parts.final) wrap.append(pyEl("span", "hz-py-f", parts.final));
  return wrap;
}

function pyVoice() {
  var synthesis = window.speechSynthesis;
  if (!synthesis) return null;
  var voices = synthesis.getVoices().filter(function (voice) { return /^zh(?:[-_]|$)/i.test(voice.lang); });
  return voices.find(function (voice) { return /^zh[-_]CN$/i.test(voice.lang); }) || voices[0] || null;
}

function pySpeak(text) {
  var note = document.getElementById("py-audio-note");
  var voice = pyVoice();
  if (!voice) {
    note.textContent = "此设备没有可用的中文语音 · Chinese speech is unavailable on this device.";
    return;
  }
  note.textContent = "";
  window.speechSynthesis.cancel();
  var utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.rate = 0.8;
  pySpeaking = true;
  utterance.onend = function () { pySpeaking = false; };
  window.speechSynthesis.speak(utterance);
}

function stopPinyin() {
  if (pySpeaking && window.speechSynthesis) window.speechSynthesis.cancel();
  pySpeaking = false;
}

/* Show one item in the detail panel and read it aloud. */
function pySelect(cell, info, speak) {
  if (pySelected) pySelected.classList.remove("selected");
  pySelected = cell;
  cell.classList.add("selected");
  var grid = cell.closest(".py-grid");
  if (grid) {
    grid.querySelectorAll(".hl-row, .hl-col, .head-hl").forEach(function (other) {
      other.classList.remove("hl-row", "hl-col", "head-hl");
    });
    if (cell.dataset.row) {
      grid.querySelectorAll('[data-row="' + cell.dataset.row + '"]').forEach(function (other) { other.classList.add("hl-row"); });
      grid.querySelectorAll('[data-col="' + cell.dataset.col + '"]').forEach(function (other) { other.classList.add("hl-col"); });
      grid.querySelectorAll('[data-head-row="' + cell.dataset.row + '"], [data-head-col="' + cell.dataset.col + '"]').forEach(function (head) {
        head.classList.add("head-hl");
      });
    }
  }
  var detail = document.getElementById("py-detail");
  var big = detail.querySelector(".py-big");
  big.replaceChildren(pyColored(info.py, info.kind));
  detail.querySelector(".py-kind").textContent = info.label;
  var read = detail.querySelector(".py-read");
  read.replaceChildren();
  if (info.char) {
    read.append(pyEl("span", "py-lab", "读作 "), pyEl("b", "py-han", info.char), " ", pyColored(info.charPy));
  }
  var word = detail.querySelector(".py-example");
  word.replaceChildren();
  if (info.word) {
    word.append(pyEl("span", "py-lab", "例词 "), pyEl("b", "py-han", info.word), " ", pyEl("span", "py-wordpy", info.wordPy), pyEl("span", "en", " · " + info.en));
  }
  // The panel's own rule is shown below; repeat nothing here.
  var panelTip = document.getElementById("py-panel-tip").textContent;
  detail.querySelector(".py-tip").textContent = info.tip && info.tip !== panelTip ? info.tip : "";
  var buttons = detail.querySelectorAll(".speak-btn");
  buttons[0].onclick = function () { pySpeak(info.char); };
  buttons[1].hidden = !info.word;
  buttons[1].onclick = function () { pySpeak(info.word); };
  if (speak) pySpeak(info.char);
}

function pyCell(className, info) {
  var cell = pyEl("button", "cell " + className);
  cell.type = "button";
  cell.append(pyColored(info.py, info.kind));
  if (info.char) {
    var sub = pyEl("span", "py-sub");
    sub.append(pyEl("span", "py-han", info.char), " " + info.charPy);
    cell.append(sub);
  }
  cell.setAttribute("aria-label", info.py + " " + (info.char || ""));
  cell.pyInfo = info;
  cell.addEventListener("click", function () { pySelect(cell, info, true); });
  return cell;
}

function pyItem(row, kind, label, tip) {
  return { py: row[0], char: row[1], charPy: row[2], word: row[3], wordPy: row[4], en: row[5], kind: kind, label: label, tip: tip };
}

/* Groups as rows: a head cell with the group name, then the items. */
function pyGroupGrid(groups, kind, label, tip) {
  var grid = pyEl("div", "py-grid py-groups");
  groups.forEach(function (group) {
    var row = pyEl("div", "py-row");
    var head = pyEl("div", "cell head", group[0]);
    head.append(pyEl("small", "", group[1]));
    var items = pyEl("div", "py-items");
    row.append(head, items);
    group[2].forEach(function (item) {
      var extra = "";
      if (item[0] === "eng" || item[0] === "ong") extra = item[0] + " 不单独成字，听「" + item[1] + " " + item[2] + "」后半部分。";
      items.append(pyCell("", pyItem(item, kind, label, extra || tip)));
    });
    grid.append(row);
  });
  return grid;
}

function pyWholeGrid() {
  var grid = pyEl("div", "py-grid py-flat");
  PY_WHOLE.forEach(function (item) {
    grid.append(pyCell("whole", pyItem(item, "syllable", "整体认读音节 · Whole syllable", PY_TIPS.whole[0])));
  });
  return grid;
}

function pyToneSvg(path) {
  if (!path) return null;
  var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 22");
  svg.setAttribute("class", "py-contour");
  svg.setAttribute("aria-hidden", "true");
  var line = document.createElementNS("http://www.w3.org/2000/svg", "path");
  line.setAttribute("d", path);
  svg.append(line);
  return svg;
}

/* A table with heads on top and on the left, cross-highlighted like the times table. */
function pyCrossGrid(cols, rows, head, label, tip) {
  var grid = pyEl("div", "py-grid py-cross");
  grid.style.setProperty("--py-cols", cols.length);
  var corner = pyEl("div", "cell head corner", head);
  grid.append(corner);
  cols.forEach(function (col, index) {
    var cell = pyEl("div", "cell head");
    cell.dataset.headCol = String(index);
    if (Array.isArray(col)) {
      cell.append(pyEl("span", "", col[0]));
      var svg = pyToneSvg(col[3]);
      if (svg) cell.append(svg);
      cell.append(pyEl("small", "", col[1] + (col[2] ? " · " + col[2] : "")));
    } else {
      cell.append(pyColored(col, "final"));
    }
    grid.append(cell);
  });
  rows.forEach(function (row, r) {
    var rowHead = pyEl("div", "cell head");
    rowHead.dataset.headRow = String(r);
    rowHead.append(head === "声调" ? pyColored(row[0]) : pyColored(row[0], "initial"));
    grid.append(rowHead);
    row[1].forEach(function (entry, c) {
      if (!entry) {
        var blank = pyEl("div", "cell blank");
        blank.dataset.row = String(r);
        blank.dataset.col = String(c);
        grid.append(blank);
        return;
      }
      var plain = Array.from(entry[0], function (c) { return HZ_BASE[c] || c; }).join("");
      var whole = head !== "声调" && PY_WHOLE.some(function (item) { return item[0] === plain; });
      var dotless = head !== "声调" && PY_GRID_COLS[c] === "ü" && "jqxy".indexOf(row[0]) >= 0;
      var info = { py: entry[0], char: entry[1], charPy: entry[0], kind: "syllable", label: label,
        tip: dotless ? PY_TIPS.grid[0] : whole ? "这是整体认读音节，直接读，不用拼。" : tip };
      var cell = pyCell((whole ? "whole " : "") + (dotless ? "dotless" : ""), info);
      cell.replaceChildren(pyColored(entry[0]), pyEl("span", "py-han py-sub", entry[1]));
      cell.pyInfo = info;
      cell.dataset.row = String(r);
      cell.dataset.col = String(c);
      grid.append(cell);
    });
  });
  return grid;
}

var PY_PANELS = [
  ["initials", "声母", "Initials", "23 个声母（含 y、w）", "23 initials, including y and w",
    function () { return pyGroupGrid(PY_INITIALS, "initial", "声母 · Initial", PY_TIPS.initials[0]); }],
  ["finals", "韵母", "Finals", "24 个韵母：单韵母、复韵母、鼻韵母", "24 finals: simple, compound and nasal",
    function () { return pyGroupGrid(PY_FINALS, "final", "韵母 · Final", PY_TIPS.finals[0]); }],
  ["whole", "整体认读", "Whole Syllables", "16 个整体认读音节", "16 syllables read as a whole", pyWholeGrid],
  ["tones", "声调", "Tones", "四个声调和轻声", "Four tones and the neutral tone",
    function () { return pyCrossGrid(PY_TONE_HEADS, PY_TONES, "声调", "声调 · Tone", PY_TIPS.tones[0]); }],
  ["grid", "拼读表", "Syllable Table", "声母 × 单韵母，拼一拼", "Blend each initial with each simple final",
    function () { return pyCrossGrid(PY_GRID_COLS, PY_GRID, "拼", "音节 · Syllable", "声母轻短，韵母响亮，两音相连猛一碰。"); }]
];

function pyShowPanel(id) {
  document.querySelectorAll("#view-pinyin .tab-btn").forEach(function (tab) {
    tab.setAttribute("aria-selected", String(tab.dataset.tab === id));
  });
  document.querySelectorAll("#view-pinyin .mul-panel").forEach(function (panel) {
    panel.classList.toggle("active", panel.dataset.panel === id);
  });
  document.getElementById("py-panel-tip").textContent = PY_TIPS[id][0];
  document.getElementById("py-panel-tip-en").textContent = PY_TIPS[id][1];
  // Select the first cell without speaking: speech starts with the child's own tap.
  var first = document.querySelector("#view-pinyin .mul-panel.active button.cell");
  if (first) pySelect(first, first.pyInfo, false);
}

function initPinyin() {
  if (pyBuilt) return;
  pyBuilt = true;
  var tabs = document.getElementById("py-tabs");
  var panels = document.getElementById("py-panels");
  PY_PANELS.forEach(function (entry, index) {
    var tab = pyEl("button", "tab-btn", entry[1]);
    tab.type = "button";
    tab.setAttribute("role", "tab");
    tab.dataset.tab = entry[0];
    tab.append(pyEl("small", "", entry[2]));
    tab.addEventListener("click", function () { pyShowPanel(entry[0]); });
    tabs.append(tab);
    var panel = pyEl("section", "mul-panel" + (index ? "" : " active"));
    panel.dataset.panel = entry[0];
    panel.setAttribute("role", "tabpanel");
    var head = pyEl("div", "sec-head");
    var title = pyEl("h2", "", entry[1] + " ");
    title.append(pyEl("span", "en", entry[2]));
    head.append(title, pyEl("p", "", entry[3] + " · " + entry[4]));
    var card = pyEl("div", "grid-card");
    card.append(entry[5]());
    panel.append(head, card);
    panels.append(panel);
  });
  pyShowPanel("initials");
}

document.addEventListener("click", function (event) {
  var target = event.target.closest("[data-page], [data-go]");
  if (!target) return;
  if (target.dataset.page === "pinyin") initPinyin();
  else stopPinyin();
});
document.addEventListener("DOMContentLoaded", function () {
  if (document.getElementById("view-pinyin").classList.contains("on")) initPinyin();
});
