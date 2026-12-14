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
  for (const file of ["assets/portal/hanzi.js", "math/multiplication/assets/app.js"]) {
    assert.doesNotMatch(read(file), /script\.src\s*=\s*["']https?:/, file + " injects a remote script");
  }
});

test("Every function route is covered by _routes.json and pages use same-origin media", () => {
  const { include } = JSON.parse(read("_routes.json"));
  assert.ok(include.includes("/api/*") && include.includes("/media/*"));
  for (const path of [...pages, "assets/hanzi-library.js", "assets/portal/pokemon.js", "math/multiplication/assets/app.js"]) {
    assert.doesNotMatch(read(path).replace(/Content-Security-Policy[^>]*>/g, ""), /r2\.dev/, path);
  }
});
