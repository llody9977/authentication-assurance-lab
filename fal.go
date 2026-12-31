package main

// One transaction with a general-purpose IdP, SP 800-63C-4 sections 2–4.
// The portal checks the declared profile. In particular a failed FAL3
// authenticator check must not produce an FAL2 session (sections 2.5, 3.17).
// https://pages.nist.gov/800-63-4/sp800-63c.html
func falPresets() []Preset {
	preset := func(label, profile, request, assertion string) Preset {
		return Preset{label, Selection{
			"profile": profile, "trust": "manual", "request": request,
			"audience": "single", "identifier": "opaque", "assertion": assertion, "proof": "verified",
		}}
	}
	return []Preset{
		preset("Portal sign-in", "bearer2", "portal", "valid"),
		preset("Provider starts", "bearer1", "provider", "valid"),
		preset("Bound security key", "bound", "portal", "valid"),
		preset("Holder of key", "holder", "portal", "valid"),
		preset("Reused assertion", "bearer2", "portal", "replayed"),
	}
}

func falFields() []Field {
	return []Field{
		{"profile", "Trust and setup", "What does the provider declare?", []Option{
			{"bearer1", "FAL1 · Bearer assertion", "The portal checks the signed assertion and prevents reuse. Alice needs no separate key at the portal."},
			{"bearer2", "FAL2 · Bearer assertion", "The assertion must name only this portal. The portal matches it to a request it started and prevents substitution."},
			{"bound", "FAL3 · Bound authenticator", "The assertion tells the portal to verify a phishing-resistant authenticator already linked to the user’s portal account."},
			{"holder", "FAL3 · Holder of key (smart card)", "The assertion identifies Alice’s smart card certificate. The portal verifies that she controls the corresponding private key."},
			{"unmarked", "FAL3 · Missing key instruction", "The provider claims FAL3 but the assertion neither identifies a key nor requires a bound authenticator. A local key prompt cannot fill this gap."},
			{"direct", "Direct sign-in · No federation", "The portal checks your authenticator itself. No other service supplies a sign-in result."},
		}, false},
		{"trust", "Trust and setup", "Trust agreement and party identifiers", []Option{
			{"manual", "Prior agreement · Manual service IDs", "Administrators register the parties’ identifiers and associate each with trusted verification keys. Key updates can be automated."},
			{"dynamic", "Prior agreement · Automatic service IDs", "The parties agree on their responsibilities in advance. Software registers the services and their keys through a trusted process."},
			{"subscriber", "User establishes trust", "The provider shows Alice what the portal wants, why and how it will store the data. Alice decides during sign-in whether to release it."},
			{"none", "No trust agreement", "The parties have no agreed terms for identities, allowed assurance levels or sharing data."},
		}, false},
		{"request", "Exchange", "Who starts and tracks the sign-in?", []Option{
			{"portal", "Portal · Request matched", "The portal protects the exchange against substituted replies, ties it to Alice’s browser session and checks a fresh value called a nonce."},
			{"provider", "Provider · No portal request", "For example, a provider sends an unsolicited SAML assertion. The portal still protects against injected responses. Starting from a dashboard alone does not determine who initiated federation."},
			{"nonce", "Portal · Nonce missing or wrong", "The portal requested a nonce. The assertion fails to return the same value, even though its signature may be valid."},
			{"unguarded", "Portal · No injection protections", "The portal accepts unexpected responses without protecting the exchange against substitution."},
		}, false},
		{"audience", "Exchange", "Who is the assertion for?", []Option{
			{"single", "This portal only", "The portal checks that it is the only intended recipient, also known as the audience."},
			{"multiple", "This portal and another service", "Both services are intended recipients. Each must prevent reuse independently. NIST recommends one recipient even at FAL1."},
			{"other", "Another service only", "The provider signed this result for a different recipient. This portal is absent from the audience."},
		}, false},
		{"identifier", "Exchange", "How does the portal identify the account?", []Option{
			{"opaque", "Issuer and opaque user ID", "The portal pairs the provider’s ID with a unique user ID that contains no readable personal details."},
			{"personal", "Issuer and employee number", "The identifier reveals personal information in plaintext. NIST discourages this at FAL1 and prohibits it at FAL2 and FAL3."},
		}, false},
		{"assertion", "Portal verification", "Issuer, signature, time and replay checks", []Option{
			{"valid", "Trusted, current and unused", "The portal validates the expected issuer, signature and time window. It checks and records the assertion ID to prevent reuse."},
			{"issuer", "Unexpected issuer", "A different provider issued this assertion. A valid signature from that provider cannot establish trust here."},
			{"signature", "Invalid signature", "The portal cannot validate the signature with the expected provider’s trusted key."},
			{"expired", "Expired assertion", "The assertion’s acceptance window has closed. Its signature may still verify."},
			{"replayed", "Already used at this portal", "The portal recorded this assertion ID during an earlier sign-in. The assertion is still within its time window."},
			{"untracked", "Replay check omitted", "The portal checks expiry but cannot detect a second use before the assertion expires."},
		}, false},
		{"proof", "Portal verification", "Additional proof at the portal", []Option{
			{"verified", "Key verified for this account", "The portal checks fresh proof from the required phishing-resistant authenticator and matches it to Alice’s account."},
			{"failed", "Key check failed or cancelled", "The portal received no valid proof that the user controls the required key."},
			{"otp", "One-time code only", "A manually entered code can be phished. FAL3 requires a phishing-resistant authenticator at the portal."},
		}, false},
	}
}

