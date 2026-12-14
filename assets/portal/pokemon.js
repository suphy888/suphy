/* Pokémon first partners field guide. Loaded by index.html in order; sections share globals. */
"use strict";

/* ================= Pokémon — First Partners =================
   Official artwork hosted on the same R2 bucket as the rest of
   the site's media. Each region has three first partners, always
   in Grass / Fire / Water order. Cards are built once, the first
   time the page opens.                                       */
var POKE_IMG_BASE = "/media/";
var POKE_TYPE_LABEL = {
  grass: '草 <span class="en">Grass</span>',
  fire: '火 <span class="en">Fire</span>',
  water: '水 <span class="en">Water</span>',
  electric: '电 <span class="en">Electric</span>',
  flying: '飞行 <span class="en">Flying</span>'
};
/* A mon's type field is one type key, or an array of keys for
   dual-type Pokémon (e.g. Zapdos: Electric + Flying). */
function pkBadges(t) {
  var list = Array.isArray(t) ? t : [t];
  return list.map(function (x) {
    return '<span class="type-badge ' + x + '">' + POKE_TYPE_LABEL[x] + "</span>";
  }).join("");
}
/* Personality notes, keyed by English name: [brief, detail].
   The brief shows on the card; the detail opens in an expanding
   area under the badges on hover (mouse) or tap (touch). */
var POKE_TRAITS = {
  Bulbasaur: ["沉稳忠诚", "性格沉稳，是小伙伴里的和事佬；背上的种子越长越大，说明它在慢慢长大。"],
  Charmander: ["勇敢重感情", "勇敢又重感情，尾巴上的火苗就是它的心情——火烧得旺说明它精神好，火变小了说明它难过或累了。"],
  Squirtle: ["调皮爱耍酷", "调皮又爱耍酷，动画里还当过戴墨镜的杰尼龟小队队长，喷水功夫一流。"],
  Chikorita: ["粘人爱撒娇", "特别黏人，喜欢往训练家怀里扑，头上的叶子会散发出让人安心的香气。"],
  Cyndaquil: ["胆小易受惊", "胆子很小，一受惊背上的火焰就会噌地冒出来；平时总把身体缩成一团。"],
  Totodile: ["活泼爱咬东西", "活泼好动，看到什么都想咬一口，连训练家的手指也不放过，其实只是在玩。"],
  Treecko: ["冷静酷酷的", "冷静又酷酷的，不爱多说话，爬树是一把好手，尾巴像扇子一样。"],
  Torchic: ["黏人爱跟着人", "喜欢黏着训练家走，走到哪跟到哪；受到惊吓时会喷出火球。"],
  Mudkip: ["憨厚爱玩水", "憨厚老实，最爱玩水，头上的鳍能感应水流和空气的变化。"],
  Turtwig: ["温顺稳重", "温顺稳重，背上的小苗会晒太阳长大，性格像个小大人。"],
  Chimchar: ["活泼但有点胆小", "活泼好动，但一开始有点胆小自卑；屁股上的火焰越烧越旺，说明它越战越勇。"],
  Piplup: ["骄傲好胜", "骄傲又好胜，最讨厌别人说它可爱，走路总爱挺着胸脯。"],
  Snivy: ["自信有点高傲", "自信满满，走路带风，脖子上的叶子一甩就很神气，输了也不肯低头。"],
  Tepig: ["开朗贪吃", "开朗贪吃，鼻子会喷火，饿了就到处找吃的，吃饱了就呼呼大睡。"],
  Oshawott: ["爱表现好胜", "爱表现、好胜心强，肚子上的贝壳是它的宝贝武器，输了会偷偷练。"],
  Chespin: ["好奇爱恶作剧", "好奇心旺盛，爱搞小恶作剧，头上的刺其实软软的，摸起来很舒服。"],
  Fennekin: ["爱干净又挑食", "爱干净，耳朵会散热，最爱吃小树枝，对食物很挑剔。"],
  Froakie: ["冷静独来独往", "冷静沉着，喜欢独来独往，脖子上的泡沫能保护它，跳得又高又远。"],
  Rowlet: ["迷糊爱打盹", "迷迷糊糊的，经常飞着飞着就打盹，肚子圆圆的，叫声软软的。"],
  Litten: ["高冷不爱亲近", "高冷又独立，不爱让人摸，但心里其实很在乎训练家，偷偷跟在后面。"],
  Popplio: ["爱表演爱掌声", "天生的小演员，爱吹泡泡表演，最喜欢观众的掌声，越夸越起劲。"],
  Grookey: ["好奇爱敲东西", "好奇心爆棚，拿到什么都想敲一敲打鼓，敲出来的节奏能让草长得更快。"],
  Scorbunny: ["精力旺盛爱跑", "精力旺盛得停不下来，整天跑来跑去，脚底热起来就能踢出火球。"],
  Sobble: ["胆小爱哭", "胆小又爱哭，一害怕就哭，眼泪有麻痹效果，哭完就隐身躲起来。"],
  Sprigatito: ["任性爱撒娇", "任性又爱撒娇，心情好的时候会用叶子香味哄人，生气了就躲起来不理人。"],
  Fuecoco: ["乐天爱吃", "乐天派大吃货，整天笑眯眯的，头上的火苗一晃一晃，肚子一饿就到处找吃的。"],
  Quaxly: ["认真爱干净", "认真又爱干净，头上的毛要梳得整整齐齐，做事一丝不苟，像个小绅士。"],
  Pikachu: ["忠诚倔强好胜", "忠诚又倔强，好胜心特别强，当年死活不肯进化成雷丘；脸颊能存电，生气时会放出十万伏特。"],
  Raichu: ["温顺爱放电", "温顺亲人，尾巴插进地里就能把身体里的电放掉，尾巴越长电量越足。"],
  Jolteon: ["暴躁易怒", "脾气暴躁，一生气全身的针毛就竖起来噼啪放电，连自己人都怕它三分。"],
  Electabuzz: ["好斗爱放电", "好斗又爱放电，看到带电的东西就兴奋，输了电会从角上漏出来。"],
  Zapdos: ["高傲的传说之鸟", "高傲的传说宝可梦，飞过的地方会响起雷声，平时住在雷云里，很少露面。"],
  Luxray: ["威严目光如电", "威严十足，眼睛能看穿墙壁，一眼就能找到躲起来的猎物，是族群里的首领。"]
};
/* Base stat totals (HP + Attack + Defense + Sp. Atk + Sp. Def +
   Speed), keyed by English name. The card bar is drawn out of 600. */
