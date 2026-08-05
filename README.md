# @codincod/codemirror-lang-tcl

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
import {tcl} from "@codincod/codemirror-lang-tcl"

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
