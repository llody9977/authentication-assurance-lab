"use strict";

(() => {
  const lab = window.Lab;
  const {el, icon, loadModel, byId: id} = lab;
  const topic = document.body.dataset.page;
  const prefix = topic.toUpperCase();
  const isProofing = topic === "ial";
  const planner = isProofing ? window.Proofing : window.FederationLab;
  const evaluate = values => JSON.parse(window["assess" + prefix](JSON.stringify(values)));
  function addGuide({rows, notes}) {
    for (const row of rows) {
      const tr = el("tr");
      tr.setAttribute("role", "row");
      const heading = el("th");
      const jump=el("button","guide-jump",row.label);
      jump.id="map-"+row.label.toLowerCase().replaceAll(" ","-");
      jump.type="button";
      jump.setAttribute("aria-label","Change "+row.label.toLowerCase()+" in assessment");
      jump.append(icon("arrow"));
      heading.append(jump,el("small","requirement-meaning",planner.requirements[row.label]));
      heading.scope = "row";
      heading.setAttribute("role", "rowheader");
      tr.append(heading);
      [row.one, row.two, row.three].forEach((value, i) => {
        const cell = el("td");
        cell.setAttribute("role", "cell");
        const label = el("span", "cell-key", prefix + (i + 1));
        label.setAttribute("aria-hidden", "true");
        cell.append(label, el("span","",value));
        tr.append(cell);
      });
      id("rows").append(tr);
    }
    for (const note of notes) {
      const item = el("details");
      item.append(el("summary", "", note.question), el("p", "", note.answer));
      id("notes").append(item);
    }
  }
  function fail() {
    id("lab").hidden = id("loading").hidden = true;
    id("problem").hidden = false;
  }
  async function start() {
    id("loading").hidden = false;
    await loadModel(fail);
    const result = evaluate({});
    addGuide(result);
    planner.init(lab, evaluate);
    id("loading").hidden = true;
    id("lab").hidden = false;
    if (!window.offlineLab && ["#guide", "#configure", "#cheat-sheet", "#ial-matrix", "#fal-matrix", "#requirements", "#examples", "#id-examples"].includes(location.hash)) {
      id("proof-nav").scrollIntoView();
    }
  }
  start().catch(fail);
})();
