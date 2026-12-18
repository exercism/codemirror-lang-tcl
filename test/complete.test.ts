// These tests put the cursor at the `§` in a piece of code and ask every
// completion source of the language which names it offers there.

import {test} from "node:test"
import assert from "node:assert"
import {tcl} from "../dist/index.js"
import {EditorState} from "@codemirror/state"
import {ensureSyntaxTree} from "@codemirror/language"
import {CompletionContext} from "@codemirror/autocomplete"
import type {CompletionResult, CompletionSource} from "@codemirror/autocomplete"

function optionsAt(code: string, explicit = false) {
  const pos = code.indexOf("§")
  const doc = code.slice(0, pos) + code.slice(pos + 1)
  let state = EditorState.create({doc, extensions: [tcl()]})
  // Under load the first parse can stop early. Finish it, and take the state
  // that carries the finished tree.
  ensureSyntaxTree(state, doc.length, 5000)
  state = state.update({}).state
  const context = new CompletionContext(state, pos, explicit)
  const sources = state.languageDataAt<CompletionSource>("autocomplete", pos)
  const labels: string[] = []
  for (const source of sources) {
    const result = source(context) as CompletionResult | null
    if (result) for (const option of result.options) labels.push(option.label)
  }
  return labels
}

const has = (labels: string[], ...names: string[]) => {
  for (const name of names) assert.ok(labels.includes(name), `expected ${name} in ${JSON.stringify(labels)}`)
}
const lacks = (labels: string[], ...names: string[]) => {
  for (const name of names) assert.ok(!labels.includes(name), `expected no ${name}`)
}

test("built-in commands and snippets are offered where a command starts", () => {
  const labels = optionsAt("set x 1\nls§")
  has(labels, "lsort", "lsearch", "proc", "if", "foreach", "while", "switch", "namespace", "dict")
})

test("a proc is offered by name, everywhere in the file", () => {
  has(optionsAt("puts [sc§]\nproc score {word} {return 1}"), "score")
})

test("a proc inside `namespace eval` is offered by its own name and its qualified name", () => {
  const labels = optionsAt("namespace eval shapes {\n  proc area {w h} {}\n}\nsh§")
  has(labels, "area", "shapes::area", "shapes")
})

test("a proc's parameters and its variables are offered inside it", () => {
  const labels = optionsAt("proc score {word {bonus 0} args} {\n  set total 1\n  puts $§\n}")
  has(labels, "word", "bonus", "args", "total")
})

test("a variable is offered once it has been set", () => {
  const labels = optionsAt("proc run {} {\n  puts $§\n  set later 1\n}")
  lacks(labels, "later")
})

test("a proc body doesn't see the variables around it, unless it says `global`", () => {
  lacks(optionsAt("set outer 1\nproc run {} {\n  puts $§\n}"), "outer")
  has(optionsAt("set outer 1\nproc run {} {\n  global outer\n  puts $§\n}"), "outer")
})

test("the variables outside a proc don't see its parameters or variables", () => {
  const labels = optionsAt("proc run {a} {set b 1}\nputs $§")
  lacks(labels, "a", "b")
})

test("variables come from foreach, lassign, incr, upvar and dict for", () => {
  has(optionsAt("foreach {k v} $pairs {\n  puts $§\n}"), "k", "v")
  has(optionsAt("lassign $list first second\nputs $§"), "first", "second")
  has(optionsAt("incr count\nputs $§"), "count")
  has(optionsAt("proc f {name} {\n  upvar 1 $name local\n  puts $§\n}"), "local", "name")
  has(optionsAt("dict for {key value} $d {\n  puts $§\n}"), "key", "value")
})

test("for's `set` declares the loop variable", () => {
  has(optionsAt("for {set i 0} {$i < 3} {incr i} {\n  puts $§\n}"), "i")
})

test("a variable is offered after a `$` inside a string", () => {
  has(optionsAt('set name Bob\nputs "Hello, $n§"'), "name")
})

test("nothing is offered in a comment or in the text of a string", () => {
  assert.deepEqual(optionsAt("# so§"), [])
  assert.deepEqual(optionsAt('puts "so§"'), [])
})

test("a command inside a string's `[...]` is completed like any other", () => {
  has(optionsAt('puts "[ll§ $x]"'), "llength")
})

test("the subcommands of string, dict and namespace are offered after them", () => {
  has(optionsAt("string to§"), "toupper", "tolower")
  lacks(optionsAt("string to§"), "lsort")
  has(optionsAt("dict g§"), "get", "getdef")
  has(optionsAt("namespace e§"), "eval", "export")
  has(optionsAt("string §", true), "length")
})

test("the classes of `string is` are offered", () => {
  has(optionsAt("string is d§ $x"), "digit", "double")
})

test("a command's switches are offered after a dash", () => {
  has(optionsAt("lsort -i§ $list"), "-integer", "-index", "-increasing")
  has(optionsAt("puts -§"), "-nonewline")
})

test("a command named like a property of a JavaScript object has no subcommands or switches", () => {
  for (const name of ["constructor", "toString", "valueOf", "__proto__"]) {
    has(optionsAt(`proc ${name} {args} {}\n${name} §`, true), name)
    assert.deepEqual(optionsAt(`${name} -§`), [])
  }
})

test("expr offers its functions, and variables after a `$`", () => {
  has(optionsAt("expr {ab§(1)}"), "abs")
  has(optionsAt("set n 1\nif {$§ > 1} {}"), "n")
})

test("`else` and `elseif` are offered after the body of an `if`", () => {
  has(optionsAt("if {$x} {\n  puts a\n} el§"), "else", "elseif")
})

test("a name being declared gets nothing", () => {
  assert.deepEqual(optionsAt("proc sc§"), [])
  assert.deepEqual(optionsAt("proc f {wo§} {}"), [])
})
