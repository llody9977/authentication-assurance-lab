"use strict";

// One exchange, one declared FAL. The Go model owns every complete decision.
// A blank field in the custom form must never count as a passing example.
window.FederationLab = (() => {
  const guide = {
    "Assertion checks": ["assertion","Did the expected provider sign this statement, and is it still valid?"],
    "Audience": ["audience","Which service is allowed to use this particular sign-in result?"],
    "Replay protection": ["assertion","Can the same signed statement be used a second time at this portal?"],
    "Who starts": ["request","Did the portal send a request before the provider sent the assertion?"],
    "Request nonce": ["request","A fresh value in the request lets the portal match the reply to this sign-in."],
    "Assertion injection": ["request","Can the portal stop a different sign-in result being substituted in Alice’s browser session?"],
    "Trust agreement": ["trust","Who agreed on the permitted levels, data sharing and responsibilities, and when?"],
    "Party identifiers": ["trust","How did the organisations register their service IDs and associate them with trusted keys?"],
    "Personal data in the federated ID": ["identifier","Does the ID used to find Alice’s account expose details such as her employee number?"],
    "Proof at the portal": ["proof","Must Alice also prove control of a phishing-resistant authenticator directly to the portal?"]
  };
  const requirements=Object.fromEntries(Object.entries(guide).map(([label,[,meaning]])=>[label,meaning]));
  const fields = {
    profile:["Sign-in type","What does the provider declare?","For example, Alice signs in through her employer. The portal learns the intended FAL from the signed assertion, the trust agreement or both. A bearer assertion needs no separate key proof here.","2.1–2.5, 4.9"],
    trust:["Trust agreement","How did the services establish trust?","For example, administrators register the provider and portal IDs and where to retrieve their verification keys. Registering service IDs manually still allows automated key updates.","2.2–2.4, 3.5–3.6, 4.3–4.4"],
    request:["Sign-in request","How does the exchange start?","For example, the portal links a request to Alice’s browser session. It redeems a single-use code directly with the provider and checks that the reply contains the same fresh value, called a nonce. A nonce alone cannot prevent every substitution.","3.11.1, 4.9–4.11"],
    audience:["Intended recipient","Who can use this assertion?","The audience names the intended recipients. If the provider signs a statement only for payroll, the reporting portal must reject it even if both services trust the same provider.","2.2–2.3, 4.9"],
    identifier:["User identifier","How does the portal find Alice’s account?","The portal combines the issuing provider’s ID with its ID for Alice. For example, a random ID hides her employee number. Two providers could issue the same user ID to different people.","2.2–2.3, 3.4"],
    assertion:["Assertion checks","What does the portal find when it checks the assertion?","The portal checks the issuer, signature and time window. For example, it records each accepted assertion ID with its issuer until expiry. A valid signature alone cannot prevent reuse.","4.9–4.11"],
    proof:["Portal key check","Can Alice prove control of the required key?","For a bound key, the portal looks up Alice’s registered public key. In a holder-of-key exchange, the assertion identifies the key to verify. Either way, it verifies fresh proof before opening a session.","3.15–3.17, 9.6–9.7"]
  };
  const groups = [
    ["Sign-in type and trust",["profile","trust"]],
    ["Request and recipient",["request","audience","identifier"]],
    ["Portal checks",["assertion","proof"]]
  ];
  const examples = [
    ["provider","Provider starts","The provider sends Alice’s signed result without first receiving a sign-in request from the portal."],
    ["portal","Portal starts","Alice opens the portal first. It checks the provider’s reply against the request it sent."],
    ["bound","Bound security key","The provider requires a key check. The portal looks up the key on Alice’s account and verifies her response."],
    ["holder","Smart card","The assertion identifies Alice’s certificate. The portal checks it against a trusted issuer and verifies control of the key using mutual TLS."],
    ["replayed","Reused assertion","The same signed statement arrives twice. Its time window is still open."],
    ["unmarked","Missing key instruction","The provider declares FAL3 but omits both ways to specify the required key check."],
    ["direct","Direct sign-in","Alice signs in directly at the portal. No other service supplies an assertion."]
  ];
  const columns = {bearer1:"FAL1",bearer2:"FAL2",bound:"FAL3 with a bound key",holder:"FAL3 with a smart card"};
  const rows = [
    ["baseline","All checks pass"],
    ["request:provider","Provider starts"],
    ["audience:multiple","Two recipients"],
    ["trust:dynamic","Automatic service ID registration"],
    ["identifier:personal","Employee number in user ID"],
    ["proof:otp","Code instead of key"],
    ["assertion:replayed","Reused assertion"],
    ["trust:subscriber","Trust first established at sign-in"],
    ["trust:none","No agreement"],
    ["request:nonce","Wrong or missing nonce"],
    ["request:unguarded","No injection safeguards"],
    ["audience:other","Wrong recipient"],
    ["assertion:issuer","Unexpected provider"],
    ["assertion:signature","Invalid signature"],
    ["assertion:expired","Expired assertion"],
    ["assertion:untracked","No replay check"],
    ["proof:failed","Key check failed"]
  ];
  function init(lab,evaluate) {
    const {el,icon,byId:id}=lab;
    const {restore,showAssessment,foldScore}=window.setupAssessment(lab,"fal-matrix",[
      ["levels","requirements"],["examples","examples"],["guide","guide"]
    ]);
    const model=evaluate({});
    const base=model.selected;
    const [portal,provider,bound,holder,replayed]=model.presets.map(p=>p.values);
    const presets={portal,provider,bound,holder,replayed,own:{},unmarked:{...base,profile:"unmarked"},direct:{profile:"direct"}};
    const controls={}, panels=[], matrix=[];
    const scenario=id("scenario-choice");
    let selected, start, current, active;
    function action(cls,caption,fn) {
      const button=el("button",cls,caption);
      button.type="button";
      button.addEventListener("click",fn);
      return button;
    }
    function focus(node,anchor=node) {
      node.focus({preventScroll:true});
      anchor.scrollIntoView({block:"start"});
    }
    function open(index,move=false) {
      active=index;
      panels.forEach(({button,panel},i)=>{
        button.setAttribute("aria-expanded",String(i===active));
        panel.hidden=i!==active;
      });
      if (move) {
        foldScore(false);
        focus(panels[index].button);
      }
    }
    function reveal(key) {
      showAssessment();
      id("all-decisions").open=false;
      // Direct sign-in has no exchange, and only FAL3 can require key proof.
      if (controls[key].card.hidden) key="profile";
      const {input,card,group}=controls[key];
      open(group);
      focus(input,card);
    }
    function load(name,values=presets[name],target="profile",move=true) {
      current=name;
      start={...values};
      selected={...values};
      if (move) showAssessment();
      id("all-decisions").open=false;
      open(0);
      render();
      if (move) reveal(target);
    }
    function buildField(field,group) {
      const key=field.id;
      const [,question,example,reference]=fields[key];
      const card=el("div","check-field fal-field");
      card.id="field-"+key;
      const heading=el("h3"), label=el("label","",question);
      const input=el("select"), select=el("div","gate-field");
      label.htmlFor=input.id="option-"+key;
      heading.append(label);
      input.add(new Option("Choose an option…",""));
      for (const opt of field.options) input.add(new Option(opt.label,opt.id));
      const help=el("p","binding-note"), issue=el("p","fal-issue");
      help.id="help-"+key;
      issue.id="issue-"+key;
      input.setAttribute("aria-describedby",help.id+" "+issue.id);
      input.addEventListener("change",()=>{
        // A proof belongs to one authenticator. Switching from bearer to
        // FAL3 or changing the type of key requires a new answer.
        if (key==="profile" && input.value!==selected.profile) {
          if (!input.value || input.value==="direct") selected={};
          delete selected.proof;
        }
        if (input.value) selected[key]=input.value;
        else delete selected[key];
        render();
      });
      select.append(input);
      const detail=el("details","gate-more");
      detail.append(el("summary","","How this works"),el("p","gate-context",example),
        el("span","gate-ref","NIST SP 800-63C-4 · "+reference));
      card.append(heading,select,help,issue,detail);
      controls[key]={card,input,help,issue,group,field};
      return card;
    }
    function buildGroup([name,keys],i) {
      const section=el("section","map-section"), heading=el("h2"), panel=el("div","group-panel");
      const button=action("group-open","",()=>open(active===i?-1:i));
      button.id="group-"+i;
      panel.id="panel-"+i;
      button.setAttribute("aria-controls",panel.id);
      const title=el("span","group-title"), summary=el("span","group-summary");
      title.append(el("strong","",name),summary);
      button.append(el("span","group-number",String(i+1)),title,icon("chevron"));
      heading.append(button);
      for (const key of keys) panel.append(buildField(model.fields.find(f=>f.id===key),i));
      const actions=el("div","group-actions");
      if (i) actions.append(action("go-back","Back",()=>open(i-1,true)));
      const next=action("go-next",i<2?groups[i+1][0]:"Review result",()=>{
        if (i<2) open(i+1,true);
        else {
          foldScore(true);
          id("proof-verdict").tabIndex=-1;
          focus(id("proof-verdict"));
        }
      });
      next.append(icon("arrow"));
      actions.append(next);
      panel.append(actions);
      section.append(heading,panel);
      id("assessment-groups").append(section);
      panels.push({section,button,panel,summary,actions,keys});
    }
    function buildExamples() {
      for (const [key,title,hint] of examples) {
        const level=evaluate(presets[key]).level;
        const button=action("pick fal-example","",()=>load(key));
        button.id="try-"+key;
        const copy=el("span","pick-body");
        copy.append(el("strong","",title+" · "+level),el("span","pick-caption",hint));
        button.append(copy,icon("arrow"));
        id("case-list").append(button);
      }
    }
    function buildMatrix() {
      const extra=[];
      for (const [index,[change,title]] of rows.entries()) {
        const tr=el("tr"), th=el("th","",title);
        th.scope="row";
        tr.append(th);
        const [key,value]=change.split(":");
        for (const [profile,caption] of Object.entries(columns)) {
          const cell=el("td");
          if (key==="proof" && profile.startsWith("bearer")) {
            cell.append(el("span","","—"));
          } else {
            const values={...base,profile};
            if (value) values[key]=value;
            const {level}=evaluate(values);
            const button=action("matrix-choice "+level.toLowerCase(),level==="Rejected"?"Reject":level,()=>{
              load("custom",values,value?key:"profile");
            });
            button.dataset.profile=profile;
            button.dataset.change=change;
            button.setAttribute("aria-label",title+" · "+caption+" · "+level+". Try this exchange.");
            matrix.push({button,values});
            cell.append(button);
          }
          tr.append(cell);
        }
        if (index>=7) {
          tr.hidden=true;
          extra.push(tr);
        }
        id("matrix-rows").append(tr);
      }
      const toggle=id("matrix-toggle");
      toggle.addEventListener("click",()=>{
        const expand=toggle.getAttribute("aria-expanded")!=="true";
        toggle.setAttribute("aria-expanded",String(expand));
        toggle.textContent=expand?"Show fewer rows":"Show all "+rows.length+" rows";
        for (const tr of extra) tr.hidden=!expand;
      });
    }
    function jump(key,title,body,flag) {
      const button=action(flag?"jump review":"jump","",()=>reveal(key));
      const copy=el("span","jump-copy");
      copy.append(el("strong","",title),el("span","",body));
      button.append(copy,icon("arrow"));
      if (flag) {
        button.dataset.status=flag;
        button.append(el("span","review-flag",flag));
      }
      return button;
    }
    function render() {
      const result=evaluate(selected), profile=selected.profile;
      const visible=result.fields.filter(f=>f.id==="profile" || (profile && !f.hidden)).map(f=>f.id);
      const missing=visible.filter(key=>!selected[key]);
      const level=missing.length?"Incomplete":result.level;
      const direct=level==="N/A", rejected=level==="Rejected";
      const issues={}, labels={};
      // Only show failures of checks the learner actually chose. A missing
      // FAL3 instruction belongs to the profile, since no key can be checked.
      if (profile && !direct) {
        let gap=0;
        const keys=["trust","request","audience","identifier","assertion",profile==="unmarked"?"profile":"proof"];
        result.checks.forEach((check,index)=>{
          if (check.status==="gap") {
            const key=keys[index], reason=result.gaps[gap++];
            if (selected[key]) issues[key]=reason;
          }
        });
      }
      for (const [key,{card,input,help,issue,field}] of Object.entries(controls)) {
        card.hidden=!visible.includes(key);
        const value=selected[key]||"";
        input.value=value;
        const opt=field.options.find(o=>o.id===value);
        labels[key]=opt?.label||"Unanswered";
        help.hidden=!opt;
        help.textContent=opt?.note||"";
        issue.hidden=!issues[key];
        issue.textContent=issues[key]||"";
        card.dataset.issue=String(!!issues[key]);
      }
      for (const {section,button,summary,keys,actions} of panels) {
        const list=keys.filter(key=>visible.includes(key));
        section.hidden=list.length===0;
        const failures=list.filter(key=>issues[key]);
        const unanswered=list.filter(key=>!selected[key]);
        button.dataset.issue=String(!!failures.length);
        summary.textContent=failures.length?"Check "+failures.map(key=>fields[key][0].toLowerCase()).join(", "):
          unanswered.length?unanswered.length+" to answer":list.map(key=>labels[key].split(" · ")[0]).join(" · ");
        actions.hidden=direct || !profile;
      }
      scenario.value=Object.keys(start).length===Object.keys(selected).length &&
        Object.keys(start).every(key=>start[key]===selected[key])?current:"custom";
      const panel=id("proof-verdict");
      panel.dataset.status=missing.length?"pending":rejected?"stop":direct?"unrated":"pass";
      id("proof-label").textContent=missing.length?"Portal decision":direct?"Direct sign-in":rejected?
        (columns[profile]||"FAL3").slice(0,4)+" exchange":"Portal accepts";
      id("proof-level").textContent=level;
      id("proof-reason").textContent=missing.length?
        (!profile?"Choose how Alice signs in to see which checks apply.":"Complete the remaining checks to assess this exchange."):result.summary;
      const title=id("gap-title"), list=id("gap-list"), decisions=id("decisions");
      list.replaceChildren();
      decisions.replaceChildren();
      const note=id("advisory");
      const tips=[];
      if (profile==="bearer1") {
        if (selected.request==="provider") tips.push("NIST recommends starting at the portal.");
        if (selected.audience==="multiple") tips.push("One recipient is preferred.");
        if (selected.identifier==="personal") tips.push("Avoid personal data in the user ID.");
      }
      note.hidden=!tips.length;
      note.textContent=tips.length?"FAL1 guidance · "+tips.join(" "):"";
      if (missing.length) {
        title.textContent=profile?missing.length+" left to answer":"Start here";
        for (const [name,keys] of groups) {
          const unanswered=keys.filter(key=>missing.includes(key));
          if (unanswered.length) list.append(jump(unanswered[0],name,unanswered.map(key=>fields[key][0]).join(", ")));
        }
      } else if (rejected) {
        title.textContent=Object.keys(issues).length===1?"Why it failed":"Why it failed · "+Object.keys(issues).length+" checks";
        for (const key of visible) if (issues[key]) list.append(jump(key,fields[key][0],issues[key]));
      } else {
        title.textContent=direct?"Where does FAL apply?":"Try a change";
        const [key,caption,body]={
          direct:["profile","Use an identity provider","Select a provider’s assertion to assess federation."],
          bearer1:["audience","Change the audience","Compare two named recipients with a result meant only for another service."],
          bearer2:["assertion","Try a reused assertion","Keep the signature valid and choose “Already used at this portal”."],
          bound:["proof","Change the key check","See what happens if Alice supplies a one-time code instead."],
          holder:["profile","Compare the bound key","Switch to a bound authenticator. Where does the portal find the verification key?"]
        }[profile];
        list.append(jump(key,caption,body));
      }
      for (const key of visible) {
        const flag=issues[key]?"Failed":!selected[key]?"Missing":key==="profile"?"Selected":"Met";
        decisions.append(jump(key,fields[key][0],labels[key],flag));
      }
      id("sections").textContent="NIST SP 800-63C-4 · "+(profile?result.citations:"2–4");
      for (const {button,values} of matrix) {
        button.setAttribute("aria-pressed",String(visible.every(key=>values[key]===selected[key])));
      }
      panel.scrollTop=0;
    }
    groups.forEach(buildGroup);
    buildMatrix();
    buildExamples();
    for (const [label,[key]] of Object.entries(guide)) {
      id("map-"+label.toLowerCase().replaceAll(" ","-")).addEventListener("click",()=>reveal(key));
    }
    scenario.addEventListener("change",()=>{
      if (Object.hasOwn(presets,scenario.value)) {
        foldScore(false);
        load(scenario.value,undefined,"profile",false);
      }
    });
    id("restart-lesson").addEventListener("click",()=>{
      foldScore(false);
      load(current,start,"profile",false);
    });
    load("portal",portal,"profile",false);
    restore();
  }
  return {init,requirements};
})();
