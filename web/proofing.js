"use strict";

// One state drives the controls, the trace and the headline. Matrix examples start fresh.
// Go evaluates the controls. Worked examples and custom choices share this model.
window.Proofing = (() => {
  const modes = {
    remote:{place:"remote", help:"auto", cue:"Alice uses her phone. Software performs the selected checks. A reviewer may examine the images later."},
    video:{place:"remote", help:"live", cue:"Alice stays in view of a trained agent on a secure video call. Image quality must allow the agent to inspect visible features and compare faces."},
    kiosk:{place:"site", help:"auto", cue:"A self-service kiosk runs the checks without a live proofing agent. When it collects biometrics, an operator must still inspect the source for signs of spoofing."},
    onsite:{place:"site", help:"live", cue:"At the provider’s site, a trained agent joins Alice in person or by video through a provider-controlled kiosk."}
  };
  const modeFor = (place, help) => Object.keys(modes).find(k => modes[k].place === place && modes[k].help === help);
  const places = [["remote","Remote","Alice’s own device"],["site","On-site","Provider’s device"]];
  const assistance = [["auto","No","Automated checks"],["live","Yes","Live assistance"]];
  const docs = {
    card:{name:"Government-Issued Identity Card", grade:"STRONG", why:"This sample photo ID comes from an issuer with documented identity checks and regular oversight. Knowing the ID number alone cannot establish identity."},
    passport:{name:"Biometric Passport", grade:"SUPERIOR", why:"A biometric passport contains a chip with a signed portrait and personal details. This grade requires qualifying issuance and verification of the signed data and trust chain."},
    licence:{name:"Driving Licence", grade:"STRONG", why:"This licence has a unique number, a portrait and security features. The issuer follows written identity checks under regular oversight."},
    student:{name:"School Student ID", grade:"FAIR", why:"The school checked Alice at enrolment and can confirm the protected card’s details. A student number alone does not meet the government identifier requirement."}
  };

  // Evidence grades depend on issuance and validation. A sign-in alone
  // does not establish how the account holder was originally identified.
  const walletName = "Mobile driving licence in an ID wallet";
  const requirements = {
    "Fraud safeguards":"How does the service detect, investigate and resolve possible impersonation?",
    "Evidence":"Which documents or digital credentials must Alice present?",
    "Session":"Where is Alice, who controls the equipment and does a live agent attend?",
    "Authenticity":"How does the service check each ID is genuine and unaltered?",
    "Core details":"Do Alice’s details, such as her name, birth date and government identifier, match trusted records?",
    "Ownership":"Which IDs must the service link to the person presenting them?",
    "Verification method":"How can Alice prove that an ID belongs to her?",
    "Biometrics":"Must the service compare or keep a sample, such as a facial image?",
    "First authenticator":"How does the service link Alice’s first sign-in method, such as a passkey, to her account?",
    "Proofing notice":"After success, tell Alice who checked her identity, when it happened and how to report misuse. No routine reply is required."
  };
  const examples = [
    ["School student photo ID","FAIR","Up to IAL1 alone","A qualifying student card has a portrait and verifiable features. A government identifier must also be collected and validated.",["student"]],
    ["Physical driving licence","STRONG","Up to IAL1 alone","Assume documented checks under oversight. Inspect the card, confirm the details and match the portrait to its holder.",["licence"]],
    ["Government-Issued Identity Card","STRONG","Up to IAL1 alone","Validate the card’s security features, confirm its details and match the portrait to the holder. Knowing the number alone is insufficient.",["card"]],
    ["School ID + government identity card","FAIR + STRONG","IAL2, or IAL3 with extra controls","Both cards must be validated. In a remote session, link both to the applicant. IAL3 requires additional on-site controls.",["student","card"]],
    ["Government identity card + driving licence","Two STRONG","IAL2, or IAL3 with extra controls","Two distinct qualifying cards meet the evidence threshold. IAL3 also needs an attended session at the provider’s site and additional safeguards.",["card","licence"]],
    ["Biometric Passport","SUPERIOR","IAL2, or IAL3 with extra controls","A phone or kiosk reads the chip. The service verifies the signed data and trust chain. A trained agent or software compares Alice with the verified portrait. A video call alone cannot read a passport chip.",["passport"]],
    ["Passport with unreadable chip","STRONG only if separately validated","Up to IAL1 alone","If the chip cannot be read, a separate check of the booklet may qualify it as STRONG. This example assumes that check passes.",["passport"],"physical"],
    ["Two IDs, only one linked to Alice","Two STRONG","IAL1 if all IAL1 checks pass","Both IDs are genuine, but the remote service checks ownership of only one. This meets the IAL1 ownership rule. IAL2 requires checking both in this session.",["card","licence"],"one"],
    ["Digital identity card","Digital credential","No fixed IAL","The service must check how the issuer established the identity, verify the digital credential and confirm the applicant controls it. A screenshot alone cannot show control."],
    [walletName,"SUPERIOR if qualified","IAL2 with wallet activation","Alice activates a signed mobile licence in her ID wallet app. The service checks the signed data, issuer, trust chain and control of the linked key. The IAL3 example also needs a portrait comparison and on-site safeguards."],
    ["Federated sign-in","Identity provider assertion","Use the declared IAL, if any","A successful sign-in establishes account access. Check the proofing level conveyed by the provider or agreed by the parties. Without it, the service cannot assume an IAL."],
    ["Shared identity details","Verified attributes","No fixed IAL","Check the source and integrity of the data and confirm it belongs to the applicant. Receiving personal details alone cannot establish an IAL."]
  ];

  // Examples populate ordinary controls. The Go model still determines the level.
  const shortcuts = {
    IAL1: {docs:["card"], place:"remote", help:"auto"},
    IAL2: {docs:["passport"], place:"remote", help:"live"},
    IAL3: {docs:["passport"], place:"site", help:"live"},
    review: {docs:["passport"],place:"remote",help:"live",fraud:"review"},
    wallet: {docs:["wallet"],place:"remote",help:"auto",method:"wallet"}
  };

  const names = {
    fraud:"Fraud checks", evidence:"Identity evidence", mode:"Verification session",
    validation:"Document authenticity", attributes:"Identity details", method:"Ownership check",
    enrolment:"Enrolment", notice:"Proofing notice"
  };
  const questions = {
    fraud:"How does the provider handle fraud?",
    evidence:"Which IDs does Alice present?",
    mode:"Verification session",
    validation:"Is the evidence genuine?",
    attributes:"Do Alice’s details match trusted records?",
    method:"Does the evidence belong to Alice?",
    enrolment:"How is Alice’s first sign-in method linked?",
    notice:"How is Alice notified after proofing?"
  };
  const sections = {fraud:"3.2.1", evidence:"2.4.1, 4.1–4.3", mode:"2.1.3, 4.3.1, 4.3.7–4.3.8", validation:"2.4.2, 3.13–3.14, 4.2.4", attributes:"2.2, 4.2.5", method:"3.11–3.12, 4.1.6, 4.2.6, 4.3.6", enrolment:"4.1.12, 4.2.12, 4.3.3, 4.3.10", notice:"3.8, 3.10, 4.1.11, 4.2.11, 4.3.9"};
  const shortNames = {card:"Government ID", passport:"Biometric passport", licence:"Driving licence", student:"School ID",wallet:"Mobile driving licence"};
  const errors = {
    chip:"The reader could not read the passport chip. Retry the scan or use a separate qualifying physical inspection.",
    signature:"The issuer’s digital signature failed verification. This example stops for investigation.",
    blurry:"The remote image is too blurry to inspect. The provider needs a clearer live capture.",
    records:"Alice’s details conflict with the source records. Resolve the discrepancy before proceeding.",
    face:"Alice’s face did not match the portrait. This example stops for review.",
    camera:"The provider cannot see Alice clearly enough for a face comparison. Retry with better lighting."
  };
  const fields = ["fraud","validation","attributes","method","coverage","enrolment","notice"];
  function exampleState(example, issue) {
    return {
      docs:[...example.docs],place:example.place,help:example.help, fraud:example.fraud || "clear",
      validation:issue === "physical" ? "physical" : "full", attributes:"verified",
      method:example.method || (example.help === "live" ? "agent" : "auto"),
      coverage:issue === "one" ? "one" : "all",
      enrolment:example.place === "site" && example.help === "live" ? "bound" : "standard",
      notice:"postal"
    };
  }

  // The document selector represents the evidence groups in Go. When several
  // IDs are supplied, validate them all, even if one is sufficient on its own.
  function inputsFor(s) {
    const passport = s.docs.includes("passport");
    const physical = s.validation === "physical";
    const strong = s.docs.reduce((n,key) => n + Number(key === "card" || key === "licence" || (key === "passport" && physical)),0);
    const evidence = !s.docs.length ? "none" : s.docs.includes("wallet") ? "wallet" :
      passport && s.docs.length===1 ? "passport" : passport && !physical ? "passport-plus" : strong >= 2 ? "two" :
      strong && s.docs.includes("student") ? "pair" : strong ? "strong" : "fair";
    return {
      evidence, mode:modeFor(s.place,s.help), fraud:s.fraud, notice:s.notice, enrolment:s.enrolment,
      validation:errors[s.validation] ? "none" : s.validation,
      attributes:s.attributes === "records" ? "unchecked" : s.attributes,
      method:errors[s.method] ? "none" : s.method, coverage:s.coverage
    };
  }
  function plan(state,evaluate) {
    const result = evaluate(inputsFor(state));
    // Attach the concrete cause to the first failed gate without modifying
    // the shared offline evaluator's precomputed values or raising a level.
    const stages = result.stages.map(stage => {
      const detail = errors[state[stage.id]];
      return detail && stage.status === "stop" ? {...stage,detail} : stage;
    });
    const decisive = [...stages].reverse().find(stage => ["limit","pending","stop"].includes(stage.status)) || stages[6];
    return {...result,stages,decisive};
  }

  function summaries(s, result) {
    const mode = result.selected.mode;
    const labels = {
      fraud:{clear:"Fraud checks clear",review:"Unresolved fraud alert",missing:"No fraud programme"},
      validation:{full:s.docs.includes("passport") ? "Chip signature and trust chain" : s.docs.includes("wallet") ? "Digital signature" : "Security features checked",physical:"Physical inspection only",none:"No authenticity check",chip:"Chip unreadable",signature:"Invalid signature",blurry:"Unclear document image"},
      attributes:{verified:"Trusted records checked",missing:"No government identifier",unchecked:"Self-declared details",records:"Records disagree"},
      method:{auto:"Automated face match",agent:"Live agent comparison",wallet:"Wallet activation and signed ID",phone:"Phone confirmation code",none:"Ownership unchecked",face:"Face mismatch",camera:"Unclear live image"},
      enrolment:{standard:"No sample retained",later:"Remote binding later",bound:"Retain sample · Bind on-site"},
      notice:{postal:"Postal letter",phone:"Text message",email:"Email only",none:"No notice"}
    };
    const values = {};
    for (const key of Object.keys(labels)) values[key]=labels[key][s[key]];
    values.evidence = s.docs.length > 2 ? s.docs.length + " documents" : s.docs.map(key=>shortNames[key]).join(" + ") || "No evidence";
    values.mode = (s.place === "site" ? "On-site" : "Remote") + (s.help === "live" ? " · Attended" : " · Unattended");
    if (mode !== "onsite") values.enrolment = "Offer to link an authenticator";
    if (s.coverage === "one" && !result.fields.find(f=>f.id==="coverage").hidden) values.method += " · One ID";
    return values;
  }

  // Technical context is tied to the route, not to the applicant's nationality.
  function explain(stage,s,result) {
    const passport = s.docs.includes("passport"), wallet = s.docs.includes("wallet");
    const mode = result.selected.mode;
    const kiosk = mode==="onsite" && passport && s.docs.length===1 && s.validation!=="physical";
    const field = key => result.fields.find(f => f.id===key);
    const hint = key => field(key)?.options.find(o=>o.id===s[key])?.note || "";
    switch (stage.id) {
    case "fraud":
      if (s.fraud === "missing") return "A provider needs a documented programme to detect, investigate, report and resolve fraud. A genuine passport cannot fill that gap.";
      if (s.fraud === "review") return "For example, several applications share an unusual device pattern. A reviewer investigates before this lab continues. An alert alone does not prove fraud. Select “Required checks clear” to simulate a resolved case.";
      return "The provider checks death records and has a way to investigate reports of misuse." +
        (s.place==="remote" ? " It checks the remote connection for high-risk signals such as a blocked proxy." : "") +
        (s.help==="live" ? " The agent is trained to recognise and flag fraud." : "") +
        " Additional checks such as SIM swap detection depend on the risk and context.";
    case "evidence":
      if (!s.docs.length) return "Select a sample document or a mobile ID to start proofing.";
      if (wallet) return "An ID wallet is an app that holds digital credentials. The licensing authority signs Alice’s mobile driving licence. Alice can use a PIN or fingerprint to activate it and share its signed data. The service can verify control of the linked key. A screenshot cannot do this.";
      if (passport && s.validation==="physical" && s.docs.length===1) return "A qualifying booklet can support SUPERIOR evidence if its chip is validated. Here, a separate physical inspection passes. That limits the booklet to STRONG evidence.";
      if (s.docs.length===1) return docs[s.docs[0]].why;
      return "Every selected ID must be validated. " +
        (passport && s.validation!=="physical" ? "A qualifying chip-verified passport can satisfy the evidence requirement by itself. Here the provider also checks the other documents." :
        "This combination includes at least one STRONG item and a separate qualifying item. The provider checks that they identify the same person.");
    case "mode":
      if (kiosk) return "Alice is at a controlled kiosk. The service monitors the whole session over high-resolution video. The agent observes evidence collection, validation and verification. Integrated readers and sensors handle digital checks and biometric capture. The kiosk also needs tamper protection and regular inspection.";
      if (mode==="video" && passport && s.validation==="full") return "Alice stays in view on a laptop video call. A linked app on her phone reads the passport chip by NFC. A video connection alone cannot read it.";
      return modes[mode].cue;
    case "validation": {
      if (errors[s.validation]) return "A failed check stops this attempt. The lab never treats an invalid signature as a successful physical inspection.";
      if (s.validation==="none") return hint("validation");
      if (wallet) return s.validation==="physical" ? "A visual check of the screen cannot validate a mobile licence. The service must check the signed data electronically." : "The service checks the integrity of the signed data, the issuing authority’s signature and the chain to a trusted issuer key.";
      const inspection = {
        remote:"The app captures each ID live, checks that the document is present, inspects security features and looks for altered images.",
        video:"The agent can ask Alice to tilt an ID on high-quality video to inspect visible features. NIST recommends automated support. The agent cannot feel raised printing remotely.",
        kiosk:"The kiosk scans the original document for physical security features.",
        onsite:"An agent inspects the original document in person, including tactile features where applicable."
      }[mode];
      if (!passport || s.validation==="physical") return (passport ? "This separate check assumes the original booklet meets STRONG criteria. " : "") + inspection;
      const reader = s.place==="remote" ?
        (mode==="video" ? "Alice stays on camera while the provider’s phone app links to the same session. " : "") +
        "She holds the phone against the passport. Near field communication (NFC) reads the chip." :
        kiosk || mode==="kiosk" ? "The kiosk’s integrated contactless reader scans the passport." :
        "The agent uses the provider’s contactless reader to scan the passport.";
      return reader + " The service checks the digital signature and certificate chain, then verifies the data and portrait are intact. The face comparison is a separate check." +
        (s.docs.length>1 ? " " + inspection : "");
    }
    case "attributes":
      return s.attributes==="records" ? "The service pauses to reconcile inconsistent records. A genuine ID can still contain outdated details." :
        s.attributes==="verified" ? "The service distinguishes Alice from people with similar names. It verifies her core details, including a government identifier, with an authoritative or credible source." : hint("attributes");
    case "method": {
      if (errors[s.method]) return "In this scenario, the provider needs another acceptable check before proceeding. No lower level is awarded for a mismatch.";
      if (stage.status==="stop") return result.next;
      if (["wallet","phone"].includes(s.method)) return hint("method");
      const who = s.method==="auto" ? "The system checks that Alice is live and compares her face" :
        mode==="video" || kiosk ? "The agent compares Alice on live video" : "The agent compares Alice in person";
      const oneOnly = !field("coverage").hidden && s.coverage==="one";
      const target = wallet ? " with the protected portrait from her mobile driving licence." :
        oneOnly ? " with the portrait on the strongest item only." :
        s.docs.length>1 ? " with each validated portrait." :
        passport && s.validation==="full" ? " with the verified portrait from the chip." : " with the validated ID photo.";
      return (wallet ? "Alice activates the licence and shares the digitally protected portrait. " : "") + who + target +
        (s.place==="remote" && s.method==="auto" ? " The software checks for presentation attacks, such as a photo held up to the camera." : "") +
        (s.place==="site" ? " An operator checks the biometric source for signs of spoofing when biometrics are collected." : "") +
        (mode==="video" ? " Alice stays visible. The agent uses unpredictable prompts and the service checks for altered or injected video." : "");
    }
    case "enrolment":
      if (mode!=="onsite") return "The service offers to link an authenticator during proofing. If it links it later at IAL1 or IAL2, it must confirm Alice returns with a continuation code or biometric comparison. IAL3 requires a retained biometric sample and supervised on-site issuance or enrolment.";
      return s.enrolment==="bound" ? "The provider collects and retains Alice’s biometric sample with consent. An agent supervises linking her first authenticator on-site. At IAL3, separate issuance also requires comparing a fresh biometric sample with the retained one." : hint("enrolment");
    case "notice":
      if (s.notice==="none") return "A notice tells Alice about successful proofing and how to dispute it. This process omits that required step.";
      return "The provider uses a destination it has already checked for Alice. She only needs to act if she did not request the enrolment. A code she returns during proofing is a separate check." +
        (s.notice==="phone" ? " NIST specifies a phone number. The lab uses a text message. A call is not required." : "");
    }
  }

  const groups = [
    {id:"evidence",name:"Evidence and session",keys:["evidence","mode"]},
    {id:"checks",name:"Identity checks",keys:["validation","attributes","method"]},
    {id:"safeguards",name:"Safeguards and enrolment",keys:["fraud","enrolment","notice"]}
  ];
  const groupOf = key => groups.find(g=>g.keys.includes(key));
  const guideKeys = {
    "Fraud safeguards":"fraud", Evidence:"evidence", Session:"mode", Authenticity:"validation",
    "Core details":"attributes", Ownership:"method", "Verification method":"method",
    Biometrics:"enrolment", "First authenticator":"enrolment", "Proofing notice":"notice"
  };
  const tips = {
    evidence:"Why IDs have different grades",
    mode:"How the session works",
    validation:"How the service checks the ID",
    attributes:"Which details are checked?",
    method:"How Alice proves ownership",
    fraud:"What the fraud checks cover",
    enrolment:"Why the first sign-in method matters",
    notice:"What does Alice receive?"
  };

  // Report each independent constraint on the next level, even when a
  // previous choice already lowered the cumulative ceiling to the same IAL.
  function limits(result) {
    if (!result.level.startsWith("IAL")) return [result.decisive];
    const current=Number(result.level.slice(-1));
    if (current===3) return [];
    return result.stages.filter(stage=>Number(stage.ceiling.slice(-1))<=current);
  }
  function advice(key,s) {
    switch (key) {
    case "evidence": return s.docs.includes("student") ? "Pair the school ID with a qualifying government photo ID." : "Add a second qualifying ID, or use a verified biometric passport.";
    case "mode": return s.place==="remote" ? "Use a provider-controlled site with a live agent." : "Have a trained agent attend the on-site session.";
    case "validation": return "Verify the passport chip or add a second qualifying ID.";
    case "method":
      if (s.method==="wallet") return "Compare Alice with the protected portrait on her mobile licence.";
      if (s.method==="phone") return "Use a qualifying portrait comparison for each required ID.";
      return "Verify ownership of every ID presented in this session.";
    case "enrolment": return s.enrolment==="later" && modeFor(s.place,s.help)==="onsite" ?
      "Link the first sign-in method on-site under supervision." :
      "Keep a biometric sample and link the first sign-in method on-site with an agent.";
    case "notice": return "Use a validated phone number or postal address. Email alone limits this to IAL1.";
    }
  }
  function init(lab,evaluate) {
    const {el,icon,byId:id}=lab;
    const picture=id("sample-portrait").getAttribute("src");
    const grid=id("assessment-groups"), rows={}, cards={}, controls={}, buttons=[], cells=[];
    const catalogue=evaluate({}).fields;
    let state=exampleState(shortcuts.IAL2), result, active="evidence", start="IAL2";
    let unknown=new Set(), missing=[];
    const mobile=()=>window.matchMedia("(max-width:850px)").matches;
    const applicable=key=>!result.fields.find(f=>f.id===key)?.hidden;
    const fieldKeys=key=>key==="evidence"?["docs"]:key==="mode"?["place","help"]:
      key==="method" && applicable("coverage")?["method","coverage"]:[key];
    const unanswered=key=>fieldKeys(key).some(k=>unknown.has(k));
    function action(cls,text,fn) {
      const node=el("button",cls,text);
      node.type="button";
      node.addEventListener("click",fn);
      return node;
    }
    const {showAssessment,foldScore,restore}=window.setupAssessment(lab,"ial-matrix",[
      ["requirements","requirements"],["documents","id-examples"],["guide","guide"]
    ]);
    function reveal(key,move=false) {
      const group=groupOf(key);
      active=group.id;
      showAssessment();
      for (const card of Object.values(cards)) {
        card.panel.hidden=card.id!==active;
        card.button.setAttribute("aria-expanded",String(card.id===active));
      }
      if (move) {
        const row=rows[key];
        const target=mobile() || key!==group.keys[0]?row.box:cards[active].button;
        target.scrollIntoView({block:"start"});
        row.box.focus({preventScroll:true});
      }
    }
    function applyExample(example,open) {
      state={...example,docs:[...example.docs]};
      unknown.clear();
      id("all-decisions").open=false;
      draw();
      start=id("scenario-choice").value==="custom"?{...state,docs:[...state.docs]}:id("scenario-choice").value;
      reveal(open || "evidence",true);
    }
    function loadExample(target,ids=shortcuts[target]?.docs,issue) {
      if (target==="own") {
        state=exampleState({docs:[],place:"remote",help:"auto"});
        start="own";
        unknown=new Set(["docs","place","help",...fields]);
        id("all-decisions").open=false;
        draw();
        reveal("evidence",true);
        return;
      }
      applyExample(exampleState({...shortcuts[target],docs:ids},issue),target==="review"?"fraud":issue==="physical"?"validation":issue==="one"?"method":"evidence");
    }
    function change(field,value) {
      unknown.delete(field);
      if (field==="docs") {
        const wasWallet=state.docs.includes("wallet");
        if (value==="wallet") state.docs=wasWallet ? [] : ["wallet"];
        else if (value==="none") state.docs=[];
        else {
          const set=new Set(state.docs);
          if (set.has(value)) set.delete(value);
          else set.add(value);
          state.docs=Object.keys(docs).filter(k=>set.has(k));
        }
        if (wasWallet || value==="wallet") {
          const needsAnswer=start==="own" || errors[state.method] || state.method==="none";
          state.method=state.docs.includes("wallet") ? "wallet" : state.help==="live" ? "agent" : "auto";
          if (needsAnswer) unknown.add("method");
        }
      } else state[field]=value;
      if (field==="help" && value==="auto" && state.method==="agent") {
        state.method="auto";
        if (start==="own") unknown.add("method");
      }
      if ((!state.docs.includes("passport") && ["chip","signature"].includes(state.validation)) ||
          (state.place==="site" && state.validation==="blurry")) {
        state.validation="full";
        unknown.add("validation");
      }
      if (state.place==="site" && state.method==="camera") {
        state.method=state.help==="live"?"agent":"auto";
        unknown.add("method");
      }
      draw();
    }
    function choice(field, value, title, subtitle) {
      const doc = field === "docs";
      const item = action("pick " + (doc ? "doc-choice" : "choice-line"),null,() => change(field,value));
      item.id = "pick-" + field + "-" + value;
      if (doc && value !== "wallet") {
        const art = el("span","sample-doc " + value);
        art.setAttribute("aria-hidden","true");
        if (value === "passport") {
          art.append(el("b","","SAMPLE"),el("span","globe"),el("i","chip"));
        } else {
          const img = el("img");
          img.src = picture;
          img.alt = "";
          art.append(el("b","","SAMPLE"),img,el("i"),el("i"));
        }
        item.append(art);
      }
      const text = el("span","pick-body");
      const caption = el("span",doc ? "grade" : "pick-caption",subtitle);
      text.append(el("strong","",title),caption);
      const mark = el("span","pick-dot");
      mark.append(icon("check"));
      item.append(text,mark);
      buttons.push({item,field,value,caption});
      return item;
    }

    function buildMatrix() {
      const sessions = [
        ["remote","auto","Remote, no agent"],["remote","live","Remote, live agent"],
        ["site","auto","On-site, no agent"],["site","live","On-site, live agent"]
      ];
      const keys = Object.keys(docs);
      const sample = [["card"], ["student","licence"], ["card","licence"], ["passport"]];
      const remaining = [];
      for (let mask = 1; mask < 2 ** keys.length; mask++) {
        const ids = keys.filter((_,i) => mask & (1 << i));
        if (!sample.some(row => row.length === ids.length && ids.every(k => row.includes(k)))) remaining.push(ids);
      }
      const more = [];
      const rows = sample.concat(remaining.sort((a,b) => a.length - b.length));
      for (const [index,ids] of rows.entries()) {
        const label = ids.map(key => shortNames[key]).join(" + ");
        const tr = el("tr");
        const th = el("th","",label);
        th.scope = "row";
        tr.append(th);
        if (index >= sample.length) {
          tr.hidden = true;
          more.push(tr);
        }
        for (const [place,help,session] of sessions) {
          const example = exampleState({docs:ids,place,help});
          const {level} = plan(example,evaluate);
          const td = el("td");
          const button = action("matrix-choice " + level.toLowerCase(),level,() => applyExample(example));
          button.setAttribute("aria-label",level + " · " + label + " · " + session);
          cells.push({button,example});
          td.append(button);
          tr.append(td);
        }
        id("matrix-rows").append(tr);
      }
      const toggle = id("matrix-toggle");
      toggle.addEventListener("click", () => {
        const expand = more[0].hidden;
        for (const row of more) row.hidden = !expand;
        toggle.textContent = expand ? "Show four examples" : "Show all " + rows.length + " combinations";
        toggle.setAttribute("aria-expanded",String(expand));
      });
    }

    function fillExamples() {
      for (const [name,grade,level,why,ids,issue] of examples) {
        const tr = el("tr");
        tr.setAttribute("role","row");
        const th = el("th","",name);
        th.scope = "row";
        th.setAttribute("role","rowheader");
        if (name === walletName) th.append(action("example-try","Try ID wallet",()=>loadExample("wallet")));
        if (ids) {
          const options = el("div","example-options");
          const levels = !issue && (ids.includes("passport") || ids.length > 1) ? ["IAL2","IAL3"] : ["IAL1"];
          for (const target of levels) {
            const button = action("example-try","Try " + target,() => loadExample(target,ids,issue));
            button.append(icon("arrow"));
            button.setAttribute("aria-label","Try " + target + " with " + name);
            options.append(button);
          }
          th.append(options);
        }
        tr.append(th);
        [grade,level,why].forEach((value,index) => {
          const td = el("td");
          td.setAttribute("role","cell");
          const key = el("span","cell-key",["Evidence","Possible IAL","Checks"][index]);
          key.setAttribute("aria-hidden","true");
          td.append(key,el("span","",value));
          tr.append(td);
        });
        id("example-rows").append(tr);
      }
    }

    function makeControls(key,container) {
      if (key==="evidence") {
        const group=el("div","proof-picks");
        group.id="documents";
        group.setAttribute("role","group");
        group.setAttribute("aria-label","Identity documents");
        for (const [code,doc] of Object.entries(docs)) group.append(choice("docs",code,doc.name,doc.grade));
        const empty=action("no-docs","No identity evidence",()=>change("docs","none"));
        empty.id="pick-docs-none";
        const wallet=choice("docs","wallet",walletName,"SUPERIOR");
        const hint=el("p","choice-hint","Choose one or more cards or a passport. A mobile licence is used on its own.");
        hint.id="evidence-hint";
        container.append(hint,group,wallet,empty);
      } else if (key==="mode") {
        const selectors=el("div","session-options");
        for (const [field,prompt,options] of [["place","Where is Alice?",places],["help","Does a live agent attend?",assistance]]) {
          const group=el("fieldset","session-field"), choices=el("div","session-pick");
          for (const item of options) choices.append(choice(field,...item));
          group.append(el("legend","",prompt),choices);
          selectors.append(group);
        }
        container.append(selectors);
      } else {
        for (const field of key==="method"?["method","coverage"]:[key]) {
          const model=catalogue.find(f=>f.id===field);
          const box=el("div","gate-field"), select=el("select");
          select.id="option-"+field;
          if (field==="coverage") {
            const label=el("label","","Which IDs are linked to Alice?");
            label.htmlFor=select.id;
            box.append(label);
          } else select.setAttribute("aria-labelledby","question-"+key);
          select.addEventListener("change",()=>{if (select.value) change(field,select.value)});
          box.append(select);
          container.append(box);
          controls[field]={box,select,options:model.options};
        }
        if (key==="enrolment") {
          const move=action("inline-action","Change session",()=>reveal("mode",true));
          move.id="back-to-mode";
          const message=el("p","binding-note");
          message.id="binding-note";
          container.append(message,move);
        }
      }
    }
    function makeRow(key,parent) {
      const box=el("div","check-field");
      box.id="panel-"+key;
      box.tabIndex=-1;
      box.setAttribute("role","group");
      box.setAttribute("aria-labelledby","question-"+key);
      const title=el("h3","",questions[key]);
      title.id="question-"+key;
      box.append(title);
      if (["validation","attributes","method","notice"].includes(key)) {
        const empty=el("p","binding-note","Choose evidence first to see these options.");
        empty.id="waiting-"+key;
        box.append(empty);
      }
      makeControls(key,box);
      const more=el("details","gate-more"),context=el("p","gate-context"), detail=el("p","gate-detail");
      context.id="context-"+key;
      more.append(el("summary","",tips[key]),context,detail);
      let sample;
      if (key==="notice") {
        sample=el("div","notice-sample");
        sample.id="notice-sample";
        sample.append(el("strong"),el("p","","Example Identity Service verified your identity on 31 December 2026. If you did not request this, email help@example.invalid to dispute the enrolment. We encrypt your data and limit staff access. Keep your sign-in details private. Review or update your details in Account settings."));
        more.append(sample);
      }
      more.append(el("span","gate-ref","NIST SP 800-63A-4 · "+sections[key]));
      box.append(more);
      parent.append(box);
      rows[key]={box,context,detail,more,sample};
    }
    function makeGroup(group,index) {
      const section=el("section","map-section"), heading=el("h2"), panel=el("div","group-panel");
      panel.id="group-"+group.id;
      const button=action("group-open","",()=>{
        if (!panel.hidden) {
          panel.hidden=true;
          button.setAttribute("aria-expanded","false");
        } else reveal(group.keys[0],true);
      });
      button.id="edit-"+group.id;
      button.setAttribute("aria-controls",panel.id);
      const text=el("span","group-title"), summary=el("span","group-summary");
      text.append(el("strong","",group.name),summary);
      button.append(el("span","group-number",String(index+1)),text,icon("chevron"));
      heading.append(button);
      cards[group.id]={id:group.id,button,panel,summary};
      for (const key of group.keys) makeRow(key,panel);
      const actions=el("div","group-actions");
      if (index) actions.append(action("go-back","Back",()=>reveal(groups[index-1].keys[0],true)));
      const next=groups[index+1];
      const go=action("go-next",next?"Next · "+next.name:"Review result",()=>{
        if (next) reveal(next.keys[0],true);
        else {
          foldScore(true);
          id("all-decisions").open=true;
          id("proof-verdict").scrollIntoView({block:"start"});
          id("proof-verdict").tabIndex=-1;
          id("proof-verdict").focus({preventScroll:true});
        }
      });
      go.id="next-"+group.id;
      go.append(icon("arrow"));
      actions.append(go);
      panel.append(actions);
      section.append(heading,panel);
      grid.append(section);
    }
    function refreshOptions() {
      for (const [key,control] of Object.entries(controls)) {
        const {box,select,options}=control;
        box.hidden=!applicable(key);
        const values=options.map(o=>[o.id,o.label]);
        if (key==="validation") {
          if (state.docs.includes("passport")) {
            values[0][1]="Verify the chip and all other IDs";
            values[1]=["physical","Check physical security features only"];
            values.push(["chip","Passport chip unreadable"],["signature","Invalid chip signature"]);
          } else if (state.docs.includes("wallet")) values[0][1]="Verify the signed mobile licence";
          else values[0][1]="Check every ID’s security features";
          if (state.place==="remote") values.push(["blurry","Document image too blurry"]);
        }
        if (key==="attributes") values.push(["records","Identity details conflict"]);
        if (key==="method") {
          if (!state.docs.includes("wallet")) values.splice(values.findIndex(o=>o[0]==="wallet"),1);
          if (state.help==="auto") values.splice(values.findIndex(o=>o[0]==="agent"),1);
          values.push(["face","Face does not match"]);
          if (state.place==="remote") values.push(["camera","Live image too blurry"]);
        }
        if (key==="coverage") values[0][1]=state.docs.length>2?"All items":"Both items";
        if (key==="enrolment") {
          values[0][1]="Offer linking without keeping a biometric";
          values[1][1]="Keep a biometric and link remotely later";
          values[2][1]="Keep a biometric and link with an agent on-site";
        }
        if (unknown.has(key)) values.unshift(["","Choose an option"]);
        const serialized=JSON.stringify(values);
        if (control.last!==serialized) {
          select.replaceChildren();
          for (const [value,text] of values) select.add(new Option(text,value));
          control.last=serialized;
        }
        select.value=unknown.has(key)?"":state[key];
      }
      const locked=!applicable("enrolment");
      id("back-to-mode").hidden=!locked || !state.docs.length;
      id("binding-note").hidden=!locked;
      id("binding-note").textContent=!state.docs.length?"Choose identity evidence first.":
        unanswered("mode")?"Choose the location and agent attendance first.":
        "Alice can link a sign-in method. IAL3 requires an on-site session with a live agent.";
    }

    const general = {
      evidence:"Evidence strength depends on how it was issued and how the provider can validate it. A document name alone cannot establish the grade.",
      mode:"Remote means Alice uses her own device. On-site means the service controls the location and equipment. Without a live agent, software checks the evidence. A reviewer may also check it later.",
      validation:"The provider checks authenticity, accuracy and validity, including whether the ID is within its acceptance period.",
      attributes:"The provider compares details such as name, birth date and a government identifier against trusted records.",
      method:"A genuine document could belong to somebody else. For example, an agent can compare Alice with the verified photo.",
      fraud:"The service needs a process for detecting, investigating and resolving suspected fraud. Checks include death records and monitoring remote connections for high-risk signals.",
      enrolment:"The service links a sign-in method, such as a passkey, to the verified account. IAL3 also requires biometric retention and supervised on-site enrolment.",
      notice:"After proofing succeeds, the provider tells Alice when it happened and how to report misuse. She does not have to reply or enter a code."
    };
    function renderStep(stage,value,incomplete) {
      const key=stage.id,row=rows[key], skipped=stage.status==="skip";
      const waiting=unanswered(key) && !(key==="enrolment" && !applicable(key));
      const absent=!state.docs.length && !["fraud","evidence","mode","enrolment"].includes(key);
      if (["validation","attributes","method","notice"].includes(key)) id("waiting-"+key).hidden=!absent;
      row.box.dataset.status=incomplete?"unrated":stage.status;
      row.context.textContent=waiting || skipped || absent || (incomplete && key==="enrolment" && unanswered("mode")) ?
        general[key] : explain(stage,state,result);
      if (key==="evidence" && !waiting && !skipped) row.context.textContent+=" "+general.evidence;
      row.detail.hidden=waiting || skipped || stage.detail===row.context.textContent || incomplete;
      row.detail.textContent=row.detail.hidden?"":stage.detail;
      row.value=waiting?"Choose an option":value;
      if (row.sample) {
        const label={postal:"letter",phone:"text message",email:"email"}[state.notice];
        row.sample.hidden=incomplete || skipped || stage.status==="stop" || !label;
        row.sample.children[0].textContent=row.sample.hidden?"":"Sample "+label+" to Alice";
      }
      if (absent) row.value="Choose evidence first";
      if (key==="enrolment" && unanswered("mode")) row.value="Choose a session first";
    }
    function renderResult(values) {
      const decision=result.decisive;
      const incomplete=missing.length>0;
      const outcome=incomplete?"Incomplete":result.level;
      const canScore=outcome.startsWith("IAL");
      const constraints=incomplete?[]:limits(result);
      const why=outcome==="IAL2" && state.place==="remote"?" A remote session can support up to IAL2.":
        outcome==="IAL1" && state.notice==="email"?" Email alone limits the notice to IAL1.":"";
      const next=canScore && outcome!=="IAL3" ? "IAL"+(Number(outcome.slice(-1))+1):"";
      const card=id("proof-verdict");
      card.dataset.status=incomplete?"unrated":decision.status;
      id("proof-label").textContent=canScore?"Possible level":"Assessment";
      id("proof-level").textContent=outcome;
      const proof=state.method==="phone"?"a returned phone code":state.method==="wallet"?"a verified wallet presentation":
        state.method==="agent"?"an agent’s photo comparison":"an automated face match";
      const evidence=state.docs.length>1?state.docs.length+" IDs":state.docs.includes("passport")?
        state.validation==="physical"?"a physical passport inspection":"a chip-verified passport":
        state.docs.includes("wallet")?"a signed mobile licence":state.docs.includes("student")?"a school photo ID":state.docs.includes("licence")?"a driving licence":"a government ID";
      const message={
        IAL1:"The service uses "+evidence+" and "+proof+"."+why,
        IAL2:"The service uses "+evidence+" and "+proof+"."+why,
        IAL3:"Alice is on-site with a trained agent in person or on video. The service keeps a biometric sample and supervises enrolment.",
        Incomplete:"Choose the remaining requirements to see a possible IAL."
      };
      id("proof-reason").textContent=message[outcome] || decision.detail;
      const list=id("gap-list");
      list.replaceChildren();
      const title=id("gap-title");
      function jump(key,title,body,kind) {
        const button=action("jump "+kind,"",()=>{id("all-decisions").open=false;reveal(key,true)});
        button.dataset.key=key;
        const label=el("span","jump-copy");
        label.append(el("strong","",title),el("span","",body));
        button.append(label,icon("arrow"));
        return button;
      }
      if (incomplete) {
        title.textContent="Still to choose";
        for (const group of groups) {
          const keys=group.keys.filter(k=>missing.includes(k));
          if (keys.length) list.append(jump(keys[0],group.name,keys.map(key=>names[key]).join(", "),"todo"));
        }
      } else if (next) {
        title.textContent="What would "+next+" need?";
        for (const {id:key} of constraints) {
          list.append(jump(key,names[key],advice(key,state),"limit"));
        }
      } else if (outcome==="IAL3") {
        title.textContent="Highest level in the lab";
        list.append(jump("mode","Try a remote session","Keep the same evidence and see which level changes.","pass"));
      } else {
        title.textContent=outcome==="No IAL"?"Resolve this check":"Review needed";
        list.append(jump(decision.id,names[decision.id],errors[state[decision.id]]?"Check the failed outcome before continuing.":result.next,"blocked"));
      }
      const all=id("decisions");
      all.replaceChildren();
      for (const stage of result.stages) {
        const key=stage.id;
        const status=stage.status==="skip" && (!incomplete || !state.docs.length && key!=="mode")?"Not evaluated":unanswered(key) && !(key==="enrolment" && !applicable(key))?"To choose":incomplete?"Selected":
          stage.status==="pending"?"On hold":stage.status==="stop"?"Stopped":constraints.includes(stage)?"Limits "+next:"Met";
        const link=jump(key,names[key],rows[key].value,"review");
        link.dataset.status=status;
        link.append(el("span","review-flag",status));
        all.append(link);
      }
      for (const group of groups) {
        const remaining=group.keys.filter(key=>missing.includes(key)).map(key=>names[key]);
        const compact={
          evidence:values.evidence+" · "+values.mode,
          checks:[state.validation==="full"?"ID checked":values.validation,state.attributes==="verified"?"Details checked":values.attributes,values.method].join(" · "),
          safeguards:[values.fraud,applicable("enrolment")?values.enrolment:"",values.notice].filter(Boolean).join(" · ")
        };
        const problem=group.keys.includes(decision.id) && !incomplete && !canScore;
        cards[group.id].button.dataset.issue=String(problem);
        cards[group.id].summary.textContent=remaining.length?"Choose "+remaining.join(", ").toLowerCase():
          !state.docs.length && group.id!=="evidence"?"Choose evidence first":compact[group.id];
      }
    }
    const matches=example=>example.docs.length===state.docs.length && example.docs.every(d=>state.docs.includes(d)) &&
      ["place","help",...fields].every(k=>example[k]===state[k]);
    function draw() {
      result=plan(state,evaluate);
      const allStages=result.stages.map(stage=>stage.id);
      missing=allStages.filter(k=>unanswered(k) && (k!=="enrolment" || applicable(k)));
      // A confirmed hold or an absent prerequisite prevents a positive result.
      // Never let a default value supply a missing answer in a blank assessment.
      if ((!unknown.has("fraud") && state.fraud!=="clear") || (!unknown.has("docs") && !state.docs.length)) missing=[];
      else if (unknown.has("docs")) missing=missing.filter(key=>["evidence","mode","fraud"].includes(key));
      for (const {item,field,value,caption} of buttons) {
        const selected=!unknown.has(field) && (field==="docs"?state.docs.includes(value):value===state[field]);
        item.setAttribute("aria-pressed",String(selected));
        if (value==="passport") caption.textContent=selected && state.validation==="physical"?"STRONG":selected && ["signature","chip"].includes(state.validation)?"UNVERIFIED":"SUPERIOR";
      }
      id("pick-docs-none").setAttribute("aria-pressed",String(!unknown.has("docs") && !state.docs.length));
      id("evidence-hint").textContent=state.docs.includes("wallet")?
        "An ID wallet is an app for digital credentials. The mobile licence in this example meets the SUPERIOR issuance criteria.":
        "Choose one or more IDs. In this lab, the mobile licence is a separate example. Grades assume eligible issuance and successful checks.";
      const preset=Object.keys(shortcuts).find(key=>matches(exampleState(shortcuts[key])));
      id("scenario-choice").value=unknown.size===fields.length+3?"own":missing.length?"custom":preset||"custom";
      for (const {button,example} of cells) button.setAttribute("aria-pressed",String(!missing.length && matches(example)));
      refreshOptions();
      const values=summaries(state,result);
      for (const stage of result.stages) renderStep(stage,values[stage.id],missing.length>0);
      renderResult(values);
    }
    groups.forEach(makeGroup);
    id("scenario-choice").addEventListener("change",()=>loadExample(id("scenario-choice").value));
    id("restart-lesson").addEventListener("click",()=>typeof start==="string"?loadExample(start):applyExample(start));
    for (const [label,key] of Object.entries(guideKeys)) {
      const link=id("map-"+label.toLowerCase().replaceAll(" ","-"));
      link.addEventListener("click",()=>{rows[key].more.open=true;reveal(key,true)});
    }
    buildMatrix();
    fillExamples();
    draw();
    reveal("evidence");
    restore();
  }
  return {init,plan,inputsFor,exampleState,modeFor,requirements,limits};
})();
