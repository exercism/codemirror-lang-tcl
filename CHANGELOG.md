## 1.0.2

Completion now works after a command named like a property of a JavaScript object, such as `constructor` or `toString`.
Before, the lookups for a command's subcommands and switches found the methods every JavaScript object inherits, called `map` on them and threw.

## 1.0.1

The README is restructured. This release is the first published from GitHub Actions, with npm provenance.

## 1.0.0

This is Exercism's first release of the package, published as
`@exercism/codemirror-lang-tcl`. It adds completion of the built-in commands and
their subcommands, `expr` functions, snippets, and the procs, namespaces and
variables declared in the file.

## 0.1.2 (2026-08-12)

A comment that ends on a backslash threw `Token end out of bounds` out of the
parse. A backslash in a comment escapes the character after it, and the scanner
counted two characters whether or not the second one was there, so a file ending
on the backslash gave a token ending past its own input and Lezer refused it.

That is the ordinary state of a comment while somebody is still typing it, and
CodeMirror parses from an idle callback where nothing catches a throw, so
highlighting stopped until the page was reloaded. Every prefix of a Tcl source
now parses, and a test holds it there.

A backslash before a carriage return counted three characters the same way,
which is right for the CRLF it was written for and wrong for a lone CR.

## 0.1.1 (2026-08-06)

The repository link, which npm renders as a link and a browser cannot follow
with `git+` in front of it.

## 0.1.0 (2026-08-06)

First release. A Lezer grammar for Tcl, written from scratch against the twelve
rules of `Tcl(n)`, with highlighting, indentation, folding and completion for
the commands `tclsh` starts with.

99.00% of the 1359 Tcl snippets CodinCod keeps parse with no error node, and
96.41% of the Tcl core, Tk, tcllib and tklib.
