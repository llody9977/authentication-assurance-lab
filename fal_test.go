package main

import (
	"encoding/json"
	"maps"
	"testing"
)

// Exercise the same JSON interface as the browser, including the presets.
func falResult(t *testing.T, s Selection) Assessment {
	t.Helper()
	b, err := json.Marshal(s)
	if err != nil {
		t.Fatal(err)
	}
	var a Assessment
	if err := json.Unmarshal([]byte(assessFAL(string(b))), &a); err != nil {
		t.Fatal(err)
	}
	if (len(a.Gaps) > 0) != (a.Level == "Rejected") {
		t.Fatalf("inconsistent result for %v: %s %v", s, a.Level, a.Gaps)
	}
	return a
}

func TestFALPresets(t *testing.T) {
	start := falResult(t, Selection{})
	want := []string{"FAL2", "FAL1", "FAL3", "FAL3", "Rejected"}
	if start.Level != want[0] || len(start.Presets) != len(want) {
		t.Fatalf("unexpected initial result %s or preset count %d", start.Level, len(start.Presets))
	}
	for i, p := range start.Presets {
		a := falResult(t, p.Values)
		if !maps.Equal(a.Selected, p.Values) || a.Level != want[i] {
			t.Errorf("%s gave %v, %s, want %v, %s", p.Label, a.Selected, a.Level, p.Values, want[i])
		}
	}
}

func TestFALTransaction(t *testing.T) {
	for _, tc := range []struct {
		name string
		s    Selection
		want string
	}{
		{"direct sign-in has no FAL", Selection{"profile": "direct", "assertion": "expired"}, "N/A"},
		{"multiple recipients at FAL1", Selection{"profile": "bearer1", "audience": "multiple"}, "FAL1"},
		{"subscriber-driven at FAL1", Selection{"profile": "bearer1", "trust": "subscriber"}, "FAL1"},
		{"discouraged ID at FAL1", Selection{"profile": "bearer1", "identifier": "personal"}, "FAL1"},
		{"provider starts at FAL1", Selection{"profile": "bearer1", "request": "provider"}, "FAL1"},
		{"trusted dynamic registration", Selection{"trust": "dynamic"}, "FAL2"},
		{"declaration limits the outcome", Selection{"profile": "bearer1", "proof": "verified"}, "FAL1"},
		{"no key signal", Selection{"profile": "unmarked", "proof": "verified"}, "Rejected"},
		{"bearer exchange ignores unrelated key", Selection{"profile": "bearer2", "proof": "failed"}, "FAL2"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			a := falResult(t, tc.s)
			if a.Level != tc.want {
				t.Fatalf("got %s, want %s", a.Level, tc.want)
			}
			for _, f := range a.Fields {
				profile := a.Selected["profile"]
				visible := f.ID == "profile" || profile != "direct" && (f.ID != "proof" || profile == "bound" || profile == "holder")
				if f.Hidden == visible {
					t.Errorf("unexpected visibility of %s in %s", f.ID, profile)
				}
			}
		})
	}
}

func TestFALNoSilentDowngrade(t *testing.T) {
	// A required failed check invalidates this transaction. A nonce is
	// mandatory for any RP-initiated request, even at FAL1 (§4.10).
	for _, profile := range []string{"bearer1", "bearer2", "bound", "holder"} {
		reject := func(field string, values ...string) {
			t.Helper()
			for _, v := range values {
				a := falResult(t, Selection{"profile": profile, field: v})
				if a.Level != "Rejected" || len(a.Gaps) != 1 {
					t.Errorf("%s with %s=%s produced %s and gaps %v", profile, field, v, a.Level, a.Gaps)
				}
			}
		}
		reject("assertion", "issuer", "signature", "expired", "replayed", "untracked")
		reject("request", "nonce", "unguarded")
		reject("audience", "other")
		reject("trust", "none")
		if profile != "bearer1" {
			reject("request", "provider")
			reject("audience", "multiple")
			reject("trust", "subscriber")
			reject("identifier", "personal")
		}
		if profile == "bound" || profile == "holder" {
			reject("trust", "dynamic")
			reject("proof", "failed", "otp")
		}
	}
}
