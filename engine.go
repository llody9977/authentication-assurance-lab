// Package main illustrates possible Authentication Assurance Levels under
// NIST SP 800-63B-4. It evaluates examples, not credentials or deployments.
// https://pages.nist.gov/800-63-4/sp800-63b.html
package main

import (
	"encoding/json"
	"slices"
)

type Method struct {
	ID      string   `json:"id"`
	Name    string   `json:"name"`
	Factors []string `json:"factors"`
	Role    string   `json:"role"`
	Note    string   `json:"note"`
}

type MethodGuide struct {
	Method
	Levels [3]string `json:"levels"`
}

type Result struct {
	Level             int           `json:"level"`
	Factors           []string      `json:"factors"`
	Title             string        `json:"title"`
	Explanation       string        `json:"explanation"`
	Next              string        `json:"next"`
	Warnings          []string      `json:"warnings"`
	PhishingResistant bool          `json:"phishingResistant"`
	ReplayResistant   bool          `json:"replayResistant"`
	References        []string      `json:"references"`
	Methods           []MethodGuide `json:"methods"`
}

const (
	know = "Know"
	have = "Have"
	are  = "Are"

	single     = "Alone or paired"
	multi      = "Two factors in one"
	restricted = "Restricted"
	excluded   = "No AAL credit"
	risk       = "Risk signal"
)

// Method.Factors identifies the kind of evidence. A short account PIN is
// still knowledge, but it cannot satisfy the remote password requirements.
// Keep credit and protections separate from the user-facing labels.
type protection uint8

const (
	ineligible protection = iota
	reusable
	oneTime
	siteBound
)

type rule struct {
	method     Method
	protection protection
	sections   []string
}

var catalogue = []rule{
	{Method{"password", "Account password", []string{know}, single,
		"The service checks Alice’s password. This example assumes at least 15 characters and the other NIST password safeguards."},
		reusable, []string{"3.1.1"}},
	{Method{"account-pin", "Six-digit account PIN", []string{know}, excluded,
		"A memorised PIN sent to the service. Six digits are too short for a remote password."},
		ineligible, []string{"3.1.1.2"}},
	{Method{"otp", "Authenticator app code", []string{have}, single,
		"The registered app generates a one-time password (OTP) without checking a PIN or biometric for each code."},
		oneTime, []string{"3.1.4"}},
	{Method{"token", "Hardware code token", []string{have}, single,
		"A registered token displays a one-time code without a PIN or biometric check."},
		oneTime, []string{"3.1.4"}},
	{Method{"otp-pin", "App code with PIN", []string{know, have}, multi,
		"A registered app checks a local PIN for every code. The service has established that the app enforces this rule."},
		oneTime, []string{"3.1.5", "3.2.10", "4.1"}},
	{Method{"otp-bio", "App code with biometrics", []string{have, are}, multi,
		"The service has established that the app checks a fingerprint or face for every code, separately from phone unlock."},
		oneTime, []string{"3.1.5", "3.2.3", "4.1"}},
	{Method{"sms", "SMS or voice code", []string{have}, restricted,
		"The service sends a one-time code by text or phone call to a registered number. Alice enters it in the sign-in session."},
		oneTime, []string{"3.1.3.3", "3.2.9"}},
	{Method{"email", "Email code or link", []string{}, excluded,
		"Email cannot be used for out-of-band authentication. Verifying an email address is a separate purpose."},
		ineligible, []string{"3.1.3.1"}},
	{Method{"push", "App with code transfer", []string{have}, single,
		"Alice enters the full code from the sign-in screen into a registered app. The app returns it over an independent channel."},
		oneTime, []string{"3.1.3"}},
	{Method{"tap", "Tap to approve", []string{}, excluded,
		"This approval-only push does not transfer the sign-in code between channels. Comparing two displayed numbers is also insufficient."},
		ineligible, []string{"3.1.3"}},
	{Method{"lookup", "Single-use sign-in code", []string{have}, single,
		"Use one entry from a pre-issued list for sign-in. Recovery codes have separate rules."},
		oneTime, []string{"3.1.2"}},
	{Method{"passkey", "Passkey without verification", []string{have}, single,
		"A syncable passkey signs for this site. No local user verification is confirmed."},
		siteBound, []string{"3.1.7.2", "B.3"}},
	{Method{"passkey-pin", "Passkey with PIN", []string{know, have}, multi,
		"A local PIN activates a syncable passkey. The service confirms user verification."},
		siteBound, []string{"3.1.7", "3.2.10", "B.3"}},
	{Method{"passkey-bio", "Passkey with biometrics", []string{have, are}, multi,
		"A fingerprint or face activates a syncable passkey. The service checks both the signature and the user verification flag."},
		siteBound, []string{"3.1.7", "3.2.3", "B.3"}},
	{Method{"touch", "Touch-only security key", []string{have}, single,
		"Touch shows presence. This site-bound key proves possession, but its protection against key export and its FIPS validation are unknown."},
		siteBound, []string{"3.1.6", "3.2.8", "3.2.13"}},
	{Method{"key-pin", "Qualifying key with PIN", []string{know, have}, multi,
		"A FIPS 140 validated authenticator checks a local PIN in hardware and signs a fresh challenge for this site using a non-exportable key."},
		siteBound, []string{"3.1.7", "2.3.2", "3.2.10", "3.2.13"}},
	{Method{"key-password", "Qualifying key alone", []string{have}, single,
		"Alice touches a FIPS 140 validated device to sign a fresh challenge for this site. The key is non-exportable. Select a password separately."},
		siteBound, []string{"3.1.6", "2.3.1", "3.2.13"}},
	{Method{"biometric", "Standalone biometric", []string{are}, excluded,
		"This biometric check lacks the required link to an authenticated physical device. Selecting an unrelated device does not create that link."},
		ineligible, []string{"3.2.3"}},
	{Method{"location", "Location or familiar device", []string{}, risk,
		"A risk signal can prompt extra checks. It contributes no authentication factor."},
		ineligible, []string{"2", "5.3"}},
}

