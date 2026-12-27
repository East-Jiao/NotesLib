"use strict";

let opened = null,
  filter = -1,
  folded = new Set();
let vaultFilter = "全部",
  vaultQuery = "";
let searchHits = [],
  queryTimer;
const pointLabel = (r) => (r?.category === "阅读与创作" ? "阅读项" : "知识点");
const meter = (o) =>
  `<div class="meter"><i style="width:${o.n ? (o.d / o.n) * 100 : 0}%"></i></div>`;
const btn = (action, icon, label, style = "btn") => `
    <button class="${style}" data-do="${action}" aria-label="${E(label)}" title="${E(label)}">
        ${I(icon)}${style.includes("iconbtn") ? "" : E(label)}
    </button>`;
const ib = (action, icon, label) => btn(action, icon, label, "iconbtn");
const closeX = () => ib("close", "close", "关闭");
const nav = (key, icon, title, value = "") => `
    <button class="nav ${page === key ? "active" : ""}" data-do="go" data-key="${key}">
        ${I(icon)}<span>${E(title)}</span><small>${value}</small>
    </button>`;

function side() {
  const o = stat(all);
  $("#primary").innerHTML =
    nav("overview", "home", "学习总览") +
    nav("stars", "bookmark", "我的收藏", all.filter((c) => state(c).star).length) +
    nav("vault", "library", "笔记全库", markdownCount);
  const menu = $("#subjects");
  const y = menu.scrollTop;
  menu.innerHTML = categories
    .map(
      (cat) => `
        <div class="navTitle">${cat}</div>
        ${routes
          .filter((r) => r.category === cat)
          .map((r) => nav(r.id, r.icon, r.title, stat(r.cc).p + "%"))
          .join("")}
    `,
    )
    .join("");
  menu.scrollTop = y;
  $("#sideFoot").innerHTML = `
        <div class="overall">
            <div class="between"><strong>总学习进度</strong><b>${o.p}%</b></div>
            ${meter(o)}
            <small>已勾选 ${o.d.toLocaleString()} / ${o.n.toLocaleString()} 项</small>
        </div>
        <button class="nav" data-do="data">${I("save")}数据管理
            <small>${handle ? "已关联 JSON" : localOK ? "浏览器保存" : "请导出"}</small>
        </button>`;
}

function revealPage() {
  $("#subjects .active")?.scrollIntoView({ block: "nearest" });
}
function header() {
  $("#head").innerHTML = `
        <div class="flex crumb">
            <button class="mobile" data-do="menu" aria-label="菜单">${I("menu")}</button>
            <button data-do="go" data-key="overview">${I("home")}<span class="hideSm">我的知识树</span></button>
            ${I("right")}<strong>${E(route()?.title || names[page])}</strong>
        </div>
        <div class="flex">
            <button class="btn search" data-do="search" aria-label="搜索知识点与原文">
                ${I("search")}<span>搜索知识点与原文</span><kbd>Ctrl K</kbd>
            </button>
            ${ib("theme", dark() ? "sun" : "moon", dark() ? "切换浅色模式" : "切换深色模式")}
        </div>`;
}

function select(s, c = null) {
  const list = c ? labels : ["全部状态", ...labels];
  const options = list.map((l, i) => {
    const value = i - (c ? 0 : 1);
    return `<option value="${value}" ${s === value ? "selected" : ""}>${l}</option>`;
  });
  return `
        <label class="select ${c ? "state" : "btn"}">
            ${c ? "" : I("filter")}${labels[s] || "全部状态"}${I("down")}
            <select aria-label="${c ? E(c.title) + " 状态" : "筛选状态"}" data-n="${c ? c.n : -1}">
                ${options.join("")}
            </select>
        </label>`;
}

function node(c, list = false) {
  const s = status(c),
    star = state(c).star;
  const action = s === 2 ? "取消掌握" : "全部掌握";
  return `
        <div class="node s${s}" data-n="${c.n}">
            <button class="check" data-do="check" aria-label="${action} ${E(c.title)}" title="${action}">
                ${s === 2 ? I("check") : done(c) ? I("minus") : ""}
            </button>
            <button class="open" data-do="open">
                ${E(c.title)}
                <small>${done(c)} / ${c.items.length} ${pointLabel(c.r)}${list ? "　" + E(c.summary) : ""}</small>
            </button>
            ${star ? `<button class="pin green" data-do="pin" title="取消收藏">${I("bookmark", true)}</button>` : ""}
            ${select(s, c)}${I("right")}
        </div>`;
}

