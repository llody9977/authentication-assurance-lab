//go:build offline && !js

// Generate exhaustive tables for previews where WebAssembly is unavailable.
// The hosted site continues to call these same Go rules directly.
package main

import (
	"encoding/binary"
	"encoding/json"
	"os"
)

type previewTable struct {
	Base   any            `json:"base"`
	Roots  map[string]any `json:"roots"`
	Nodes  [][]int        `json:"nodes"`
	Values []any          `json:"values"`
	values map[any]int
	nodes  map[string]int
}

// Negative references encode constant values. Nonnegative ones point to a
// field index followed by one child reference per option in display order.
func (t *previewTable) leaf(value any) int {
	if ref, ok := t.values[value]; ok {
		return ref
	}
	t.Values = append(t.Values, value)
	ref := -len(t.Values)
	t.values[value] = ref
	return ref
}

func (t *previewTable) branch(field int, children []int) int {
	same := true
	for _, ref := range children[1:] {
		if ref != children[0] {
			same = false
			break
		}
	}
	if same {
		return children[0]
	}
	var scratch [64]byte
	key := binary.AppendVarint(scratch[:0], int64(field))
	for _, child := range children {
		key = binary.AppendVarint(key, int64(child))
	}
	if ref, ok := t.nodes[string(key)]; ok {
		return ref
	}
	ref := len(t.Nodes)
	t.Nodes = append(t.Nodes, append([]int{field}, children...))
	t.nodes[string(key)] = ref
	return ref
}

func leaves[T comparable](t *previewTable, items []T) []int {
	refs := make([]int, len(items))
	for i, v := range items {
		refs[i] = t.leaf(v)
	}
	return refs
}

// Each column represents a result property. Store variable-length lists
// one item at a time, padding with null so repeated subtrees can be shared.
type columns [][]int
type evaluate func(*previewTable, []int) columns

func compilePreview(base any, sizes []int, names, arrays []string, run evaluate) *previewTable {
	t := &previewTable{Base: base, Roots: map[string]any{}, values: map[any]int{}, nodes: map[string]int{}}
	choices := make([]int, len(sizes))
	blank := t.leaf(nil)
	var visit func(int) columns
	visit = func(field int) columns {
		if field == len(sizes) {
			return run(t, choices)
		}
		children := make([]columns, sizes[field])
		for i := range children {
			choices[field] = i
			children[i] = visit(field + 1)
		}
		result := make(columns, len(names)+len(arrays))
		refs := make([]int, len(children))
		for k := range result {
			count := 0
			for _, child := range children {
				count = max(count, len(child[k]))
			}
			result[k] = make([]int, count)
			for i := range result[k] {
				for j, child := range children {
					refs[j] = blank
					if i < len(child[k]) {
						refs[j] = child[k][i]
					}
				}
				result[k][i] = t.branch(field, refs)
			}
		}
		return result
	}
	roots := visit(0)
	for i, k := range names {
		t.Roots[k] = roots[i][0]
	}
	for i, k := range arrays {
		t.Roots[k] = roots[len(names)+i]
	}
	return t
}

func previewModel(base Assessment, assess func(Selection) Assessment) *previewTable {
	sizes := make([]int, len(base.Fields))
	for i, f := range base.Fields {
		sizes[i] = len(f.Options)
	}
	arrays := []string{"checks", "gaps", "hidden"}
	if len(base.Stages) > 0 {
		arrays = append(arrays, "stages")
	}
	return compilePreview(base, sizes, []string{"level", "summary", "next", "citations"},
		arrays, func(t *previewTable, choices []int) columns {
			selected := make(Selection, len(choices))
			for i, f := range base.Fields {
				selected[f.ID] = f.Options[choices[i]].ID
			}
			a := assess(selected)
			hidden := make([]int, len(a.Fields))
			for i, f := range a.Fields {
				hidden[i] = t.leaf(f.Hidden)
			}
			result := columns{{t.leaf(a.Level)}, {t.leaf(a.Summary)}, {t.leaf(a.Next)}, {t.leaf(a.Citations)},
				leaves(t, a.Checks), leaves(t, a.Gaps), hidden}
			if len(base.Stages) > 0 {
				result = append(result, leaves(t, a.Stages))
			}
			return result
		})
}

func previewMethods() *previewTable {
	sizes := make([]int, len(catalogue))
	for i := range sizes {
		sizes[i] = 2
	}
	return compilePreview(assess(nil), sizes, []string{"level", "title", "explanation", "next", "phishingResistant", "replayResistant"},
		[]string{"factors", "warnings", "references"}, func(t *previewTable, choices []int) columns {
			selected := make([]string, 0, len(choices))
			for i, v := range choices {
				if v == 1 {
					selected = append(selected, catalogue[i].method.ID)
				}
			}
			r := assess(selected)
			return columns{{t.leaf(r.Level)}, {t.leaf(r.Title)}, {t.leaf(r.Explanation)}, {t.leaf(r.Next)},
				{t.leaf(r.PhishingResistant)}, {t.leaf(r.ReplayResistant)}, leaves(t, r.Factors),
				leaves(t, r.Warnings), leaves(t, r.References)}
		})
}

func main() {
	output := map[string]*previewTable{
		"ial": previewModel(evaluateIAL(ialPresets[0].Values), evaluateIAL),
		"fal": previewModel(evaluateFAL(falPresets()[0].Values), evaluateFAL),
		"aal": previewMethods(),
	}
	if err := json.NewEncoder(os.Stdout).Encode(output); err != nil {
		panic(err)
	}
}
