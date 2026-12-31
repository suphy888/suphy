// The initial project tree also lets the portal work when the API is unavailable.
export const defaultProjects = [
  ["math", "math", "数学", "Math", "乘法、加法，还有更多计算练习。", "Multiplication, addition and more number practice.", null],
  ["multiplication", "times", "乘法", "Multiplication", "乘法表、背口诀、3D 筹码塔和小测验。", "Times tables, chants, a 3D chip tower and quizzes.", "math"],
  ["addition", "plus", "加法", "Addition", "加法表、凑十法和小测验。", "Addition table, make-a-ten tricks and a quiz.", "math"],
  ["logic", "logic", "逻辑", "Logic", "填圈圈：让两个彩环上的数字加起来一样多。", "Fill the loops: make both coloured loops add up to the target.", "math"],
  ["music", "music", "音乐", "Music", "钢琴入门，跟着小手弹第一首歌。", "First piano steps — follow the little hand and play your first song.", null],
  ["piano", "piano", "钢琴", "Piano", "最简单的练习曲，动态示范指法，带发音跟着弹。", "The easiest first songs, a moving hand shows the fingers, with sound.", "music"],
  ["mandarin", "mandarin", "中文", "Mandarin", "认识汉字，跟着笔画一笔一笔写。", "Meet Chinese characters — follow the strokes, one by one.", null],
  ["hanzi", "pencil", "汉字", "Characters", "按主题学常用汉字，听发音、看笔顺，还可以在汉字树里从字库添加新字。", "Learn common characters by topic, practise stroke order, and add characters to the tree.", "mandarin"],
  ["pinyin", "pinyin", "拼音", "Pinyin", "声母、介母、韵母和音调，点一点听发音，再做个小测验。", "Initials, medials, finals and tones — tap to listen, then take the quiz.", "mandarin"],
  ["cube", "cube", "魔方", "Rubik's Cube", "", "", null],
  ["origami", "origami", "折纸", "Origami", "", "", null],
  ["games", "games", "游戏", "Games", "玩小游戏，认识喜欢的伙伴，发现下一个想学的栏目。", "Play a game, meet your favourite buddies and discover what to learn next.", null],
  ["pokemon", "pokeball", "宝可梦", "Pokémon", "最初的伙伴图鉴：9 个地区、27 只最初的伙伴，还有电属性伙伴。", "The first partners field guide — 27 partners from 9 regions, plus Electric friends.", "games"],
  ["claw-machine", "claw", "抓娃娃机", "Claw Machine", "瞄准毛绒动物，抓出一个学习栏目。", "Aim for a plush animal and catch a learning section.", "games"],
  ["sudoku", "sudoku", "玩偶数独", "Plush Sudoku", "九只毛绒娃娃代替数字 1–9，每行、每列、每个九宫格各出现一次。", "Nine plushies stand in for digits 1-9 — each row, column and box holds them all once.", "games"],
  ["science", "science", "科学", "Science", "反直觉的物理问题，配上可以动手玩的 3D 演示。", "Counter-intuitive physics questions with hands-on 3D demos.", null],
  ["frustum-drainage", "droplets", "截锥排水", "Frustum Drainage", "大端在上还是大端在下，哪种排空更快？", "Wide end up or wide end down — which drains faster?", "science"],
  ["spring-paradox", "spring", "弹簧悖论", "Spring Paradox", "剪断绳子，弹簧先收缩、重物不动，甚至反向上升。", "Cut the string: the spring snaps shut, the weight stays — or rises.", "science"]
].map(([id, icon, name_zh, name_en, description, description_en, parent_id]) => ({
  id, icon, name_zh, name_en, description, description_en, parent_id
}));

export const projectIcons = {
  project: "通用", math: "计算器", times: "乘法表", plus: "加号", logic: "拼图",
  music: "音符", piano: "钢琴", mandarin: "字母", pencil: "铅笔", pinyin: "喇叭", buddies: "伙伴",
  pokeball: "圆点", cube: "立方体", origami: "折纸", games: "游戏手柄", claw: "抓爪",
  science: "烧杯", droplets: "水滴", spring: "弹簧", sudoku: "九宫格"
};

// Plush companions a subject can be bound to (settings 项目 form). The image
// lives at /assets/portal/plush/<id>.webp; the binding is stored on the
// project row (projects.plush) and shown in the main menu and claw machine.
export const plushAnimals = {
  bear: "小熊 Bear", rabbit: "兔子 Rabbit", panda: "熊猫 Panda", fox: "狐狸 Fox",
  frog: "青蛙 Frog", bird: "小鸟 Bird", cat: "小猫 Cat", koala: "考拉 Koala", duck: "小鸭 Duck"
};
export const defaultPlush = {
  math: "bear", music: "rabbit", mandarin: "panda", cube: "frog", origami: "bird", science: "fox", games: "cat"
};
