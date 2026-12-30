# Authentication Assurance Lab

[![Tests and Pages](https://github.com/llody9977/authentication-assurance-lab/actions/workflows/pages.yml/badge.svg?branch=main)](https://github.com/llody9977/authentication-assurance-lab/actions/workflows/pages.yml?query=branch%3Amain)
[![Security scan](https://github.com/llody9977/authentication-assurance-lab/actions/workflows/security.yml/badge.svg?branch=main)](https://github.com/llody9977/authentication-assurance-lab/actions/workflows/security.yml?query=branch%3Amain)

**[Open the interactive lab](https://llody9977.github.io/authentication-assurance-lab/)**

[Compare all 19 methods and signals in the AAL cheat sheet](https://llody9977.github.io/authentication-assurance-lab/#cheat-sheet). The table shows how each method can meet each target level, either on its own or with another factor. The interactive result shows the highest possible level for the checks you select.

A password and an app code can prove two different factors. A password and an account PIN both test knowledge. Select the checks required for one sign-in to see what changes, why it changes and which NIST Authentication Assurance Level (AAL) the combination could support.

The lab evaluates fictional sign-ins locally in your browser. It has no credential fields, accounts, analytics or application server. Selections stay in memory and reset on reload. GitHub Pages serves the files.

## Try these comparisons

Start with the password and app code example. Remove the password and add a hardware code token. Both remaining codes demonstrate possession. Then try a passkey with a fingerprint check. One authenticator can demonstrate two factors.

| Checks required together | Qualifying evidence | Possible level |
|---|---|---|
| Password alone | Knowledge | AAL1 |
| Password and six-digit account PIN | Knowledge once. The short PIN adds no credit. | AAL1 via the password |
| App code and hardware code token, neither requiring activation | Possession twice | AAL1 |
| Password and app code | Knowledge and possession | AAL2 |
| Password and SMS code | Knowledge and possession, subject to telephone-network restrictions | AAL2 where permitted |
| Email code alone | Excluded from out-of-band sign-in | None |
| PIN-activated code app with a verified per-use policy | Knowledge and possession | AAL2 |
| Syncable passkey with confirmed local biometric verification | Possession and a biometric | AAL2 |
| Qualifying security key with a local PIN | Possession and knowledge | AAL3 |

## How to read the result

The result describes a possible authentication flow. It cannot establish compliance, prove identity at enrolment or authorize a transaction. The model assumes every selected check is required for the same sign-in. Evaluate alternative routes separately. A method’s position in a sequence does not determine its factor.

- **AAL1** permits a single eligible factor. Passwords must meet the applicable verifier rules. A six-digit PIN sent to a service is too short. A local PIN can instead activate a registered authenticator.
- **AAL2** requires two distinct factors, including possession, and at least one replay-resistant authenticator. The service must offer a phishing-resistant option. A fresh manually entered code can still be phished. US federal agencies must require phishing resistance for staff, contractors and partners accessing federal information systems.
- **AAL3** requires phishing-resistant public-key authentication, replay resistance, deliberate user action and a non-exportable private key in isolated hardware. FIPS 140 validation at Level 1 or higher applies to the authenticator overall and to verifier cryptography. The lab assumes those properties only for the qualifying key examples. A syncable credential cannot be used at AAL3, even if it has never been copied.

The model does not inspect a device or test a real deployment. It assumes appropriate binding, protected channels, approved cryptography where required, verifier controls, rate limits and session management. A selected SMS or voice code assumes the provider satisfies the risk assessment, notice, alternative and migration rules. Supplemental checks without eligible evidence receive a warning and no extra credit. An ineligible method does not become approved by being paired with an eligible one.

For a passkey, the service must verify the signed response and inspect user verification. A touch alone shows presence. The user verification flag by itself does not tell the service which local method was used. For a code app, a general phone unlock is insufficient. The provider needs a reliable basis for trusting that each use requires a separate activation factor.

## Build locally

The rules and method catalogue are written in Go. The browser runs the same Go engine through WebAssembly. HTML, CSS and JavaScript provide the interface. There are no external Go modules or JavaScript package dependencies.

Use Go 1.24 or newer, Node.js 22 or newer for the smoke tests, and an HTTP server. From the repository root in a POSIX shell run

```sh
go test ./...
go vet ./...
GOOS=js GOARCH=wasm go vet ./...
GOOS=js GOARCH=wasm go build -trimpath -ldflags="-s -w" -o web/lab.wasm .
cp "$(go env GOROOT)/lib/wasm/wasm_exec.js" web/
cp "$(go env GOROOT)/LICENSE" web/go-LICENSE.txt
node tests/site.cjs web
python3 -m http.server 8080 --bind 127.0.0.1 --directory web
```

Open [the local lab](http://127.0.0.1:8080/). Always take the runtime and binary from the same Go installation. The Pages workflow rebuilds the binary, checks both build targets and tests the generated site before deploying from main.

## Security checks

The [security workflow](.github/workflows/security.yml) runs on pull requests and pushes to `main`, and daily at 02:37 Singapore time (18:37 UTC). CodeQL scans Go, JavaScript and GitHub Actions. The Go vulnerability check looks for known vulnerabilities reachable in the browser build using the current stable Go toolchain. It does not inspect an older binary already deployed to Pages.

Pull requests also get a dependency review that fails on newly introduced vulnerabilities of moderate severity or higher. Dependabot checks for routine version updates weekly.

On `main`, the **Security scan** badge also reflects the last check for open code scanning and Dependabot alerts. GitHub checks secrets separately. Maintainers can [review alerts](https://github.com/llody9977/authentication-assurance-lab/security) and [run the scan again](https://github.com/llody9977/authentication-assurance-lab/actions/workflows/security.yml). After a Go security update, rebuild and redeploy using [Tests and Pages](https://github.com/llody9977/authentication-assurance-lab/actions/workflows/pages.yml) on `main`.

## Standards and scope

- [NIST SP 800-63-4, section 2.3.1](https://pages.nist.gov/800-63-4/sp800-63.html) defines the three factors and explains repeated evidence.
- [NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b.html) sections 2.1–2.4 define the levels. Sections 3.1.1–3.1.7 cover authenticators. See sections 3.2.3, 3.2.5, 3.2.7–3.2.10, 3.2.12, 4.1 and Appendix B for additional controls, binding and syncable keys.
- [WebAuthn Level 3](https://www.w3.org/TR/webauthn-3/) sections 6.2.3, 7.2 and 14.3 cover local verification, relying party checks and biometrics.
- [RFC 4226 section 5.3](https://www.rfc-editor.org/rfc/rfc4226.html#section-5.3) and [RFC 6238 section 4.2](https://www.rfc-editor.org/rfc/rfc6238.html#section-4.2) describe code calculation. These Informational RFCs do not assign assurance levels.
- [FIPS 140-3](https://csrc.nist.gov/pubs/fips/140-3/final) describes cryptographic module security. A module certificate alone cannot establish an AAL.

[Report a vulnerability](SECURITY.md) or [suggest a correction](https://github.com/llody9977/authentication-assurance-lab/issues).
