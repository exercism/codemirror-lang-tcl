// The four questions Tcl's grammar cannot answer, answered by asking the
// parser what it has room for. `tcl.grammar` says what they are; this is how
// each is decided.
//
// One tokenizer produces every piece of a word, because the decisions are the
// same decision seen from different sides. Whether `{` opens a braced word,
// whether `]` closes a command substitution, whether `if` is a conditional and
// whether two characters belong to one word are all the question of where the
// parser stands, and a tokenizer that answered one of them alone would have to
// guess at the rest.

import {ExternalTokenizer, InputStream, Stack} from "@lezer/lr"
import {
  AddOp,
  AndOp,
  BitAndOp,
  BitNotOp,
  BitOrOp,
  BitXorOp,
  Colon,
  Comma,
  Comment,
  CompareOp,
  Else,
  Eval,
  Elseif,
  EqualOp,
  Expansion,
  Expr,
  For,
  Foreach,
  If,
  InOp,
  MulOp,
  Namespace,
  NotOp,
  Number,
  Option,
  OrOp,
  PowOp,
  Proc,
  Question,
  Set,
  ShiftOp,
  StringOp,
  Terminator,
  Text,
  Then,
  While,
  braceClose,
  braceOpen,
  bracketClose,
  bracketOpen,
  lineBreak,
  noSpace,
  parenClose,
  parenOpen,
  quoteClose,
  quoteOpen
} from "./parser.terms.js"

const tab = 9,
  lineFeed = 10,
  carriage = 13,
  space = 32,
  bang = 33,
  quote = 34,
  hash = 35,
  dollar = 36,
  percent = 37,
  amp = 38,
  parenL = 40,
  parenR = 41,
  star = 42,
  plus = 43,
  comma = 44,
  dash = 45,
  slash = 47,
  zero = 48,
  nine = 57,
  colon = 58,
  semi = 59,
  lt = 60,
  eq = 61,
  gt = 62,
  question = 63,
  bracketL = 91,
  backslash = 92,
  bracketR = 93,
  caret = 94,
  underscore = 95,
  braceL = 123,
  pipe = 124,
  braceR = 125,
  tilde = 126

function isBlank(ch: number) {
  return ch == space || ch == tab || ch == carriage
}

function isDigit(ch: number) {
  return ch >= zero && ch <= nine
}

function isLetter(ch: number) {
  return (ch >= 65 && ch <= 90) || (ch >= 97 && ch <= 122)
}

// What may follow a `$` and still be a variable. Anything else leaves the `$`
// an ordinary character, which is Tcl's own rule and the reason `$` alone
// prints a dollar sign.
function isNameChar(ch: number) {
  return (
    isDigit(ch) ||
    (ch >= 65 && ch <= 90) ||
    (ch >= 97 && ch <= 122) ||
    ch == underscore ||
    ch == colon
  )
}

// Where Tcl considers a word to begin: at the start of the script, after
// whitespace or a terminator, and inside anything that opens a script or an
// index of its own. A brace or a quote anywhere else is a letter.
function startsWord(ch: number) {
  return (
    ch < 0 ||
    isBlank(ch) ||
    ch == lineFeed ||
    ch == semi ||
    ch == bracketL ||
    ch == braceL ||
    ch == braceR ||
    ch == parenL
  )
}

// Where a word cannot carry on: the pieces of one have to touch, so anything
// with whitespace or a terminator behind it starts a word of its own.
function separated(ch: number) {
  return ch < 0 || isBlank(ch) || ch == lineFeed || ch == semi
}

// The characters a run of ordinary text stops at. Each of them either means
// something here or means something to the tokenizer's next turn, which will
// hand it back as text if it turns out to mean nothing.
function stopsText(ch: number) {
  return (
    ch < 0 ||
    isBlank(ch) ||
    ch == lineFeed ||
    ch == semi ||
    ch == backslash ||
    ch == dollar ||
    ch == bracketL ||
    ch == bracketR ||
    ch == braceL ||
    ch == braceR ||
    ch == parenL ||
    ch == parenR ||
    ch == quote
  )
}

// A word that is a command only where a command may start, and an operator
// that is a word. Both are settled the same way: the tokenizer offers the
// keyword and the parser takes it or does not.
const keywords: {[name: string]: number} = {
  __proto__: null as any,
  proc: Proc,
  if: If,
  elseif: Elseif,
  else: Else,
  then: Then,
  while: While,
  for: For,
  foreach: Foreach,
  expr: Expr,
  set: Set,
  namespace: Namespace,
  eval: Eval,
  eq: StringOp,
  ne: StringOp,
  in: InOp,
  ni: InOp
}

