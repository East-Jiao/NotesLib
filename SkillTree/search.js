// Vault and full-text search. Search indexes stay in memory.
const groupsOfSources = new Map();
const indexedText = new Map(pages.map((p) => [p, notebook[p].toLowerCase()]));
function sourceType(p) {
  if (!p.endsWith(".md")) return "附件";
  if (!owners.has(p)) return "目录与资料";
  if (p.startsWith("Library/Books/")) return "藏书";
  if (p.startsWith("Library/")) return "创作";
  if (p.startsWith("Documents/Project")) return "项目笔记";
  if (p.startsWith("Documents/Incremental")) return "增量笔记";
  return "结构化笔记";
}
for (const p of sources) {
  const key = sourceType(p);
  if (!groupsOfSources.has(key)) groupsOfSources.set(key, []);
  groupsOfSources.get(key).push(p);
}

function vaultView() {
  const filters = ["全部", "结构化笔记", "增量笔记", "项目笔记", "目录与资料", "附件"];
  return `
        <div class="vaultTools">
            <input type="search" id="vaultFind" class="find" value="${E(vaultQuery)}" aria-label="筛选文件名或路径" placeholder="按文件名、目录或路径筛选…">
            <div class="flex wrap" id="vaultTabs">
                ${filters
                  .map(
                    (
                      f,
                    ) => `<button data-do="vault-tab" data-key="${f}" class="tag" aria-pressed="${f === vaultFilter}">
                    ${f} ${f === "全部" ? sources.length : (groupsOfSources.get(f)?.length ?? 0)}
                </button>`,
                  )
                  .join("")}
            </div>
        </div>
        <div id="files"></div>`;
}

function listVault() {
  const q = vaultQuery.trim().toLowerCase();
  const lists = new Map();
  for (const path of groupsOfSources.get(vaultFilter) || sources) {
    if (!path.toLowerCase().includes(q)) continue;
    const dir = folder(path) || "HydraLib";
    if (!lists.has(dir)) lists.set(dir, []);
    lists.get(dir).push(path);
  }
  $("#files").innerHTML =
    Array.from(
      lists,
      ([key, paths]) => `
        <details class="filegroup" ${q || lists.size < 5 ? "open" : ""}>
            <summary>${E(key.replace("Documents/Structured Notes/", "").replace("Documents/Incremental Notes/", "增量笔记 / "))} <small>${paths.length}</small></summary>
            ${paths
              .map((p) => {
                const c = owners.get(p)?.[0];
                const toChapter = c
                  ? `<button class="doc" data-do="hit" data-n="${c.n}">${E(c.r.title)}${I("right")}</button>`
                  : "";
                return `<div class="between file">
                    ${sourceLink(p, I("doc") + E(fileName(p)), 0, "filename")}
                    ${toChapter}
                </div>`;
              })
              .join("")}
        </details>`,
    ).join("") || '<p class="empty">没有符合条件的文件。</p>';
}

function result(c, item = null, detail = "") {
  return `
        <button class="result" data-do="hit" data-n="${c.n}" data-idx="${item?.id ?? -1}">
            <b>${E(c.title)}</b> ${item ? " · " + E(item.title) : ""}
            ${detail ? `<span class="excerpt">${E(detail)}</span>` : ""}
            <small>${E(c.r.title)} · ${E(c.group)}　/　${labels[status(c)]}</small>
        </button>`;
}

