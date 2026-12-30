//go:build js && wasm

package main

import "syscall/js"

func main() {
	js.Global().Set("assessAAL", js.FuncOf(func(_ js.Value, args []js.Value) any {
		if len(args) != 1 || args[0].Type() != js.TypeString {
			return assessJSON("")
		}
		return assessJSON(args[0].String())
	}))
	// Keep the evaluator available to the page.
	select {}
}
