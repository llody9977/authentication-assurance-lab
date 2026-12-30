"use strict";

(() => {
  // The browser handles selection and display. The Go model owns the rules,
  // method descriptions, factor mapping and citations.
  const groups = [
    ["Passwords and codes", ["password", "otp", "account-pin", "token", "otp-pin", "otp-bio", "lookup"]],
    ["Passkeys and security keys", ["passkey", "passkey-bio", "passkey-pin", "touch", "key-pin", "key-password"]],
    ["Out-of-band checks", ["sms", "email", "push", "tap"]],
    ["Other signals", ["biometric", "location"]]
  ];
  const examples = [
    ["Password + app code", ["password", "otp"], "otp"],
    ["Password + account PIN", ["password", "account-pin"], "account-pin"],
    ["Passkey + fingerprint", ["passkey-bio"], "biometric"],
    ["Security key + PIN", ["key-pin"], "key-pin"]
  ];
  const icons = {
    password: "M4 10h16v11H4zM7 10V7a5 5 0 0 1 10 0v3M12 14v3",
    "account-pin": "M4 3h16v18H4zM8 8h.3M12 8h.3M16 8h.3M8 12h.3M12 12h.3M16 12h.3M10 16h4",
    otp: "M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2M9 5h6M8.5 11h.2M12 11h.2M15.5 11h.2M10 18h4",
    token: "M5 4h14q3 0 3 3v10q0 3-3 3H5q-3 0-3-3V7q0-3 3-3M6 8h12v4H6zM11 16h2",
    "otp-pin": "M9 21H6q-2 0-2-2V4q0-2 2-2h10q2 0 2 2v4M9 5h4M12 15h10v7H12zM14 15v-2a3 3 0 0 1 6 0v2",
    "otp-bio": "M8 22H6q-2 0-2-2V4q0-2 2-2h10q2 0 2 2v3M9 5h4M9 16a6 6 0 0 1 12 0v2M11 20q1-1 1-4a3 3 0 0 1 6 0q0 3-1 5M15 16q0 4-2 6",
    sms: "M3 4h18v13H9l-6 4zM7 9h10M7 13h5",
    email: "M3 5h18v14H3zM3 6l9 7 9-7",
    push: "M10 21H5V3h14v6M9 6h6M10 15h12m-5-5 5 5-5 5",
    tap: "M5 17h14l-1.5-4V9a5.5 5.5 0 1 0-11 0v4zM10 21h4M12 2v1M10 10l1.4 1.5L14 9",
    lookup: "M5 2h14v20H5zM9 7h1M13 7h2M9 12h1M13 12h2M9 17h1M13 17h2",
    passkey: "M14 8a5 5 0 1 1-3-4.58A5 5 0 0 1 14 8M3 21v-2q0-4 6-4h1M19 16a3 3 0 1 1 0-6 3 3 0 0 1 0 6m0 0v6m0-2h2",
    "passkey-pin": "M13 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0m0 0h9m-2 0v4m-4-4v2M6 21h.3M10 21h.3M14 21h.3M18 21h.3",
    "passkey-bio": "M3 12a9 9 0 0 1 18 0M5 18q1-2 1-6a6 6 0 1 1 12 0q0 6-2 9M8 21q1-4 1-9a3 3 0 0 1 6 0q0 4-1 6M12 12q0 5-1 10",
    touch: "M8 9V2h8v7M6 9h12v10q0 3-3 3H9q-3 0-3-3zM14.5 15a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0",
    "key-pin": "M7 9V2h10v7M5 9h14v10q0 3-3 3H8q-3 0-3-3zM9 15h.3M12 15h.3M15 15h.3M10 5v1M14 5v1",
    "key-password": "M4 9h16v10H4zM7 9V3h10v6M10 5v1M14 5v1M7 14h3M16 14h.3",
    biometric: "M4 6a10 10 0 0 1 16 0M3 14v-2a9 9 0 1 1 18 0v3M5 18q1-2 1-6a6 6 0 0 1 12 0q0 5-2 9M8 21q1-4 1-9a3 3 0 0 1 6 0q0 4-1 6M12 12q0 5-1 10",
    location: "M20 10q0 5-8 12Q4 15 4 10a8 8 0 0 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
    check: "M4 12l5 5L20 6",
    minus: "M6 12h12"
  };
  const byId = id => document.getElementById(id);
  const node = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  };
  function icon(id) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("class", "icon");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", icons[id]);
    svg.append(path);
    return svg;
  }

  const selected = new Set(examples[0][1]);
  const cards = new Map();
  const presets = new Map();
  const list = byId("groups");
  const filter = byId("filter");
  const panel = byId("outcome");
  const toggle = byId("toggle-result");
  const assess = ids => JSON.parse(window.assessAAL(JSON.stringify(ids)));

  function methodCard(method) {
    const {id, name, factors, note, role} = method;
    const card = node("label", "method");
    const heading = node("span", "method-head");
    const title = node("span", "method-name", name);
    title.id = "title-" + id;
    const input = node("input");
    input.type = "checkbox";
    input.id = id;
    input.value = id;
    input.checked = selected.has(id);
    input.setAttribute("aria-labelledby", title.id);
    input.setAttribute("aria-describedby", "note-" + id + " tags-" + id);
    heading.append(icon(id), title, input);
    const detail = node("span", "method-note", note);
    detail.id = "note-" + id;
    const tags = node("span", "tags");
    tags.id = "tags-" + id;
    for (const factor of factors) tags.append(node("span", "tag", factor));
    const caution = role === "No AAL credit" || role === "Restricted";
    tags.append(node("span", caution ? "role caution" : "role", role));
    card.append(heading, detail, tags);
    cards.set(id, {card, input});
    return card;
  }

  // The same rows and headers serve desktop and mobile. Explicit roles keep
  // the table relationships intact when the narrow layout stacks the cells.
  function addGuideRow(method) {
    const {name, factors, role, levels, note} = method;
    const row = node("tr");
    row.setAttribute("role", "row");
    const title = node("th", "", name);
    title.scope = "row";
    title.setAttribute("role", "rowheader");
    if (role === "Restricted") title.append(node("small", "caution", "Restricted telephone delivery"));
    if (levels[0] === "No") title.append(node("small", "", note));
    row.append(title);
    const cell = (label, value, cls) => {
      const td = node("td", cls);
      td.setAttribute("role", "cell");
      const key = node("span", "cell-key", label);
      key.setAttribute("aria-hidden", "true");
      td.append(key, node("span", "", value));
      row.append(td);
    };
    cell("Factor", factors.join(" + ") || "None", "sheet-factor");
    levels.forEach((value, i) => {
      const cls = value === "No" ? "unavailable" : value === "On its own" ? "alone" : "paired";
      cell("AAL" + (i + 1), value, cls);
    });
    byId("sheet-rows").append(row);
  }

  function createChoices(methods) {
    const catalogue = new Map(methods.map(method => [method.id, method]));
    groups.forEach(([name, ids], i) => {
      const group = node("section", "group");
      const heading = node("h3", "", name);
      heading.id = "group-" + i;
      group.setAttribute("aria-labelledby", heading.id);
      const rows = node("div", "choices");
      for (const id of ids) {
        const method = catalogue.get(id);
        rows.append(methodCard(method));
        addGuideRow(method);
      }
      group.append(heading, rows);
      list.append(group);
      filter.add(new Option(name, String(i)));
    });
    if (cards.size !== catalogue.size) throw new Error("Method catalogue version mismatch");
    for (const [label, ids, symbol] of examples) {
      const button = node("button");
      button.type = "button";
      button.append(icon(symbol), document.createTextNode(label));
      button.addEventListener("click", () => replaceMethods(ids));
      presets.set(button, ids);
      byId("examples").append(button);
    }
  }

  function filterChoices() {
    const mode = filter.value;
    groups.forEach(([, ids], i) => {
      const selectedOnly = mode === "selected";
      list.children[i].hidden = selectedOnly ? !ids.some(id => selected.has(id))
        : mode !== "all" && mode !== String(i);
      for (const id of ids) cards.get(id).card.hidden = selectedOnly && !selected.has(id);
    });
    byId("no-methods").hidden = mode !== "selected" || selected.size !== 0;
  }

  function showFlag(id, value) {
    const field = byId(id);
    field.className = selected.size ? (value ? "yes" : "no") : "";
    const label = selected.size ? (value ? "Yes" : "No") : "—";
    field.replaceChildren();
    if (selected.size) field.append(icon(value ? "check" : "minus"));
    field.append(document.createTextNode(label));
  }

  function render() {
    const result = assess(Array.from(selected));
    for (const [id, {card, input}] of cards) {
      input.checked = selected.has(id);
      card.classList.toggle("chosen", input.checked);
    }
    for (const [button, ids] of presets) {
      button.setAttribute("aria-pressed", String(ids.length === selected.size && ids.every(id => selected.has(id))));
    }
    byId("count").textContent = selected.size + " selected";
    byId("clear").disabled = selected.size === 0;
    filterChoices();
    const level = result.level ? "AAL" + result.level : (selected.size ? "No AAL" : "—");
    byId("level").textContent = level;
    byId("confidence").textContent = result.level ? result.title : "";
    const factors = ["Know", "Have", "Are"].map(name => {
      const met = result.factors.includes(name);
      const item = node("li", met ? "met" : "");
      item.append(icon(met ? "check" : "minus"), document.createTextNode(name));
      item.append(node("span", "sr-only", met ? " earned" : " absent"));
      return item;
    });
    byId("factors").replaceChildren(...factors);
    showFlag("replay", result.replayResistant);
    showFlag("phishing", result.phishingResistant);
    byId("verdict").textContent = result.level ? "Why " + level + "?" : result.title;
    byId("explanation").textContent = result.explanation;
    byId("warnings").replaceChildren(...result.warnings.map(note => node("li", "", note)));
    byId("warnings").hidden = result.warnings.length === 0;
    byId("next-title").textContent = result.level === 3 ? "Verify the controls" : "What to try";
    byId("next").textContent = result.next;
    byId("sections").textContent = "SP 800-63B-4 · " + result.references.join(", ");
    byId("announce").textContent = selected.size + " selected. Possible assurance " + level + ". " + result.explanation;
    panel.scrollTop = 0;
  }

  function replaceMethods(ids) {
    selected.clear();
    for (const id of ids) selected.add(id);
    filter.value = "all";
    render();
  }
  function details(open) {
    panel.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.firstElementChild.textContent = open ? "Close" : "Details";
    panel.scrollTop = 0;
  }
  function bindControls() {
    filter.value = "all";
    filter.addEventListener("change", filterChoices);
    byId("show-all").addEventListener("click", () => {
      filter.value = "all";
      filterChoices();
      filter.focus();
    });
    byId("clear").addEventListener("click", () => replaceMethods([]));
    list.addEventListener("change", event => {
      const {checked, value} = event.target;
      if (checked) selected.add(value);
      else selected.delete(value);
      render();
      if (!checked && filter.value === "selected") filter.focus({preventScroll: true});
    });
    toggle.addEventListener("click", () => details(!panel.classList.contains("open")));
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && panel.classList.contains("open")) {
        details(false);
        toggle.focus();
      }
    });
    panel.querySelector("a").addEventListener("click", () => details(false));
  }

  function fail() {
    byId("loading").hidden = true;
    byId("lab").hidden = true;
    byId("sheet-link").hidden = true;
    byId("problem").hidden = false;
  }
  async function start() {
    byId("loading").hidden = false;
    const go = new window.Go();
    const response = await fetch("./lab.wasm", {cache: "no-cache"});
    if (!response.ok) throw new Error("Could not load the model");
    // Accept static servers that send a generic binary content type.
    const {instance} = await WebAssembly.instantiate(await response.arrayBuffer(), go.importObject);
    go.run(instance).then(fail, fail);
    createChoices(assess([]).methods);
    bindControls();
    render();
    byId("loading").hidden = true;
    byId("lab").hidden = false;
    byId("sheet-link").hidden = false;
    // The browser may have resolved these anchors before WebAssembly loaded.
    if (["#cheat-sheet", "#guide", "#methods"].includes(location.hash)) {
      byId(location.hash.slice(1)).scrollIntoView();
    }
  }
  start().catch(fail);
})();
