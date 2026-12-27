"use strict";

// Keep v1 storage compatible. Point ids in the first edition equal the old array indices.
const K = "HydraLib.SkillTree.v1";
const $ = (selector) => document.querySelector(selector);
const modal = $("#modal");
const reader = $("#reader");
const labels = ["未完成", "进行中", "已掌握", "待复习"];
const names = { overview: "学习总览", stars: "我的收藏", vault: "笔记全库" };
const all = [];
const byId = new Map();
const owners = new Map();
const pages = Object.keys(notebook);
const markdownCount = pages.filter((path) => path.endsWith(".md")).length;
const sources = [...pages, ...assets].sort((a, b) =>
  a.localeCompare(b, "zh-CN", { numeric: true }),
);
const categories = [...new Set(routes.map((r) => r.category))];

for (const r of routes) {
  r.cc = [];
  for (const group of r.groups) {
    for (const c of group.chapters) {
      c.n = all.length;
      c.r = r;
      c.group = group.name;
      c.point = new Map(c.items.map((item) => [item.id, item]));
      if (byId.has(c.id) || c.point.size !== c.items.length) {
        throw Error("重复的进度编号 · " + c.id);
      }
      all.push(c);
      byId.set(c.id, c);
      r.cc.push(c);
      for (const p of new Set([c.path, ...c.items.map((it) => it.path)].filter(Boolean))) {
        if (!owners.has(p)) owners.set(p, []);
        owners.get(p).push(c);
      }
    }
  }
}

const dark = () => document.documentElement.classList.contains("dark");
const E = (text) =>
  String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const state = (c) => db[c.id] || {};
const ticks = (c) => state(c).done || [];
const done = (c) => ticks(c).length;
const status = (c) => state(c).s ?? 0;
const route = () => routes.find((r) => r.id === page);
const fileName = (path) => path.split("/").pop().replace(/\.md$/i, "");
const folder = (path) => path.slice(0, Math.max(0, path.lastIndexOf("/")));
const isReading = (c) => c.r.category === "阅读与创作";

function stat(chapters) {
  let n = 0,
    d = 0,
    m = 0;
  for (const c of chapters) {
    n += c.items.length;
    d += done(c);
    if (status(c) === 2) m++;
  }
  const p = !d ? 0 : d === n ? 100 : d * 1000 < n ? "＜0.1" : Math.floor((d * 1000) / n) / 10;
  return { n, d, m, p };
}

let db = {},
  prefs = {},
  localOK = true,
  unreadable = false;
let handle = null,
  fileQ = Promise.resolve(),
  writeTimer,
  saveNumber = 0;
let timer,
  undo = null;
function readProgress(raw) {
  const target = JSON.parse(raw || "{}");
  if (!target || Array.isArray(target) || typeof target !== "object") throw Error();
  for (const [key, value] of Object.entries(target)) {
    if (!byId.has(key)) continue;
    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      !Array.isArray(value.done ?? []) ||
      ![0, 1, 2, 3].includes(value.s ?? 0)
    )
      throw Error();
  }
  return target;
}
try {
  const raw = localStorage.getItem(K);
  try {
    db = readProgress(raw);
  } catch {
    localOK = false;
    unreadable = true;
  }
} catch {
  localOK = false;
}
try {
  prefs = JSON.parse(localStorage.getItem(K + ".ui")) || {};
} catch {}
let page =
  routes.some((r) => r.id === prefs.page) || Object.hasOwn(names, prefs.page) ? prefs.page : "overview";
let view = prefs.view === "list" ? "list" : "map";
document.documentElement.classList.toggle(
  "dark",
  prefs.dark ?? matchMedia("(prefers-color-scheme:dark)").matches,
);

function ui() {
  prefs = { ...prefs, dark: dark(), page, view };
  try {
    localStorage.setItem(K + ".ui", JSON.stringify(prefs));
  } catch {}
}