// Each cell explains how this method can meet a target level. Unlike assess,
// the table includes lower targets as well (SP 800-63B-4, section 2, Table 1).
// A qualifying biometric comparison is an alternative to a password in the
// standard. The lab's standalone biometric has no binding and cannot do this.
func (item rule) guide() MethodGuide {
	const alone, no = "On its own", "No"
	const pair = "With password or biometric"
	m := item.method
	row := MethodGuide{Method: m, Levels: [3]string{no, no, no}}
	if item.protection == ineligible {
		return row
	}
	row.Levels[0] = alone
	switch m.ID {
	case "password":
		row.Levels[1] = "With a possession factor"
		row.Levels[2] = "With a qualifying key"
	case "key-password":
		row.Levels[1], row.Levels[2] = pair, pair
	case "key-pin":
		row.Levels[1], row.Levels[2] = alone, alone
	default:
		if len(m.Factors) == 2 {
			row.Levels[1] = alone
		} else {
			row.Levels[1] = pair
		}
	}
	return row
}

func (r *Result) cite(sections ...string) {
	for _, section := range sections {
		if !slices.Contains(r.References, section) {
			r.References = append(r.References, section)
		}
	}
}

func emptyResult() Result {
	r := Result{
		Methods:     make([]MethodGuide, 0, len(catalogue)),
		Factors:     []string{},
		Warnings:    []string{},
		References:  []string{"2.1", "2.2", "2.3"},
		Title:       "Choose a sign-in method",
		Explanation: "Select the checks the same person must complete in one sign-in.",
		Next:        "Try a password, then add an authenticator app code.",
	}
	for _, item := range catalogue {
		r.Methods = append(r.Methods, item.guide())
	}
	return r
}

func invalidSelection() Result {
	r := emptyResult()
	r.Title = "Check the selection"
	r.Explanation = "The selection could not be assessed."
	r.Next = "Clear the selection and use methods from the list."
	r.Warnings = append(r.Warnings, "Unrecognised input. No assurance level was assigned.")
	return r
}