function hero(r, cc) {
  const o = stat(cc);
  const text = r
    ? r.groups.length + " 个阶段"
    : page === "stars"
      ? "已收藏"
      : routes.length + " 条路线";
  const vault = page === "vault";
  return `
        <section class="hero">
            <img class="art" alt="" src="./SkillTree/landscape.svg" />
            <h1>${E(r?.name || names[page])}</h1>
            ${r?.intro ? sourceLink(r.intro, I("book")+"课程目录") : page==="overview" ? sourceLink("首页.md",I("book")+"笔记首页") : ""}
            ${
              vault
                ? `
                <p>${markdownCount} 篇笔记<span>·</span>${sources.length - markdownCount} 份附件</p>
                <button class="doc" data-do="search">${I("search")}在全部正文中查找</button>
            `
                : `
                <p>${text}<span>·</span>${cc.length} 个章节<span>·</span>${o.n.toLocaleString()} 个${r ? pointLabel(r) : "学习项"}</p>
                <div class="flex progress">学习进度 ${meter(o)}<b>${o.p}%</b><small>${o.d} / ${o.n}</small></div>
            `
            }
        </section>`;
}

function routeTile(r) {
  const q = stat(r.cc);
  return `
        <button class="tile" data-do="go" data-key="${r.id}">
            <span class="between"><strong class="flex">${I(r.icon)}${E(r.title)}</strong><b class="green">${q.p}%</b></span>
            <span class="guide">${E(r.guide)}</span>
            ${meter(q)}
            <span class="between">
                <small>已掌握 ${q.m} / ${r.cc.length} 章</small>
                <small>${q.d} / ${q.n} ${pointLabel(r)}</small>
            </span>
        </button>`;
}

function overview() {
  const ongoing = [1, 3]
    .map((s) => {
      const cc = all.filter((c) => status(c) === s);
      if (!cc.length) return "";
      return `
            <details class="ongoing">
                <summary>${labels[s]} · ${cc.length} 章</summary>
                ${cc.map((c) => result(c)).join("")}
            </details>`;
    })
    .join("");
  return (
    ongoing +
    categories
      .map(
        (cat) => `
        <section class="listgroup">
            <h2>${cat}</h2>
            <div class="tilegrid">${routes
              .filter((r) => r.category === cat)
              .map(routeTile)
              .join("")}</div>
        </section>`,
      )
      .join("")
  );
}

function stage(group, list) {
  const { i, name, cc, full } = group,
    fold = folded.has(i);
  const index = list ? "" : `<em>${String(i + 1).padStart(2, "0")}</em>`;
  return `
        <section class="${list ? "listgroup" : "stage"} ${fold ? "fold" : ""}">
            <h2>
                <button data-do="fold" aria-expanded="${!fold}" data-i="${i}" class="${list ? "" : "root"}">
                    ${index}${E(name)}<small>${stat(full).m} / ${full.length}</small>${I("down")}
                </button>
            </h2>
            ${fold ? "" : `<div class="${list ? "listing" : "branches"}">${cc.map((c) => node(c, list)).join("")}</div>`}
        </section>`;
}

