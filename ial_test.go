package main

import (
	"encoding/json"
	"maps"
	"slices"
	"testing"
)

func TestIALExamples(t *testing.T) {
	levels := []string{"IAL2", "IAL1", "IAL2", "IAL3", "No IAL"}
	if len(ialPresets) != len(levels) {
		t.Fatal("Update expected outcomes to cover all proofing examples")
	}
	for i, preset := range ialPresets {
		t.Run(preset.Label, func(t *testing.T) {
			raw, err := json.Marshal(preset.Values)
			if err != nil {
				t.Fatal(err)
			}
			var a Assessment
			if err := json.Unmarshal([]byte(assessIAL(string(raw))), &a); err != nil {
				t.Fatal(err)
			}
			if a.Level != levels[i] || !maps.Equal(preset.Values, a.Selected) {
				t.Fatalf("got %s for %v, want %s for %v", a.Level, a.Selected, levels[i], preset.Values)
			}
			if len(a.Selected) != len(a.Fields) || len(a.Checks) < 3 || a.Gaps == nil || a.Citations == "" {
				t.Fatal("Incomplete assessment")
			}
			for _, field := range a.Fields {
				if !slices.ContainsFunc(field.Options, func(o Option) bool {
					return o.ID == preset.Values[field.ID] && o.Note != ""
				}) {
					t.Errorf("Missing or invalid option for %q", field.ID)
				}
			}
		})
	}
}

func TestIALRequirements(t *testing.T) {
	tests := []struct {
		name  string
		input Selection
		want  string
	}{
		{"details without proofing", Selection{"evidence": "none"}, "No IAL"},
		{"item without authenticity check", Selection{"validation": "none"}, "No IAL"},
		{"missing government identifier", Selection{"attributes": "missing"}, "No IAL"},
		{"unchecked attributes", Selection{"attributes": "unchecked"}, "No IAL"},
		{"no ownership check", Selection{"method": "none"}, "No IAL"},
		{"no fraud programme", Selection{"fraud": "missing"}, "No IAL"},
		{"unresolved concern", Selection{"fraud": "review"}, "Pending review"},
		{"no notice", Selection{"notice": "none"}, "No IAL"},
		{"email only", Selection{"notice": "email"}, "IAL1"},
		{"email with wallet activation alone has no separate IAL1 check", Selection{"evidence": "wallet", "method": "wallet", "notice": "email"}, "No IAL"},
		{"email with explicit linked code supports IAL1", Selection{"evidence": "wallet", "method": "phone", "notice": "email"}, "IAL1"},
		{"wallet activation with phone notice", Selection{"evidence": "wallet", "method": "wallet", "notice": "phone"}, "IAL2"},
		{"verified wallet portrait at attended site", Selection{"mode": "onsite", "enrolment": "bound", "evidence": "wallet", "method": "agent"}, "IAL3"},
		{"self-service with live agent", Selection{"mode": "kiosk", "method": "agent"}, "No IAL"},
		{"FAIR portrait alone", Selection{"evidence": "fair"}, "IAL1"},
		{"one STRONG alone", Selection{"evidence": "strong"}, "IAL1"},
		{"two STRONG", Selection{"evidence": "two"}, "IAL2"},
		{"remote two items one ownership check", Selection{"mode": "video", "coverage": "one"}, "IAL1"},
		{"kiosk two items one ownership check", Selection{"mode": "kiosk", "coverage": "one"}, "IAL1"},
		{"agent on site checks strongest only", Selection{"mode": "onsite", "coverage": "one"}, "IAL2"},
		{"phone code misses STRONG method", Selection{"method": "phone"}, "IAL1"},
		{"manual comparison on live video", Selection{"mode": "video", "method": "agent"}, "IAL2"},
		{"passport chip and live sample", Selection{"evidence": "passport"}, "IAL2"},
		{"passport and additional IDs, all matched", Selection{"evidence": "passport-plus"}, "IAL2"},
		{"passport and additional IDs, remote partial match", Selection{"evidence": "passport-plus", "coverage": "one"}, "IAL1"},
		{"passport and additional IDs, agent on video", Selection{"evidence": "passport-plus", "mode": "video", "method": "agent", "coverage": "one"}, "IAL1"},
		{"passport and additional IDs, unattended kiosk", Selection{"evidence": "passport-plus", "mode": "kiosk", "coverage": "one"}, "IAL1"},
		{"passport and additional IDs, attended on-site", Selection{"evidence": "passport-plus", "mode": "onsite", "method": "agent", "coverage": "one", "enrolment": "bound"}, "IAL3"},
		{"passport and unspecified IDs require chip validation", Selection{"evidence": "passport-plus", "validation": "physical"}, "No IAL"},
		{"passport separately validated as STRONG", Selection{"evidence": "passport", "validation": "physical"}, "IAL1"},
		{"mobile ID without digital checks", Selection{"evidence": "wallet", "validation": "physical"}, "No IAL"},
		{"passport cannot use wallet activation", Selection{"evidence": "passport", "method": "wallet"}, "No IAL"},
		{"activation without comparison", Selection{"mode": "onsite", "enrolment": "bound", "evidence": "wallet", "method": "wallet"}, "IAL2"},
		{"video is not onsite", Selection{"mode": "video", "enrolment": "bound"}, "IAL2"},
		{"unattended kiosk", Selection{"mode": "kiosk", "enrolment": "bound"}, "IAL2"},
		{"remote authenticator issuance", Selection{"mode": "onsite", "enrolment": "later"}, "IAL2"},
		{"agent enrols and retains a sample", Selection{"mode": "onsite", "enrolment": "bound", "coverage": "one"}, "IAL3"},
		{"agent without sufficient evidence", Selection{"mode": "onsite", "enrolment": "bound", "evidence": "strong"}, "IAL1"},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			selected := maps.Clone(ialPresets[0].Values)
			maps.Copy(selected, tc.input)
			a := evaluateIAL(selected)
			if a.Level != tc.want || a.Summary == "" || a.Next == "" {
				t.Errorf("got %s (%s), want %s", a.Level, a.Summary, tc.want)
			}
			if a.Level == "No IAL" && selected["evidence"] != "none" && len(a.Gaps) == 0 {
				t.Error("missing explanation of the gap")
			}
		})
	}
}

