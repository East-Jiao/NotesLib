"use strict";

// Resolve paths from either NotesLib or HydraLib. Never fetch remote images while reading.
const byName = new Map();
const fileIndex = new Map(sources.map((p) => [p.toLowerCase().replace(/\.md$/, ""), p]));
const readerStack = [];
let current = null;
const md = window.markdownit({ html: false, linkify: false, breaks: true });
const rawHeaders = /^---\n([\s\S]*?)\n---[ \t]*(?=\n|$)/;

function addName(key, path) {
  const k = key.toLowerCase().trim();
  if (!k) return;
  if (!byName.has(k)) byName.set(k, new Set());
  byName.get(k).add(path);
}
for (const path of sources) {
  addName(fileName(path), path);
  addName(fileName(path).replace(/^\d+\./, ""), path);
  const yaml = notebook[path]?.match(rawHeaders)?.[1] || "";
  const aliases = yaml.match(/^aliases:\s*?\n((?:[ \t]+- .+(?:\n|$))+)/m);
  for (const a of aliases?.[1].split("\n") || []) addName(a.replace(/^\s*-\s*/, ""), path);
}
// These three diagrams were renamed in the vault after DSH.md was written.
const diagramNames = new Map([
  ["03-capability-seam.png", "Capability_seam.jpg"],
  ["02-agent-turn-step-flow.png", "Agent_turn_step_flow.jpg"],
  ["04-events-and-ui-slots.png", "Events_and_slot.jpg"],
]);
function resolvePath(target, from) {
  if (from.endsWith("/DSH.md")) target = diagramNames.get(target) || target;
  if (!target) return from;
  let safe = target
    .trim()
    .replaceAll("\\", "/")
    .replace(/^(?:\/|HydraLib\/)+/i, "")
    .replace(/\.md$/i, "")
    .toLowerCase();
  const segments = folder(from).split("/").filter(Boolean);
  for (const part of safe.split("/")) {
    if (part === "..") segments.pop();
    else if (part !== ".") segments.push(part);
  }
  const direct = fileIndex.get(safe) || fileIndex.get(segments.join("/").toLowerCase());
  if (direct) return direct;
  const matches = byName.get(safe);
  if (matches?.size === 1) return [...matches][0];
  const suffix = sources.filter((x) =>
    x
      .toLowerCase()
      .replace(/\.md$/, "")
      .endsWith("/" + safe),
  );
  return suffix.length === 1 ? suffix[0] : null;
}
function fileUrl(path) {
  return "./HydraLib/" + path.split("/").map(encodeURIComponent).join("/");
}
function obsidian(path, label = "在 Obsidian 打开") {
  const href = "obsidian://open?vault=NotesLib&file=" + encodeURIComponent("HydraLib/" + path);
  return (
    '<a class="doc" title="' + E(path) + '" href="' + E(href) + '">' + I("doc") + E(label) + "</a>"
  );
}
function sourceLink(path, title, line = 0, css = "doc") {
  return (
    '<button class="' +
    css +
    '" aria-label="阅读 ' +
    E(fileName(path)) +
    ' 原文" data-do="read" data-source="' +
    sources.indexOf(path) +
    '" data-line="' +
    line +
    '">' +
    title +
    "</button>"
  );
}
function illustration(path, width) {
  const size = /^\d+$/.test(width) ? ' width="' + Math.min(1300, +width) + '"' : "";
  return (
    '<a class="figure" href="' +
    E(fileUrl(path)) +
    '" target="_blank" rel="noopener">' +
    '<img src="' +
    E(fileUrl(path)) +
    '" alt="' +
    E(fileName(path)) +
    '"' +
    size +
    "></a>"
  );
}

md.inline.ruler.before("link", "wiki_link", (state, silent) => {
  const start = state.pos;
  const m = state.src.slice(start, start + 3);
  if (!m.startsWith("[[") && m !== "![[") return false;
  const end = state.src.indexOf("]]", start + 2);
  if (end < 0 || end >= state.posMax) return false;
  const inner = state.src.slice(start + (m[0] === "!" ? 3 : 2), end);
  if (inner.includes("\n")) return false;
  if (!silent) {
    const token = state.push("wiki_link", "", 0);
    token.content = inner;
  }
  state.pos = end + 2;
  return true;
});
md.renderer.rules.wiki_link = (tokens, index, options, env) => {
  const [dest, alias] = tokens[index].content.split("|");
  const [file, anchor] = dest.split("#");
  const path = resolvePath(file, env.path);
  const title = alias || anchor || fileName(file);
  if (!path) {
    const chapter = all.find(
      (c) => c.title === file || (file === "RAII" && c.title === "RAII 与特殊成员"),
    );
    if (chapter)
      return '<button data-do="from-reader" data-n="' + chapter.n + '">' + E(title) + "</button>";
    return (
      '<span class="unresolved" title="原库中未找到目标 · ' + E(dest) + '">' + E(title) + "</span>"
    );
  }
  if (/\.(png|jpe?g)$/i.test(path)) return illustration(path, alias?.trim());
  return (
    '<button data-do="wiki" data-source="' +
    sources.indexOf(path) +
    '" data-anchor="' +
    E(anchor || "") +
    '">' +
    E(title) +
    "</button>"
  );
};
md.renderer.rules.image = (tokens, i, options, env) => {
  const tok = tokens[i],
    raw = tok.attrGet("src") || "";
  const path = resolvePath(raw, env.path);
  return path && /\.(png|jpe?g)$/i.test(path) ? illustration(path) : E(tok.content || "外部图片");
};
md.renderer.rules.link_open = (tokens, i, options, env, self) => {
  const token = tokens[i];
  const href = token.attrGet("href") || "";
  if (href.startsWith("#")) {
    token.attrSet("data-do", "wiki");
    token.attrSet("data-source", String(sources.indexOf(env.path)));
    token.attrSet("data-anchor", decodeSafe(href.slice(1)));
  } else if (/^https?:\/\//i.test(href)) {
    token.attrSet("target", "_blank");
    token.attrSet("rel", "noopener noreferrer");
  } else token.attrSet("href", "#");
  return self.renderToken(tokens, i, options);
};
function decodeSafe(s) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