function treeView(r) {
  const list = view === "list" || !r;
  const groups = r
    ? r.groups
    : routes.map((t) => ({ name: t.title, chapters: t.cc.filter((c) => state(c).star) }));
  const visible = groups
    .map((g, i) => ({
      i,
      name: g.name,
      full: g.chapters,
      cc: g.chapters.filter((c) => filter < 0 || status(c) === filter),
    }))
    .filter((g) => g.cc.length);
  const closed = visible.length && visible.every((g) => folded.has(g.i));
  const tabs = `
        <div class="tabs">
            <button class="${!list ? "on" : ""}" data-do="map">${I("map")}路线图</button>
            <button class="${list ? "on" : ""}" data-do="list">${I("list")}清单</button>
        </div>`;
  const jump =
    visible.length > 1
      ? `
        <label class="select btn jump">${I("list")}<span class="hideSm">跳转</span>
            <select id="jump" aria-label="跳转到分组">
                <option value="">跳转到分组</option>
                ${visible.map((g) => `<option value="${g.i}">${E(g.name)}</option>`).join("")}
            </select>
        </label>`
      : "";
  const intro = r ? `<p class="guideLine">${E(r.guide)}</p>` : "";
  const controls = `
        <div class="tools">
            ${r ? tabs : "<b>收藏章节</b>"}
            <div class="flex">
                ${jump}${select(filter)}
                <button class="btn" data-do="foldall" data-close="${closed ? 0 : 1}" title="${closed ? "全部展开" : "全部收起"}">
                    ${I(closed ? "expand" : "fold")}<span class="hideSm">${closed ? "全部展开" : "全部收起"}</span>
                </button>
            </div>
        </div>`;
  const empty =
    filter < 0
      ? "打开章节，点击书签即可收藏。"
      : '没有符合条件的章节。<button class="btn" data-do="resetfilter">显示全部章节</button>';
  const body = visible.length
    ? `<div class="${list ? "" : "map"}">${visible.map((g) => stage(g, list)).join("")}</div>`
    : `<div class="empty">${empty}</div>`;
  return intro + controls + body;
}

function render() {
  side();
  header();
  const r = route(),
    cc = r ? r.cc : page === "stars" ? all.filter((c) => state(c).star) : all;
  const body = page === "overview" ? overview() : page === "vault" ? vaultView() : treeView(r);
  $("#content").innerHTML = hero(r, cc) + body;
  document.title = (r?.name || names[page]) + " · SkillTree";
  if (page === "vault") listVault();
}
function closeModal() {
  hideToast();
  modal.close();
  opened = null;
}
function pop(html, sheet = false) {
  hideToast();
  modal.className = sheet ? "sheet" : "";
  modal.innerHTML = html;
  if (!modal.open) modal.showModal();
}
const head = (t) => `<div class="dh between"><h2>${t}</h2>${closeX()}</div>`;
function go(k) {
  closeModal();
  page = k;
  filter = -1;
  folded.clear();
  document.body.classList.remove("menu");
  ui();
  render();
  scrollTo(0, 0);
  revealPage();
}
function hit(c, id = -1) {
  go(c.r.id);
  document.querySelector(`#content .node[data-n="${c.n}"]`)?.scrollIntoView({ block: "center" });
  drawer(c, 0, id);
}

function row(c, it) {
  const p = it.path || c.path;
  const meta = bookCaption(it.path);
  const link =
    p && (it.path || it.line != null)
      ? sourceLink(p, I("book") + "<span>原文</span>", it.line, "read-point")
      : "";
  return `
        <div class="row" style="--depth:${Math.min(4, it.depth || 0)}">
            <label>
                <input type="checkbox" data-idx="${it.id}" ${ticks(c).includes(it.id) ? "checked" : ""}>
                <span>
                    <span class="item-text">${E(it.title)}</span>
                    ${meta ? `<small>${E(meta)}</small>` : ""}
                </span>
            </label>
            ${link}
        </div>`;
}

