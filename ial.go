package main

// These are example enrolment paths under SP 800-63A-4, sections 2 to 4.
// https://pages.nist.gov/800-63-4/sp800-63a.html
// A document name alone does not establish an evidence strength. Each example
// stipulates the relevant issuance and security properties in section 2.4.1.
var ialPresets = []Preset{
	{"Remote face match", Selection{
		"evidence": "pair", "mode": "remote", "validation": "full", "attributes": "verified",
		"method": "auto", "coverage": "all", "fraud": "clear", "notice": "postal", "enrolment": "standard",
	}},
	{"One photo ID", Selection{
		"evidence": "strong", "mode": "video", "validation": "full", "attributes": "verified",
		"method": "agent", "coverage": "all", "fraud": "clear", "notice": "postal", "enrolment": "standard",
	}},
	{"Mobile driving licence", Selection{
		"evidence": "wallet", "mode": "remote", "validation": "full", "attributes": "verified",
		"method": "wallet", "coverage": "all", "fraud": "clear", "notice": "postal", "enrolment": "standard",
	}},
	{"IAL3 · On-site proofing", Selection{
		"evidence": "passport", "mode": "onsite", "validation": "full", "attributes": "verified",
		"method": "agent", "coverage": "all", "fraud": "clear", "notice": "postal", "enrolment": "bound",
	}},
	{"No proofing", Selection{
		"evidence": "none", "mode": "remote", "validation": "full", "attributes": "verified",
		"method": "auto", "coverage": "all", "fraud": "clear", "notice": "postal", "enrolment": "standard",
	}},
}

