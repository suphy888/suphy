// Font choices for 「全局外观」. Each id except "system" and "inherit" has a stylesheet at
// assets/fonts/v2/<id>.css; assets/theme.js maps the ids to font families.
export const FONT_CHOICES = {
  font_cjk: ["system", "noto-sans-sc", "noto-serif-sc", "sarasa-ui-sc", "lxgw-wenkai", "lxgw-wenkai-tc", "ma-shan-zheng"],
  font_latin: ["system", "inter", "ibm-plex-mono", "dm-sans", "source-serif-4", "jetbrains-mono"],
  // "inherit" follows the Chinese font.
  font_card: ["inherit", "system", "noto-sans-sc", "noto-serif-sc", "sarasa-ui-sc", "lxgw-wenkai", "lxgw-wenkai-tc", "ma-shan-zheng"]
};

// null keeps the built-in default (Sarasa UI SC, IBM Plex Mono, LXGW WenKai for the cards).
export const validFonts = body => Object.entries(FONT_CHOICES)
  .every(([key, ids]) => body[key] === null || ids.includes(body[key]));
