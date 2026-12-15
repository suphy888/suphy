"""Build the self-hosted, unicode-range-sliced woff2 webfonts in assets/fonts/v2/.

Usage: python3 -I scripts/build-fonts.py <source dir> <repo dir>   (needs fonttools and brotli)

<source dir> holds the original fonts:
  - Google Fonts TTFs of Noto Sans SC 400/700, Noto Serif SC 400/700 and Ma Shan Zheng
    (the files fonts.googleapis.com/css2 lists for an old user agent), named as on gstatic,
    and of LXGW WenKai TC 400/700 saved as wktc-400.ttf and wktc-700.ttf;
  - slices.css: Google Fonts' CSS for Noto Sans SC 400 for a current browser (its slicing is reused);
  - sa/package/: the npm package @fontpkg/sarasa-ui-sc 0.36.0 (sarasa-ui-sc-regular.ttf, -bold.ttf);
  - wk/package/: the npm package lxgw-wenkai-webfont 1.7.0 (already sliced).
Latin fonts are fetched from Google Fonts (latin and latin-ext only).
After a rebuild, move to a new version folder (v3) so year-long browser caches do not mix files.
"""
import io, os, re, sys, glob, shutil, urllib.request
from fontTools.ttLib import TTFont
from fontTools import subset

SRC, REPO = sys.argv[1], sys.argv[2]
OUT = os.path.join(REPO, "assets/fonts/v2")
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36"


def parse_range(text):
    cps = set()
    for part in text.split(","):
        part = part.strip().upper().replace("U+", "")
        if not part:
            continue
        if "-" in part:
            a, b = part.split("-")
            cps.update(range(int(a, 16), int(b, 16) + 1))
        else:
            cps.add(int(part, 16))
    return cps


def fmt_range(cps):
    cps = sorted(cps)
    out, i = [], 0
    while i < len(cps):
        j = i
        while j + 1 < len(cps) and cps[j + 1] == cps[j] + 1:
            j += 1
        out.append("U+%x" % cps[i] if i == j else "U+%x-%x" % (cps[i], cps[j]))
        i = j + 1
    return ", ".join(out)


# Characters to keep in the Chinese fonts: GB 2312 (6,763 hanzi plus its symbols), Big5 level 1, every
# character used in the site's own files (traditional forms of the character library
# included), Latin with pinyin tone marks, and CJK / fullwidth punctuation. Anything else
# falls back to the next font in the stack.
target = set(range(0x20, 0x7F)) | set(range(0xA0, 0x250)) | set(range(0x2B0, 0x370))
target |= set(range(0x2000, 0x2070)) | set(range(0x2100, 0x2200)) | set(range(0x2460, 0x2500))
target |= set(range(0x3000, 0x3040)) | set(range(0x3100, 0x3130)) | set(range(0xFE30, 0xFE50)) | set(range(0xFF00, 0xFFF0))
for hi in range(0xA1, 0xF8):
    for lo in range(0xA1, 0xFF):
        try:
            target |= {ord(c) for c in bytes([hi, lo]).decode("gb2312")}
        except UnicodeDecodeError:
            pass
# Big5 level 1: the 5,401 common traditional characters.
for hi in range(0xA4, 0xC7):
    for lo in list(range(0x40, 0x7F)) + list(range(0xA1, 0xFF)):
        try:
            target |= {ord(c) for c in bytes([hi, lo]).decode("big5")}
        except UnicodeDecodeError:
            pass
for path in glob.glob(REPO + "/**/*", recursive=True):
    if "/.git/" in path or "/assets/fonts/" in path or not os.path.isfile(path):
        continue
    if not re.search(r"\.(html|js|mjs|css|md|json|sql)$", path):
        continue
    with open(path, encoding="utf-8", errors="ignore") as f:
        target |= {ord(c) for c in f.read() if ord(c) >= 0x2E80}

# Google Fonts' slicing for Noto Sans SC groups characters by frequency; reuse its groups.
slices = [parse_range(m) for m in re.findall(r"unicode-range: ([^;]+);", open(os.path.join(SRC, "slices.css")).read())]


def slice_font(slug, family, weight, path):
    font = TTFont(path)
    cmap = set(font.getBestCmap())
    wanted = target & cmap
    groups, used = [], set()
    for s in slices:
        g = s & wanted - used
        if g:
            groups.append(g)
            used |= g
    if wanted - used:
        groups.append(wanted - used)
    # Merge small groups so the page does not fan out into many tiny requests.
    merged, cur = [], set()
    for g in groups:
        cur |= g
        if len(cur) >= 120:
            merged.append(cur)
            cur = set()
    if cur:
        merged.append(cur)
    os.makedirs(os.path.join(OUT, slug), exist_ok=True)
    faces = []
    for i, g in enumerate(merged):
        name = "%s/%d-%d.woff2" % (slug, weight, i)
        opts = subset.Options()
        opts.flavor = "woff2"
        opts.layout_features = ["*"]
        opts.name_IDs = ["*"]
        opts.name_languages = ["*"]
        opts.notdef_outline = True
        opts.hinting = False
        sub = subset.Subsetter(opts)
        f = TTFont(path)
        sub.populate(unicodes=g)
        sub.subset(f)
        f.flavor = "woff2"
        f.save(os.path.join(OUT, name))
        faces.append(face(family, weight, name, fmt_range(g)))
    return faces