function related(c) {
  const paths = new Set(c.path ? [c.path] : c.items.map((it) => it.path).filter(Boolean));
  const dirs = new Set([...paths].map(folder));
  const extra = pages.filter(
    (p) =>
      !owners.has(p) &&
      (dirs.has(folder(p)) ||
        (dirs.has(folder(folder(p))) && folder(p).endsWith("/CharacterCard"))),
  );
  const nearby = (c.see || []).map((id) => byId.get(id)).filter(Boolean);
  const add = (other) => {
    if (other && other !== c && !nearby.includes(other)) nearby.push(other);
  };
  for (const p of paths) {
    const md = notebook[p] || "";
    for (const match of md.matchAll(/\[\[([^\]|#\n]+)(?:[|#][^\]]*)?\]\]/g)) {
      if (nearby.length >= 5) break;
      const dest = resolvePath(match[1], p);
      const targets = owners.get(dest);
      if (targets?.length === 1 && targets[0].r !== c.r) add(targets[0]);
    }
  }
  if (nearby.length < 2) {
    for (const other of [all[c.n - 1], all[c.n + 1]]) if (other?.r === c.r) add(other);
  }
  return `
        ${
          nearby.length
            ? `<h3>关联章节</h3>
            <div class="flex wrap">
                ${nearby.map((o) => `<button class="tag" data-do="hit" data-n="${o.n}" title="${E(o.r.title)}">${I("link")}${E(o.title)}</button>`).join("")}
            </div>`
            : ""
        }
        ${
          extra.length
            ? `<details class="extras">
            <summary>同目录资料 · ${extra.length}</summary>
            ${extra.map((p) => sourceLink(p, E(fileName(p)), 0, "result")).join("")}
        </details>`
            : ""
        }`;
}

function drawer(c, y = 0, focusId = -1) {
  opened = c;
  const s = status(c),
    o = stat([c]),
    star = state(c).star;
  const p = c.path;
  const read = p ? sourceLink(p, I("book") + "阅读原文", c.line, "btn primary") : "";
  const book = isReading(c);
  const summary = book ? "阅读导引" : c.r.id === "jp" ? "本课要点" : "知识小结";
  const info = !p && !book ? "<small>扩展章节</small>" : "";
  pop(
    `
        <div class="dh s${s}" data-n="${c.n}">
            <div class="between">
                <small>${E(c.r.title)}　/　${E(c.group)}</small>
                <div class="flex">
                    <button class="iconbtn ${star ? "green" : ""}" title="${star ? "取消收藏" : "收藏章节"}" data-do="pin">${I("bookmark", star)}</button>
                    ${closeX()}
                </div>
            </div>
            <div class="between chapterName"><h2>${E(c.title)}</h2>${select(s, c)}</div>
            ${meter(o)}
            <div class="between">
                <small>已勾选 ${o.d} / ${o.n} ${book ? "项" : "个知识点"}</small>
                ${p ? obsidian(p, "打开原笔记") : info}
            </div>
        </div>
        <div class="dc">
            <div class="goal">
                <b>${summary}</b><p>${E(c.summary)}</p>
                ${read}
            </div>
            <div class="exercise">
                <b>${book ? "回读问题" : "掌握标准"}</b>
                <p>${E(c.goal)}</p>
            </div>
            <div class="between">
                <strong>${book ? "阅读清单" : "知识点清单"}</strong>
                <button class="small green" data-do="check">${s === 2 ? "取消全部勾选" : "全部掌握"}</button>
            </div>
            <div class="checklist">${c.items.map((it) => row(c, it)).join("")}</div>
            <h3 id="noteTitle">学习笔记</h3>
            <textarea aria-labelledby="noteTitle" class="note" placeholder="记录疑问、例子和自己的理解…">${E(state(c).note || "")}</textarea>
            <small>${localOK ? "自动保存在本浏览器中" : "浏览器存储不可用，请在数据管理中导出"}</small>
            ${related(c)}
        </div>
        <div class="df between">
            <button class="btn" data-do="prev" ${all[c.n - 1]?.r === c.r ? "" : "disabled"}>上一章</button>
            <button class="doc" data-do="notes">${I("pen")}学习笔记</button>
            <button class="btn primary" data-do="next">${all[c.n + 1]?.r === c.r ? "下一章" : "完成"}</button>
        </div>`,
    true,
  );
  $(".dc").scrollTop = y;
  if (focusId >= 0) {
    const el = $(`#modal [data-idx="${focusId}"]`);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: "nearest" });
  }
}

function refresh(id = -1) {
  const y = opened ? $(".dc").scrollTop : 0;
  render();
  if (opened) drawer(opened, y, id);
}

function setChapter(c, s) {
  const old = state(c);
  if (status(c) === s) return;
  const arr = s === 0 ? [] : s === 2 ? c.items.map((it) => it.id) : ticks(c).slice();
  if (s === 0 && done(c) && !confirm("将清除本章勾选，保留学习笔记和收藏。继续吗？")) {
    refresh();
    return;
  }
  db[c.id] = { ...old, s, done: arr };
  save();
  refresh();
  flash(c.title + " · " + labels[s], () => {
    db[c.id] = old;
    save();
    refresh();
  });
}