// Handle math during parsing so Markdown never alters TeX or fenced code.
function equation(formula, display) {
  try {
    return katex.renderToString(formula.trim(), {
      displayMode: display,
      throwOnError: true,
      trust: false,
      strict: "ignore",
      output: "htmlAndMathml",
      maxSize: 16,
      maxExpand: 1000,
    });
  } catch {
    return '<code class="math-source">' + E(formula) + "</code>";
  }
}
md.inline.ruler.before("escape", "tex_inline", (state, silent) => {
  const start = state.pos;
  if (state.src[start] !== "$") return false;
  const marker = state.src[start + 1] === "$" ? "$$" : "$";
  let end = state.src.indexOf(marker, start + marker.length);
  while (end >= 0 && state.src[end - 1] === "\\") end = state.src.indexOf(marker, end + 1);
  if (end < 0 || end >= state.posMax || end === start + marker.length) return false;
  const formula = state.src.slice(start + marker.length, end);
  if (marker === "$" && formula.includes("\n")) return false;
  if (!silent) {
    const token = state.push("tex_inline", "", 0);
    token.content = formula;
    token.markup = marker;
  }
  state.pos = end + marker.length;
  return true;
});
md.renderer.rules.tex_inline = (tokens, i) =>
  equation(tokens[i].content, tokens[i].markup === "$$");

md.block.ruler.before(
  "fence",
  "tex_block",
  (s, start, end, silent) => {
    const pos = s.bMarks[start] + s.tShift[start];
    if (s.src.slice(pos, pos + 2) !== "$$") return false;
    const last = s.src.indexOf("$$", pos + 2);
    if (last < 0 || last >= s.eMarks[end - 1]) return false;
    if (/\n[ \t]*\n/.test(s.src.slice(pos + 2, last))) return false;
    let line = start;
    while (line < end && s.eMarks[line] < last + 2) line++;
    if (line >= end || s.src.slice(last + 2, s.eMarks[line]).trim()) return false;
    if (silent) return true;
    const token = s.push("tex_block", "div", 0);
    token.content = s.src.slice(pos + 2, last);
    token.map = [start, line + 1];
    s.line = line + 1;
    return true;
  },
  { alt: ["paragraph", "blockquote", "list"] },
);
md.renderer.rules.tex_block = (tokens, i) =>
  '<div data-line="' + tokens[i].map[0] + '">' + equation(tokens[i].content, true) + "</div>";