func TestIALDependentFields(t *testing.T) {
	visible := func(input string) []string {
		var ids []string
		for _, f := range evaluateIAL(readSelection(input, ialPresets, ialFields)).Fields {
			if !f.Hidden {
				ids = append(ids, f.ID)
			}
		}
		return ids
	}
	if !slices.Equal(visible(`{"evidence":"none"}`), []string{"fraud", "evidence"}) {
		t.Error("proofing fields shown without evidence")
	}
	if !slices.Contains(visible(`{"evidence":"passport-plus"}`), "coverage") ||
		slices.Contains(visible(`{"evidence":"passport"}`), "coverage") ||
		slices.Contains(visible(`{"method":"none"}`), "coverage") {
		t.Error("ownership coverage only applies to verification with multiple items")
	}
	if !slices.Contains(visible(`{"mode":"onsite"}`), "enrolment") ||
		slices.Contains(visible(`{}`), "enrolment") || !slices.Contains(visible(`{}`), "coverage") {
		t.Error("unexpected visibility or shared field mutation")
	}
}

func TestIALIndependentCeilings(t *testing.T) {
	// Check the JSON consumed by the UI, including the empty value on a skipped check.
	for _, tc := range []struct {
		name, input, result string
		ceilings            []string
	}{
		{"three independent IAL1 limits", `{"evidence":"strong","method":"phone","notice":"email"}`, "IAL1",
			[]string{"IAL3", "IAL1", "IAL2", "IAL3", "IAL3", "IAL1", "IAL2", "IAL1"}},
		{"wallet and remote session", `{"evidence":"wallet","method":"wallet","enrolment":"bound"}`, "IAL2",
			[]string{"IAL3", "IAL3", "IAL2", "IAL3", "IAL3", "IAL2", "IAL2", "IAL3"}},
		{"failed check after earlier limit", `{"evidence":"strong","attributes":"missing"}`, "No IAL",
			[]string{"IAL3", "IAL1", "IAL2", "IAL3", "No IAL", "", "", ""}},
		{"review pauses later checks", `{"fraud":"review","notice":"none"}`, "Pending review",
			[]string{"Pending review", "", "", "", "", "", "", ""}},
		{"all checks succeed", `{"mode":"onsite","enrolment":"bound"}`, "IAL3",
			[]string{"IAL3", "IAL3", "IAL3", "IAL3", "IAL3", "IAL3", "IAL3", "IAL3"}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var got struct {
				Level  string              `json:"level"`
				Stages []map[string]string `json:"stages"`
			}
			if err := json.Unmarshal([]byte(assessIAL(tc.input)), &got); err != nil {
				t.Fatal(err)
			}
			if got.Level != tc.result || len(got.Stages) != len(tc.ceilings) {
				t.Fatalf("got %q and %d checks, want %q and %d", got.Level, len(got.Stages), tc.result, len(tc.ceilings))
			}
			for i, stage := range got.Stages {
				if ceiling, ok := stage["ceiling"]; !ok || ceiling != tc.ceilings[i] {
					t.Errorf("check %s: got ceiling %q (present %t), want %q", stage["id"], ceiling, ok, tc.ceilings[i])
				}
			}
		})
	}
}

