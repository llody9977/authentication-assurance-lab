//go:build offline && !js

package main

import (
	"encoding/json"
	"maps"
	"slices"
	"testing"
)

// Compare all dynamic properties, including ordering, false values and empty
// lists. A missing array slot is encoded as null, never as a false value.
func checkPreview(t *testing.T, table *previewTable, choices []int, expected string) {
	t.Helper()
	decode := func(r int) any {
		for r >= 0 {
			row := table.Nodes[r]
			r = row[choices[row[0]]+1]
		}
		return table.Values[-1-r]
	}
	var want map[string]json.RawMessage
	if err := json.Unmarshal([]byte(expected), &want); err != nil {
		t.Fatal(err)
	}
	for key, root := range table.Roots {
		var value any
		switch ref := root.(type) {
		case int:
			value = decode(ref)
		case []int:
			list := []any{}
			for _, r := range ref {
				if item := decode(r); item != nil {
					list = append(list, item)
				}
			}
			value = list
		}
		if key == "hidden" {
			var fields []Field
			if err := json.Unmarshal(want["fields"], &fields); err != nil {
				t.Fatal(err)
			}
			hidden := make([]bool, len(fields))
			for i, f := range fields {
				hidden[i] = f.Hidden
			}
			want[key], _ = json.Marshal(hidden)
		}
		got, err := json.Marshal(value)
		if err != nil || string(got) != string(want[key]) {
			t.Fatalf("choices %v: %s has %s, expected %s", choices, key, got, want[key])
		}
	}
}

func TestPreviewModels(t *testing.T) {
	for _, model := range []struct {
		presets []Preset
		assess  func(Selection) Assessment
	}{{ialPresets, evaluateIAL}, {falPresets(), evaluateFAL}} {
		base := model.assess(model.presets[0].Values)
		table := previewModel(base, model.assess)
		_, hasStages := table.Roots["stages"]
		if hasStages != (len(base.Stages) > 0) {
			t.Fatal("Only proofing assessments should include stages")
		}
		for _, preset := range model.presets {
			selection := make([]int, len(base.Fields))
			for i, f := range base.Fields {
				selection[i] = slices.IndexFunc(f.Options, func(o Option) bool { return o.ID == preset.Values[f.ID] })
			}
			checkPreview(t, table, selection, encodeAssessment(model.assess(preset.Values)))
			if hasStages {
				for i, field := range base.Fields {
					original := selection[i]
					for j, option := range field.Options {
						selection[i] = j
						changed := maps.Clone(preset.Values)
						changed[field.ID] = option.ID
						checkPreview(t, table, selection, encodeAssessment(model.assess(changed)))
					}
					selection[i] = original
				}
			}
		}
	}
}

func TestPreviewMethods(t *testing.T) {
	table := previewMethods()
	all := []string{}
	cases := [][]string{{}, {"password", "otp"}, {"password", "account-pin"}, {"key-pin", "passkey-bio"}}
	for _, item := range catalogue {
		all = append(all, item.method.ID)
		cases = append(cases, []string{item.method.ID})
	}
	for _, ids := range append(cases, all) {
		choices := make([]int, len(catalogue))
		for i, item := range catalogue {
			if slices.Contains(ids, item.method.ID) {
				choices[i] = 1
			}
		}
		data, err := json.Marshal(ids)
		if err != nil {
			t.Fatal(err)
		}
		checkPreview(t, table, choices, assessJSON(string(data)))
	}
}