function search() {
  pop(
    head("搜索知识点与原文") +
      `
        <div class="dc">
            <input class="find" type="search" placeholder="章节、知识点、总结、原文和个人笔记…" autocomplete="off">
            <div id="count" class="small"></div>
            <div class="results"></div>
        </div>`,
  );
  $("#modal .find").focus();
  find("");
}
function excerpt(t, pos, len) {
  const start = Math.max(0, pos - 24),
    end = pos + len + 45;
  return (
    (start ? "…" : "") + t.slice(start, end).replace(/\s+/g, " ") + (end < t.length ? "…" : "")
  );
}
function find(raw) {
  if (!$(".results")) return;
  const q = raw.trim().toLowerCase();
  const matches = (t) => t.toLowerCase().includes(q);
  const hits = [];
  for (const c of all) {
    if (!q) {
      if (!route() || route() === c.r) hits.push({ c, rank: 0 });
      continue;
    }
    const note = state(c).note || "";
    const info = [c.summary, c.goal, note].find(matches);
    if (matches(c.title) || matches(c.r.title) || matches(c.group) || info) {
      const detail = info ? excerpt(info, info.toLowerCase().indexOf(q), q.length) : "";
      hits.push({ c, detail, rank: matches(c.title) ? 0 : info ? 3 : 5 });
    }
    for (const item of c.items) if (matches(item.title)) hits.push({ c, item, rank: 1 });
  }
  if (q)
    for (const p of sources) {
      const pos = indexedText.get(p)?.indexOf(q) ?? -1;
      const titleMatch = matches(fileName(p));
      if (!titleMatch && pos < 0) continue;
      const content = notebook[p] || "";
      const detail = pos < 0 ? "" : excerpt(content, pos, q.length);
      hits.push({ p, detail, pos, rank: titleMatch ? 2 : 4, q: raw.trim() });
    }
  searchHits = hits.sort((a, b) => a.rank - b.rank);
  $("#count").textContent =
    (q ? "找到 " : route() ? "当前路线 · " : "全部章节 · ") + hits.length + " 项";
  $(".results").innerHTML = hits.length ? "" : "试试更短的关键词。";
  $(".results").scrollTop = 0;
  more(0);
}
function more(start) {
  $("#more")?.remove();
  const end = start + 50;
  const html = searchHits
    .slice(start, end)
    .map((hit) => {
      const { p, c, item, detail } = hit;
      if (c) return result(c, item, detail);
      const line = hit.pos < 0 ? 0 : notebook[p].slice(0, hit.pos).split("\n").length - 1;
      return sourceLink(
        p,
        `
            <b>${E(fileName(p))}</b>
            <span class="excerpt">${E(detail)}</span>
            <small>${p.endsWith(".md") ? "原文" : "附件"} · ${E(folder(p) || "HydraLib")}</small>
        `,
        line,
        "result text-hit",
      );
    })
    .join("");
  const next =
    end < searchHits.length
      ? `<button id="more" class="result green" data-do="more" data-i="${end}">显示更多结果</button>`
      : "";
  $(".results").insertAdjacentHTML("beforeend", html + next);
}

function dataPanel() {
  const saveText = localOK ? "浏览器自动保存已开启" : "当前无法写入浏览器，请导出 JSON";
  const fileHelp = handle
    ? "本次打开期间，修改会自动写入这个文件。断开关联不会删除文件。"
    : window.showSaveFilePicker
      ? "关联会把当前进度写入所选文件。若文件中已有要保留的进度，请先导入。刷新或重新打开后需再次关联。"
      : "此浏览器不支持直接写入文件，可手动导出 JSON。";
  pop(
    head("数据管理") +
      `
        <div class="dc">
            <div class="goal">
                <b>${saveText}</b>
                勾选、章节状态、收藏和学习笔记沿用原有记录。JSON 备份包含个人学习记录，笔记库原文保存在本地文件中。
            </div>
            <h3>备份与恢复</h3>
            <div class="flex wrap">
                ${btn("export", "download", "导出 JSON", "btn primary")}${btn("import", "upload", "导入 JSON")}
            </div>
            <h3>${handle ? "已关联 " + E(handle.name) : "关联本地 JSON"}</h3>
            <p class="fileHelp">${fileHelp}</p>
            ${handle ? btn("unlink", "link", "断开关联") : window.showSaveFilePicker ? btn("link", "link", "关联并写入文件") : ""}
            <h3>进度怎么算</h3>
            <p>按已勾选项占总项数的比例计算。新增路线会改变总进度的分母。待复习保留已有勾选，阅读清单独立于原书目的阅读状态。目录、全本与附件不重复计分。</p>
        </div>`,
  );
}
