"use strict";

(() => {
  // Only the Go engine assigns factors, protections and an assurance level.
  const groups = [
    {key:"codes", name:"Passwords and one-time codes",
      cue:"Choose the checks required together. Test alternative sign-in routes separately.",
      ids:["password","otp","account-pin","token","otp-pin","otp-bio","lookup"]},
    {key:"keys", name:"Passkeys and security keys",
      cue:"The passkeys here can sync. A qualifying hardware key keeps its private key in isolated hardware.",
      ids:["passkey","touch","passkey-pin","passkey-bio","key-password","key-pin"]},
    {key:"other", name:"Other checks and signals",
      cue:"Compare phone and app approvals with signals that provide no additional factor.",
      ids:["sms","push","email","tap","biometric","location"]}
  ];
  const examples = {
    own:[], basic:["password"], same:["password","account-pin"], app:["password","otp"],
    passkey:["passkey-bio"], hardware:["key-pin"], pair:["key-password","password"]
  };
  const displayNames = {
    passkey:"Syncable passkey without a user check", "passkey-bio":"Syncable passkey with biometrics",
    "passkey-pin":"Syncable passkey with PIN","key-password":"Qualifying key without a PIN",
    "key-pin":"Qualifying key with PIN", "push":"App with code transfer"
  };
  const factorLabels = {Know:"Something Alice knows",Have:"Something Alice has",Are:"Something Alice is"};
  const levelRows = [
    ["Factors","What must Alice prove?","At least one permitted factor","Two distinct factors","Two distinct factors"],
    ["Replay resistance","Must the service prevent reuse of a captured response?","Optional","Required for at least one authenticator","Required"],
    ["Phishing resistance","Must proof be protected against a fake site?","Optional","The service must offer it and should encourage its use","Required for this sign-in"],
    ["Private key","Where can the key be stored?","A key is optional","Syncable keys are permitted with safeguards","Public-key proof with a non-exportable private key in isolated hardware"],
    ["Intent","Does Alice act deliberately to sign in?","Optional","Recommended","Required for authentication and reauthentication"],
    ["FIPS 140 validation","Which cryptography requires validation?","Level 1 for federal verifiers","Level 1 for federal verifiers and agency-procured cryptographic authenticators, subject to specific exceptions","Level 1 or higher for authenticator overall and verifier cryptography"]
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
  };
  function methodIcon(id) {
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

  const lab=window.Lab;
  const {byId:id, el, icon}=lab;
  const selected=new Set();
  const cards=new Map(), cells=[], catalogue=new Map();
  const filter=id("filter"), scenario=id("scenario-choice");
  let shell, resetTo=examples.app;
  const matches=ids=>ids.length===selected.size && ids.every(key=>selected.has(key));
  const assess=ids=>JSON.parse(window.assessAAL(JSON.stringify(ids)));
  const name=key=>displayNames[key] || catalogue.get(key).name;
  const groupFor=key=>groups.find(group=>group.ids.includes(key));
  const uncredited=m=>m.role==="No AAL credit" || m.role==="Risk signal";

  function action(cls,text,fn) {
    const button=el("button",cls,text);
    button.type="button";
    button.addEventListener("click",fn);
    return button;
  }
  function methodCard(key) {
    const m=catalogue.get(key);
    const card=el("label","pick auth-method");
    card.htmlFor=key;
    const input=el("input");
    input.type="checkbox";
    input.id=key;
    input.value=key;
    const text=el("span","pick-body"), label=el("strong","",name(key));
    label.id="title-"+key;
    const caption=el("span","pick-caption");
    caption.id="tags-"+key;
    const description=uncredited(m)?m.role:m.factors.join(" + ")+(m.role==="Restricted"?" · Restricted":"");
    caption.textContent=description;
    if (uncredited(m) || m.role==="Restricted") caption.className+=" caution";
    input.setAttribute("aria-labelledby",label.id);
    input.setAttribute("aria-describedby",caption.id+" note-"+key);
    input.addEventListener("change",()=>{
      if (input.checked) selected.add(key);
      else selected.delete(key);
      render();
      if (!input.checked && filter.value==="selected") filter.focus({preventScroll:true});
    });
    text.append(label,caption);
    const symbol=el("span","method-symbol");
    symbol.append(methodIcon(key));
    card.append(symbol,text,input);
    cards.set(key,{input,card});
    return card;
  }
  function reveal(g,focusKey,move=true) {
    shell.showAssessment();
    filter.value="all";
    filterChoices();
    for (const item of groups) {
      item.panel.hidden=item!==g;
      item.button.setAttribute("aria-expanded",String(item===g));
    }
    if (move) {
      const target=focusKey?cards.get(focusKey).input:g.button;
      (focusKey?cards.get(focusKey).card:g.button).scrollIntoView({block:"nearest"});
      target.focus({preventScroll:true});
    }
  }
  function makeGroup(g,index) {
    const section=g.section=el("section","map-section");
    const panel=g.panel=el("div","group-panel");
    panel.id="group-"+g.key;
    const heading=el("h2");
    const button=g.button=action("group-open","",()=>{
      if (!panel.hidden) {
        panel.hidden=true;
        button.setAttribute("aria-expanded","false");
      } else if (filter.value==="selected") {
        panel.hidden=false;
        button.setAttribute("aria-expanded","true");
      } else reveal(g);
    });
    button.id="edit-"+g.key;
    button.setAttribute("aria-controls",panel.id);
    button.setAttribute("aria-expanded","false");
    const text=el("span","group-title");
    g.summary=el("span","group-summary");
    text.append(el("strong","",g.name),g.summary);
    button.append(el("span","group-number",String(index+1)),text,icon("chevron"));
    heading.append(button);
    const body=el("div","check-field");
    const choices=el("div","method-grid");
    choices.setAttribute("role","group");
    choices.setAttribute("aria-label",g.name);
    const details=el("details","gate-more");
    details.append(el("summary","","How these methods work"));
    for (const key of g.ids) {
      const method=catalogue.get(key);
      choices.append(methodCard(key));
      const note=el("p","gate-context");
      note.id="note-"+key;
      note.append(el("strong","",name(key)+". "),method.note);
      details.append(note);
      cards.get(key).note=note;
    }
    body.append(el("p","choice-hint",g.cue),choices,details);
    const nav=g.actions=el("div","group-actions");
    if (index) nav.append(action("go-back","Back",()=>reveal(groups[index-1])));
    const next=groups[index+1];
    const go=action("go-next",next?"Next · "+next.name:"Review result",()=>{
      if (next) reveal(next);
      else {
        shell.foldScore(true);
        id("all-decisions").open=true;
        const score=id("proof-verdict");
        score.tabIndex=-1;
        score.scrollIntoView({block:"start"});
        score.focus({preventScroll:true});
      }
    });
    go.id="next-"+g.key;
    go.append(icon("arrow"));
    nav.append(go);
    panel.append(body,nav);
    section.append(heading,panel);
    id("groups").append(section);
    filter.add(new Option(g.name,g.key));
  }
  function filterChoices() {
    const mode=filter.value, only=mode==="selected";
    for (const group of groups) {
      const chosen=group.ids.filter(key=>selected.has(key));
      group.summary.textContent=chosen.length>2?chosen.length+" methods selected":
        chosen.length?chosen.map(name).join(" · "):"None selected";
      group.section.hidden=only?!chosen.length:mode!=="all" && mode!==group.key;
      group.actions.hidden=mode!=="all";
      if (mode!=="all") {
        group.panel.hidden=false;
        group.button.setAttribute("aria-expanded","true");
      }
      for (const key of group.ids) {
        const {input,card,note}=cards.get(key);
        input.checked=selected.has(key);
        card.setAttribute("data-selected",String(input.checked));
        note.hidden=card.hidden=only && !input.checked;
      }
    }
    id("no-methods").hidden=!only || !!selected.size;
  }

  function load(ids,move=true) {
    resetTo=[...ids];
    selected.clear();
    for (const key of ids) selected.add(key);
    filter.value="all";
    id("all-decisions").open=false;
    render();
    reveal(groupFor(ids[0]) || groups[0],null,move);
    if (move) id("proof-nav").scrollIntoView({block:"start"});
  }

  function cell(label,content,cls="") {
    const td=el("td",cls);
    td.setAttribute("role","cell");
    const title=el("span","cell-key",label);
    title.setAttribute("aria-hidden","true");
    td.append(title,typeof content==="string"?el("span","",content):content);
    return td;
  }
  function row(container) {
    const tr=el("tr"),th=el("th");
    tr.setAttribute("role","row");
    th.scope="row";
    th.setAttribute("role","rowheader");
    tr.append(th);
    id(container).append(tr);
    return {tr,th};
  }
  function guideLink(title,ids) {
    const button=action("guide-jump",title,()=>load(ids));
    button.setAttribute("aria-label","Try "+title+" in assessment");
    button.append(icon("arrow"));
    return button;
  }
  function addGuideRow(m) {
    const {tr,th}=row("sheet-rows");
    th.append(guideLink(name(m.id),[m.id]));
    th.append(el("small",uncredited(m)||m.role==="Restricted"?"caution":"",m.role));
    tr.append(cell("Factor",m.factors.join(" + ")||"None","sheet-factor"));
    m.levels.forEach((value,index)=>{
      const label=value==="With password or biometric"?"With password or paired biometric":value;
      tr.append(cell("AAL"+(index+1),label,value==="No"?"unavailable":value==="On its own"?"alone":"paired"));
    });
  }
  function levelGuide() {
    for (const [title,meaning,...values] of levelRows) {
      const {tr,th}=row("level-rows");
      th.append(title,el("small","requirement-meaning",meaning));
      values.forEach((value,i)=>tr.append(cell("AAL"+(i+1),value)));
    }
    const {tr,th}=row("level-rows");
    th.textContent="Worked example";
    for (const [i,[title,ex]] of [["Password","basic"],["Password + app code","app"],["Qualifying key with PIN","hardware"]].entries()) {
      tr.append(cell("AAL"+(i+1),guideLink(title,examples[ex])));
    }
  }
  function matrix() {
    const first=["password","otp","sms","passkey-bio","key-password","key-pin"];
    const keys=[...first,...catalogue.keys()].filter((key,i,list)=>list.indexOf(key)===i);
    const extra=[];
    for (const [i,key] of keys.entries()) {
      const {tr,th}=row("matrix-rows");
      th.textContent=name(key);
      if (i>=first.length) {tr.hidden=true;extra.push(tr)}
      for (const pair of [null,"password","token"]) {
        const td=el("td");
        if (pair===key) {
          td.append(el("span","duplicate-method","—"));
          td.setAttribute("aria-label","Same method");
        } else {
          const ids=pair?[key,pair]:[key];
          const level=assess(ids).level;
          const text=level?"AAL"+level:"No AAL";
          const button=action("matrix-choice aal"+level,text,()=>load(ids));
          button.setAttribute("aria-label",ids.map(name).join(" + ")+" · "+text);
          cells.push({button,ids});
          td.append(button);
        }
        tr.append(td);
      }
    }
    const toggle=id("matrix-toggle");
    toggle.addEventListener("click",()=>{
      const expand=extra[0].hidden;
      extra.forEach(tr=>{tr.hidden=!expand});
      toggle.textContent=expand?"Show six examples":"Show all "+keys.length+" methods";
      toggle.setAttribute("aria-expanded",String(expand));
    });
  }

  function flag(key,value) {
    const field=id(key);
    field.className=selected.size?(value?"yes":"no"):"";
    field.replaceChildren();
    if (selected.size) field.append(icon(value?"check":"dash"));
    field.append(selected.size?(value?"Yes":"No"):"—");
  }
  function jump(key,title,detail) {
    const button=action("jump","",()=>reveal(groupFor(key),key));
    const copy=el("span","jump-copy");
    copy.append(el("strong","",title),el("span","",detail));
    button.append(copy,icon("arrow"));
    button.dataset.key=key;
    return button;
  }
  function showAdvice(result) {
    const list=id("gap-list");
    list.replaceChildren();
    const sync=[...selected].find(key=>key.startsWith("passkey"));
    const keyReady=selected.has("key-pin") || (selected.has("key-password") && selected.has("password"));
    const heading=id("gap-title");
    if (result.level===3) {
      heading.textContent="What else must be verified?";
      list.append(el("p","gate-context",result.next));
    } else if (result.level===2) {
      heading.textContent="What would AAL3 need?";
      if (sync) list.append(jump(sync,"Review the syncable passkey","AAL3 excludes syncable keys. Remove this requirement when testing a hardware-only route."));
      if (selected.has("touch")) {
        list.append(jump("touch","Check the touch-only key","This additional key lacks evidence of hardware isolation and validation. Use a qualifying key for AAL3."));
      }
      if (!keyReady) {
        const usePassword=selected.has("key-password") && !selected.has("password");
        const key=usePassword?"password":selected.has("password")?"key-password":"key-pin";
        const text=usePassword?"Combine the qualifying key with a separate password.":selected.has("password")?
          "Pair the password with a qualifying phishing-resistant key whose private key stays in isolated hardware.":
          "Use a phishing-resistant hardware key with a local PIN and a non-exportable private key.";
        list.append(jump(key,name(key),text));
      }
    } else if (result.level===1) {
      const know=result.factors.includes("Know");
      const key=know?"otp":"password";
      heading.textContent="What would AAL2 need?";
      list.append(jump(key,know?"Add a possession factor":"Add a knowledge factor",result.next));
    } else {
      heading.textContent=selected.size?"What would AAL1 need?":"Start with a method";
      list.append(jump(selected.size?"otp":"password",selected.size?"Try a registered app code":"Try an account password",result.next));
    }
    const warnings=result.warnings.filter(text=>!(result.level===2 && sync && text.startsWith("A syncable passkey")));
    id("warnings").replaceChildren(...warnings.map(note=>el("li","",note)));
    id("warnings").hidden=!warnings.length;
  }

  function render() {
    const keys=Array.from(selected);
    const result=assess(keys);
    filterChoices();
    scenario.value=Object.keys(examples).find(key=>matches(examples[key]))||"custom";
    id("count").textContent=keys.length+" selected";
    id("clear").disabled=!keys.length;
    for (const {button,ids} of cells) button.setAttribute("aria-pressed",String(matches(ids)));

    id("proof-verdict").dataset.status=result.level?"pass":keys.length?"stop":"unrated";
    id("proof-level").textContent=result.level?"AAL"+result.level:keys.length?"No AAL":"Choose checks";
    const excluded=keys.some(key=>catalogue.get(key).role==="No AAL credit");
    id("proof-label").textContent=result.level?(excluded?"Eligible checks only":"Possible level"):"Assessment";
    id("proof-reason").textContent=result.explanation;
    id("factor-title").textContent="Factors proved · "+result.factors.length;
    id("factors").replaceChildren(...Object.keys(factorLabels).map(factor=>{
      const met=result.factors.includes(factor);
      const item=el("li",met?"met":"");
      item.setAttribute("aria-label",factorLabels[factor]+(met?", proved":", absent"));
      item.append(icon(met?"check":"dash"),factor);
      return item;
    }));
    flag("replay",result.replayResistant);
    flag("phishing",result.phishingResistant);
    showAdvice(result);
    id("review-title").textContent="Review selected checks ("+keys.length+")";
    id("decisions").replaceChildren(...keys.map(key=>{
      const m=catalogue.get(key);
      return jump(key,name(key),m.note);
    }));
    id("all-decisions").hidden=!keys.length;
    id("sections").textContent="NIST SP 800-63B-4 · "+result.references.join(", ");
    id("proof-verdict").scrollTop=0;
  }

  function fail() {
    id("loading").hidden=true;
    id("lab").hidden=true;
    id("problem").hidden=false;
  }
  async function start() {
    id("loading").hidden=false;
    await lab.loadModel(fail);
    const methods=assess([]).methods;
    for (const m of methods) catalogue.set(m.id,m);
    shell=window.setupAssessment(lab,"aal-matrix",[
      ["methods","by-method"],["levels","by-level"],["guide","guide"]
    ]);
    groups.forEach(makeGroup);
    if (cards.size!==catalogue.size) throw Error("Method catalogue version mismatch");
    for (const key of cards.keys()) addGuideRow(catalogue.get(key));
    levelGuide();
    matrix();
    scenario.addEventListener("change",()=>load(examples[scenario.value]));
    id("restart-lesson").addEventListener("click",()=>load(resetTo));
    filter.addEventListener("change",()=>{
      if (filter.value==="all") reveal(groupFor([...selected][0])||groups[0],null,false);
      else filterChoices();
    });
    id("show-all").addEventListener("click",()=>reveal(groups[0]));
    id("clear").addEventListener("click",()=>{
      selected.clear();
      render();
      reveal(groups[0],null,false);
    });
    load(examples.app,false);
    id("loading").hidden=true;
    id("lab").hidden=false;
    shell.restore();
    if (!window.offlineLab && location.hash) {
      const anchor=location.hash==="#methods"?id("methods"):id("proof-nav");
      anchor.scrollIntoView({block:"start"});
    }
  }
  start().catch(fail);
})();
