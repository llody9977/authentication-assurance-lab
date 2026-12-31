package main

import (
	"encoding/json"
	"reflect"
	"slices"
	"strings"
	"testing"
)

func TestSingleMethods(t *testing.T) {
	// Separate the nature of a check from the evidence it can contribute.
	// An unbound biometric or six-digit remote PIN cannot establish an AAL.
	tests := []struct {
		id       string
		level    int
		factors  string
		phishing bool
		replay   bool
	}{
		{"password", 1, "Know", false, false},
		{"account-pin", 0, "", false, false},
		{"otp", 1, "Have", false, true},
		{"token", 1, "Have", false, true},
		{"otp-pin", 2, "Know Have", false, true},
		{"otp-bio", 2, "Have Are", false, true},
		{"sms", 1, "Have", false, true},
		{"email", 0, "", false, false},
		{"push", 1, "Have", false, true},
		{"tap", 0, "", false, false},
		{"lookup", 1, "Have", false, true},
		{"passkey", 1, "Have", true, true},
		{"passkey-pin", 2, "Know Have", true, true},
		{"passkey-bio", 2, "Have Are", true, true},
		{"touch", 1, "Have", true, true},
		{"key-pin", 3, "Know Have", true, true},
		{"key-password", 1, "Have", true, true},
		{"biometric", 0, "", false, false},
		{"location", 0, "", false, false},
	}
	if len(tests) != len(catalogue) {
		t.Fatal("every method needs its own case")
	}
	for _, tt := range tests {
		t.Run(tt.id, func(t *testing.T) {
			r := assess([]string{tt.id})
			if r.Level != tt.level || strings.Join(r.Factors, " ") != tt.factors ||
				r.PhishingResistant != tt.phishing || r.ReplayResistant != tt.replay {
				t.Errorf("got AAL%d %v phishing=%v replay=%v", r.Level, r.Factors, r.PhishingResistant, r.ReplayResistant)
			}
			if r.Level == 0 && len(r.Warnings) == 0 {
				t.Error("excluded checks need a reason")
			}
		})
	}
}

func TestCheatSheet(t *testing.T) {
	const solo, no, pair = "On its own", "No", "With password or biometric"
	want := map[string][3]string{
		"password":     {solo, "With a possession factor", "With a qualifying key"},
		"key-pin":      {solo, solo, solo},
		"key-password": {solo, pair, pair},
	}
	for _, id := range []string{"account-pin", "biometric", "email", "location", "tap"} {
		want[id] = [3]string{no, no, no}
	}
	for _, id := range []string{"otp", "token", "sms", "lookup", "push", "passkey", "touch"} {
		want[id] = [3]string{solo, pair, no}
	}
	for _, id := range []string{"otp-pin", "otp-bio", "passkey-pin", "passkey-bio"} {
		want[id] = [3]string{solo, solo, no}
	}
	rows := assess(nil).Methods
	if len(rows) != len(want) {
		t.Fatal("expected one cheat sheet row for each method")
	}
	for _, row := range rows {
		if row.Levels != want[row.ID] {
			t.Errorf("%s: unexpected row %v", row.ID, row.Levels)
		}
		// Any higher-level authenticator can also address a lower target.
		level := assess([]string{row.ID}).Level
		for i, label := range row.Levels {
			if (label == solo) != (level >= i+1) {
				t.Errorf("%s: AAL%d disagrees with single-method assessment", row.ID, i+1)
			}
			if label == pair && assess([]string{row.ID, "password"}).Level < i+1 {
				t.Errorf("%s: AAL%d disagrees with password pairing", row.ID, i+1)
			}
		}
	}
}

