"use strict";

(() => {
  const {el, icon, link, byId: id} = window.Lab;
  const nist = "https://pages.nist.gov/800-63-4/sp800-63";
  const oidc = "https://openid.net/specs/openid-connect-core-1_0.html";
  const sections = {
    enrol: {
      name:"Identity proofing", title:"Start with the enrolment record",
      flow:["user","Applicant","Identity evidence","ial","Provider"],
      detail:"Earlier, a proofing service checked the evidence and verified that it belonged to the applicant. The identity provider keeps the result with the account. The sign-in reuses that record, so the portal does not need to collect an ID photo.",
      refs:[["Identity proofing lab","../ial/"],["SP 800-63A-4 · 4.2",nist+"a.html"]]
    },
    trust: {
      name:"Trust setup", title:"Agree on identifiers and keys",
      flow:["browser","Portal","Registration","server","Provider"],
      detail:"The portal is the relying party (RP). It trusts a specific identity provider (IdP), issuer and verification key. The provider registers the portal’s client ID, exact callback address and public key. Each side keeps its own signing key. The lab creates fresh keys for each run.",
      refs:[["SP 800-63C-4 · 3.5–3.6",nist+"c.html"],["OIDC Core · 9",oidc+"#ClientAuthentication"]]
    },
    request: {
      name:"Sign-in request", title:"Send the browser to the provider",
      flow:["browser","Portal","Sign-in request","server","Provider"],
      detail:"The portal stores three fresh values. State links the callback to this browser request. The nonce ties the signed ID token to this sign-in. Proof Key for Code Exchange (PKCE) binds the code to a secret verifier. Only its SHA-256 challenge goes in this request.",
      refs:[["RFC 7636 · 4","https://www.rfc-editor.org/rfc/rfc7636.html#section-4"],["OAuth security · 2.1","https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1"]]
    },
    signin: {
      name:"Authentication", title:"Sign in at the identity provider",
      flow:["server","Provider","Code via browser","browser","Portal"],
      detail:"The provider checks the authenticators and returns a short-lived authorization code and state through the browser. The code is a one-time reference. The portal must redeem it to receive an ID token. Your password and app code stay with the provider.",
      refs:[["Authentication lab","../"],["OIDC Core · 3.1.2",oidc+"#AuthorizationEndpoint"]]
    },
    exchange: {
      name:"Code exchange", title:"Redeem the authorization code",
      flow:["browser","Portal","Code + proof","server","Provider"],
      detail:"The portal checks state, then sends the code, PKCE verifier and a signed client assertion to the provider’s token endpoint. The assertion names the provider’s issuer ID as its sole audience. The provider checks all three. A successful OpenID Connect response includes an ID token and an access token. Here we follow only the ID token.",
      refs:[["OIDC Core · 3.1.3",oidc+"#TokenEndpoint"],["Client assertion · RFC 10070, section 4","https://www.rfc-editor.org/rfc/rfc10070.html#section-4"],["SP 800-63C-4 · 4.11.1",nist+"c/GenIdP/"]]
    },
    verify: {
      name:"ID token checks", title:"Verify the provider’s signed result",
      flow:["server","Provider","Signed ID token","browser","Portal"],
      detail:"The provider signs the ID token for the portal. The portal checks the ES256 signature, issuer (iss), audience (aud), time, nonce and assertion ID (jti). This FAL2 or FAL3 exchange allows only the portal as audience. The issuer and subject (sub) together identify the account.",
      refs:[["OIDC Core · 3.1.3.7",oidc+"#IDTokenValidation"],["SP 800-63C-4 · 4.9",nist+"c.html"]]
    },
    policy: {
      name:"Assurance policy", title:"Compare each level with the report policy",
      flow:["fal","Signed claims","Compare levels","report","Report policy"],
      detail:"The portal compares each declared level with its own minimum. A high authentication level (AAL) cannot make up for missing identity proofing information (IAL). If the provider declares FAL3 using a bound key, the portal still needs to check that key before creating a session.",
      refs:[["Federation lab","../fal/"],["SP 800-63C-4 · 2.5",nist+"c.html"]]
    },
    key: {
      name:"Bound key", title:"Check key control directly at the portal",
      flow:["key","Bound key","Signed challenge","browser","Portal"],
      detail:"For this FAL3 route the portal checks a phishing-resistant authenticator unique to the account. For example, WebAuthn ties the response to the genuine service. This browser simulates that device with a test key and verifies the challenge signature. It does not perform WebAuthn or establish phishing resistance.",
      refs:[["SP 800-63C-4 · 3.16–3.17 and 9.7",nist+"c.html"],["WebAuthn · 7.2","https://www.w3.org/TR/webauthn-3/#sctn-verifying-assertion"]]
    },
    access: {
      name:"Report access", title:"Check permission to read the report",
      flow:["browser","Portal","Read permission","report","Payout report"],
      detail:"After the required checks succeed, the portal can start an authenticated session. It separately looks up the account’s permission to read payouts. An authenticated account without that permission still cannot open the report.",
      refs:[["SP 800-63C-4 · 2.5 and 3.9",nist+"c.html"],["OWASP · Authorization","https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html"]]
    }
  };
  const scenarios = id("scenario");
  const mobile = id("mobile-step");
  const views = Array.from(id("views").querySelectorAll("button"));
  const statusLabel = {pass:"Passed", fail:"Failed", skip:"Skipped"};
  const marks = {pass:"check", fail:"close", skip:"dash"};
  let sequence = 0;
  let index = 0;
  let flow;
  function renderRoute(step) {
    const [leftIcon, left, message, rightIcon, right] = step.id === "exchange" && step.data.state_matches === false
      ? ["browser","Browser","Callback rejected","server","Portal"]
      : step.id === "enrol" && scenarios.value === "no-ial"
        ? ["user","Subscriber","Account only","server","Provider"]
        : sections[step.id].flow;
    const side = (symbol, caption) => {
      const item = el("span","party");
      item.append(icon(symbol),caption);
      return item;
    };
    const line = el("span","message",message);
    line.append(el("span","flow-line"));
    id("route").hidden = step.status === "skip";
    id("route").replaceChildren(side(leftIcon,left),line,side(rightIcon,right));
  }
  function checks(step) {
    const holder = id("checks");
    if (!step.checks.length) {
      holder.replaceChildren(el("p","caption","No checks ran at this step."));
      return;
    }
    const grid = el("table");
    const tr = grid.createTHead().insertRow();
    const heading = ["Check","Expected","Observed","Result"];
    for (const title of heading) {
      const col = el("th","",title);
      col.scope = "col";
      tr.append(col);
    }
    const body = grid.createTBody();
    for (const c of step.checks) {
      const row = body.insertRow();
      const title = el("th","",c.label);
      title.scope = "row";
      row.append(title);
      const values = [c.expected, c.actual, c.ok === null ? "Context" : c.ok ? "Pass" : "Fail"];
      values.forEach((value, j) => {
        const td = row.insertCell();
        td.dataset.label = heading[j+1];
        td.append(el("span","",value));
      });
      row.className = c.ok === null ? "context" : c.ok ? "pass" : "fail";
    }
    holder.replaceChildren(grid);
  }
  function showView(view) {
    for (const button of views) {
      const active = button.dataset.view === view;
      button.setAttribute("aria-pressed",String(active));
      id(button.dataset.view).hidden = !active;
    }
  }
  function selectStep(n, scroll = false) {
    index = n;
    const step = flow.steps[n];
    const info = sections[step.id];
    for (const [i, row] of Array.from(id("timeline").children).entries()) {
      if (i === n) row.firstElementChild.setAttribute("aria-current","step");
      else row.firstElementChild.removeAttribute("aria-current");
    }
    mobile.value = String(n);
    id("step-number").textContent = "Step " + (n+1) + " of " + flow.steps.length;
    id("step-status").className = step.status;
    id("step-status").textContent = statusLabel[step.status];
    id("step-title").textContent = info.title;
    id("summary").textContent = step.summary;
    let detail = info.detail;
    if (step.id === "enrol" && scenarios.value === "no-ial") {
      detail = "The provider has an account. Under this agreement, omitting the proofing claim explicitly means the provider makes no IAL claim. The portal can verify the token and still have too little information to grant access.";
    }
    if (step.id === "exchange" && step.data.state_matches === false) {
      detail = "The callback carries a different state value from the one saved for this browser session. The portal stops here. It sends no token request to the provider.";
    }
    if (step.id === "signin" && scenarios.value === "aal1") {
      detail = "The provider accepts a password on its own. It sends a one-time authorization code and state through the browser. The portal can redeem that code, then check whether a password alone meets the report policy.";
    }
    if (step.status === "skip") detail = step.id === "key" && step.summary.startsWith("This FAL2")
      ? "The lab’s FAL2 exchange uses a bearer assertion. There is no additional key challenge for Alice at the portal."
      : "An earlier failure prevented this step from running. Select the failed step to inspect the reason.";
    id("detail").textContent = detail;
    id("references").replaceChildren(...info.refs.map(([name, href]) => {
      const a = link(href,"",name);
      if (href.startsWith("https://")) {
        a.target="_blank";
        a.rel="noopener noreferrer";
        a.append(icon("out"));
      }
      return a;
    }));
    renderRoute(step);
    checks(step);
    id("data").querySelector("code").textContent = Object.keys(step.data).length ? JSON.stringify(step.data, null, 2) : "No data exchanged.";
    id("data").querySelector("p").textContent = "Synthetic values. Ellipses mark shortened identifiers. Checks use full values. Fields starting with demo_ belong to this lab.";
    id("code").querySelector("p").textContent = step.status === "skip"
      ? "This step was skipped. The code below shows what would run if it were needed."
      : "JavaScript from this simulation. The portal and provider run in one browser.";
    id("code").querySelector("code").textContent = [Federation.source[step.id], ...(Federation.helpers[step.id] || [])].join("\n\n");
    id("prev").disabled = n === 0;
    const last = flow.steps.length === n+1;
    id("next").replaceChildren(last ? "First step" : "Next step", icon(last ? "rerun" : "arrow"));
    if (scroll) {
      const target = window.matchMedia("(max-width: 810px)").matches ? id("trace") : id("inspect");
      if (target.getBoundingClientRect().top < 0) target.scrollIntoView({block:"start"});
    }
  }
  function display(result, selectedCase) {
    flow = result;
    id("trace").hidden = false;
    id("decision").className = flow.allowed ? "allowed" : "denied";
    id("decision-title").replaceChildren(icon(flow.allowed ? "check" : "close"), flow.allowed ? "Report open" : "Report closed");
    id("session").textContent = flow.session ? "Portal session active" : "No portal session";
    id("reason").textContent = flow.reason;
    id("requirements").textContent = "Target · IAL" + flow.required.ial + " / AAL" + flow.required.aal + " / FAL" + flow.required.fal;
    id("timeline").replaceChildren();
    mobile.replaceChildren();
    flow.steps.forEach((step,i) => {
      const item = el("li",step.status);
      const button = el("button");
      button.type = "button";
      const label = sections[step.id].name;
      const badge = el("span","step-badge");
      badge.append(icon(marks[step.status]));
      button.append(el("span","ordinal",String(i+1).padStart(2,"0")),label,badge,el("span","sr-only",statusLabel[step.status]));
      button.addEventListener("click", () => selectStep(i, true));
      item.append(button);
      id("timeline").append(item);
      mobile.add(new Option((i+1) + ". " + label + " · " + statusLabel[step.status], String(i)));
    });
    showView("checks");
    const stop = flow.steps.findIndex(s => s.status === "fail");
    selectStep(stop >= 0 ? stop : selectedCase === "bound" ? 7 : 0);
  }
  async function run() {
    const current = ++sequence;
    const choice = Federation.scenarios.find(s => s.id === scenarios.value);
    const scroll = window.scrollY;
    id("case-note").textContent = choice.description;
    id("failed").hidden = true;
    id("rerun").disabled = true;
    id("trace").setAttribute("aria-busy","true");
    try {
      const result = await Federation.run(choice.id);
      if (current !== sequence) return;
      display(result,choice.id);
      if (scroll < 50 && id("trace").isConnected) window.scrollTo(0,scroll);
    } catch (e) {
      if (current !== sequence) return;
      id("trace").hidden = true;
      id("failed").hidden = false;
      id("decision").className = "denied";
      id("decision-title").textContent = "Checks unavailable";
      id("reason").textContent = id("session").textContent = "";
      console.error(e);
    } finally {
      if (current === sequence) {
        id("rerun").disabled = false;
        id("trace").removeAttribute("aria-busy");
      }
    }
  }
  if (!window.Federation) {
    id("failed").hidden = false;
    return;
  }
  const cases = [
    ["End to end",["success","bound","permission"]],
    ["Assurance policy",["no-ial","aal1","no-signal","key-fail"]],
    ["Token validation",["audience","expired","signature","nonce","replay"]],
    ["Code exchange",["state","pkce"]]
  ];
  for (const [label, ids] of cases) {
    const group = el("optgroup");
    group.label = label;
    for (const key of ids) {
      const c = Federation.scenarios.find(s => s.id === key);
      group.append(new Option(c.label,c.id));
    }
    scenarios.append(group);
  }
  id("scenario-bar").hidden = false;
  const pick = () => {
    const key = window.offlineLab ? window.offlineLab.scenario : new URLSearchParams(location.search).get("case");
    scenarios.value = Federation.scenarios.some(s => s.id === key) ? key : "success";
    run();
  };
  scenarios.addEventListener("change", () => {
    // A file preview can have an opaque origin that disallows changing the query.
    if (!window.offlineLab) history.replaceState(null,"","?case=" + scenarios.value);
    run();
  });
  mobile.addEventListener("change", () => selectStep(Number(mobile.value)));
  id("rerun").prepend(icon("rerun"));
  id("rerun").addEventListener("click",run);
  id("prev").prepend(icon("back"));
  id("prev").addEventListener("click", () => selectStep(index - 1,true));
  id("next").addEventListener("click", () => selectStep((index + 1) % flow.steps.length,true));
  for (const button of views) button.addEventListener("click", () => showView(button.dataset.view));
  // A jump to a section of this page should preserve the current transaction.
  pick();
})();
