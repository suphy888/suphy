// Font choices for 「全局外观」. Each id except "system" has a stylesheet at
// assets/fonts/v2/<id>.css; assets/theme.js maps the ids to font families.
export const FONT_CHOICES = {
  font_cjk: ["system", "noto-sans-sc", "noto-serif-sc", "sarasa-ui-sc", "lxgw-wenkai", "lxgw-wenkai-tc", "ma-shan-zheng"],
  font_latin: ["system", "inter", "ubuntu-mono", "ibm-plex-mono", "dm-sans", "source-serif-4", "jetbrains-mono"]
};

// null keeps the built-in default (Sarasa UI SC, Ubuntu Mono). Character cards have no font
// setting: they always draw Hanzi Writer's own stroke glyphs.
export const validFonts = body => Object.entries(FONT_CHOICES)
  .every(([key, ids]) => body[key] === null || ids.includes(body[key]));