func TestCombinedChecks(t *testing.T) {
	tests := []struct {
		ids     string
		level   int
		factors string
	}{
		{"password otp", 2, "Know Have"},
		{"password token", 2, "Know Have"},
		{"password sms", 2, "Know Have"},
		{"password lookup", 2, "Know Have"},
		{"password push", 2, "Know Have"},
		{"password touch", 2, "Know Have"},
		{"password passkey", 2, "Know Have"},
		{"password key-password", 3, "Know Have"},
		{"otp token sms", 1, "Have"},
		{"otp passkey touch", 1, "Have"},
		{"password account-pin", 1, "Know"},
		{"account-pin otp", 1, "Have"},
		{"email sms", 1, "Have"},
		{"password email tap location", 1, "Know"},
		{"account-pin biometric tap email location", 0, ""},
		{"password biometric", 1, "Know"},
		{"touch biometric", 1, "Have"},
		{"key-password otp-pin", 2, "Know Have"},
		{"key-password otp-bio", 2, "Have Are"},
		{"key-password account-pin", 1, "Have"},
		{"password passkey-bio", 2, "Know Have Are"},
		{"key-pin passkey", 2, "Know Have"},
		{"key-pin touch", 2, "Know Have"},
		{"key-password password touch", 2, "Know Have"},
		{"key-password key-pin", 3, "Know Have"},
		{"key-password password passkey-bio", 2, "Know Have Are"},
		{"otp-pin otp-bio", 2, "Know Have Are"},
	}
	for _, tt := range tests {
		t.Run(tt.ids, func(t *testing.T) {
			ids := strings.Fields(tt.ids)
			r := assess(ids)
			if r.Level != tt.level || strings.Join(r.Factors, " ") != tt.factors {
				t.Fatalf("got AAL%d %v", r.Level, r.Factors)
			}
			slices.Reverse(ids)
			if !reflect.DeepEqual(r, assess(ids)) {
				t.Error("changing the input order changed the result")
			}
			if !reflect.DeepEqual(r, assess(append(ids, ids[0]))) {
				t.Error("duplicating a method changed the result")
			}
		})
	}
}

func TestCaveats(t *testing.T) {
	mixed := assess([]string{"key-pin", "passkey"})
	if strings.Contains(mixed.Explanation, "password") || !strings.Contains(mixed.Explanation, "syncable") {
		t.Error("a required syncable passkey limits this flow, even when a qualifying PIN-activated key is present")
	}
	for _, tt := range []struct{ ids, issue string }{
		{"password sms", "restricted"},
		{"password key-password", "fake site"},
		{"password otp", "offer a phishing-resistant"},
		{"passkey-pin", "ineligible at AAL3"},
		{"passkey", "only as possession"},
		{"password email", "Email"},
		{"account-pin", "too short"},
		{"password tap", "sign-in code between channels"},
	} {
		r := assess(strings.Fields(tt.ids))
		if !strings.Contains(strings.Join(r.Warnings, " "), tt.issue) {
			t.Errorf("%s missing caveat %q", tt.ids, tt.issue)
		}
	}
}

func TestRequiredHardwareEvidence(t *testing.T) {
	for _, key := range []string{"key-pin", "key-password", "touch"} {
		r := assess([]string{key})
		if !slices.Contains(r.References, "3.2.13") || slices.Contains(r.References, "3.2.12") {
			t.Errorf("%s must reference exportability in SP 800-63B-4 section 3.2.13", key)
		}
	}
	r := assess([]string{"key-pin", "touch"})
	if !strings.Contains(r.Explanation, "unconfirmed") || !slices.Contains(r.References, "2.3.2") {
		t.Error("explain why the additional unconfirmed key precludes an AAL3 estimate")
	}
}

func TestJSONContract(t *testing.T) {
	for _, tt := range []struct {
		input   string
		level   int
		invalid bool
	}{
		{"[]", 0, false},
		{`["password","otp"]`, 2, false},
		{`["key-pin"]`, 3, false},
		{`["otp","otp"]`, 1, false},
		{`["password","unknown"]`, 0, true},
		{`["key-pin",null]`, 0, true},
		{`{"method":"password"}`, 0, true},
		{`null`, 0, true},
		{`["otp",1]`, 0, true},
		{`[] []`, 0, true},
		{"", 0, true},
		{"[" + strings.Repeat(" ", 4096) + "]", 0, true},
	} {
		var r Result
		output := assessJSON(tt.input)
		if err := json.Unmarshal([]byte(output), &r); err != nil {
			t.Fatal(err)
		}
		if r.Factors == nil || r.Warnings == nil || len(r.References) == 0 || r.Title == "" || r.Next == "" || r.Explanation == "" {
			t.Fatal("result missing user-facing fields or arrays")
		}
		if tt.level != r.Level || tt.invalid != (r.Title == "Check the selection") {
			t.Errorf("input %q gave unexpected result %q, level %d", tt.input, r.Title, r.Level)
		}
		if len(r.Methods) != 19 {
			t.Fatal("method catalogue missing")
		}
		seen := map[string]bool{}
		for _, m := range r.Methods {
			if m.ID == "" || seen[m.ID] || m.Name == "" || m.Role == "" || m.Factors == nil || m.Note == "" {
				t.Fatalf("incomplete or duplicate method %q", m.ID)
			}
			seen[m.ID] = true
		}
	}
}