var ialFields = []Field{
	{"fraud", "Fraud safeguards", "Fraud checks", []Option{
		{"clear", "Required checks clear", "The provider checks death records and looks for fraud. It monitors remote channels for risk, trains attending agents and investigates reported misuse."},
		{"review", "Flag for review", "An unusual pattern needs investigation. The lab pauses the case until a reviewer resolves the concern."},
		{"missing", "No fraud programme", "The provider lacks a fraud management programme to identify, detect, investigate, report and resolve suspected fraud."},
	}, false},
	{"evidence", "Identity evidence", "Evidence presented", []Option{
		{"none", "Self-declared details only", "The applicant opens an account without presenting identity evidence."},
		{"fair", "One FAIR photo ID", "A qualifying student card with a portrait and security features can support IAL1."},
		{"strong", "One STRONG photo ID", "For example, a driving licence from a supervised issuer with a documented proofing process."},
		{"pair", "One FAIR and one STRONG", "The school and licensing authority meet the relevant issuance and security criteria. The student ID is FAIR and the licence is STRONG here."},
		{"two", "Two STRONG photo IDs", "Two distinct qualifying government photo IDs have separate issuing records."},
		{"passport", "One SUPERIOR biometric passport", "A phone or document reader reads the chip. The service verifies the issuer’s signature, the certificate chain and the signed data, including the portrait. Video alone cannot read the chip."},
		{"passport-plus", "Biometric passport and other photo IDs", "The provider verifies the passport chip and checks the security features of every additional ID."},
		{"wallet", "One SUPERIOR mobile driving licence", "The licensing authority digitally signs the licence. Alice stores it in an ID wallet app on her phone."},
	}, false},
	{"mode", "Identity evidence", "Proofing session", []Option{
		{"remote", "Remote, unattended", "The applicant uses their own device. Automated checks run without a live agent."},
		{"video", "Remote, attended", "A trained agent meets the applicant over secure video on the applicant’s device."},
		{"kiosk", "On-site, unattended", "The provider controls the location and equipment. A self-service kiosk runs the checks."},
		{"onsite", "On-site, attended", "At a provider-controlled site, a trained agent meets the applicant in person or by video through a secure kiosk."},
	}, false},
	{"validation", "Evidence and attribute validation", "Authenticity checks", []Option{
		{"full", "Validate every item", "Inspect security features on physical IDs. For SUPERIOR evidence, verify the issuer’s signature and trust chain."},
		{"physical", "Check physical features only", "The provider authenticates the physical documents but skips digital signature and trust checks."},
		{"none", "Collect copies only", "Reading a document number or saving an image leaves authenticity unverified."},
	}, false},
	{"attributes", "Evidence and attribute validation", "Core identity details", []Option{
		{"verified", "Check against trusted records", "The provider checks all core details, including a government identifier, with an authoritative or credible source."},
		{"missing", "Omit government identifier", "The provider validates the other details but collects no government identifier."},
		{"unchecked", "Accept details as entered", "The provider records what the applicant types without confirming its accuracy."},
	}, false},
	{"method", "Verification and enrolment", "How is ownership verified?", []Option{
		{"auto", "Automated face comparison", "The system matches a live sample to a trusted portrait, with safeguards against spoofing."},
		{"agent", "Live agent comparison", "A trained agent compares the applicant’s face with the portrait during an attended session."},
		{"wallet", "Activate wallet and present signed ID", "Alice uses a PIN or fingerprint to activate the credential and approves sharing. The service verifies the signed licence data and checks that the wallet controls the linked key. Unlocking the phone alone is insufficient."},
		{"phone", "Return a phone code", "The provider has already validated a phone number linked to the evidence being checked. Alice returns a code sent to that number. A phone code can verify FAIR evidence at IAL2, but cannot cover the required STRONG or SUPERIOR item on its own."},
		{"none", "No ownership check", "A genuine ID can belong to someone else."},
	}, false},
	{"coverage", "Verification and enrolment", "Ownership checks cover", []Option{
		{"all", "All items", "The provider checks that each item belongs to the applicant."},
		{"one", "Only the strongest item", "The provider checks ownership of the strongest item only. If two items are equally strong, it checks one."},
	}, false},
	{"enrolment", "Enrolment and notice", "On-site enrolment", []Option{
		{"standard", "No biometric retained", "The provider offers to link the first authenticator during proofing and keeps no biometric sample."},
		{"later", "Bind remotely later", "The provider retains a biometric and checks it again when linking the first authenticator remotely."},
		{"bound", "Retain sample and bind on-site", "The provider retains a biometric sample collected under supervision. The agent links the first authenticator in the same session."},
	}, false},
	{"notice", "Enrolment and notice", "Proofing notice", []Option{
		{"postal", "Letter to a validated address", "A letter to a validated postal address is allowed at all levels. NIST recommends postal delivery at IAL2 and IAL3."},
		{"phone", "Text to a validated phone", "The lab uses a text message. NIST specifies a validated phone number and leaves the delivery method open."},
		{"email", "Validated email only", "Email alone is permitted at IAL1. At IAL2 or IAL3, send the notice to a validated phone number or postal address."},
		{"none", "No notice", "The provider sends no notice of successful proofing. Every IAL requires this notice."},
	}, false},
}

var ialRows = []GuideRow{
	{"Fraud safeguards", "Run a fraud programme, check death records, screen remote connections for risk and train any attending agents", "Apply the same fraud controls as IAL1 for the chosen session", "Apply the same controls, including a trained agent who can flag suspected fraud"},
	{"Evidence", "One FAIR item with a biometric such as a portrait or with digital validation, or one STRONG or SUPERIOR item", "FAIR + STRONG, two STRONG, or one SUPERIOR", "Same combinations as IAL2"},
	{"Session", "Remote or on-site, with or without a live agent", "All four combinations of location and agent attendance", "On-site with a trained agent, including a controlled kiosk with a live agent"},
	{"Authenticity", "Check every item, for example by inspecting document security features", "Check every item. To count evidence as SUPERIOR, verify its signed contents, issuer and trust chain", "Use the same checks as IAL2"},
	{"Core details", "Validate all core details, including a government identifier, against an authoritative or credible source", "Trusted source or verified issuer-signed attributes on SUPERIOR evidence", "Same validation options as IAL2"},
	{"Ownership", "Verify one item", "Verify all items. In an on-site attended session, verifying the strongest item is sufficient", "Verify the strongest item using a qualifying comparison"},
	{"Verification method", "For example, Alice returns a code sent to a validated number linked to the ID", "For example, compare Alice with the ID photo or verify an eligible mobile licence through her ID wallet", "For example, a trained agent compares Alice with a verified ID portrait on-site"},
	{"Biometrics", "Automated matching optional", "Automated matching optional", "Collect and retain a sample. A qualifying visual comparison is possible"},
	{"First authenticator", "Offer to link a sign-in method. If done later, check that the same person returns", "Follow the same steps as IAL1", "Issue or link it on-site under agent supervision. Match biometrics if the sessions differ"},
	{"Proofing notice", "Send a letter, phone message or email to a validated destination. Email alone is allowed", "A letter to a validated postal address is recommended. A validated phone number is also allowed", "A letter to a validated postal address is recommended. A validated phone number is also allowed"},
}

