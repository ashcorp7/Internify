// Internify QBank Pack Store — IndexedDB storage + pure-JS ZIP/JSON pack importer
// Supports multiple purchased QBank datasets (.zip or .json) completely client-side.

const DB_NAME = "internify_qbank_packs_v1";
const DB_VERSION = 1;
const STORE_PACKS = "packs";
const STORE_FILES = "files"; // key: `${packId}::${kind}::${slug}` -> entry array
const STORE_IMGS = "images"; // key: `${packId}::${normPath}` -> Blob
const ACTIVE_KEY = "qb_active_pack_id";

const subjectMemCache = new Map(); // `${packId}::${kind}::${slug}` -> entries
const imgUrlCache = new Map(); // `${packId}::${normPath}` -> objectURL

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PACKS)) db.createObjectStore(STORE_PACKS, { keyPath: "id" });
      if (!db.objectStoreNames.contains(STORE_FILES)) db.createObjectStore(STORE_FILES);
      if (!db.objectStoreNames.contains(STORE_IMGS)) db.createObjectStore(STORE_IMGS);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("IndexedDB unavailable"));
  });
}

function txPromise(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Storage write failed"));
    tx.onabort = () => reject(tx.error || new Error("Storage transaction aborted"));
  });
}

function idbGetAll(storeName) {
  return openDb().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  }));
}

function idbGet(storeName, key) {
  return openDb().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => reject(req.error);
  }));
}

function slugify(s) {
  return String(s || "general")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "general";
}

function titleCaseSlug(s) {
  return String(s || "General")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (m) => m.toUpperCase());
}

function normRelPath(p) {
  return String(p || "")
    .replace(/\\/g, "/")
    .replace(/^(\.\/|\/)+/, "")
    .replace(/\/+/g, "/");
}

function mimeForPath(p) {
  const ext = p.toLowerCase().split(".").pop();
  const map = {
    png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg",
    webp: "image/webp", gif: "image/gif", svg: "image/svg+xml"
  };
  return map[ext] || "application/octet-stream";
}