var falRows = []GuideRow{
	{"Assertion checks", "Trusted issuer, signature and time window", "Trusted issuer, signature and time window", "Trusted issuer, signature and time window"},
	{"Audience", "Portal included. One recipient preferred", "This portal only", "This portal only"},
	{"Replay protection", "Once per receiving portal", "Once at this portal", "Once at this portal"},
	{"Who starts", "Portal preferred", "Portal required", "Portal required"},
	{"Request nonce", "Required if the portal starts", "Required and matched", "Required and matched"},
	{"Assertion injection", "Protection recommended. Channel safeguards still apply", "Strong protection required", "Strong protection required"},
	{"Trust agreement", "User-driven or prior", "Prior", "Prior, with key verification rules"},
	{"Party identifiers", "Manual or dynamic", "Manual or dynamic", "Manual with trusted key links"},
	{"Personal data in the federated ID", "Avoid plaintext", "Plaintext prohibited", "Plaintext prohibited"},
	{"Proof at the portal", "No extra key required", "No extra key required", "Verify a phishing-resistant key identified by the assertion or already bound to the account as the assertion requires"},
}

var falNotes = []Note{
	{"Why does the portal check a declared level?", "The identity provider tells the portal the intended FAL through the signed assertion, the trust agreement or both. The portal checks the exchange against that level. Extra safeguards do not raise the declared level automatically. See section 2.5."},
	{"Can a failed FAL3 exchange count as FAL2?", "A successful FAL3 exchange can meet a lower minimum. If Alice fails the required FAL3 key check, the portal cannot create a session from that attempt. This lab rejects failed checks. A real portal may have a separate process for handling unmet requirements. See sections 2, 2.5 and 3.15–3.17."},
	{"Does choosing FAL3 also raise IAL or AAL?", "No. Identity proofing determines IAL and the provider’s authentication process determines AAL. FAL covers how the portal receives and verifies that result. The portal can set separate minimums for all three. See section 2.5."},
	{"How does the OpenID Connect code flow protect the exchange?", "The portal starts sign-in. The browser brings back a short-lived, single-use code. The portal authenticates to the provider and exchanges the code for a signed ID token, the assertion. This direct exchange helps stop someone from substituting a different assertion, known as assertion injection. The portal still checks the signature, issuer, audience, time, nonce, replay record and agreed terms. See sections 3.11.1 and 4.9–4.11.1."},
	{"How does Alice register her first bound security key?", "The provider signals a bound key is required. The portal limits registration to a dedicated session of at most five minutes. It verifies Alice’s key, links its public key to her account, immediately obtains a fresh FAL3 assertion and checks the key again. The key must be unique to Alice at this portal. Adding a second key requires an existing bound key. The portal must notify Alice separately when it adds or removes a key. See sections 3.16–3.17 and 9.7."},
	{"Which controls does this model assume?", "The lab assumes a general-purpose identity provider, a returning user and other required controls for account binding, cryptography, protected channels, privacy and operations. At FAL2 and above, identity providers operated by or for US federal agencies must protect assertion signing keys with mechanisms validated at FIPS 140 Level 1 or higher. Even at FAL1, both front and back channels need safeguards against injected responses. See sections 2.3, 3.11.1 and 4.11."},
}

func assessFAL(input string) string {
	return encodeAssessment(evaluateFAL(readSelection(input, falPresets(), falFields())))
}

