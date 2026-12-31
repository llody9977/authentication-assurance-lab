package main

import "encoding/json"

// The proofing and federation models share a presentation contract. The
// controls are discrete choices, never identity documents or credentials.
type Selection map[string]string

type Preset struct {
	Label  string    `json:"label"`
	Values Selection `json:"values"`
}

type Option struct {
	ID    string `json:"id"`
	Label string `json:"label"`
	Note  string `json:"note"`
}

type Field struct {
	ID      string   `json:"id"`
	Group   string   `json:"group"`
	Label   string   `json:"label"`
	Options []Option `json:"options"`
	Hidden  bool     `json:"hidden"`
}

type Check struct {
	Label  string `json:"label"`
	Value  string `json:"value"`
	Status string `json:"status"`
}

// Ceiling describes this check alone. Level includes all earlier checks.
// Both are empty if the process stopped before reaching this check.
type ProofStage struct {
	ID      string `json:"id"`
	Level   string `json:"level"`
	Ceiling string `json:"ceiling"`
	Status  string `json:"status"`
	Detail  string `json:"detail"`
}

type GuideRow struct {
	Label string `json:"label"`
	One   string `json:"one"`
	Two   string `json:"two"`
	Three string `json:"three"`
}

type Note struct {
	Question string `json:"question"`
	Answer   string `json:"answer"`
}

type Assessment struct {
	Presets   []Preset     `json:"presets"`
	Fields    []Field      `json:"fields"`
	Selected  Selection    `json:"selected"`
	Level     string       `json:"level"`
	Summary   string       `json:"summary"`
	Checks    []Check      `json:"checks"`
	Stages    []ProofStage `json:"stages,omitempty"`
	Gaps      []string     `json:"gaps"`
	Next      string       `json:"next"`
	Citations string       `json:"citations"`
	Rows      []GuideRow   `json:"rows"`
	Notes     []Note       `json:"notes"`
}

// A preset supplies safe defaults. Only identifiers in the model's catalogue
// can reach the assessment or be returned for display.
func readSelection(input string, presets []Preset, fields []Field) Selection {
	var v Selection
	if err := json.Unmarshal([]byte(input), &v); err != nil {
		v = nil
	}
	selected := make(Selection, len(fields))
	for _, f := range fields {
		selected[f.ID] = presets[0].Values[f.ID]
		for _, option := range f.Options {
			if v[f.ID] == option.ID {
				selected[f.ID] = option.ID
				break
			}
		}
	}
	return selected
}

func encodeAssessment(a Assessment) string {
	if a.Gaps == nil {
		a.Gaps = []string{}
	}
	b, err := json.Marshal(a)
	if err != nil {
		panic(err)
	}
	return string(b)
}