// Pure-JS ZIP reader using End-of-Central-Directory + native DecompressionStream("deflate-raw")
async function readZipEntries(arrayBuffer) {
  const u8 = new Uint8Array(arrayBuffer);
  const dv = new DataView(arrayBuffer);
  // Find EOCD signature 0x06054b50 from end (max comment 65535)
  const minOffset = Math.max(0, u8.length - 65557);
  let eocd = -1;
  for (let i = u8.length - 22; i >= minOffset; i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("Invalid .zip file (no central directory found).");

  const totalEntries = dv.getUint16(eocd + 10, true);
  const cdOffset = dv.getUint32(eocd + 16, true);
  if (cdOffset === 0xffffffff) throw new Error("ZIP64 archives are not supported. Please create a standard .zip.");

  const dec = new TextDecoder("utf-8");
  const out = new Map();
  let ptr = cdOffset;

  for (let i = 0; i < totalEntries; i++) {
    if (ptr + 46 > u8.length || dv.getUint32(ptr, true) !== 0x02014b50) {
      throw new Error("Corrupted .zip central directory.");
    }
    const method = dv.getUint16(ptr + 10, true);
    const compSize = dv.getUint32(ptr + 20, true);
    const nameLen = dv.getUint16(ptr + 28, true);
    const extraLen = dv.getUint16(ptr + 30, true);
    const commentLen = dv.getUint16(ptr + 32, true);
    const localHeaderOffset = dv.getUint32(ptr + 42, true);
    const rawName = dec.decode(u8.subarray(ptr + 46, ptr + 46 + nameLen));
    ptr += 46 + nameLen + extraLen + commentLen;

    const cleanName = normRelPath(rawName);
    if (!cleanName || cleanName.endsWith("/") || cleanName.includes("__MACOSX/")) continue;

    if (dv.getUint32(localHeaderOffset, true) !== 0x04034b50) continue;
    const lhNameLen = dv.getUint16(localHeaderOffset + 26, true);
    const lhExtraLen = dv.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
    const compBytes = u8.subarray(dataStart, dataStart + compSize);

    let bytes;
    if (method === 0) {
      bytes = compBytes.slice();
    } else if (method === 8) {
      if (typeof DecompressionStream === "undefined") {
        throw new Error("Your browser is too old to unpack compressed .zip files. Try importing a .json pack or updating your browser.");
      }
      const ds = new DecompressionStream("deflate-raw");
      const writer = ds.writable.getWriter();
      writer.write(compBytes);
      writer.close();
      const buf = await new Response(ds.readable).arrayBuffer();
      bytes = new Uint8Array(buf);
    } else {
      throw new Error(`Unsupported ZIP compression method (${method}) for ${cleanName}. Please use standard DEFLATE or STORE.`);
    }
    out.set(cleanName, bytes);
  }
  return out;
}

function stripCommonRoot(paths) {
  if (!paths.length) return "";
  const segsList = paths.map((p) => p.split("/"));
  const first = segsList[0][0];
  if (segsList.every((s) => s.length > 1 && s[0] === first)) {
    return first + "/";
  }
  return "";
}

function normalizeQuestion(raw, kind, idx) {
  const opts = Array.isArray(raw.o || raw.options) ? (raw.o || raw.options).map(String) : [];
  if (!raw.q && !raw.question) return null;
  if (opts.length < 2) return null;
  const aRaw = raw.a !== undefined ? raw.a : raw.answer;
  const answer = Number.isFinite(Number(aRaw)) ? Math.max(0, Math.min(opts.length - 1, Number(aRaw))) : 0;
  const toList = (v) => Array.isArray(v) ? v.map(String).filter(Boolean) : (v ? [String(v)] : []);
  return {
    idx,
    q: String(raw.q ?? raw.question).trim(),
    o: opts,
    a: answer,
    e: String(raw.e ?? raw.explanation ?? "").trim(),
    c: String(raw.c ?? raw.chapter ?? "General").trim() || "General",
    t: String(raw.t ?? raw.topic ?? "").trim(),
    x: String(raw.x ?? raw.exam ?? (kind === "pyq" ? "PYQ" : "")).trim(),
    i: toList(raw.i ?? raw.images),
    ei: toList(raw.ei ?? raw.expImages)
  };
}

function buildIndexFromFiles(meta, fileMap) {
  const subjMap = new Map();
  const ensure = (slug, name, phase) => {
    if (!subjMap.has(slug)) {
      subjMap.set(slug, {
        slug,
        name: name || titleCaseSlug(slug),
        phase: phase || "Clinical",
        qCount: 0, qImgCount: 0,
        pyqCount: 0, pyqImgCount: 0,
        chapters: new Map(),
        exams: new Map()
      });
    }
    return subjMap.get(slug);
  };

  for (const [key, entries] of fileMap.entries()) {
    const [kind, slug] = key.split("::");
    const s = ensure(slug, meta._subjectNames?.[slug], meta._subjectPhases?.[slug]);
    for (const e of entries) {
      const hasImg = (e.i?.length || 0) > 0 || (e.ei?.length || 0) > 0;
      if (kind === "pyq") {
        s.pyqCount++;
        if (hasImg) s.pyqImgCount++;
        const ex = e.x || "PYQ";
        s.exams.set(ex, (s.exams.get(ex) || 0) + 1);
      } else {
        s.qCount++;
        if (hasImg) s.qImgCount++;
        const ch = e.c || "General";
        s.chapters.set(ch, (s.chapters.get(ch) || 0) + 1);
      }
    }
  }

  let totalQuestions = 0;
  let totalPyqs = 0;
  const subjects = [...subjMap.values()]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((s) => {
      totalQuestions += s.qCount;
      totalPyqs += s.pyqCount;
      return {
        slug: s.slug,
        name: s.name,
        phase: s.phase,
        qCount: s.qCount,
        qImgCount: s.qImgCount,
        pyqCount: s.pyqCount,
        pyqImgCount: s.pyqImgCount,
        chapters: [...s.chapters.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
        exams: [...s.exams.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count)
      };
    });

  return { totalQuestions, totalPyqs, subjects };
}

function parseJsonPack(data, fallbackName) {
  const fileMap = new Map();
  const subjectNames = {};
  const subjectPhases = {};
  let meta = {
    name: fallbackName,
    version: "1.0",
    description: "",
    author: ""
  };

  const addEntry = (kind, slug, entryObj) => {
    const k = `${kind}::${slug}`;
    if (!fileMap.has(k)) fileMap.set(k, []);
    const arr = fileMap.get(k);
    const norm = normalizeQuestion(entryObj, kind, arr.length);
    if (norm) arr.push(norm);
  };

  if (Array.isArray(data)) {
    // Format B: Flat MCQ array
    data.forEach((item) => {
      const subj = item.subject || item.subj || "General";
      const slug = slugify(subj);
      subjectNames[slug] = String(subj);
      const isPyq = item.kind === "pyq" || (item.x && !item.c);
      addEntry(isPyq ? "pyq" : "questions", slug, item);
    });
  } else if (data && typeof data === "object") {
    if (data.id) meta.id = slugify(data.id);
    if (data.name || data.title) meta.name = String(data.name || data.title);
    if (data.version) meta.version = String(data.version);
    if (data.description) meta.description = String(data.description);
    if (data.author) meta.author = String(data.author);

    if (Array.isArray(data.subjects)) {
      // Format A: Structured pack with subjects[]
      data.subjects.forEach((s) => {
        const slug = slugify(s.slug || s.name);
        subjectNames[slug] = s.name || titleCaseSlug(slug);
        if (s.phase) subjectPhases[slug] = String(s.phase);
        const qs = Array.isArray(s.questions) ? s.questions : [];
        const pqs = Array.isArray(s.pyq || s.pyqs) ? (s.pyq || s.pyqs) : [];
        qs.forEach((q) => addEntry("questions", slug, q));
        pqs.forEach((q) => addEntry("pyq", slug, q));
      });
    } else if (Array.isArray(data.questions) || Array.isArray(data.pyq) || Array.isArray(data.pyqs)) {
      // Format C: Wrapper object
      (data.questions || []).forEach((item) => {
        const subj = item.subject || item.subj || "General";
        const slug = slugify(subj);
        subjectNames[slug] = String(subj);
        addEntry("questions", slug, item);
      });
      (data.pyq || data.pyqs || []).forEach((item) => {
        const subj = item.subject || item.subj || "General";
        const slug = slugify(subj);
        subjectNames[slug] = String(subj);
        addEntry("pyq", slug, item);
      });
    } else {
      throw new Error("Unrecognized JSON pack format. Expected subjects[], questions[], or an array of MCQs.");
    }
  } else {
    throw new Error("Invalid JSON pack file.");
  }

  if (fileMap.size === 0) throw new Error("No valid MCQs found in this file.");
  meta._subjectNames = subjectNames;
  meta._subjectPhases = subjectPhases;
  const idx = buildIndexFromFiles(meta, fileMap);
  delete meta._subjectNames;
  delete meta._subjectPhases;

  return {
    meta: {
      id: meta.id || `${slugify(meta.name)}-${Date.now().toString(36).slice(-4)}`,
      name: meta.name,
      version: meta.version,
      description: meta.description,
      author: meta.author,
      totalQuestions: idx.totalQuestions,
      totalPyqs: idx.totalPyqs,
      subjectCount: idx.subjects.length,
      subjects: idx.subjects,
      importedAt: Date.now()
    },
    fileMap,
    imgMap: new Map()
  };
}

async function parseZipPack(arrayBuffer, fallbackName) {
  const rawEntries = await readZipEntries(arrayBuffer);
  if (!rawEntries.size) throw new Error("The .zip file is empty.");

  const prefix = stripCommonRoot([...rawEntries.keys()]);
  const entries = new Map();
  for (const [k, v] of rawEntries.entries()) {
    entries.set(prefix ? k.slice(prefix.length) : k, v);
  }

  const dec = new TextDecoder("utf-8");
  let meta = { name: fallbackName, version: "1.0", description: "", author: "" };
  for (const mp of ["pack.json", "manifest.json"]) {
    if (entries.has(mp)) {
      try {
        const parsed = JSON.parse(dec.decode(entries.get(mp)));
        if (parsed.id) meta.id = slugify(parsed.id);
        if (parsed.name || parsed.title) meta.name = String(parsed.name || parsed.title);
        if (parsed.version) meta.version = String(parsed.version);
        if (parsed.description) meta.description = String(parsed.description);
        if (parsed.author) meta.author = String(parsed.author);
        break;
      } catch (_) {}
    }
  }

  let indexObj = null;
  if (entries.has("index.json")) {
    indexObj = JSON.parse(dec.decode(entries.get("index.json")));
  }

  const fileMap = new Map();
  const imgMap = new Map();
  const subjectNames = {};
  const subjectPhases = {};
  if (indexObj && Array.isArray(indexObj.subjects)) {
    indexObj.subjects.forEach((s) => {
      if (s.slug) {
        subjectNames[s.slug] = s.name || titleCaseSlug(s.slug);
        if (s.phase) subjectPhases[s.slug] = String(s.phase);
      }
    });
  }

  for (const [path, bytes] of entries.entries()) {
    const m = path.match(/^(questions|pyq)\/([^/]+)\.json$/i);
    if (m) {
      const kind = m[1].toLowerCase();
      const slug = m[2];
      const parsed = JSON.parse(dec.decode(bytes));
      if (!Array.isArray(parsed)) continue;
      const list = [];
      parsed.forEach((item) => {
        const norm = normalizeQuestion(item, kind, list.length);
        if (norm) list.push(norm);
      });
      if (list.length) fileMap.set(`${kind}::${slug}`, list);
      continue;
    }
    if (/\.(png|jpe?g|webp|gif|svg)$/i.test(path)) {
      imgMap.set(normRelPath(path), new Blob([bytes], { type: mimeForPath(path) }));
    }
  }

  // Fallback: if zip had a single structured .json file (e.g. packed as zip)
  if (!fileMap.size) {
    const jsonFiles = [...entries.keys()].filter((k) => k.endsWith(".json") && k !== "pack.json" && k !== "manifest.json");
    if (jsonFiles.length === 1) {
      const parsed = JSON.parse(dec.decode(entries.get(jsonFiles[0])));
      const res = parseJsonPack(parsed, meta.name);
      res.meta.version = meta.version || res.meta.version;
      res.meta.description = meta.description || res.meta.description;
      res.meta.author = meta.author || res.meta.author;
      res.imgMap = imgMap;
      return res;
    }
    throw new Error("No QBank question files found in this .zip (expected questions/*.json, pyq/*.json, or a single pack .json).");
  }

  meta._subjectNames = subjectNames;
  meta._subjectPhases = subjectPhases;
  const computed = buildIndexFromFiles(meta, fileMap);
  delete meta._subjectNames;
  delete meta._subjectPhases;

  // Prefer index.json ordering if present
  let subjects = computed.subjects;
  if (indexObj && Array.isArray(indexObj.subjects)) {
    const bySlug = new Map(computed.subjects.map((s) => [s.slug, s]));
    const ordered = [];
    indexObj.subjects.forEach((s) => {
      if (bySlug.has(s.slug)) { ordered.push(bySlug.get(s.slug)); bySlug.delete(s.slug); }
    });
    bySlug.forEach((s) => ordered.push(s));
    subjects = ordered;
  }

  return {
    meta: {
      id: meta.id || slugify(meta.name),
      name: meta.name,
      version: meta.version,
      description: meta.description,
      author: meta.author,
      totalQuestions: computed.totalQuestions,
      totalPyqs: computed.totalPyqs,
      subjectCount: subjects.length,
      subjects,
      importedAt: Date.now()
    },
    fileMap,
    imgMap
  };
}

export const QBankStore = {
  async listPacks() {
    const packs = await idbGetAll(STORE_PACKS);
    return packs.sort((a, b) => (b.importedAt || 0) - (a.importedAt || 0));
  },

  getActivePackId() {
    try { return localStorage.getItem(ACTIVE_KEY) || ""; } catch { return ""; }
  },

  setActivePackId(id) {
    try {
      if (id) localStorage.setItem(ACTIVE_KEY, id);
      else localStorage.removeItem(ACTIVE_KEY);
    } catch {}
  },

  async getActivePack() {
    const packs = await this.listPacks();
    if (!packs.length) return null;
    const activeId = this.getActivePackId();
    const found = packs.find((p) => p.id === activeId) || packs[0];
    if (found.id !== activeId) this.setActivePackId(found.id);
    return found;
  },

  async importFile(file) {
    const baseName = file.name.replace(/\.(zip|json)$/i, "").replace(/[_-]+/g, " ").trim() || "QBank Pack";
    const lower = file.name.toLowerCase();
    let parsed;
    if (lower.endsWith(".zip")) {
      const buf = await file.arrayBuffer();
      parsed = await parseZipPack(buf, baseName);
    } else if (lower.endsWith(".json")) {
      const txt = await file.text();
      const data = JSON.parse(txt);
      parsed = parseJsonPack(data, baseName);
    } else {
      throw new Error("Please select a .zip or .json QBank pack file.");
    }

    const packId = parsed.meta.id;
    // Remove old files/images for same packId before writing fresh
    await this.deletePack(packId, { keepActive: true });

    const db = await openDb();
    const tx = db.transaction([STORE_PACKS, STORE_FILES, STORE_IMGS], "readwrite");
    tx.objectStore(STORE_PACKS).put(parsed.meta);
    const fStore = tx.objectStore(STORE_FILES);
    for (const [k, entries] of parsed.fileMap.entries()) {
      fStore.put(entries, `${packId}::${k}`);
    }
    const iStore = tx.objectStore(STORE_IMGS);
    for (const [relPath, blob] of parsed.imgMap.entries()) {
      iStore.put(blob, `${packId}::${relPath}`);
    }
    await txPromise(tx);

    this.setActivePackId(packId);
    return parsed.meta;
  },

  async deletePack(packId, opts = {}) {
    // Clear memory caches
    for (const k of [...subjectMemCache.keys()]) {
      if (k.startsWith(`${packId}::`)) subjectMemCache.delete(k);
    }
    for (const [k, u] of [...imgUrlCache.entries()]) {
      if (k.startsWith(`${packId}::`)) {
        try { URL.revokeObjectURL(u); } catch {}
        imgUrlCache.delete(k);
      }
    }

    const db = await openDb();
    const tx = db.transaction([STORE_PACKS, STORE_FILES, STORE_IMGS], "readwrite");
    tx.objectStore(STORE_PACKS).delete(packId);
    const prefix = `${packId}::`;
    const range = IDBKeyRange.bound(prefix, prefix + "\uffff");
    tx.objectStore(STORE_FILES).delete(range);
    tx.objectStore(STORE_IMGS).delete(range);
    await txPromise(tx);

    if (!opts.keepActive && this.getActivePackId() === packId) {
      const rem = await this.listPacks();
      this.setActivePackId(rem[0]?.id || "");
    }
  },

  async loadSubject(packId, kind, slug) {
    const key = `${packId}::${kind}::${slug}`;
    if (subjectMemCache.has(key)) return subjectMemCache.get(key);
    const data = await idbGet(STORE_FILES, key);
    const list = Array.isArray(data) ? data : [];
    subjectMemCache.set(key, list);
    return list;
  },

  async resolveImageUrl(packId, src) {
    const s = String(src || "").trim();
    if (!s) return "";
    if (/^(https?:|data:|blob:)/i.test(s)) return s;
    const norm = normRelPath(s);
    const key = `${packId}::${norm}`;
    if (imgUrlCache.has(key)) return imgUrlCache.get(key);
    const blob = await idbGet(STORE_IMGS, key);
    if (!blob) return "";
    const url = URL.createObjectURL(blob);
    imgUrlCache.set(key, url);
    return url;
  },

  async pickQotd(pack, epochDay) {
    if (!pack || !pack.subjects?.length) return null;
    const qSubjs = pack.subjects.filter((s) => (s.qCount || 0) > 0);
    const pool = qSubjs.length ? qSubjs : pack.subjects;
    const seed = Math.abs((epochDay * 1103515245 + 12345) % 2147483647);
    const subj = pool[seed % pool.length];
    const kind = subj.qCount > 0 ? "questions" : "pyq";
    const entries = await this.loadSubject(pack.id, kind, subj.slug);
    if (!entries.length) return null;
    const textOnly = entries.filter((e) => (!e.i || !e.i.length) && e.e);
    const pickList = textOnly.length ? textOnly : entries;
    const chosen = pickList[Math.floor(seed / 31) % pickList.length];
    return { kind, slug: subj.slug, subjectName: subj.name, entry: chosen, entries };
  }
};