function bookInfo(path) {
  const yaml = notebook[path]?.match(rawHeaders)?.[1] || "";
  const field = (k) =>
    yaml
      .match(new RegExp("^" + k + ":[ \\t]*(.*)$", "m"))?.[1]
      .replace(/["']/g, "")
      .trim() || "";
  return {
    author: field("Author"),
    score: field("Score"),
    status: field("Status"),
    category: field("Catagory"),
    title: field("Bookname"),
  };
}
function bookCaption(path) {
  if (!path?.includes("/Books/")) return "";
  const info = bookInfo(path);
  return [
    info.author,
    info.category,
    info.status === "Fin." ? "已读完" : info.status,
    info.score ? "评分 " + info.score : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
function article(path) {
  if (!Object.hasOwn(notebook, path)) {
    if (path.endsWith(".html"))
      return (
        '<p>本地 CSS 作品</p><a href="' +
        E(fileUrl(path)) +
        '" target="_blank" rel="noopener">在新标签页打开作品</a>'
      );
    return illustration(path);
  }
  const raw = notebook[path];
  if (path.endsWith(".json") || path.endsWith(".hpp")) return '<pre class="character">' + E(raw) + "</pre>";
  if (!raw.trim()) return "<p>这篇笔记目前还没有正文。</p>";
  const body = raw
    .replace(rawHeaders, (m) => "\n".repeat(m.split("\n").length - 1))
    .replace(
      /^>\s*\[!(?:summary|quote|note|tip|info|warning|important|abstract|example|question|caution)\][+-]?[ \t]*(.+)$/gim,
      "> **$1**",
    );
  const env = { path };
  const tokens = md.parse(body, env);
  for (const token of tokens) {
    if (token.map && token.nesting >= 0 && token.type !== "inline")
      token.attrSet("data-line", String(token.map[0]));
  }
  const meta = bookCaption(path);
  return (
    (meta ? '<p class="meta">' + E(meta) + "</p>" : "") +
    md.renderer.render(tokens, md.options, env)
  );
}

function findReaderLine(line, anchor) {
  if (anchor) {
    const normalize = (s) => s.replace(/[\s*#_、·.。:：\-]/g, "").toLowerCase();
    const target = normalize(anchor);
    const heading = Array.from(document.querySelectorAll("#article :is(h1,h2,h3,h4,h5,h6)")).find(
      (el) => normalize(el.textContent) === target,
    );
    if (heading) return heading;
  }
  if (line > 0) {
    let result;
    for (const node of document.querySelectorAll("#article [data-line]")) {
      if (+node.dataset.line > line) break;
      result = node;
    }
    return result;
  }
}

function scrollArticle(line, anchor = "", term = "") {
  const area = $("#readingArea");
  let target = findReaderLine(line, anchor);
  if (term) {
    const walker = document.createTreeWalker($("#article"), NodeFilter.SHOW_TEXT);
    let text;
    while ((text = walker.nextNode())) {
      const pos = text.data.toLowerCase().indexOf(term.toLowerCase());
      if (pos < 0 || text.parentElement.closest(".katex")) continue;
      const range = new Range();
      range.setStart(text, pos);
      range.setEnd(text, pos + term.length);
      target = document.createElement("mark");
      range.surroundContents(target);
      break;
    }
  }
  area.scrollTop = 0;
  if (target) {
    const offset = target.getBoundingClientRect().top - area.getBoundingClientRect().top - 18;
    area.scrollTop = offset;
    if (!term) target.classList.add("jumped");
  }
}

function openReader(path, line = 0, anchor = "", term = "", previous = null) {
  if (!path) return;
  if (!reader.open) readerStack.length = 0;
  else if (!previous && current) readerStack.push({ ...current, top: $("#readingArea").scrollTop });
  current = { path, line, anchor, term };
  const area = $("#readingArea");
  const panel = $("#article");
  hideToast();
  const back = readerStack.length ? "返回上一篇" : opened ? "返回清单" : "返回";
  $("#readerHead").innerHTML =
    '<button data-do="back" class="doc">' +
    I("back") +
    back +
    "</button>" +
    "<strong>" +
    E(fileName(path)) +
    "</strong>" +
    ib("exit-reader", "close", "关闭原文");
  if (!reader.open) reader.showModal();
  panel.innerHTML = article(path);
  const headings = Array.from(panel.querySelectorAll("h1,h2,h3,h4,h5,h6"));
  const toc = headings.length
    ? '<label class="select btn">' +
      I("list") +
      "目录" +
      I("down") +
      '<select id="toc" aria-label="跳到原文小节"><option value="">选择小节</option>' +
      headings
        .map(
          (h) =>
            '<option value="' + h.dataset.line + '">' + E(h.textContent.slice(0, 84)) + "</option>",
        )
        .join("") +
      "</select></label>"
    : "";
  const own = owners.get(path)?.findLast((c) => (c.line || 0) <= line);
  const jump =
    own && own !== opened
      ? '<button class="btn" data-do="from-reader" data-n="' + own.n + '">查看章节</button>'
      : "";
  $("#readerFoot").innerHTML =
    '<div class="flex">' +
    toc +
    jump +
    "</div>" +
    (path.endsWith(".md")
      ? obsidian(path)
      : '<a class="doc" target="_blank" rel="noopener" href="' +
        E(fileUrl(path)) +
        '">打开文件</a>');
  area.focus({ preventScroll: true });
  if (previous) area.scrollTop = previous.top;
  else scrollArticle(line, anchor, term);
  // A local diagram or math font may change the height above the target after initial layout.
  const token = current,
    initial = area.scrollTop;
  Promise.all([
    document.fonts.ready,
    ...Array.from(panel.querySelectorAll("img"), (img) => img.decode().catch(() => {})),
  ]).then(() => {
    if (current !== token || !reader.open || Math.abs(area.scrollTop - initial) > 2) return;
    if (previous) area.scrollTop = previous.top;
    else if (term && panel.querySelector("mark"))
      panel.querySelector("mark").scrollIntoView({ block: "center" });
    else scrollArticle(line, anchor);
  });
}
function exitReader() {
  hideToast();
  reader.close();
  current = null;
  readerStack.length = 0;
  $("#article").replaceChildren();
}
function backReader() {
  const p = readerStack.pop();
  if (p) openReader(p.path, p.line, p.anchor, p.term, p);
  else exitReader();
}
reader.addEventListener("cancel", (e) => {
  e.preventDefault();
  backReader();
});
reader.addEventListener("change", (e) => {
  if (e.target.id === "toc" && e.target.value !== "") {
    scrollArticle(+e.target.value);
    e.target.value = "";
  }
});