func evaluateFAL(s Selection) Assessment {
	a := Assessment{Presets: falPresets(), Fields: falFields(), Rows: falRows, Notes: falNotes}
	a.Selected = s
	profile := s["profile"]
	direct := profile == "direct"
	third := profile == "bound" || profile == "holder" || profile == "unmarked"
	first := profile == "bearer1"
	for i, field := range a.Fields {
		a.Fields[i].Hidden = (direct && field.ID != "profile") || (field.ID == "proof" && (!third || profile == "unmarked"))
	}
	if direct {
		a.Level = "N/A"
		a.Summary = "The portal checks Alice’s own authenticator directly. Federation assurance does not apply."
		a.Checks = []Check{
			{"Sign-in", "Direct", "neutral"},
			{"Provider assertion", "None", "neutral"},
			{"Federation", "Not used", "neutral"},
		}
		a.Next = "Explore the sign-in method in the AAL lab, or select a provider assertion here."
		a.Citations = "2.1, 3.8.3"
		return a
	}

	// Each row evaluates a configuration independently, not the execution
	// order of a live protocol. A signed assertion can still fail other checks.
	check := func(label, value, problem string) {
		status := "pass"
		if problem != "" {
			status = "gap"
			a.Gaps = append(a.Gaps, problem)
		}
		a.Checks = append(a.Checks, Check{label, value, status})
	}
	switch s["trust"] {
	case "manual":
		check("Trust", "Manual IDs", "")
	case "dynamic":
		gap := ""
		if third {
			gap = "FAL3 requires manual registration of party identifiers. Trusted key updates can still be automatic."
		}
		check("Trust", "Dynamic IDs", gap)
	case "subscriber":
		gap := ""
		if !first {
			gap = "FAL2 and FAL3 require the parties to agree on terms before the exchange."
		}
		check("Trust", "User-driven", gap)
	case "none":
		check("Trust", "Missing", "Every federation transaction requires a trust agreement.")
	}
	switch s["request"] {
	case "portal":
		check("Request", "Portal + nonce", "")
	case "provider":
		gap := ""
		if !first {
			gap = "At FAL2 and FAL3 the portal must start the exchange and check the returned nonce."
		}
		check("Request", "Provider starts", gap)
	case "nonce":
		check("Request", "Nonce mismatch", "A portal-initiated exchange requires a matching nonce at every level.")
	case "unguarded":
		check("Request", "Unguarded", "Protect the portal against injected responses on both front and back channels.")
	}
	switch s["audience"] {
	case "single":
		check("Audience", "Portal only", "")
	case "multiple":
		gap := ""
		if !first {
			gap = "FAL2 and FAL3 require the assertion to name exactly one recipient."
		}
		check("Audience", "Multiple", gap)
	case "other":
		check("Audience", "Wrong portal", "The assertion must identify this portal as an intended recipient.")
	}
	if s["identifier"] == "personal" {
		gap := ""
		if !first {
			gap = "At FAL2 and FAL3 remove plaintext personal data from the federated identifier."
		}
		check("User ID", "Personal data", gap)
	} else {
		check("User ID", "Opaque", "")
	}
	switch s["assertion"] {
	case "valid":
		check("Assertion", "Fresh, signed", "")
	case "issuer":
		check("Assertion", "Wrong issuer", "Only accept an assertion from the expected provider.")
	case "signature":
		check("Assertion", "Bad signature", "The signature must verify with a trusted key for the expected issuer.")
	case "expired":
		check("Assertion", "Expired", "Request a fresh assertion. This one is outside its validity window.")
	case "replayed":
		check("Assertion", "Already used", "The same portal cannot accept an assertion twice, even before it expires.")
	case "untracked":
		check("Assertion", "No replay check", "Track each accepted assertion ID for its entire validity window.")
	}
	switch {
	case !third:
		a.Checks = append(a.Checks, Check{"Portal key", "Not required", "neutral"})
	case profile == "unmarked":
		check("Portal key", "No instruction", "A local key prompt alone cannot establish FAL3. The assertion must identify the key or call for a bound authenticator.")
	case s["proof"] == "failed":
		check("Portal key", "Failed", "The portal cannot create an authenticated session when proof of key control fails.")
	case s["proof"] == "otp":
		check("Portal key", "Code only", "A one-time code cannot replace the required phishing-resistant key proof.")
	default:
		check("Portal key", "Verified", "")
	}
	a.Citations = "2.1–2.5, 3.11.1, 4.9–4.11"
	if third {
		a.Citations = "2.3–2.5, 3.15–3.17, 4.9, 9.6–9.7"
	}
	switch {
	case len(a.Gaps) > 0:
		a.Level = "Rejected"
		a.Summary = "A required check failed. This portal stops the exchange without opening a session or granting a lower level."
		a.Next = "Resolve the gaps and start a fresh exchange. A lower level is never granted automatically."
	case first:
		a.Level = "FAL1"
		a.Summary = "The provider declares FAL1. The portal checks the signed assertion, confirms it is an intended recipient and prevents reuse."
		a.Next = "Try Portal sign-in. For FAL2, use a prior agreement, one recipient, an opaque ID and a protected request started by the portal."
	case !third:
		a.Level = "FAL2"
		a.Summary = "The portal started the exchange and matched the signed reply to its request. The assertion names only this portal, which can accept it once."
		a.Next = "Select Bound security key to see how the portal can require direct proof of key control at FAL3."
	case profile == "holder":
		a.Level = "FAL3"
		a.Summary = "The signed assertion identifies the key. The portal independently verifies that the user controls that key and matches it to the account."
		a.Next = "Compare the bound key route. There, the portal looks up the key on the account instead."
	default:
		a.Level = "FAL3"
		a.Summary = "The provider requires a bound authenticator. The portal verifies fresh proof from the key already linked to this account."
		a.Next = "Change the key check to failed. A valid provider assertion alone cannot create this session."
	}
	return a
}
