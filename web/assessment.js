"use strict";

// A single shell keeps links, result disclosure and reference tabs consistent
// on the live site and in the standalone file. Each lab owns its own choices.
window.setupAssessment = (lab, matrix, references) => {
  const {byId:id,root=document}=lab;
  const toggle=id("score-toggle"), score=id("proof-verdict");
  function reference(tab) {
    for (const [button,pane] of references) {
      id(pane).hidden=button!==tab;
      id("show-"+button).setAttribute("aria-pressed", String(button===tab));
    }
  }
  function view(section) {
    const ref=references.find(([,pane])=>section===pane);
    const target=section===matrix?matrix:section==="cheat-sheet" || ref?"cheat-sheet":"configure";
    for (const [pane,link] of [["configure","map-link"],[matrix,"matrix-link"],["cheat-sheet","sheet-link"]]) {
      id(pane).hidden=pane!==target;
      id(link).setAttribute("aria-current",pane===target?"page":"false");
    }
    if (target==="cheat-sheet") reference((ref||references[0])[0]);
  }
  function foldScore(open) {
    toggle.setAttribute("aria-expanded",String(open));
    toggle.textContent=open?"Close":"See why";
    score.dataset.expanded=String(open);
    score.scrollTop=0;
  }
  function showAssessment() {
    if (id("configure").hidden) {
      view("configure");
      if (!window.offlineLab) history.replaceState(null,"","#configure");
    }
    foldScore(false);
  }
  root.openAssessmentView=view;
  if (!window.offlineLab) window.addEventListener("hashchange",()=>{
    view(location.hash.slice(1));
    id("proof-nav").scrollIntoView({block:"start"});
  });
  for (const [button] of references) id("show-"+button).addEventListener("click",()=>reference(button));
  toggle.addEventListener("click",()=>foldScore(toggle.getAttribute("aria-expanded")!=="true"));
  score.addEventListener("keydown",event=>{
    if (event.key==="Escape" && score.dataset.expanded==="true" && window.matchMedia("(max-width:850px)").matches) {
      foldScore(false);
      toggle.focus();
    }
  });
  return {showAssessment,foldScore,restore:()=>view(window.offlineLab?"configure":location.hash.slice(1))};
};