var ialNotes = []Note{
	{"What does a fraud flag mean?", "A fraud flag can have an innocent explanation. This lab pauses the case for investigation. At every level, providers must check death records, screen remote channels for risk, train attending agents and let them report concerns. The programme also needs privacy risk assessment, monitoring, fraud reporting, insider controls and a way for applicants to dispute errors. SIM swap checks are recommended where relevant. See sections 3.2.1 and 3.2.3."},
	{"Does Alice have to reply to a proofing notice?", "No routine reply is required. After a successful check, the service tells Alice who verified her identity, when it happened, how it protects her data, her responsibilities and how to report misuse. If she did not take part, she should contact the service. A confirmation code is a separate check that she may need to complete during proofing. See sections 3.8 and 3.10."},
	{"Does the delivery channel determine the IAL?", "The whole process determines the level. A validated destination is one the provider has already checked for Alice. Post and phone are allowed at all three levels. NIST recommends post at both IAL2 and IAL3. Only IAL1 allows email alone. A phone notice can be a text, as in this lab. NIST does not prescribe a phone call. See sections 3.10, 4.1.11, 4.2.11 and 4.3.9."},
	{"How is the possible level determined?", "The lab checks the whole process, including which verification methods work together. It shows a lower level only if that level’s own requirements are satisfied. Providers can perform checks in a different order and check for fraud throughout proofing."},
	{"What if Alice uses a mobile licence and receives only an email?", "Activating a qualifying mobile licence and presenting its signed data is an IAL2 verification route. Email alone fails the IAL2 notice rule. This lab cannot infer an IAL1 ownership check from that wallet presentation alone. Try a validated phone or postal notice, or select a separate qualifying ownership method. See sections 3.10, 4.1.6 and 4.2.6.2."},
	{"Why can two photo IDs have different strengths?", "FAIR, STRONG and SUPERIOR describe the evidence. IAL describes the entire proofing process. A college can issue a qualifying FAIR card using formal enrolment checks. A STRONG licence also requires written procedures with recurring oversight, a unique identifier or identifying details, and a biometric. SUPERIOR adds requirements including attended proofing at issuance and digitally signed data. All three must meet the full criteria in section 2.4.1. See Appendix A, Tables 4–6."},
	{"Does unattended mean nobody checks?", "An unattended session has no live proofing agent. Software performs the checks. A trained reviewer can also inspect a capture later under the applicable safeguards. An attended session can still use automation. See sections 2.1.3, 4.1.6 and 4.2.6."},
	{"Does a passport guarantee an IAL?", "No. Evidence strength depends on how an issuer established the identity, the security features and how the provider can check ownership. The examples assume the listed strengths under section 2.4.1. A FAIR item used alone for IAL1 must allow digital validation or include a portrait or other biometric. See section 4.1.2 and Appendix A."},
	{"Why check the evidence and its owner separately?", "Validation checks that an ID is genuine and its details are accurate. Verification links the ID to the applicant. A digital signature on a passport chip can establish authenticity, but the person presenting it may be using someone else’s passport. See sections 2.4 and 2.5."},
	{"Can someone reach IAL2 without a face scan?", "Yes. A trained agent can compare a photo visually. Another permitted route for STRONG evidence uses a mailed code sent to a physical address taken from that evidence and validated against an authoritative source. Alice can also unlock an ID wallet and present a qualifying signed mobile driving licence without sharing a live face sample. See section 4.2.6."},
	{"What does the lab assume?", "The provider resolves a unique identity, follows privacy and consent rules, records and reports proofing pathways where required, and meets applicable controls beyond these selections. For example, evidence must be authentic, accurate and valid under the provider’s policy. Capture devices and comparison tools must meet applicable safeguards and performance requirements. The lab covers selected requirements and omits exceptions. It cannot certify compliance or examine real documents or biometrics."},
}

