// A grammar meets half-written code every time somebody types. A tokenizer that
// reads one character further than the file goes throws out of the parse rather
// than parsing badly, and CodeMirror runs the parse in an idle callback with
// nothing to catch it, so a single such offset stops highlighting until the page
// is reloaded. Every prefix of a source is a state the file passes through while
// it is being written, so every prefix has to parse.

import {test} from "node:test"
import assert from "node:assert"
import {parser} from "../dist/index.js"

const sources: Record<string, string> = {
  comment: "# a comment ending on a backslash \\\nputs ok\n",
  bracedComment: "proc p {} {\n  # inside a braced word \\\n  puts ok\n}\n",
  continuation: "puts \\\n  one \\\n  two\n",
  substitution: 'set x "[expr {1 + $y}] and ${name}"\n',
  braces: "if {$a eq {b c}} {\n  puts $a\n}\n",
  binding: "bind . <Key-%K> {puts %%}\n",
}

for (const [name, source] of Object.entries(sources)) {
  test(`every prefix of ${name} parses`, () => {
    for (let at = 0; at <= source.length; at++) {
      assert.doesNotThrow(
        () => parser.parse(source.slice(0, at)),
        `prefix of length ${at}: ${JSON.stringify(source.slice(0, at))}`
      )
    }
  })
}
