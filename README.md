# @exercism/codemirror-lang-tcl

## This fork

This is Exercism's fork of
[`@codincod/codemirror-lang-tcl`](https://codeberg.org/reeven/codemirror-lang-tcl)
by CodinCod, released under the MIT license. Exercism uses it in the Tcl
editor on [exercism.org](https://exercism.org). Our changes are on the
`main` branch, and are published as `@exercism/codemirror-lang-tcl`.

The fork adds completion to the package:

- The commands that are available when `tclsh` starts, and snippets for `proc`, `if` (with
  `else` and `elseif`), `for`, `foreach`, `while`, `switch`, `namespace eval`,
  `dict for` and `try`.
- The subcommands of `string`, `dict`, `array`, `info`, `file`, `namespace`,
  `clock`, `chan` and `binary`, the classes of `string is`, and the switches
  of `lsort`, `lsearch`, `regexp`, `regsub`, `switch` and a few others once a
  `-` is typed.
- The functions of `expr` inside an expression.
- The procs and namespaces in the file, everywhere. A proc inside
  `namespace eval` is offered by its own name and by its qualified name.
- The variables in scope, once they have been declared. Inside a proc body, completion
  offers its parameters, its own variables, and the names declared with `global`
  or `upvar`. Completion picks up variables from `set`, `foreach`, `lassign`, `incr`,
  `append`, `lappend`, `variable`, `dict for` and a few others.

Completion switches off in comments. Inside a quoted string, variables are offered
after a `$`, and code inside `[...]` is completed like any other code.

To read the declared names from the tree, the grammar gives `set` and
`namespace eval` nodes of their own: `SetCommand` with a `VariableDefinition`,
and `NamespaceCommand` with a `NamespaceName`.


This package implements [Tcl](https://www.tcl-lang.org/) language support for
the [CodeMirror](https://codemirror.net/) code editor: a
[Lezer](https://lezer.codemirror.net/) grammar, highlighting, indentation,
folding and completion for the commands `tclsh` starts with.

The grammar is written from scratch, against the twelve rules of `Tcl(n)`.
There was a Lezer grammar for Tcl on npm before this one, and measured against
the 1359 Tcl snippets [CodinCod](https://codincod.com/) keeps, it left seventy
error nodes in the average file. A tree that is mostly error nodes colours
worse than the CodeMirror 5 stream mode it was meant to replace, which is why
that mode was still in use.

This one reads 99.00% of those snippets with no error node, and 96.41% of the
Tcl core, Tk, tcllib and tklib: 2283 files, 33 MiB.

Written in part for CodinCod, a competitive coding platform, where it colours
the editor people solve puzzles in.

This code is released under an
[MIT license](https://codeberg.org/reeven/codemirror-lang-tcl/src/branch/master/LICENSE).

## Usage

```javascript
import {EditorView, basicSetup} from "codemirror"
import {tcl} from "@exercism/codemirror-lang-tcl"

const view = new EditorView({
  parent: document.body,
  doc: `proc fact {n} {
    if {$n <= 1} {
        return 1
    }
    return [expr {$n * [fact [expr {$n - 1}]]}]
}

puts [fact 10]
`,
  extensions: [basicSetup, tcl()]
})
```

## What a braced word holds

Tcl has no expression syntax and no statement syntax. A script is commands, a
command is words, and what a word means is the business of the command it is
handed to. `{$x + 1}` is an expression to `expr`, a script to `eval`, a
two-element list to `lappend` and eight characters to `string length`, and the
braces are the same braces. No parser can be told which without being told
what every command does.

Four commands are written out in the grammar, because reading their braced
words as anything else colours them wrong: `proc` takes a list of parameters,
and `if`, `while` and `for` take a condition, which is where the operator
table on the `expr` manual page applies.

Every other braced word is read as a script. That is what one is whenever it
is long enough to be worth colouring, and a procedure body left as an opaque
run of characters is the one outcome worse than colouring a list of names as
though the first were a command.

## What the tokenizer decides

Four things a context-free grammar cannot say are settled in `src/tokens.ts`,
each of them by asking the parser what it has room for:

* **A word is a run of pieces that touch.** `a$b[c]d` is one argument and
  `a $b [c] d` is four, so a piece may only join the one before it when
  nothing stands between them.
* **A brace and a quote are only special where a word begins.** `a{b}` is the
  four characters it looks like.
* **A command name is only a command name in the first word of a command.**
  `if` opens a conditional and `lappend l if` appends two letters.
* **`#` opens a comment only where a command may start**, and stops at the
  brace that closes the word it is written in. Tcl counts braces before it
  knows what a comment is, so `{a ;# b}` is a whole word.

Two further things are read the way Tcl's own two passes read them. A quote
that never closes before the enclosing braced word ends is a quote and not the
start of a string, and so is a `[` with no `]` to answer it: a line of
somebody's test data would otherwise take the rest of the file with it.

## Development

```bash
npm install
npm test
```

`npm run corpus` and `npm run gaps` measure the grammar against a directory of
real Tcl and group what it could not parse. Both want
[lezer-survey](https://codeberg.org/reeven/lezer-survey) beside this checkout,
and a corpus of their own: no code ships here that is not ours.