func assessIAL(input string) string {
	return encodeAssessment(evaluateIAL(readSelection(input, ialPresets, ialFields)))
}

// The order is a teaching aid. Real providers can run fraud checks throughout
// proofing. A ceiling limits the remaining routes, it never awards points.
type proofCeiling int

const (
	holdForReview proofCeiling = -1
	noIAL         proofCeiling = 0
	ial1          proofCeiling = 1
	ial2          proofCeiling = 2
	ial3          proofCeiling = 3
)

func evaluateIAL(s Selection) Assessment {
	a := Assessment{
		Presets: ialPresets, Selected: s, Fields: append([]Field(nil), ialFields...),
		Rows: ialRows, Notes: ialNotes, Gaps: []string{},
		Checks: make([]Check, 0, 8), Stages: make([]ProofStage, 0, 8),
		Summary:   "The on-site session has a live agent, qualifying evidence, a retained biometric sample and supervised first authenticator binding.",
		Next:      "Try a remote session with the same evidence to see where IAL3 drops out.",
		Citations: "3.2.1, 3.10, 4.1–4.3",
	}
	item, mode, method := s["evidence"], s["mode"], s["method"]
	multiple := item == "pair" || item == "two" || item == "passport-plus"
	onsite := mode == "onsite"
	for i, f := range a.Fields {
		a.Fields[i].Hidden = (item == "none" && f.ID != "fraud" && f.ID != "evidence") ||
			(f.ID == "coverage" && (!multiple || method == "none")) ||
			(f.ID == "enrolment" && !onsite)
	}

	// Keep each check's ceiling so independent restrictions remain visible
	// even when an earlier check already ruled out the same level.
	remaining := ial3
	levels := [...]string{"No IAL", "IAL1", "IAL2", "IAL3"}
	stage := func(id, label string, maximum proofCeiling, detail, next string) {
		status, check, level, ceiling := "pass", "pass", "", ""
		switch {
		case remaining <= noIAL:
			status, check, detail = "skip", "neutral", "An earlier check paused or stopped this attempt."
		case maximum == holdForReview:
			remaining = holdForReview
			status, check, level = "pending", "neutral", "Pending review"
			ceiling = level
		default:
			ceiling = levels[maximum]
			if maximum == noIAL {
				status, check = "stop", "gap"
			} else if maximum < remaining {
				status, check = "limit", "neutral"
			}
			remaining = min(remaining, maximum)
			level = levels[remaining]
		}
		if status == "limit" || status == "stop" || status == "pending" {
			a.Summary, a.Next = detail, next
			if status != "pending" {
				a.Gaps = append(a.Gaps, detail)
			}
		}
		if status != "skip" {
			a.Level = level
		}
		a.Stages = append(a.Stages, ProofStage{
			ID: id, Level: level, Ceiling: ceiling, Status: status, Detail: detail,
		})
		value := level
		if status == "skip" {
			value = "Not reached"
		}
		a.Checks = append(a.Checks, Check{label, value, check})
	}

	// SP 800-63A-4, 3.2.1. A risk indicator starts the lab's review
	// process. An indicator alone establishes neither fraud nor an IAL.
	switch s["fraud"] {
	case "missing":
		stage("fraud", "Fraud safeguards", noIAL,
			"All levels require a fraud management programme. This provider has none.",
			"Add a programme to detect, investigate, report and resolve fraud, then repeat proofing.")
	case "review":
		stage("fraud", "Fraud safeguards", holdForReview,
			"A fraud indicator needs investigation. The lab pauses the application without assigning a level.",
			"Resolve the alert first. Select the clear outcome to simulate a completed review with no remaining concern.")
	default:
		stage("fraud", "Fraud safeguards", ial3,
			"The fraud management programme is in place. Required checks, including a death records check, raise no unresolved concerns.", "")
	}

	switch item {
	case "none":
		stage("evidence", "Evidence", noIAL,
			"Self-declared details alone cannot establish an identity assurance level.",
			"Present qualifying identity evidence and check who owns it.")
	case "fair", "strong":
		stage("evidence", "Evidence", ial1,
			"One qualifying FAIR or STRONG photo ID can support IAL1. Higher levels require a qualifying pair or one SUPERIOR item.",
			"Try adding a second qualifying ID or using a qualifying biometric passport.")
	case "two", "pair":
		stage("evidence", "Evidence", ial3,
			"The IDs include a qualifying combination for IAL2 and IAL3, subject to validation.", "")
	case "passport-plus":
		stage("evidence", "Evidence", ial3,
			"The biometric passport can meet the evidence requirement on its own. Every additional ID submitted must also be checked.", "")
	default:
		stage("evidence", "Evidence", ial3,
			"One qualifying SUPERIOR item can meet the evidence requirement for all three levels if its signed data can be validated.", "")
	}

	switch mode {
	case "remote", "video":
		stage("mode", "Session", ial2,
			"The applicant is remote. Even with a live video agent, IAL3 requires the applicant to be at a provider-controlled site.",
			"Choose an on-site attended session to explore the additional IAL3 requirements.")
	case "kiosk":
		stage("mode", "Session", ial2,
			"The applicant is on-site, but a self-service kiosk without a live agent cannot support IAL3.",
			"Add a trained agent in person or by live video through a controlled kiosk.")
	default:
		stage("mode", "Session", ial3,
			"A trained agent attends the on-site session in person or through a provider-controlled kiosk.", "")
	}

	switch {
	case s["validation"] == "none":
		stage("validation", "Authenticity", noIAL,
			"The service has no confirmation that the identity evidence is genuine.",
			"Validate the security features of every item presented.")
	case item == "wallet" && s["validation"] == "physical":
		stage("validation", "Authenticity", noIAL,
			"A mobile ID cannot be validated by physical inspection alone.",
			"Verify the digital signature and the issuer’s chain of trust.")
	case item == "passport" && s["validation"] == "physical":
		stage("validation", "Authenticity", ial1,
			"A separate physical inspection qualifies the booklet as STRONG. One STRONG item alone only supports IAL1.",
			"Verify the chip signature, data integrity and trust chain to use the passport as SUPERIOR evidence.")
	case item == "passport-plus" && s["validation"] == "physical":
		// The physical route needs the grades of the other documents.
		// The editor maps a separately validated booklet and IDs to pair or two.
		stage("validation", "Authenticity", noIAL,
			"Physical inspection alone cannot validate the passport chip. The other IDs need individual evidence grades for this route.",
			"Verify the chip or reassess the separately inspected booklet with the other IDs.")
	case item == "passport-plus":
		stage("validation", "Authenticity", ial3,
			"The provider verifies the passport chip signature, chain of trust and signed data. It checks the security features of every other ID.", "")
	case item == "passport" || item == "wallet":
		stage("validation", "Authenticity", ial3,
			"The service checks the issuer’s signature, the chain of trust and the integrity of the signed identity data.", "")
	default:
		stage("validation", "Authenticity", ial3,
			"The provider verifies the physical security features of each document and checks for tampering.", "")
	}

	switch s["attributes"] {
	case "missing":
		stage("attributes", "Core details", noIAL,
			"Every IAL requires at least one government identifier. None was collected.",
			"Collect a government identifier and verify it with the other core details.")
	case "unchecked":
		stage("attributes", "Core details", noIAL,
			"The provider accepted the applicant’s details without confirming their accuracy.",
			"Check the core details against an authoritative or credible source.")
	default:
		stage("attributes", "Core details", ial3,
			"The provider confirms the core details, including a government identifier, against trusted records.", "")
	}

	switch {
	case method == "none":
		stage("method", "Ownership", noIAL,
			"The provider has not established that the evidence belongs to this applicant.",
			"Use a qualifying ownership check, such as a live face comparison.")
	case method == "wallet" && item != "wallet":
		stage("method", "Ownership", noIAL,
			"Wallet activation cannot verify ownership of the selected evidence.",
			"Choose a compatible credential or compare the applicant with the ID portrait.")
	case method == "agent" && mode != "video" && !onsite:
		stage("method", "Ownership", noIAL,
			"A live agent comparison requires a trained agent to attend the session.",
			"Select an attended session or use an appropriate automated comparison.")
	case method == "phone":
		stage("method", "Ownership", ial1,
			"Returning a code sent to a validated phone number linked to the evidence can support IAL1. A phone code alone cannot verify the STRONG or SUPERIOR evidence required for IAL2.",
			"Try a qualifying face comparison for higher levels.")
	case method == "wallet":
		stage("method", "Ownership", ial2,
			"Alice activates her licence in the wallet and presents its digitally signed data. This can support IAL2. For the mobile licence path to IAL3, also compare Alice with the protected portrait.",
			"Compare the applicant with a trusted portrait in an attended on-site session.")
	case multiple && s["coverage"] == "one" && !onsite:
		stage("method", "Ownership", ial1,
			"Only one ID was linked to the applicant. This type of session requires proof of ownership of every submitted ID at IAL2.",
			"Check ownership of every submitted ID and compare the result.")
	case multiple && s["coverage"] == "one":
		stage("method", "Ownership", ial3,
			"In an attended on-site session, matching the strongest item satisfies the ownership requirement. Every item still needs validation.", "")
	case multiple:
		stage("method", "Ownership", ial3,
			"The provider compares the applicant with the verified portrait on each ID.", "")
	default:
		stage("method", "Ownership", ial3,
			"The provider compares the applicant with the trusted portrait on the evidence.", "")
	}

	switch {
	case !onsite:
		stage("enrolment", "Enrolment", ial2,
			"The provider offers to link an authenticator to the verified account. This session cannot provide supervised on-site binding.", "")
	case s["enrolment"] == "standard":
		stage("enrolment", "Enrolment", ial2,
			"IAL3 requires the provider to collect and retain a biometric sample. No sample is retained here.",
			"Try retaining a biometric sample and linking the first authenticator under supervision on-site.")
	case s["enrolment"] == "later":
		stage("enrolment", "Enrolment", ial2,
			"The provider retains a biometric sample but links the first authenticator remotely. IAL3 requires supervised on-site issuance or binding.",
			"Link the first authenticator during an attended on-site interaction.")
	default:
		stage("enrolment", "Enrolment", ial3,
			"The provider retains a biometric sample and the agent supervises linking the first authenticator on-site.", "")
	}

	switch s["notice"] {
	case "none":
		stage("notice", "Proofing notice", noIAL,
			"All three levels require a proofing notice. The provider sends none.",
			"Send the notice to a validated destination and explain how to dispute the enrolment.")
	case "email":
		// Activation and a signed attribute bundle are a specific §4.2.6.2
		// path. Do not invent a separate §4.1.6 check to support IAL1.
		if item == "wallet" && method == "wallet" {
			stage("notice", "Proofing notice", noIAL,
				"Email alone cannot support IAL2. Wallet activation alone does not establish a separate IAL1 ownership check in this lab.",
				"Send a notice to a validated phone number or postal address, or choose a qualifying IAL1 ownership check.")
			break
		}
		stage("notice", "Proofing notice", ial1,
			"A notice sent only to a validated email address is permitted at IAL1. IAL2 and IAL3 require a validated phone number or postal address.",
			"Send the notice to a validated phone number or postal address.")
	case "phone":
		stage("notice", "Proofing notice", ial3,
			"The service texts Alice at her validated number. Phone delivery is allowed at every level. NIST recommends a letter at IAL2 and IAL3.", "")
	default:
		stage("notice", "Proofing notice", ial3,
			"The service posts a letter to Alice’s validated address. Post is allowed at every level and recommended at IAL2 and IAL3.", "")
	}
	return a
}