function hideToast() {
  document.body.append($("#toast"));
  $("#toast").classList.remove("show");
}
function flash(message, fn = null) {
  clearTimeout(timer);
  undo = fn;
  const el = $("#toast");
  (reader.open ? reader : modal.open ? modal : document.body).append(el);
  el.innerHTML = E(message) + (fn ? '<button data-do="undo">撤销</button>' : "");
  el.classList.add("show");
  timer = setTimeout(hideToast, fn ? 6500 : 3500);
}

function pack() {
  return JSON.stringify(
    {
      app: "HydraLib.SkillTree",
      version: 1,
      savedAt: new Date().toISOString(),
      progress: db,
    },
    null,
    2,
  );
}

function backup() {
  if (!handle) return;
  const target = handle,
    seq = ++saveNumber;
  fileQ = fileQ.then(async () => {
    if (handle !== target) return;
    try {
      const stream = await target.createWritable();
      await stream.write(pack());
      await stream.close();
      if (seq === saveNumber && !$("#toast").classList.contains("show")) flash("JSON 已更新");
    } catch {
      handle = null;
      side();
      flash("文件写入失败，请导出备份");
    }
  });
}

function save() {
  try {
    if (unreadable) throw Error();
    localStorage.setItem(K, JSON.stringify(db));
    localOK = true;
  } catch {
    localOK = false;
    flash(
      unreadable ? "旧数据无法读取，已阻止覆盖。请导出当前进度。" : "浏览器无法保存，请导出 JSON",
    );
  }
  clearTimeout(writeTimer);
  if (handle) {
    if (document.activeElement?.matches(".note")) writeTimer = setTimeout(backup, 350);
    else backup();
  }
}

function exportProgress() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([pack()], { type: "application/json" }));
  a.download = "SkillTree-" + new Date().toISOString().replace(/[:.]/g, "-") + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}

function restore(obj) {
  if (
    obj?.app !== "HydraLib.SkillTree" ||
    obj.version !== 1 ||
    !obj.progress ||
    typeof obj.progress !== "object" ||
    Array.isArray(obj.progress)
  )
    throw Error();
  const next = {};
  for (const [id, v] of Object.entries(obj.progress)) {
    const c = byId.get(id);
    if (!c || !v || typeof v !== "object" || Array.isArray(v)) throw Error();
    const d = v.done ?? [],
      s = v.s ?? 0;
    if (
      !Array.isArray(d) ||
      new Set(d).size !== d.length ||
      d.some((i) => !c.point.has(i)) ||
      ![0, 1, 2, 3].includes(s) ||
      (s === 0 && d.length) ||
      typeof (v.note ?? "") !== "string"
    )
      throw Error();
    next[id] = { ...v, done: d, s, star: v.star === true, note: v.note ?? "" };
  }
  return next;
}

$("#upload").onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  try {
    if (f.size > 20000000) throw Error();
    const next = restore(JSON.parse((await f.text()).replace(/^\uFEFF/, "")));
    const total = Object.values(next).reduce((n, v) => n + v.done.length, 0);
    if (
      !confirm("用备份中的 " + total + " 个已勾选项和其他记录替换当前进度？导入后将断开文件关联。")
    )
      return;
    const old = db;
    await fileQ;
    handle = null;
    db = next;
    save();
    closeModal();
    render();
    flash("进度已恢复", () => {
      db = old;
      save();
      refresh();
    });
  } catch {
    flash("备份格式或版本不匹配，原记录已保留");
  }
};

async function linkFile() {
  try {
    handle = await window.showSaveFilePicker({
      suggestedName: "SkillTree.progress.json",
      startIn: "desktop",
      types: [{ description: "SkillTree JSON", accept: { "application/json": [".json"] } }],
    });
    backup();
    dataPanel();
    side();
  } catch (e) {
    if (e.name !== "AbortError") flash("无法关联，请使用导出 JSON");
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden && handle && writeTimer) {
    clearTimeout(writeTimer);
    writeTimer = null;
    backup();
  }
});

window.addEventListener("storage", (e) => {
  if (e.key === K && e.newValue) {
    try {
      db = readProgress(e.newValue);
      refresh();
    } catch {
      unreadable = true;
      localOK = false;
      flash("其他页面的数据异常，已阻止覆盖");
    }
  }
});