func TestIALFunnelTransitions(t *testing.T) {
	order := []string{"fraud", "evidence", "mode", "validation", "attributes", "method", "enrolment", "notice"}
	for _, tc := range []struct {
		name    string
		input   Selection
		changes map[string]string
	}{
		{"all remain", Selection{}, nil},
		{"review before failure", Selection{"fraud": "review", "evidence": "none", "notice": "none"}, map[string]string{"fraud": "Pending review"}},
		{"missing programme before other issues", Selection{"fraud": "missing", "validation": "none"}, map[string]string{"fraud": "No IAL"}},
		{"insufficient evidence and no notice", Selection{"evidence": "fair", "mode": "video", "notice": "none"}, map[string]string{"evidence": "IAL1", "notice": "No IAL"}},
		{"remote and unsigned booklet", Selection{"mode": "video", "validation": "physical"}, map[string]string{"mode": "IAL2", "validation": "IAL1"}},
		{"attributes block later ownership check", Selection{"attributes": "missing", "method": "none"}, map[string]string{"attributes": "No IAL"}},
		{"remote partial coverage", Selection{"mode": "video", "evidence": "two", "coverage": "one"}, map[string]string{"mode": "IAL2", "method": "IAL1"}},
		{"remote passport and another ID", Selection{"mode": "video", "evidence": "passport-plus", "coverage": "one"}, map[string]string{"mode": "IAL2", "method": "IAL1"}},
		{"ungraded physical alternative", Selection{"evidence": "passport-plus", "validation": "physical"}, map[string]string{"validation": "No IAL"}},
		{"wallet activation", Selection{"evidence": "wallet", "method": "wallet"}, map[string]string{"method": "IAL2"}},
		{"wallet alone plus email", Selection{"evidence": "wallet", "method": "wallet", "notice": "email"}, map[string]string{"method": "IAL2", "notice": "No IAL"}},
		{"unattended with agent requested", Selection{"mode": "remote"}, map[string]string{"mode": "IAL2", "method": "No IAL"}},
		{"no retention, then email", Selection{"enrolment": "standard", "notice": "email"}, map[string]string{"enrolment": "IAL2", "notice": "IAL1"}},
		{"no notice after binding", Selection{"notice": "none"}, map[string]string{"notice": "No IAL"}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			selected := maps.Clone(ialPresets[3].Values)
			maps.Copy(selected, tc.input)
			result := evaluateIAL(selected)
			if len(result.Stages) != len(order) {
				t.Fatalf("unexpected stage count %d", len(result.Stages))
			}
			remaining := "IAL3"
			for i, id := range order {
				stage := result.Stages[i]
				expectedStatus, expectedLevel := "pass", remaining
				if remaining == "No IAL" || remaining == "Pending review" {
					expectedStatus, expectedLevel = "skip", ""
				} else if changed, ok := tc.changes[id]; ok {
					remaining, expectedLevel = changed, changed
					switch changed {
					case "No IAL":
						expectedStatus = "stop"
					case "Pending review":
						expectedStatus = "pending"
					default:
						expectedStatus = "limit"
					}
				}
				if stage.ID != id || stage.Level != expectedLevel || stage.Status != expectedStatus || stage.Detail == "" {
					t.Fatalf("step %d, want %s %s %q, got %+v", i+1, id, expectedStatus, expectedLevel, stage)
				}
			}
			if result.Level != remaining {
				t.Fatalf("got final %s, want %s", result.Level, remaining)
			}
		})
	}
}