var POKE_POWER = {
  Bulbasaur: 318, Charmander: 309, Squirtle: 314,
  Chikorita: 318, Cyndaquil: 309, Totodile: 314,
  Treecko: 310, Torchic: 310, Mudkip: 310,
  Turtwig: 318, Chimchar: 309, Piplup: 314,
  Snivy: 308, Tepig: 308, Oshawott: 308,
  Chespin: 313, Fennekin: 307, Froakie: 314,
  Rowlet: 320, Litten: 320, Popplio: 320,
  Grookey: 310, Scorbunny: 310, Sobble: 310,
  Sprigatito: 310, Fuecoco: 310, Quaxly: 310,
  Pikachu: 320, Raichu: 485, Jolteon: 525,
  Electabuzz: 490, Zapdos: 580, Luxray: 523
};
function pkCard(m, metaText) {
  var t = POKE_TRAITS[m[1]];
  var trait = t ?
    '<div class="pk-trait">' + t[0] + "</div>" +
    '<div class="pk-detail"><div class="pk-detail-in"><p>' + t[1] + "</p></div></div>" : "";
  var pw = POKE_POWER[m[1]];
  var power = pw ?
    '<div class="pk-power"><div class="pk-power-row">' +
    '<span class="pk-power-lab">战力 <span class="en">Power</span></span>' +
    '<span class="pk-power-num">' + pw + "</span></div>" +
    '<div class="pk-bar"><i style="width:' + Math.round(pw / 600 * 100) + '%"></i></div></div>' : "";
  return '<div class="pk-card">' +
    '<div class="pk-stage"><img src="' + POKE_IMG_BASE + "poke-" + m[1].toLowerCase() + '.png" alt="' + m[0] + " " + m[1] + '" loading="lazy"></div>' +
    '<div class="pk-name">' + m[0] + "</div>" +
    '<div class="pk-en en">' + m[1] + "</div>" +
    '<div class="pk-meta">' + pkBadges(m[2]) +
    '<span class="pk-region">' + metaText + "</span></div>" +
    power +
    trait +
  "</div>";
}
var POKE_REGIONS = [
  { zh: "关东", en: "Kanto", year: 1996, mons: [
    ["妙蛙种子", "Bulbasaur", "grass"], ["小火龙", "Charmander", "fire"], ["杰尼龟", "Squirtle", "water"] ] },
  { zh: "城都", en: "Johto", year: 1999, mons: [
    ["菊草叶", "Chikorita", "grass"], ["火球鼠", "Cyndaquil", "fire"], ["小锯鳄", "Totodile", "water"] ] },
  { zh: "丰缘", en: "Hoenn", year: 2002, mons: [
    ["木守宫", "Treecko", "grass"], ["火稚鸡", "Torchic", "fire"], ["水跃鱼", "Mudkip", "water"] ] },
  { zh: "神奥", en: "Sinnoh", year: 2006, mons: [
    ["草苗龟", "Turtwig", "grass"], ["小火焰猴", "Chimchar", "fire"], ["波加曼", "Piplup", "water"] ] },
  { zh: "合众", en: "Unova", year: 2010, mons: [
    ["藤藤蛇", "Snivy", "grass"], ["暖暖猪", "Tepig", "fire"], ["水水獭", "Oshawott", "water"] ] },
  { zh: "卡洛斯", en: "Kalos", year: 2013, mons: [
    ["哈力栗", "Chespin", "grass"], ["火狐狸", "Fennekin", "fire"], ["呱呱泡蛙", "Froakie", "water"] ] },
  { zh: "阿罗拉", en: "Alola", year: 2016, mons: [
    ["木木枭", "Rowlet", "grass"], ["火斑喵", "Litten", "fire"], ["球球海狮", "Popplio", "water"] ] },
  { zh: "伽勒尔", en: "Galar", year: 2019, mons: [
    ["敲音猴", "Grookey", "grass"], ["炎兔儿", "Scorbunny", "fire"], ["泪眼蜥", "Sobble", "water"] ] },
  { zh: "帕底亚", en: "Paldea", year: 2022, mons: [
    ["新叶喵", "Sprigatito", "grass"], ["呆火鳄", "Fuecoco", "fire"], ["润水鸭", "Quaxly", "water"] ] }
];
/* Extra group after the nine regions: classic Electric Pokémon.
   They are not first partners, so they get their own group. */