// Longest first, so `**` is a power and not two multiplications.
const operators: [string, number][] = [
  ["**", PowOp],
  ["<<", ShiftOp],
  [">>", ShiftOp],
  ["<=", CompareOp],
  [">=", CompareOp],
  ["==", EqualOp],
  ["!=", EqualOp],
  ["&&", AndOp],
  ["||", OrOp],
  ["*", MulOp],
  ["/", MulOp],
  ["%", MulOp],
  ["+", AddOp],
  ["-", AddOp],
  ["<", CompareOp],
  [">", CompareOp],
  ["&", BitAndOp],
  ["^", BitXorOp],
  ["|", BitOrOp],
  ["!", NotOp],
  ["~", BitNotOp]
]

function startsOperator(ch: number) {
  return (
    ch == star ||
    ch == slash ||
    ch == percent ||
    ch == plus ||
    ch == dash ||
    ch == lt ||
    ch == gt ||
    ch == eq ||
    ch == bang ||
    ch == amp ||
    ch == caret ||
    ch == pipe ||
    ch == tilde
  )
}

export const words = new ExternalTokenizer((input: InputStream, stack: Stack) => {
  const next = input.next
  if (next < 0) return

  // Whitespace, a line continuation and a backslash escape are all the
  // grammar's own tokens, and it reads them the same wherever they fall.
  if (isBlank(next) || next == backslash) return

  // `#` opens a comment where a command may start, and is a letter everywhere
  // else. A comment carries on over a backslash-newline, as the manual says,
  // and stops at the brace that closes the word it is written in: Tcl counts
  // braces before it knows what a comment is, so `{a ;# b}` is a whole word
  // and the comment inside it is three characters long.
  if (next == hash && stack.canShift(Comment)) {
    const braced = stack.canShift(braceClose)
    let depth = 0
    let length = 0
    for (;;) {
      const ch = input.peek(length)
      if (ch < 0 || ch == lineFeed) break
      if (ch == backslash && input.peek(length + 1) == lineFeed) length += 2
      else if (ch == backslash && input.peek(length + 1) == carriage)
        length += input.peek(length + 2) == lineFeed ? 3 : 2
      // A comment that ends on the backslash has nothing left to escape, and a
      // token may not end past the file.
      else if (ch == backslash) length += input.peek(length + 1) < 0 ? 1 : 2
      else if (braced && ch == braceL) (depth++, length++)
      else if (braced && ch == braceR && depth-- == 0) break
      else length++
    }
    input.acceptToken(Comment, length)
    return
  }

  // `{*}` in front of a word spreads it into several. It is the one brace that
  // opens nothing.
  if (
    next == braceL &&
    input.peek(1) == star &&
    input.peek(2) == braceR &&
    startsWord(input.peek(-1)) &&
    stack.canShift(Expansion)
  ) {
    input.acceptToken(Expansion, 3)
    return
  }

  // An index touches the variable it belongs to, so it is offered before the
  // word is allowed to carry on. Everything that closes something is offered
  // there too: a word that could still grow has to be ended by its closer
  // rather than swallow it.
  if (next == parenL && stack.canShift(parenOpen)) return input.acceptToken(parenOpen, 1)
  if (next == parenR && stack.canShift(parenClose)) return input.acceptToken(parenClose, 1)
  if (next == bracketR && stack.canShift(bracketClose)) return input.acceptToken(bracketClose, 1)
  if (next == braceR && stack.canShift(braceClose)) return input.acceptToken(braceClose, 1)
  if (next == quote && stack.canShift(quoteClose)) return input.acceptToken(quoteClose, 1)

  // A terminator ends a command, and inside a quoted word it is a character
  // like any other. Inside an expression it is neither: `expr` reads a line
  // break as the space it would be anywhere else, so a condition may be
  // written over as many lines as it needs, and the grammar skips it.
  if (next == semi || next == lineFeed) {
    if (stack.canShift(Terminator)) return
    if (stack.canShift(lineBreak)) return input.acceptToken(lineBreak, 1)
  }

  // The word under way carries on, because nothing stands between it and what
  // comes next.
  if (stack.canShift(noSpace) && !separated(input.peek(-1))) {
    input.acceptToken(noSpace, 0)
    return
  }

  // What opens a word only opens one at the front of a word. An expression has
  // no words in it, so `{` and `"` open there wherever they are written:
  // `$x=={windows}` is a comparison against a one-word list.
  const opens = startsWord(input.peek(-1)) || !stack.canShift(noSpace)
  if (next == braceL && opens && stack.canShift(braceOpen)) {
    return input.acceptToken(braceOpen, 1)
  }
  if (next == quote && opens && stack.canShift(quoteOpen) && closes(input, quote)) {
    return input.acceptToken(quoteOpen, 1)
  }
  if (next == bracketL && stack.canShift(bracketOpen) && closes(input, bracketL)) {
    return input.acceptToken(bracketOpen, 1)
  }

  // A variable, and a number in an expression, are the grammar's tokens.
  if (next == dollar && (isNameChar(input.peek(1)) || input.peek(1) == braceL)) return
  if (isDigit(next) && stack.canShift(Number)) return

  if (next == comma && stack.canShift(Comma)) return input.acceptToken(Comma, 1)
  if (next == question && stack.canShift(Question)) return input.acceptToken(Question, 1)
  if (next == colon && stack.canShift(Colon)) return input.acceptToken(Colon, 1)

  // A Tk binding is not a script until Tk has put a value in place of every
  // `%x` in it, and the ones it leaves behind are read here: `%%` is a per
  // cent sign and `%#` a serial number, and neither is the modulus they are
  // spelled like. Nothing may follow a modulus that cannot begin an operand.
  if (next != percent || (input.peek(1) != percent && input.peek(1) != hash)) {
    if (startsOperator(next)) {
      for (const [text, term] of operators) {
        if (!matches(input, text)) continue
        if (stack.canShift(term)) return input.acceptToken(term, text.length)
        break
      }
    }
  }

  // Ordinary text. The first character is taken whatever it is, because
  // everything it could have been has been offered and turned down.
  let length = 1
  while (!stopsText(input.peek(length))) length++

  // A word that stands alone may be a command, or one of the operators Tcl
  // spells with letters.
  if (endsWord(input.peek(length))) {
    const term = keywords[input.read(input.pos, input.pos + length)]
    if (term != null && stack.canShift(term)) return input.acceptToken(term, length)
  }

  // `-nocomplain`, `-exact`, `-command`: a switch is how nearly every command
  // in Tcl is told what to do, and it is not the value that follows it. A
  // letter has to come after the dash, so `-1` stays the number it is.
  if (
    next == dash &&
    isLetter(input.peek(1)) &&
    separated(input.peek(-1)) &&
    endsWord(input.peek(length)) &&
    stack.canShift(Option)
  ) {
    return input.acceptToken(Option, length)
  }

  input.acceptToken(Text, length)
  // Contextual, because most of what is decided above is decided by where the
  // parser stands rather than by what the characters are, and `noSpace` has no
  // width: the parser asks again from the same position in a new state, and a
  // cached answer would be the old state's.
}, {contextual: true})

