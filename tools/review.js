"use strict";

// The review is a single document. Some hosted file viewers treat even a
// different query string as a request for a new document and drop the app.
function reviewLab(startPage, models) {
  const host = document.getElementById("preview");
  const views = new Map();
  const titles = {overview:"Overview", ial:"Identity proofing", aal:"Authentication", fal:"Federation", walkthrough:"Walkthrough"};
  const base = "https://example.invalid/lab/";

  function resolve(href, page) {
    if (href.startsWith("https://")) return href;
    const here = page === "aal" ? base : base + page + "/";
    const url = new URL(href, here);
    const target = url.pathname.split("/")[2] || "aal";
    const section = url.hash ? "/" + url.hash.slice(1) : "";
    return "#lab/" + target + section + url.search;
  }

  const offline = window.offlineLab = {
    resolve,
    logo: document.querySelector('link[rel="icon"]').href,
    loadModel() {
      if (window.assessIAL && window.assessFAL && window.assessAAL) return;
      for (const [key, model] of Object.entries(models)) {
        window["assess" + key.toUpperCase()] = reviewEvaluator(model);
      }
    }
  };

  function show(route) {
    const match = /^#lab\/(overview|ial|aal|fal|walkthrough)(?:\/([a-z-]+))?(?:\?case=([a-z0-9-]+))?$/.exec(route);
    if (!match) return;
    const [, page, section, scenario] = match;
    const existing = views.get(page);
    const view = existing || document.createElement("div");
    const previous = offline.view;
    offline.view = view;
    offline.scenario = scenario;
    document.title = titles[page] + " · Digital Identity Lab";
    document.body.dataset.page = page;
    document.getElementById("walk-style").disabled = page !== "walkthrough";
    if (!existing) {
      view.append(document.getElementById("page-" + page).content.cloneNode(true));
      for (const img of view.querySelectorAll("img[data-portrait]")) img.src=document.getElementById("offline-portrait").src;
      for (const link of view.querySelectorAll("a[href]")) {
        link.setAttribute("href", resolve(link.getAttribute("href"), page));
      }
    }
    if (previous !== view) host.replaceChildren(view);
    if (!existing) {
      startPage(page);
      views.set(page, view);
    } else if (page === "walkthrough" && scenario && Federation.scenarios.some(item => item.id === scenario)) {
      const picker = view.querySelector("#scenario");
      picker.value = scenario;
      picker.dispatchEvent(new Event("change"));
    }
    if (previous && previous !== view) {
      const title = view.querySelector("h1");
      title.tabIndex = -1;
      title.focus({preventScroll:true});
    }
    // Allow the selected controller to finish populating its table.
    requestAnimationFrame(() => {
      if (offline.view !== view) return;
      if (view.openAssessmentView) view.openAssessmentView(section);
      const target = section && view.querySelector(view.openAssessmentView?"#proof-nav":"#" + section);
      if (target) target.scrollIntoView();
      else window.scrollTo(0, 0);
    });
  }

  host.addEventListener("click", event => {
    const link = event.target.closest("a[href]");
    const route = link?.getAttribute("href");
    if (!route?.startsWith("#lab/")) return;
    event.preventDefault();
    event.stopPropagation();
    show(route);
  });
  show("#lab/" + (host.dataset?.start || "overview"));
}

// Read the Go-generated decision tables. Each nonnegative reference names a
// branch, and each negative reference names an answer. No code is evaluated.
function reviewEvaluator({base, roots, nodes, values}) {
  return input => {
    const selected = JSON.parse(input);
    const result = {...base};
    let choices;
    if (base.methods) {
      const ids = new Set(selected);
      choices = base.methods.map(m => Number(ids.has(m.id)));
      if (ids.size !== choices.filter(Boolean).length) throw Error("Unknown sign-in method");
    } else {
      result.selected = {...base.selected};
      choices = base.fields.map(field => {
        const key = field.id;
        const option = field.options.find(o => o.id === selected[key]);
        if (option) result.selected[key] = option.id;
        return field.options.findIndex(o => o.id === result.selected[key]);
      });
    }
    function read(ref) {
      while (ref >= 0) {
        const node = nodes[ref];
        ref = node[1 + choices[node[0]]];
      }
      return values[-1 - ref];
    }
    for (const [key, refs] of Object.entries(roots)) {
      const value = Array.isArray(refs) ? refs.map(read).filter(v => v !== null) : read(refs);
      if (key === "hidden") {
        result.fields = base.fields.map((field,i) => ({...field, hidden:value[i]}));
      } else {
        result[key] = value;
      }
    }
    return JSON.stringify(result);
  };
}