var POKE_ELECTRIC = [
  ["皮卡丘", "Pikachu", "electric"], ["雷丘", "Raichu", "electric"], ["雷伊布", "Jolteon", "electric"],
  ["电击兽", "Electabuzz", "electric"], ["闪电鸟", "Zapdos", ["electric", "flying"]], ["伦琴猫", "Luxray", "electric"]
];

var pkBuilt = false;
function initPokemon() {
  if (pkBuilt) return;
  pkBuilt = true;
  var host = document.getElementById("pokemon-groups");
  var html = "";
  POKE_REGIONS.forEach(function (r) {
    html += '<h2 class="sec">' + r.zh + ' <span class="en">' + r.en + " · " + r.year + "</span></h2>" +
      '<div class="pk-grid">';
    r.mons.forEach(function (m) {
      html += pkCard(m, r.zh + " " + r.en + " · " + r.year);
    });
    html += "</div>";
  });
  html += '<h2 class="sec">电属性 <span class="en">Electric</span></h2>' +
    '<p class="sec-note">经典电属性宝可梦。<span class="en"> Classic Electric Pokémon.</span></p>' +
    '<div class="pk-grid">';
  POKE_ELECTRIC.forEach(function (m) {
    html += pkCard(m, "电属性 Electric");
  });
  html += "</div>";
  host.innerHTML = html;
  /* Detail personality: mouse hover opens it and leaving closes
     it; on touch (and keyboard) a tap toggles it, and opening one
     card closes any other. */
  var pkCards = host.querySelectorAll(".pk-card");
  Array.prototype.forEach.call(pkCards, function (card) {
    card.setAttribute("tabindex", "0");
    card.addEventListener("pointerenter", function (e) {
      if (e.pointerType === "mouse") card.classList.add("open");
    });
    card.addEventListener("pointerleave", function (e) {
      if (e.pointerType === "mouse") card.classList.remove("open");
    });
    card.addEventListener("click", function (e) {
      if (e.pointerType === "mouse") return;
      var willOpen = !card.classList.contains("open");
      Array.prototype.forEach.call(pkCards, function (c) { c.classList.remove("open"); });
      if (willOpen) card.classList.add("open");
    });
    card.addEventListener("focus", function () { card.classList.add("open"); });
    card.addEventListener("blur", function () { card.classList.remove("open"); });
  });
}