// Whether the character that opens something is ever answered, before the
// brace that closes the word runs out.
//
// A braced word holds no substitutions and no strings: Tcl reads `{a "b}` as
// five characters and complains about nothing. Read as the script it usually
// is, that quote opens a string with no end, and one line of somebody's test
// data would take the rest of the file with it. Looking for the answer first
// costs a scan as long as the word and settles it the way Tcl's own two
// passes do.
function closes(input: InputStream, opener: number) {
  const nests = opener == bracketL
  let brackets = 0
  let braces = 0
  for (let i = 1; i < 4096; i++) {
    const ch = input.peek(i)
    if (ch < 0) return false
    if (ch == backslash) {
      i++
      continue
    }
    // A command substitution holds commands, which hold substitutions of their
    // own. A quoted word holds nothing that can hold a quote, so the first one
    // is the end of it whatever it stands inside.
    if (nests) {
      if (ch == bracketL) brackets++
      else if (ch == bracketR && brackets-- == 0) return true
    } else if (ch == quote) {
      return true
    }
    if (ch == braceL) braces++
    else if (ch == braceR && braces-- == 0) return false
  }
  return true
}

function matches(input: InputStream, text: string) {
  for (let i = 0; i < text.length; i++) if (input.peek(i) != text.charCodeAt(i)) return false
  return true
}

// A keyword is a whole word or it is not a keyword. `iffy` is a command named
// iffy, and `elsewhere` is not an `else`.
function endsWord(ch: number) {
  return separated(ch) || ch == bracketR || ch == braceR
}
