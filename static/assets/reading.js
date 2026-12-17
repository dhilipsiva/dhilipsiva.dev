// Public reading pages only. No data leaves the device, except fetching the shared search index.
(() => {
  const $ = selector => document.querySelector(selector);
  const key = "dsiva-shelf-v1";
  const validPath = path => /^\/[a-z0-9/-]+\/$/.test(path) && !path.includes("//");
  function getShelf() {
    try {
      const items = JSON.parse(localStorage.getItem(key) || "[]");
      return items.filter(item => validPath(item.path) && typeof item.title === "string");
    } catch { return []; }
  }
  function link(item) {
    const a = document.createElement("a");
    a.href = item.path;
    a.textContent = item.title;
    const li = document.createElement("li");
    li.append(a);
    return li;
  }
  const shelf = $("[data-shelf]");
  function refresh() {
    if (!shelf) return;
    const items = getShelf();
    shelf.hidden = items.length === 0;
    const list = shelf.querySelector("ul");
    list.replaceChildren();
    for (const item of items.slice(0, location.pathname === "/" ? 3 : items.length)) {
      const li = link(item);
      if (item.progress > 0 && item.progress < 99) {
        li.firstChild.href += "#resume";
        li.firstChild.textContent += " · " + Math.round(item.progress) + "%";
      }
      const remove = document.createElement("button");
      remove.className = "q-btn q-btn--ghost q-btn--sm";
      remove.textContent = "Remove";
      remove.setAttribute("aria-label", "Remove " + item.title);
      remove.onclick = () => {
        try {
          localStorage.setItem(key, JSON.stringify(getShelf().filter(x => x.path !== item.path)));
          refresh();
        } catch { remove.textContent = "Storage unavailable"; }
      };
      li.append(remove);
      list.append(li);
    }
  }
  const reader = $("[data-reader]");
  const progress = $(".read-progress");
  if (reader && progress) {
    const path = location.pathname;
    const title = $('meta[property="og:title"]').content.replace(/ — dhilipsiva$/, "");
    const save = $("[data-save]");
    const notice = $("[data-notice]");
    // Keep a single control set near the heading for long reads.
    $("main article header")?.after(reader);
    reader.hidden = false;
    const saved = () => getShelf().find(x => x.path === path);
    function reflect() {
      const on = !!saved();
      save.setAttribute("aria-pressed", String(on));
      save.textContent = on ? "Remove saved page" : "Save page";
    }
    const article = $("main article") || $("main");
    const extent = () => Math.max(1, article.getBoundingClientRect().bottom + scrollY - innerHeight);
    function measure() {
      progress.value = Math.min(100, Math.max(0, scrollY / extent() * 100));
    }
    function update(items) {
      try {
        localStorage.setItem(key, JSON.stringify(items));
        return true;
      } catch { notice.textContent = "Browser storage is unavailable."; return false; }
    }
    save.onclick = () => {
      const items = getShelf().filter(x => x.path !== path);
      const adding = !saved();
      if (adding) items.unshift({ path, title, progress: progress.value });
      if (update(items)) {
        reflect();
        notice.textContent = adding ? "Saved on this device. Your reading position will be remembered." : "Removed.";
      }
    };
    $("[data-share]").onclick = async () => {
      const canonical = $('link[rel="canonical"]').href;
      try { await navigator.clipboard.writeText(canonical); notice.textContent = "Link copied."; }
      catch { notice.textContent = canonical; }
    };
    function storePosition() {
      if (!saved()) return;
      const items = getShelf().filter(x => x.path !== path);
      update([{path, title, progress:progress.value}, ...items]);
    }
    progress.hidden = false;
    let timer;
    window.addEventListener("scroll", () => {
      measure();
      clearTimeout(timer);
      if (save.getAttribute("aria-pressed") === "true") timer = setTimeout(storePosition, 400);
    }, {passive:true});
    window.addEventListener("pagehide", storePosition);
    window.addEventListener("pageshow", reflect);
    window.addEventListener("storage", reflect);
    window.addEventListener("load", () => {
      if (location.hash === "#resume" && saved()) scrollTo(0, extent() * saved().progress / 100);
      measure();
    });
    reflect();
  }
  window.addEventListener("pageshow", refresh);
  window.addEventListener("storage", refresh);
  refresh();

  const search = $("[data-search]");
  if (!search) return;
  search.hidden = false;
  const field = $("#query"), status = $("#search-status"), matches = $("#matches");
  const normal = value => value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  let index;
  function find() {
    if (!index) return;
    const terms = normal(field.value).trim().split(/\s+/).filter(Boolean);
    matches.replaceChildren();
    if (!terms.length) { status.textContent = "Search " + index.length + " public pages."; return; }
    const results = index.filter(hit => terms.every(t => hit.text.includes(t)))
      .sort((a, b) => score(b) - score(a));
    function score(hit) { return terms.filter(t => hit.name.includes(t)).length; }
    status.textContent = results.length ? results.length + (results.length === 1 ? " match" : " matches") : "No matches. Try a shorter phrase or browse the site index.";
    for (const item of results) {
      const li = link(item);
      const description = document.createElement("p");
      description.textContent = item.description;
      li.append(description);
      matches.append(li);
    }
  }
  field.addEventListener("input", find);
  status.textContent = "Loading the search index…";
  fetch("/search-index.json").then(response => response.json()).then(rows => {
    index = rows.map(item => ({ ...item, name:normal(item.title), text:normal([item.title,item.description,item.body,item.path].join(" ")) }));
    find();
  }).catch(() => { status.textContent = "Search is unavailable. The site index is linked below."; });
})();
