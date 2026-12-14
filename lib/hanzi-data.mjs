export const DATA_PATH = "assets/hanzi-data.js";
const PREFIX = "window.HANZI_DATA = ";
const REQUIRED_FIELDS = new Set(["py", "en", "st"]);
const TEXT_FIELDS = { py: 40, en: 100, example: 10000, explain: 400 };
const EDITABLE_FIELDS = new Set([...Object.keys(TEXT_FIELDS), "st", "trad", "tradSt", "words", "sentence", "pic"]);
export const MEDIA_NAME_PATTERN = /^[a-z0-9][a-z0-9-]*\.(?:png|webp|jpe?g)$/;

export class CatalogError extends Error {
  constructor(message, operationIndex) {
    super(message);
    this.operationIndex = operationIndex;
  }
}

// Parses the bundled assets/hanzi-data.js, which seeds the catalog stored in D1.
export function readCatalog(source) {
  const text = source.trim();
  if (!text.startsWith(PREFIX) || !text.endsWith(";")) throw new Error("Invalid catalog file");
  return validateCatalog(JSON.parse(text.slice(PREFIX.length, -1)));
}

export function validateCatalog(catalog) {
  if (!isRecord(catalog) || catalog.schemaVersion !== 1 || !Array.isArray(catalog.entries)
      || !Array.isArray(catalog.groups) || !isRecord(catalog.tree?.children)) {
    throw new Error("Unsupported catalog schema");
  }
  const characters = new Set();
  for (const [ch, info] of catalog.entries) {
    if (!isCharacter(ch) || characters.has(ch) || !isRecord(info)
        || typeof info.py !== "string" || typeof info.en !== "string" || !validStrokes(info.st)) {
      throw new Error("Invalid catalog entry");
    }
    characters.add(ch);
  }
  for (const group of catalog.groups) {
    if (typeof group.chars !== "string" || [...group.chars].some((ch) => !characters.has(ch))) {
      throw new Error("Invalid catalog group");
    }
  }
  const { root, children } = catalog.tree;
  const visited = new Set();
  const remaining = [root];
  while (remaining.length) {
    const ch = remaining.pop();
    if (!characters.has(ch) || visited.has(ch)) throw new Error("Invalid catalog tree");
    visited.add(ch);
    if (!Object.hasOwn(children, ch)) continue;
    if (!Array.isArray(children[ch])) throw new Error("Invalid catalog children");
    for (const child of children[ch]) remaining.push(child);
  }
  if (Object.keys(children).some((ch) => !visited.has(ch))) throw new Error("Unreachable catalog node");
  return catalog;
}

// Writes the catalog as the browser script that defines window.HANZI_DATA.
export function writeCatalog(catalog) {
  const list = (items) => items.map((item) => "    " + JSON.stringify(item)).join(",\n");
  const branches = Object.entries(catalog.tree.children)
    .map(([ch, children]) => "      " + JSON.stringify(ch) + ": " + JSON.stringify(children)).join(",\n");
  return PREFIX + '{\n  "schemaVersion": 1,\n  "entries": [\n' + list(catalog.entries)
    + '\n  ],\n  "groups": [\n' + list(catalog.groups)
    + '\n  ],\n  "tree": {\n    "root": ' + JSON.stringify(catalog.tree.root)
    + ',\n    "children": {\n' + branches + '\n    }\n  }\n};\n';
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isCharacter(value) {
  return typeof value === "string" && /^(?:\p{Unified_Ideograph}|〇)$/u.test(value);
}

function validStrokes(value) {
  return Number.isInteger(value) && value >= 1 && value <= 64;
}

function textPart(value, max) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= max ? trimmed : null;
}

function validTriple(value, caps) {
  if (!Array.isArray(value) || value.length !== 3) return null;
  const parts = value.map((part, index) => textPart(part, caps[index]));
  return parts.every(Boolean) ? parts : null;
}

function validWords(value) {
  if (!Array.isArray(value) || !value.length || value.length > 8) return null;
  const words = value.map((word) => validTriple(word, [40, 80, 120]));
  return words.every(Boolean) ? words : null;
}

function validSentence(value) {
  return validTriple(value, [200, 400, 400]);
}

function validPic(value) {
  if (!Array.isArray(value) || value.length !== 2) return null;
  const [name, count] = value;
  if (typeof name !== "string" || !MEDIA_NAME_PATTERN.test(name)) return null;
  if (!Number.isInteger(count) || count < 1 || count > 20) return null;
  return [name, count];
}

