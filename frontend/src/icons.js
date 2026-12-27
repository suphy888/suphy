import { Box, Calculator, CircleDot, Gamepad2, Grid3x3, Magnet, Music, Origami, Pencil, Piano, Plus, Puzzle, Square, SquareLetterZ, Users, Volume2 } from '@lucide/vue';

// Project icon keys from the project tree (assets/projects.mjs, 「配置 → 项目」).
const icons = {
  math: Calculator, times: Grid3x3, plus: Plus, logic: Puzzle, music: Music, piano: Piano,
  mandarin: SquareLetterZ, pencil: Pencil, pinyin: Volume2, buddies: Users, pokeball: CircleDot,
  cube: Box, origami: Origami, games: Gamepad2, claw: Magnet
};
export const projectIcon = key => (Object.hasOwn(icons, key) ? icons[key] : Square);
