document.addEventListener("input", (e) => {
  const el = e.target;
  if (el.id === "vaultFind") {
    vaultQuery = el.value;
    listVault();
  } else if (el.matches("#modal .find")) {
    clearTimeout(queryTimer);
    queryTimer = setTimeout(() => find(el.value), 100);
  } else if (el.matches(".note") && opened) {
    db[opened.id] = { ...state(opened), note: el.value };
    hideToast();
    save();
  }
});
document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.matches("select[data-n]")) {
    const i = +el.dataset.n;
    if (i < 0) {
      filter = +el.value;
      render();
    } else setChapter(all[i], +el.value);
  } else if (el.id === "jump" && el.value !== "") {
    const id = +el.value;
    folded.delete(id);
    render();
    document
      .querySelector('#content [data-i="' + id + '"]')
      ?.closest("section")
      ?.scrollIntoView({ block: "start" });
  } else if (el.matches("input[data-idx]") && opened) {
    const id = +el.dataset.idx,
      c = opened,
      d = new Set(ticks(c));
    if (el.checked) d.add(id);
    else d.delete(id);
    db[c.id] = { ...state(c), done: [...d], s: d.size === c.items.length ? 2 : d.size ? 1 : 0 };
    save();
    refresh(id);
  }
});

document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-do]");
  if (!b) return;
  const { do: act, key, i, source, line, anchor, idx } = b.dataset;
  const c = all[b.closest("[data-n]")?.dataset.n] || opened;
  switch (act) {
    case "go":
      go(key);
      break;
    case "theme":
      document.documentElement.classList.toggle("dark");
      ui();
      header();
      break;
    case "menu":
      document.body.classList.toggle("menu");
      revealPage();
      break;
    case "search":
      document.body.classList.remove("menu");
      search();
      break;
    case "top":
      scrollTo(0, 0);
      break;
    case "map":
    case "list":
      view = act;
      ui();
      render();
      break;
    case "fold":
      if (folded.has(+i)) folded.delete(+i);
      else folded.add(+i);
      render();
      break;
    case "foldall":
      folded = new Set(+b.dataset.close ? (route()?.groups || routes).map((_, i) => i) : []);
      render();
      break;
    case "resetfilter":
      filter = -1;
      render();
      break;
    case "hit":
      hit(c, idx === undefined ? -1 : +idx);
      break;
    case "open":
      drawer(c);
      break;
    case "pin":
      db[c.id] = { ...state(c), star: !state(c).star };
      save();
      refresh();
      flash(state(c).star ? "已加入收藏" : "已取消收藏");
      break;
    case "check":
      setChapter(c, status(c) === 2 ? 0 : 2);
      break;
    case "prev":
      drawer(all[c.n - 1]);
      break;
    case "next":
      if (all[c.n + 1]?.r === c.r) drawer(all[c.n + 1]);
      else closeModal();
      break;
    case "notes":
      $(".note").focus();
      $(".note").scrollIntoView({ block: "center" });
      break;
    case "close":
      closeModal();
      break;
    case "undo":
      hideToast();
      undo?.();
      undo = null;
      break;
    case "data":
      document.body.classList.remove("menu");
      dataPanel();
      break;
    case "export":
      exportProgress();
      break;
    case "import":
      $("#upload").click();
      break;
    case "link":
      await linkFile();
      break;
    case "unlink":
      await fileQ;
      handle = null;
      dataPanel();
      side();
      break;
    case "vault-tab":
      vaultFilter = key;
      render();
      break;
    case "more":
      more(+i);
      break;
    case "read":
      openReader(
        sources[+source],
        +line,
        "",
        b.matches(".text-hit") ? $("#modal .find").value.trim() : "",
      );
      break;
    case "wiki":
      e.preventDefault();
      openReader(sources[+source], 0, anchor);
      break;
    case "back":
      backReader();
      break;
    case "exit-reader":
      exitReader();
      break;
    case "from-reader":
      exitReader();
      hit(c);
      break;
  }
});
modal.addEventListener("cancel", (e) => {
  e.preventDefault();
  closeModal();
});
for (const dialog of [modal, reader])
  dialog.addEventListener("click", (e) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientY < r.top || e.clientY > r.bottom || e.clientX > r.right) {
      if (dialog === reader) exitReader();
      else closeModal();
    }
  });
document.addEventListener("keydown", (e) => {
  if (e.isComposing) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    if (reader.open) exitReader();
    closeModal();
    search();
  }
  if (e.key === "Escape") document.body.classList.remove("menu");
  if (e.key === "Enter" && e.target.matches("#modal .find")) {
    clearTimeout(queryTimer);
    find(e.target.value);
    $(".results .result")?.click();
  }
});
$(".toTop").innerHTML = I("up");
addEventListener("scroll", () => ($(".toTop").hidden = scrollY < 470));
render();
revealPage();
if (!localOK) flash(unreadable ? "旧记录无法读取，已阻止覆盖" : "浏览器存储不可用，请及时导出进度");
