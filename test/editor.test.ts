// The grammar tests prove the tree is right. These prove the things a tree is
// for: that the highlighter attaches tags to it, that the indenter knows where
// a body sits, and that a body folds. A styleTags entry naming a node that does
// not exist is the classic silent failure here, so it is worth a test that
// looks at the classes rather than at the tree.

import {test} from "node:test"
import assert from "node:assert"
import {tcl, tclLanguage} from "../dist/index.js"
import {highlightTree, tagHighlighter, tags as t} from "@lezer/highlight"
import {EditorState} from "@codemirror/state"
import {foldable, getIndentation} from "@codemirror/language"

const probe = tagHighlighter([
  {tag: t.brace, class: "brace"},
  {tag: t.controlKeyword, class: "controlKeyword"},
  {tag: t.controlOperator, class: "controlOperator"},
  {tag: t.definitionKeyword, class: "definitionKeyword"},
  {tag: t.escape, class: "escape"},
  {tag: t.function(t.definition(t.variableName)), class: "procDefinition"},
  {tag: t.function(t.variableName), class: "commandName"},
  {tag: t.lineComment, class: "comment"},
  {tag: t.modifier, class: "expansion"},
  {tag: t.number, class: "number"},
  {tag: t.operator, class: "operator"},
  {tag: t.operatorKeyword, class: "operatorKeyword"},
  {tag: t.paren, class: "paren"},
  {tag: t.separator, class: "separator"},
  {tag: t.squareBracket, class: "squareBracket"},
  {tag: t.string, class: "string"},
  {tag: t.variableName, class: "variableName"}
])

/// Every (text, class) pair the highlighter produces for `source`.
function classify(source: string) {
  const tree = tclLanguage.parser.parse(source)
  const found: [string, string][] = []
  highlightTree(tree, probe, (from, to, classes) => {
    found.push([source.slice(from, to), classes])
  })
  return found
}

function assertTagged(source: string, text: string, cls: string) {
  const found = classify(source)
  assert.ok(
    found.some(([what, classes]) => what === text && classes === cls),
    `expected ${JSON.stringify(text)} to be ${cls} in ${JSON.stringify(source)}, got ` +
      JSON.stringify(found.filter(([what]) => what === text))
  )
}

test("a command is coloured by its name, and a procedure by the name it is given", () => {
  assertTagged("puts hello", "puts", "commandName")
  assertTagged("proc f {} {}", "f", "procDefinition")
  assertTagged("proc f {} {}", "proc", "definitionKeyword")
})

test("a keyword is only coloured where it is a keyword", () => {
  assertTagged("if {1} {}", "if", "controlKeyword")
  assertTagged("if {1} {} else {}", "else", "controlKeyword")
  assertTagged("while {1} {}", "while", "controlKeyword")
  assertTagged("foreach x $l {}", "foreach", "controlKeyword")
  assertTagged("expr {1}", "expr", "operatorKeyword")
  // As a word of another command, `if` is the two letters it looks like, and
  // is coloured like the argument it is.
  assert.ok(!classify("lappend l if").some(([what]) => what === "if"))
})

test("a variable carries the dollar sign that makes it one", () => {
  assertTagged("puts $x", "$x", "variableName")
  assertTagged("puts $a(1)", "$a", "variableName")
  assertTagged("puts ${a b}", "${a b}", "variableName")
})

test("a quoted word is a string, and a braced one is not", () => {
  assertTagged('puts "a b"', '"a b"', "string")
  // An escape inside a string carries both: it is part of the string and it
  // is an escape.
  assertTagged('puts "a\\nb"', "\\n", "string escape")
  // What is inside a braced word is coloured as the script it usually is, so
  // a `$x` in a procedure body is a variable rather than three letters.
  assertTagged("proc f {} {puts $x}", "$x", "variableName")
})

test("an expression is coloured as arithmetic rather than as words", () => {
  assertTagged("expr {1 + 2}", "+", "operator")
  assertTagged("expr {1 + 2}", "1", "number")
  assertTagged("expr {$a eq $b}", "eq", "operator")
  assertTagged("expr {$a?1:2}", "?", "controlOperator")
  // Outside an expression the same characters are an ordinary word.
  assert.ok(!classify("puts 1 + 2").some(([, cls]) => cls === "operator"))
})

test("a comment runs to the end of its line", () => {
  assertTagged("# note\nputs a", "# note", "comment")
})

test("`{*}` is marked as the thing it does to a word", () => {
  assertTagged("f {*}$args", "{*}", "expansion")
})

function indentAtEnd(source: string) {
  const state = EditorState.create({doc: source, extensions: [tcl()]})
  return getIndentation(state, source.length)
}

test("a brace indents the body it opens", () => {
  assert.equal(indentAtEnd("proc f {} {\n"), 2)
  assert.equal(indentAtEnd("if {1} {\n"), 2)
  assert.equal(indentAtEnd("proc f {} {\n  if {1} {\n"), 4)
})

test("a body folds to the line that opened it", () => {
  const source = "proc f {a} {\n    puts $a\n}\n"
  const state = EditorState.create({doc: source, extensions: [tcl()]})
  const range = foldable(state, 0, source.indexOf("\n"))
  assert.ok(range, "expected the procedure to fold")
  assert.equal(source.slice(range!.from, range!.to), "\n    puts $a\n")
})