// assess treats selected methods as required together, never as fallback
// routes. Only permitted evidence contributes to the result. The possible
// level assumes the controls in sections 2-5 are implemented by the service.
func assess(ids []string) Result {
	r := emptyResult()
	if len(ids) == 0 {
		return r
	}
	selected := make(map[string]bool)
	for _, id := range ids {
		selected[id] = true
	}

	r.References = []string{}
	seen := make(map[string]bool)
	matched, eligible := 0, 0
	for _, item := range catalogue {
		m := item.method
		if !selected[m.ID] {
			continue
		}
		matched++
		r.cite(item.sections...)
		if item.protection == ineligible {
			r.Warnings = append(r.Warnings, m.Note)
			continue
		}
		eligible++
		for _, factor := range m.Factors {
			seen[factor] = true
		}
		// At least one required method must block replay at AAL2.
		// A required site-bound signature protects this sign-in. Other
		// credentials such as a typed password can still be phished.
		r.ReplayResistant = r.ReplayResistant || item.protection == siteBound || item.protection == oneTime
		r.PhishingResistant = r.PhishingResistant || item.protection == siteBound
	}
	if matched != len(selected) {
		return invalidSelection()
	}
	for _, factor := range []string{know, have, are} {
		if seen[factor] {
			r.Factors = append(r.Factors, factor)
		}
	}

	syncable := selected["passkey"] || selected["passkey-pin"] || selected["passkey-bio"]
	// A PIN on a different authenticator cannot activate the qualifying key.
	qualified := selected["key-pin"] || (selected["key-password"] && selected["password"])
	switch {
	case eligible == 0:
		r.Title = "No eligible method"
		r.Explanation = "These checks cannot establish an assurance level on their own."
		r.Next = "Use a permitted method, such as a registered authenticator app code."
		r.cite("2.1.1")
	case qualified && !syncable && !selected["touch"]:
		r.Level = 3
		r.Title = "Very high confidence"
		r.Explanation = "A phishing-resistant hardware key proves possession. Its private key cannot be exported."
		if selected["key-pin"] {
			r.Explanation += " The key checks your PIN locally."
		} else {
			r.Explanation += " The service checks your account password separately."
		}
		r.Next = "Verify key isolation, deliberate action and FIPS 140 Level 1 or higher for every applicable authenticator and the verifier’s cryptography. Additional checks must also meet the applicable controls."
		r.cite("2.3.1", "2.3.2", "3.2.5", "3.2.7", "3.2.8")
	case seen[have] && (seen[know] || seen[are]) && r.ReplayResistant:
		r.Level = 2
		r.Title = "High confidence"
		switch {
		case qualified && selected["touch"] && !syncable:
			r.Explanation = "The qualifying key has a second factor. This sign-in also requires a touch-only key whose AAL3 properties are unconfirmed."
		case qualified && syncable:
			r.Explanation = "The hardware key and its second factor could support AAL3, but this sign-in also requires a syncable passkey."
		case selected["passkey-pin"] || selected["passkey-bio"]:
			r.Explanation = "The passkey proves possession of a private key. The signed response confirms a local user check for this sign-in."
		case selected["otp-pin"] || selected["otp-bio"]:
			r.Explanation = "The registered app proves possession and checks a second factor for each code. The service must know that the app enforces this rule."
		default:
			r.Explanation = "The password proves knowledge. A separate registered authenticator proves possession and protects against reuse of a captured response."
		}
		r.Next = "For AAL3, use a qualifying phishing-resistant hardware key with a local PIN or a separate password."
		if qualified && selected["touch"] {
			r.Next = "Confirm that all required cryptographic keys meet AAL3. Exclude syncable keys and verify hardware protection and FIPS validation."
		} else if qualified && syncable {
			r.Next = "For AAL3, keep the qualifying key and its second factor, remove the syncable step and verify the remaining controls."
		} else if syncable {
			r.Next = "For AAL3, replace the syncable passkey with a qualifying hardware key that checks a PIN or is paired with a password."
		}
		if !r.PhishingResistant {
			r.Warnings = append(r.Warnings, "AAL2 requires the service to offer a phishing-resistant option as well. This sign-in can still be phished.")
		}
		r.cite("2.2.1", "2.2.2", "3.2.7")
		if selected["touch"] {
			r.cite("2.3.2")
		}
	default:
		r.Level = 1
		r.Title = "Basic confidence"
		switch {
		case selected["password"] && selected["account-pin"]:
			r.Explanation = "A password and a memorised account PIN both test knowledge. Only the qualifying password earns credit here."
		case seen[know]:
			r.Explanation = "The account password proves something you know. A password alone provides one factor."
		case eligible > 1:
			r.Explanation = "Every eligible check here tests possession. Repeating the same kind of proof still gives one factor."
		default:
			r.Explanation = "This method proves control of something you have. Possession alone provides one factor."
		}
		r.Next = "Add an account password to combine possession with knowledge."
		if seen[know] {
			r.Next = "Add a registered app code or a security key to prove possession as well."
		}
		r.cite("2.1.1", "2.1.2")
	}

	if r.PhishingResistant && (selected["password"] || selected["otp"] || selected["token"] || selected["otp-pin"] || selected["otp-bio"] || selected["lookup"] || selected["sms"] || selected["push"]) {
		r.Warnings = append(r.Warnings, "The site-bound key protects this sign-in. A fake site can still collect a password or code entered separately.")
	}
	if selected["sms"] {
		r.Warnings = append(r.Warnings, "Phone delivery is restricted. Assess and accept its risks, notify users, offer an unrestricted alternative at the required level and plan migration.")
	}
	if selected["passkey"] {
		r.Warnings = append(r.Warnings, "Without confirmed user verification, the passkey counts only as possession. Reject it if the service requires verification.")
	}
	if syncable {
		r.Warnings = append(r.Warnings, "A syncable passkey is ineligible at AAL3, even if it has never been copied.")
		r.cite("2.3.2")
	}
	if r.PhishingResistant {
		r.cite("3.2.5.2")
	}
	return r
}

// Bound input size before decoding. Unknown IDs invalidate the entire request.
// Returning the catalogue on errors lets the caller recover without reloading.
func assessJSON(input string) string {
	var ids []string
	var result Result
	if len(input) > 4096 || json.Unmarshal([]byte(input), &ids) != nil || ids == nil {
		result = invalidSelection()
	} else {
		result = assess(ids)
	}
	out, err := json.Marshal(result)
	if err != nil {
		// All result fields are primitives or slices of primitives and structs.
		panic(err)
	}
	return string(out)
}
