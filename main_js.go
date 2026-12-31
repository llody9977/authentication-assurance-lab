//go:build js && wasm

package main

import "syscall/js"

func main() {
	for name, assess := range map[string]func(string) string{
		"assessIAL": assessIAL, "assessAAL": assessJSON, "assessFAL": assessFAL,
	} {
		js.Global().Set(name, js.FuncOf(func(_ js.Value, args []js.Value) any {
			if len(args) != 1 || args[0].Type() != js.TypeString {
				return assess("")
			}
			return assess(args[0].String())
		}))
	}
	// Keep the evaluator available to the page.
	select {}
}
