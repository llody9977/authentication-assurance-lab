"use strict";

// All site paths are relative, including on GitHub project Pages.
(() => {
  const page = document.body.dataset.page;
  // The single-file preview keeps inactive sections detached. A pending
  // calculation must only write to the section that requested it.
  const root = window.offlineLab?.view || document;
  const byId = id => root.querySelector("#" + id);
  const base = page === "aal" ? "./" : "../";
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };
  const link = (href, cls, name) => {
    const a = el("a", cls, name);
    a.setAttribute("href", window.offlineLab ? window.offlineLab.resolve(href, page) : href);
    return a;
  };
  const paths = {
    arrow: "M4 12h16m-6-6 6 6-6 6",
    back: "M20 12H4m6-6-6 6 6 6",
    check: "M5 12l4.5 4.5L19 7",
    close: "m6 6 12 12M6 18 18 6",
    dash: "M5 12h14",
    chevron: "m6 9 6 6 6-6",
    book: "M12 6c-3-2-6-2.5-10-2v15q5-1.5 10 1.5 5-3 10-1.5V4q-5-1-10 2v14",
    out: "M6 18 18 6M8 6h10v10",
    trace: "M6 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm12 14a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM9 5h8a3.5 3.5 0 0 1 0 7H7a3.5 3.5 0 0 0 0 7h8",
    ial: "M2 4h20v16H2z M14 9h5m-5 5h4 M5 16q3-5 6 0M8 12a2.4 2.4 0 1 0 0-4.8A2.4 2.4 0 1 0 8 12Z",
    aal: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3",
    fal: "M3 5h18v14H3zM3 6l9 7 9-7",
    rerun: "M20 6v5h-5M20 11a8 8 0 1 0-.9 5",
    report: "M5 2h10l4 4v16H5z M14 2v5h5M9 17v-3m3 3v-6m3 6v-4",
    user: "M12 11a4 4 0 1 0 0-8 4 4 0 1 0 0 8ZM4 21v-2a8 6 0 0 1 16 0v2Z",
    key: "M12 10a5.5 5.5 0 1 0 2 4h3v-3h3V8h2V5h-5z M7 16h.1",
    server: "M3 3h18v7H3z M3 14h18v7H3zM7 6.5h.1M7 17.5h.1",
    browser: "M2 4h20v16H2z M2 9h20M6 6.5h.1M9 6.5h.1",
    code: "M7 7l-5 5 5 5m10-10 5 5-5 5M14 4l-4 16",
    info: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 16v-5m0-4v.1"
  };
  const icon = name => {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", "icon");
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", paths[name]);
    svg.append(path);
    return svg;
  };
  const nav = root.querySelector("#top nav");
  const brand = link(base + "overview/", "brand");
  const logo = el("img");
  logo.src = window.offlineLab?.logo || base + "mark.svg";
  logo.alt = "";
  logo.width = logo.height = 36;
  const name = el("span", "", "Digital Identity ");
  name.append(el("b", "", "Lab"));
  brand.append(logo, name);
  const tabs = el("div", "site-tabs");
  const menu = el("details", "sheets-menu");
  const summary = el("summary");
  summary.append(icon("book"), "Cheat sheets", icon("chevron"));
  const list = el("div", "sheet-links");
  menu.append(summary, list);
  const items = [
    ["overview", "Overview"], ["ial", "IAL", "Identity proofing"],
    ["aal", "AAL", "Authentication"], ["fal", "FAL", "Federation"],
    ["walkthrough", "Walkthrough"]
  ];
  for (const [id, label, title] of items) {
    const url = base + (id === "aal" ? "" : id + "/");
    const a = link(url, "", label);
    if (page === id) a.setAttribute("aria-current", "page");
    if (title) {
      a.setAttribute("aria-label", label + " · " + title);
      const item = link((page === id ? "" : url) + "#cheat-sheet");
      item.append(icon(id), el("strong", "", label), title);
      list.append(item);
    }
    tabs.append(a);
  }
  nav.replaceChildren(brand, tabs, menu);
  root.addEventListener("click", e => {
    if (!menu.contains(e.target) || list.contains(e.target)) menu.open = false;
  });
  root.addEventListener("keydown", e => {
    if (e.key === "Escape" && menu.open) {
      menu.open = false;
      summary.focus();
    }
  });

  async function loadModel(onExit) {
    if (window.offlineLab) return window.offlineLab.loadModel();
    const go = new window.Go();
    const response = await fetch(base + "lab.wasm", {cache:"no-cache"});
    if (!response.ok) throw new Error("Missing assurance model");
    const result = await WebAssembly.instantiate(await response.arrayBuffer(), go.importObject);
    go.run(result.instance).then(onExit, onExit);
  }
  window.Lab = {el, link, icon, loadModel, root, byId};
})();