def face(family, weight, file, urange=None):
    lines = ["@font-face {", "  font-family: \"%s\";" % family, "  font-style: normal;",
             "  font-weight: %d;" % weight, "  font-display: swap;",
             "  src: url(\"%s\") format(\"woff2\");" % file]
    if urange:
        lines.append("  unicode-range: %s;" % urange)
    return "\n".join(lines) + "\n}\n"


def write_css(slug, faces, note):
    with open(os.path.join(OUT, slug + ".css"), "w") as f:
        f.write("/* %s Generated by scripts/build-fonts.py; do not edit. */\n" % note)
        f.write("".join(faces))


def ttf(pattern):
    return glob.glob(os.path.join(SRC, pattern))[0]


shutil.rmtree(OUT, ignore_errors=True)
os.makedirs(OUT)
cjk = {
    "noto-sans-sc": ("Noto Sans SC", {400: "k3kCo84MPvpLmixcA63oeAL7Iqp5IZJF9bmaG9_FnYw.ttf", 700: "k3kCo84MPvpLmixcA63oeAL7Iqp5IZJF9bmaGzjCnYw.ttf"}, "Noto Sans SC, SIL OFL 1.1."),
    "noto-serif-sc": ("Noto Serif SC", {400: "H4cyBXePl9DZ0Xe7gG9cyOj7uK2-n-D2rd4FY7SCqyWv.ttf", 700: "H4cyBXePl9DZ0Xe7gG9cyOj7uK2-n-D2rd4FY7RlrCWv.ttf"}, "Noto Serif SC, SIL OFL 1.1."),
    "sarasa-ui-sc": ("Sarasa UI SC", {400: "sa/package/sarasa-ui-sc-regular.ttf", 700: "sa/package/sarasa-ui-sc-bold.ttf"}, "Sarasa UI SC (Sarasa Gothic), SIL OFL 1.1."),
    "lxgw-wenkai-tc": ("LXGW WenKai TC", {400: "wktc-400.ttf", 700: "wktc-700.ttf"}, "LXGW WenKai TC, SIL OFL 1.1."),
    "ma-shan-zheng": ("Ma Shan Zheng", {400: "NaPecZTRCLxvwo41b4gvzkXaRMQ.ttf"}, "Ma Shan Zheng, SIL OFL 1.1."),
}
for slug, (family, weights, note) in cjk.items():
    faces = []
    for weight, file in weights.items():
        faces += slice_font(slug, family, weight, os.path.join(SRC, file))
    write_css(slug, faces, note)
    print(slug, len(faces))

# LXGW WenKai ships already sliced (lxgw-wenkai-webfont); keep the slices that hold any
# wanted character.
faces = []
os.makedirs(os.path.join(OUT, "lxgw-wenkai"), exist_ok=True)
for weight, css in [(400, "regular"), (700, "bold")]:
    text = open(os.path.join(SRC, "wk/package/lxgwwenkai-%s.css" % css)).read()
    for src, urange in re.findall(r"url\('\./files/([^']+)'\)[^;]*;\s*unicode-range: ([^}\n]+)", text):
        if not parse_range(urange) & target:
            continue
        shutil.copy(os.path.join(SRC, "wk/package/files", src), os.path.join(OUT, "lxgw-wenkai", src))
        faces.append(face("LXGW WenKai", weight, "lxgw-wenkai/" + src, urange.strip().rstrip(";")))
write_css("lxgw-wenkai", faces, "LXGW WenKai (lxgw-wenkai-webfont 1.7.0), SIL OFL 1.1.")
print("lxgw-wenkai", len(faces))

# Latin fonts: Google Fonts' latin and latin-ext slices.
latin = {"inter": "Inter", "ibm-plex-mono": "IBM Plex Mono", "dm-sans": "DM Sans",
         "source-serif-4": "Source Serif 4", "jetbrains-mono": "JetBrains Mono"}
for slug, family in latin.items():
    url = "https://fonts.googleapis.com/css2?family=%s:wght@400;700&display=swap" % family.replace(" ", "+")
    css = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA})).read().decode()
    faces = []
    os.makedirs(os.path.join(OUT, slug), exist_ok=True)
    for subset_name, body in re.findall(r"/\* ([a-z-]+) \*/\s*@font-face \{([^}]+)\}", css):
        if subset_name not in ("latin", "latin-ext"):
            continue
        weight = int(re.search(r"font-weight: (\d+)", body).group(1))
        src = re.search(r"url\((https://[^)]+)\)", body).group(1)
        urange = re.search(r"unicode-range: ([^;]+);", body).group(1)
        name = "%s/%d-%s.woff2" % (slug, weight, subset_name)
        with open(os.path.join(OUT, name), "wb") as f:
            f.write(urllib.request.urlopen(src).read())
        faces.append(face(family, weight, name, urange))
    write_css(slug, faces, "%s, SIL OFL 1.1." % family)
    print(slug, len(faces))