function updateMetadata(current, fields) {
  if (!isRecord(fields)) throw new CatalogError("fields must be an object");
  const info = { ...current };
  for (const [key, value] of Object.entries(fields)) {
    if (!EDITABLE_FIELDS.has(key)) throw new CatalogError("Unsupported character field: " + key);
    if (value === null && !REQUIRED_FIELDS.has(key)) {
      delete info[key];
    } else if (Object.hasOwn(TEXT_FIELDS, key)) {
      if (typeof value !== "string" || !value.trim() || value.trim().length > TEXT_FIELDS[key]) {
        throw new CatalogError(key + " must contain 1–" + TEXT_FIELDS[key] + " characters");
      }
      info[key] = value.trim();
    } else if (key === "words") {
      const words = validWords(value);
      if (!words) {
        throw new CatalogError("words must be 1–8 [word, pinyin, english] triples");
      }
      info[key] = words;
    } else if (key === "sentence") {
      const sentence = validSentence(value);
      if (!sentence) {
        throw new CatalogError("sentence must be a [chinese, pinyin, english] triple");
      }
      info[key] = sentence;
    } else if (key === "pic") {
      const pic = validPic(value);
      if (!pic) {
        throw new CatalogError("pic must be a [filename, count] pair with a png, webp or jpeg filename");
      }
      info[key] = pic;
    } else if (key === "trad") {
      if (!isCharacter(value)) throw new CatalogError("trad must be a single Han character");
      info[key] = value;
    } else {
      if (!validStrokes(value)) throw new CatalogError(key + " must be an integer from 1 to 64");
      info[key] = value;
    }
  }
  if (!info.py || !info.en || !validStrokes(info.st)) {
    throw new CatalogError("New records need py, en and st");
  }
  if (Boolean(info.trad) !== validStrokes(info.tradSt)) {
    throw new CatalogError("Set or clear trad and tradSt together");
  }
  return info;
}

function updateGroups(groups, ch, selected) {
  if (!Array.isArray(selected) || !selected.length
      || selected.some((id) => !groups.some((group) => group.id === id))) {
    throw new CatalogError("groups must contain at least one existing group ID");
  }
  for (const group of groups) {
    const belongs = group.chars.includes(ch);
    if (selected.includes(group.id) && !belongs) group.chars += ch;
    if (!selected.includes(group.id) && belongs) group.chars = group.chars.replace(ch, "");
  }
}

export function applyOperations(source, operations, authorizeOperation) {
  const catalog = structuredClone(source);
  const records = new Map(catalog.entries);
  const { root, children } = catalog.tree;
  const parents = new Map();
  for (const [parent, list] of Object.entries(children)) {
    for (const child of list) parents.set(child, parent);
  }

  function detach(ch) {
    const parent = parents.get(ch);
    const siblings = children[parent];
    siblings.splice(siblings.indexOf(ch), 1);
    if (!siblings.length) delete children[parent];
    parents.delete(ch);
  }

  function removeNode(ch) {
    if (ch === root) throw new CatalogError("The tree root cannot be removed");
    if (!parents.has(ch)) return;
    const parent = parents.get(ch);
    const siblings = children[parent];
    const promoted = children[ch] || [];
    siblings.splice(siblings.indexOf(ch), 1, ...promoted);
    if (!siblings.length) delete children[parent];
    for (const child of promoted) parents.set(child, parent);
    delete children[ch];
    parents.delete(ch);
  }

  function setParent(ch, parent, position) {
    if (ch === root) throw new CatalogError("The tree root cannot be moved");
    if (!records.has(ch)) throw new CatalogError("Add the character to the library first");
    if (parent !== root && !parents.has(parent)) {
      throw new CatalogError("The parent must already be in the tree");
    }
    for (let ancestor = parent; ancestor !== undefined; ancestor = parents.get(ancestor)) {
      if (ancestor === ch) throw new CatalogError("This move would create a cycle");
    }
    const current = parents.get(ch);
    if (current === parent && position === undefined) return;
    if (current !== undefined) detach(ch);
    const siblings = children[parent] || [];
    if (position !== undefined && (!Number.isInteger(position) || position < 0 || position > siblings.length)) {
      throw new CatalogError("position must be a valid zero-based index in the destination siblings");
    }
    siblings.splice(position ?? siblings.length, 0, ch);
    children[parent] = siblings;
    parents.set(ch, parent);
  }

  for (const [index, operation] of operations.entries()) {
    try {
      if (!isRecord(operation) || !isCharacter(operation.character)) {
        throw new CatalogError("Each operation needs a single Han character");
      }
      const ch = operation.character;
      authorizeOperation?.(operation, { index, inTree: ch === root || parents.has(ch) });
      switch (operation.type) {
        case "character.upsert": {
          const isNew = !records.has(ch);
          const fields = operation.fields === undefined ? {} : operation.fields;
          const info = updateMetadata(records.get(ch), fields);
          if (info.trad === ch) throw new CatalogError("trad must differ from the main character");
          const selected = operation.groups === undefined && isNew ? ["additional"] : operation.groups;
          if (selected !== undefined) updateGroups(catalog.groups, ch, selected);
          records.set(ch, info);
          break;
        }
        case "character.remove":
          removeNode(ch);
          records.delete(ch);
          for (const group of catalog.groups) group.chars = group.chars.replace(ch, "");
          break;
        case "tree.setParent":
          setParent(ch, operation.parent, operation.position);
          break;
        case "tree.removeNode":
          removeNode(ch);
          break;
        default:
          throw new CatalogError("Unknown operation type");
      }
    } catch (error) {
      if (!(error instanceof CatalogError)) throw error;
      throw new CatalogError(error.message, index);
    }
  }
  catalog.entries = Array.from(records);
  return catalog;
}
