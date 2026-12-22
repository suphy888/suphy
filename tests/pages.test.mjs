import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";

const pages = ["index.html", "math/multiplication/index.html", "admin/api/index.html", "account/index.html"];
const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");

// The CSP in _headers allows only same-origin scripts, so pages must not rely on inline or CDN code.
test("Pages load scripts only from this site, with no inline code", () => {
  for (const path of pages) {
    const html = read(path);
    for (const [tag] of html.matchAll(/<script\b[^>]*>/g)) {
      const src = tag.match(/\bsrc="([^"]+)"/)?.[1];
      assert.ok(src, path + " has an inline script: " + tag);
      assert.ok(!/^(https?:)?\/\//.test(src), path + " loads a remote script: " + src);
    }
    assert.doesNotMatch(html, /\son[a-z]+\s*=\s*["']/i, path + " has an inline event handler");
  }
  for (const file of ["assets/portal/hanzi.js", "assets/portal/multiplication.js"]) {
    assert.doesNotMatch(read(file), /script\.src\s*=\s*["']https?:/, file + " injects a remote script");
  }
});

test("Every function route is covered by _routes.json and pages use same-origin media", () => {
  const { include } = JSON.parse(read("_routes.json"));
  assert.ok(include.includes("/api/*") && include.includes("/media/*"));
  for (const path of [...pages, "assets/hanzi-library.js", "assets/portal/pokemon.js", "assets/portal/multiplication.js"]) {
    assert.doesNotMatch(read(path).replace(/Content-Security-Policy[^>]*>/g, ""), /r2\.dev/, path);
  }
});

// Fonts are self-hosted: each choice has a stylesheet whose files exist, and the page script
// offers the same choices as the settings API.
test("Every font choice is self-hosted and offered by the page script", async () => {
  const { existsSync } = await import("node:fs");
  const { FONT_CHOICES } = await import("../lib/fonts.mjs");
  const theme = read("assets/theme.js");
  for (const [key, ids] of Object.entries(FONT_CHOICES)) {
    assert.match(theme, new RegExp(key + ": " + JSON.stringify(ids).replaceAll("[", "\\[").replaceAll("]", "\\]").replaceAll(",", ", ")), key);
    for (const id of ids.filter(id => id !== "system" && id !== "inherit")) {
      const css = read("assets/fonts/v2/" + id + ".css");
      const files = [...css.matchAll(/url\("([^"]+)"\)/g)].map(match => match[1]);
      assert.ok(files.length, id);
      for (const file of files) assert.ok(existsSync(new URL("../assets/fonts/v2/" + file, import.meta.url)), file);
    }
  }
  for (const path of pages) assert.doesNotMatch(read(path), /fonts\.(googleapis|gstatic)\.com/, path);
  assert.doesNotMatch(read("_headers"), /fonts\.(googleapis|gstatic)\.com/);
});

test("UI Studio variables resolve in both local themes and the built portal", () => {
  const css = read("assets/tokens.css");
  const styles = [
    "frontend/src/element.css", "frontend/src/shell.css", "assets/theme.css",
    "assets/portal/portal.css", "assets/portal/pinyin.css", "assets/portal/multiplication.css",
    "account/profile.css", "admin/api/tokens.css"
  ].map(read).join("\n");
  const tokens = new Set([...styles.matchAll(/var\((--ui-[\w-]+)/g)].map(match => match[1]));
  const themes = css.split('[data-theme="dark"] {');
  assert.equal(themes.length, 2);
  for (const theme of [...themes, read("assets/shell/shell.css")]) {
    for (const token of tokens) assert.ok(theme.includes(token + ":"), token);
  }
  for (const page of ["account/index.html", "admin/api/index.html"]) {
    assert.match(read(page), /href="\/assets\/tokens\.css"/);
  }
});
