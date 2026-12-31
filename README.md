# Digital Identity Lab

[![Tests and Pages](https://github.com/llody9977/authentication-assurance-lab/actions/workflows/pages.yml/badge.svg?branch=main)](https://github.com/llody9977/authentication-assurance-lab/actions/workflows/pages.yml?query=branch%3Amain)
[![Security scan](https://github.com/llody9977/authentication-assurance-lab/actions/workflows/security.yml/badge.svg?branch=main)](https://github.com/llody9977/authentication-assurance-lab/actions/workflows/security.yml?query=branch%3Amain)

Why can a valid sign-in still leave Friday’s payout report locked? Change one check at a time to explore identity proofing, authentication, federation and the final permission decision.

Start with the [overview](https://llody9977.github.io/authentication-assurance-lab/overview/) or open [identity proofing](https://llody9977.github.io/authentication-assurance-lab/ial/), [authentication](https://llody9977.github.io/authentication-assurance-lab/), [federation](https://llody9977.github.io/authentication-assurance-lab/fal/) or the [OpenID Connect walkthrough](https://llody9977.github.io/authentication-assurance-lab/walkthrough/). The [cheat sheet for 19 sign-in methods and signals](https://llody9977.github.io/authentication-assurance-lab/#cheat-sheet) keeps its original URL.

## Run locally

Install Go 1.24+ and Node.js 22+ on your PATH. Start the preview from the repository root.

```sh
node tools/preview.cjs
```

Open the printed local address in a modern browser. Use the navigation or the paths below, relative to the project root. Stop the server with Ctrl+C. The preview serves static files. It requires no account, API key or external identity provider.

For a single-file review, run `node tools/offline.cjs ../digital-identity-lab.html` with Go and Node.js on your PATH. Supply a new filename each time. The preview switches sections inside the same document and keeps your selections until you close or reload it. The builder generates compact lookup tables by running the Go rules for every combination of controls. This allows the file to work in viewers that restrict navigation or WebAssembly. The walkthrough still uses Web Crypto for each transaction. If a viewer blocks Web Crypto, open the file directly in a current version of Chrome or Edge. Only the external reading links need an internet connection.

| Page | Path | What to try |
|---|---|---|
| Overview | `overview/` | Compare levels 1–3 on each independent scale. |
| Identity Assurance Level (IAL) | `ial/` | Map your proofing process or change one of Alice’s worked examples. |
| Authentication Assurance Level (AAL) | `./` | Swap an app code for an account PIN while keeping the password. |
| Federation Assurance Level (FAL) | `fal/` | Compare a bearer assertion with a portal-bound authenticator. |
| Walkthrough | `walkthrough/` | Follow the messages, checks and decision for the same report. |

Each assurance page has its own comparison table at `ial/#cheat-sheet`, `#cheat-sheet` or `fal/#cheat-sheet`.

### Assess a sign-in

Open the root page or run `node tools/offline.cjs ../aal-review.html aal` to open a standalone preview on AAL. In **Assessment**, start with **Password + app code** or choose **My own sign-in**. Select only the checks that Alice must complete in the same sign-in. The result shows which factors count and whether the sign-in resists replay and phishing.

Use **Matrix** to compare each method on its own, with a password or with a hardware code token. Select a result to load that combination. In the **Cheat sheet** at `#cheat-sheet`, switch between **By method** and **By level**. Browsing the views preserves the selection until you try a different example or change a check.

### Assess an identity proofing process

Open `ial/` or build an offline review with `node tools/offline.cjs ../digital-identity-lab.html ial`. Choose **My own process** to start with unanswered requirements. The default is a worked remote passport example. The three groups cover evidence and session, identity checks, and safeguards and enrolment. The references on the **Matrix** and **Cheat sheet** screens are separate from your selections. Loading an example replaces your choices.

The result shows the highest level the modelled checks can support. An incomplete process cannot earn a level. A hold or a failed prerequisite takes priority. Each check has an independent limit, so two checks can both prevent a higher level. Select a reason to change the relevant setting, or use **Review all checks** to see every selection.

1. Start with **One photo ID**. Set the notice to email only. Both the evidence and notification block IAL2. Add a driving licence, then change the notice to postal delivery or a validated phone.
2. Start with **Remote passport check**. In **Identity checks**, read how Alice’s phone reads the chip while a live agent observes by video. Add a government ID and compare linking only the strongest document with linking both.
3. For IAL3, switch to an attended on-site session, keep a biometric sample and link the first sign-in method under supervision on-site. Keep the other checks in place.
4. In **Safeguards and enrolment**, flag the process for review or omit the fraud programme. Select **Required checks clear** to resume. Try changing the notice. NIST recommends post for IAL2 and IAL3. The sample notice explains how to dispute proofing. A confirmation code is separate.
5. Choose **Mobile driving licence** to examine signed ID sharing. Unlocking a wallet and presenting a qualifying digitally signed credential can meet the digital evidence verification step at IAL2. Changing the notification channel does not add a phone confirmation code. For IAL3 the mobile licence route also needs a protected portrait comparison and the on-site safeguards.

The IAL matrix starts with four sets of evidence. **Show all 15 combinations** reveals every non-empty subset of the four physical IDs. Each of the 60 cells loads a fresh example with successful checks. The matrix stays fixed while you change the controls. The cheat sheet lists the selected baseline safeguards and level-specific requirements.

The order is a teaching choice. A real provider may check for fraud throughout proofing. Pending review is a simulated operational hold. No real applicant information, camera, document readers or government systems are used. Evidence grades are conditional examples. The simulation assumes requirements outside its scope are met. See NIST SP 800-63A-4 [section 2](https://pages.nist.gov/800-63-4/sp800-63a/proofing/), [sections 3.2 and 3.10](https://pages.nist.gov/800-63-4/sp800-63a.html), [section 4](https://pages.nist.gov/800-63-4/sp800-63a/ial/) and [Appendix A](https://pages.nist.gov/800-63-4/sp800-63a/evidence/).

### Assess a federation exchange

Open `fal/` or run `node tools/offline.cjs ../fal-review.html fal` to begin on the FAL page. A general-purpose identity provider signs a statement called an assertion. The portal checks whether the exchange meets the declared FAL. Choose **My own exchange** for a blank form, or start with one of seven examples. **Reset** restores the starting example or the matrix combination you loaded.

- **Assessment** groups the decisions into sign-in type and trust, request and recipient, and portal checks. Select a failure to review the field that caused it. Changing the FAL3 key type requires fresh proof. Direct sign-in has no federation level.
- **Matrix** compares one change at a time against four valid starting exchanges. The two FAL3 columns compare a key registered with the portal and a smart card identified by the provider. The four dashes mark cases where the extra key check does not apply.
- **Cheat sheet** links each of ten requirements to a control. The examples show how to change the outcome. The questions explain how the portal learns the declared level and why a failed FAL3 key check stops the transaction.

This lab assumes a returning user and treats unmet requirements as a rejection. An accepted FAL3 exchange can meet a lower minimum. A failed key check cannot open a session. See NIST SP 800-63C-4 [section 2](https://pages.nist.gov/800-63-4/sp800-63c/fal/), [sections 3.15–3.17](https://pages.nist.gov/800-63-4/sp800-63c/Federation/) and [sections 4.9–4.11](https://pages.nist.gov/800-63-4/sp800-63c/GenIdP/).

## Read the results

- **IAL** covers enrolment. Checking an ID’s authenticity and checking that it belongs to the applicant are separate steps. Evidence strength depends on issuance and security properties. A document name alone cannot establish an IAL.
- **AAL** covers one sign-in. Select only checks required together. A password and account PIN both test knowledge. A password and app code can support AAL2. A passkey can also demonstrate two factors when the service confirms local user verification. A touch alone shows presence. AAL3 requires additional controls, including phishing resistance, a non-exportable hardware-protected key and applicable FIPS validation. A syncable passkey cannot qualify.
- **FAL** covers the exchange between an identity provider (IdP) and a relying party (RP), here the portal. The portal checks the declared level against the selected controls. An invalid assertion or failed required key check stops the transaction. Direct sign-in has no FAL.

The hosted site runs the Go models in the browser through WebAssembly. The models illustrate selected NIST requirements and assume other applicable controls. They cannot certify a service, inspect a real device or verify a person’s identity.

## Test the federation walkthrough

Start at `walkthrough/?case=success`. The example portal requires IAL2, AAL2 and FAL2 plus permission to read payouts. Change the scenario and inspect the first failed check.

| Scenario under `walkthrough/` | Expected result |
|---|---|
| `?case=audience` | The signature verifies. The token names payroll, so the portal rejects it. |
| `?case=no-ial` | Neither the assertion nor the agreement supplies an IAL. The portal cannot assume IAL1. |
| `?case=replay` | The portal recognises a previously accepted assertion ID before expiry. |
| `?case=bound` | The portal checks the provider’s signal and verifies a fresh challenge response. The example reaches FAL3 while IAL and AAL stay at 2. |
| `?case=key-fail` | The wrong key signs the challenge. No portal session starts. |
| `?case=permission` | The portal creates a session but denies access to the report. |

[The exchange model](web/exchange.js) uses Web Crypto to generate temporary keys, sign and verify synthetic messages, and compute an S256 challenge for Proof Key for Code Exchange (PKCE). It checks callback state, the signed nonce and replay records separately. Use localhost or HTTPS. Each run starts fresh.

The provider, account, enrolment, sign-in and network exchange are simulated. The `demo_*` claims belong to this lab’s trust agreement. They have no universal OpenID Connect meaning. Method names in `amr` alone cannot determine an assurance level. The bound-key example verifies a challenge signature in software and assumes prior registration. It does not invoke WebAuthn or attest hardware.

## Automated checks

To rebuild the browser assets and run the checks manually in a POSIX shell, use one Go installation for both the binary and its runtime.

```sh
go test ./...
go test -tags offline ./...
go vet ./...
GOOS=js GOARCH=wasm go vet ./...
GOOS=js GOARCH=wasm go build -trimpath -ldflags="-s -w" -o web/lab.wasm .
cp "$(go env GOROOT)/lib/wasm/wasm_exec.js" web/
cp "$(go env GOROOT)/LICENSE" web/go-LICENSE.txt
node tests/site.cjs web
node tests/exchange.cjs web
node tests/proofing.cjs web
node tests/guided-ui.cjs web
node tools/offline.cjs ../digital-identity-lab.html
node tests/offline.cjs ../digital-identity-lab.html
```

### How the assessments are tested

- [FAL combinations](tests/fal-combinations.cjs) compare all 10,368 input combinations, including hidden choices, against an independent set of rules and compare the full offline and WebAssembly responses. [FAL interactions](tests/fal-ui.cjs) use a simulated DOM in both builds to exercise all 5,185 complete and 17,917 incomplete visible form states, 64 matrix actions, the seven worked examples and reference links.
- [AAL combinations](tests/aal-combinations.cjs) check the level, credited factors, replay resistance and phishing resistance for all 524,288 subsets of the 19 methods and signals in the offline tables. [AAL interactions](tests/aal-ui.cjs) exercise the filters, views, example links and 55 selectable matrix results using a simulated DOM in both builds.
- [IAL combinations](tests/ial-combinations.cjs) check all 103,680 combinations of nine control fields against an independent rule table. The offline test also compares each full result with the compiled Go WebAssembly result. Hidden fields are varied to catch selections leaking from earlier scenarios.
- [Funnel scenarios](tests/proofing.cjs) check the document sets, phone and kiosk sessions, wallet, simulated failures and dependent controls. The offline suite enumerates 185,868 cases, including all available combinations of validation and ownership outcomes. The 4,446 targeted regression checks include the original 324 examples. The UI suite also tests all 1,024 subsets of ten answers for one attended on-site example.
- [UI interactions](tests/guided-ui.cjs) exercise all 60 matrix buttons, the example buttons, each stage, the cheat sheet and recovery from interrupted cases using a simulated DOM.

These overlapping counts measure test coverage. They do not estimate likelihoods or certify a provider’s conformity.

## Security checks

The [security workflow](.github/workflows/security.yml) runs on pull requests and pushes to `main`, and daily at 02:37 UTC+8 (18:37 UTC). CodeQL scans Go, JavaScript and GitHub Actions. The Go vulnerability check looks for known vulnerabilities reachable in the browser build using the current stable Go toolchain. It does not inspect an older binary already deployed to Pages.

Pull requests also get a dependency review that fails on newly introduced vulnerabilities of moderate severity or higher. Dependabot checks for routine version updates weekly.

On `main`, the **Security scan** badge also reflects the last check for open code scanning and Dependabot alerts. GitHub checks secrets separately. Maintainers can [review alerts](https://github.com/llody9977/authentication-assurance-lab/security) and [run the scan again](https://github.com/llody9977/authentication-assurance-lab/actions/workflows/security.yml). After a Go security update, rebuild and redeploy using [Tests and Pages](https://github.com/llody9977/authentication-assurance-lab/actions/workflows/pages.yml) on `main`.

## Standards and scope

- [NIST SP 800-63-4](https://pages.nist.gov/800-63-4/sp800-63.html), sections 2.3.1 and 3.3.2–3.3.3, covers factors and assurance selection.
- [NIST SP 800-63A-4](https://pages.nist.gov/800-63-4/sp800-63a.html), sections 2.4–2.5 and 4.1–4.3, covers evidence, verification pathways and enrolment.
- [NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b.html) sections 2.1–2.4 define the levels. Sections 3.1.1–3.1.7 cover authenticators. See sections 3.2.3, 3.2.5, 3.2.7–3.2.10, 3.2.12–3.2.13, 4.1 and Appendix B for additional controls, binding and syncable keys.
- [NIST SP 800-63C-4](https://pages.nist.gov/800-63-4/sp800-63c.html), sections 2.1–2.5, 3.11.1, 3.15–3.17, 4.9–4.11 and 9.7, covers assertion checks and bound authenticators.
- [OpenID Connect Core 1.0](https://openid.net/specs/openid-connect-core-1_0.html#IDTokenValidation), sections 3.1 and 9, covers the code flow, ID token validation and client authentication. [RFC 10070, section 4](https://www.rfc-editor.org/rfc/rfc10070.html#section-4) updates the client assertion audience requirement. The portal addresses its client assertion to the authorization server’s issuer ID. The provider addresses the ID token to the portal’s client ID. See [RFC 7636, section 4](https://www.rfc-editor.org/rfc/rfc7636.html#section-4) for PKCE and [RFC 7515, sections 5.1–5.2](https://www.rfc-editor.org/rfc/rfc7515.html#section-5) for signing and verification.
- [WebAuthn Level 3](https://www.w3.org/TR/webauthn-3/) sections 6.2.3, 7.2 and 14.3 cover local verification, relying party checks and biometrics.
- [RFC 4226 section 5.3](https://www.rfc-editor.org/rfc/rfc4226.html#section-5.3) and [RFC 6238 section 4.2](https://www.rfc-editor.org/rfc/rfc6238.html#section-4.2) describe code calculation. These Informational RFCs do not assign assurance levels.
- [FIPS 140-3](https://csrc.nist.gov/pubs/fips/140-3/final) describes cryptographic module security. A module certificate alone cannot establish an AAL.

[Report a vulnerability](SECURITY.md) or [suggest a correction](https://github.com/llody9977/authentication-assurance-lab/issues).
