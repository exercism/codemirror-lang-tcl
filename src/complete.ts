import {syntaxTree} from "@codemirror/language"
import {
  Completion,
  CompletionContext,
  CompletionResult,
  CompletionSource,
  snippetCompletion
} from "@codemirror/autocomplete"
import type {SyntaxNode, Tree} from "@lezer/common"
import type {Text} from "@codemirror/state"

/// Snippets for the constructs written most often in Tcl.
export const snippets: readonly Completion[] = [
  snippetCompletion("proc ${name} {${args}} {\n\t${}\n}", {label: "proc", detail: "definition", type: "keyword"}),
  snippetCompletion("if {${condition}} {\n\t${}\n}", {label: "if", detail: "block", type: "keyword"}),
  snippetCompletion("if {${condition}} {\n\t${}\n} else {\n\t${}\n}", {label: "if", detail: "/ else block", type: "keyword"}),
  snippetCompletion("if {${condition}} {\n\t${}\n} elseif {${condition}} {\n\t${}\n} else {\n\t${}\n}", {label: "if", detail: "/ elseif / else block", type: "keyword"}),
  snippetCompletion("for {set ${i} 0} {$${i} < ${n}} {incr ${i}} {\n\t${}\n}", {label: "for", detail: "loop", type: "keyword"}),
  snippetCompletion("foreach ${item} ${list} {\n\t${}\n}", {label: "foreach", detail: "loop", type: "keyword"}),
  snippetCompletion("while {${condition}} {\n\t${}\n}", {label: "while", detail: "loop", type: "keyword"}),
  snippetCompletion("switch -- ${value} {\n\t${pattern} {\n\t\t${}\n\t}\n\tdefault {\n\t\t${}\n\t}\n}", {label: "switch", detail: "block", type: "keyword"}),
  snippetCompletion("namespace eval ${name} {\n\t${}\n}", {label: "namespace", detail: "eval block", type: "keyword"}),
  snippetCompletion("dict for {${key} ${value}} ${dict} {\n\t${}\n}", {label: "dict", detail: "for loop", type: "keyword"}),
  snippetCompletion("try {\n\t${}\n} on error {${message}} {\n\t${}\n}", {label: "try", detail: "/ on error", type: "keyword"})
]

// The branches of an `if`, offered after its first body.
const ifBranches: readonly Completion[] = [
  snippetCompletion("elseif {${condition}} {\n\t${}\n}", {label: "elseif", detail: "block", type: "keyword"}),
  snippetCompletion("else {\n\t${}\n}", {label: "else", detail: "block", type: "keyword"}),
  ...["elseif", "else", "then"].map(label => ({label, type: "keyword"}))
]

/// The commands `tclsh` starts with. Tk's are not here: a script that has them
/// has loaded a package to get them, and a script that has not would be
/// offered a command it cannot run.
export const commands = [
  "after", "append", "apply", "array", "binary", "break", "catch", "cd",
  "chan", "clock", "close", "concat", "continue", "coroutine", "dict", "encoding",
  "eof", "error", "eval", "exec", "exit", "expr", "fblocked", "fconfigure",
  "fcopy", "file", "fileevent", "flush", "for", "foreach", "format", "gets",
  "glob", "global", "history", "if", "incr", "info", "interp", "join",
  "lappend", "lassign", "lindex", "linsert", "list", "llength", "lmap",
  "load", "lpop", "lrange", "lremove", "lrepeat", "lreplace", "lreverse",
  "lsearch", "lseq", "lset", "lsort", "namespace", "open", "package", "pid",
  "proc", "puts", "pwd", "read", "regexp", "regsub", "rename", "return",
  "scan", "seek", "set", "socket", "source", "split", "string", "subst",
  "switch", "tailcall", "tell", "throw", "time", "timerate", "trace", "try", "unload",
  "unset", "update", "uplevel", "upvar", "variable", "vwait", "while", "yield",
  "yieldto", "zlib", "oo::class", "oo::define", "oo::object"
]

const commandOptions: readonly Completion[] = [
  ...snippets,
  ...commands.map(label => ({label, type: "function"}))
]

const words = (list: string) => list.split(" ")

// The first word after these commands picks what the command does.
const subcommands: {[command: string]: string[]} = {
  string: words("cat compare equal first index insert is last length map match range repeat replace reverse tolower totitle toupper trim trimleft trimright wordend wordstart"),
  dict: words("append create exists filter for get getdef getwithdefault incr info keys lappend map merge remove replace set size unset update values with"),
  array: words("anymore default donesearch exists for get names nextelement set size startsearch statistics unset"),
  info: words("args body class cmdcount commands complete coroutine default errorstack exists frame functions globals hostname level library loaded locals nameofexecutable object patchlevel procs script sharedlibextension tclversion vars"),
  file: words("atime attributes channels copy delete dirname executable exists extension isdirectory isfile join link lstat mkdir mtime nativename normalize owned pathtype readable readlink rename rootname separator size split stat system tail tempdir tempfile type volumes writable"),
  namespace: words("children code current delete ensemble eval exists export forget import inscope origin parent path qualifiers tail unknown upvar which"),
  clock: words("add clicks format microseconds milliseconds scan seconds"),
  chan: words("blocked close configure copy create eof event flush gets names pending pipe pop postevent push puts read seek tell truncate"),
  binary: words("decode encode format scan")
}

// The classes `string is` can test for.
const stringClasses = words("alnum alpha ascii boolean control dict digit double entier false graph integer list lower print punct space true upper wideinteger wordchar xdigit")

// The switches each command takes, offered once a `-` has been typed.
const switches: {[command: string]: string[]} = {
  lsort: words("-ascii -dictionary -integer -real -command -increasing -decreasing -indices -index -stride -nocase -unique"),
  lsearch: words("-exact -glob -regexp -sorted -all -inline -not -start -index -subindices -nocase -ascii -dictionary -integer -real -increasing -decreasing -bisect"),
  regexp: words("-nocase -all -inline -indices -line -linestop -lineanchor -expanded -start -about --"),
  regsub: words("-all -nocase -expanded -line -linestop -lineanchor -start -command --"),
  switch: words("-exact -glob -regexp -nocase -matchvar -indexvar --"),
  string: words("-nocase -length -strict -failindex"),
  puts: words("-nonewline"),
  unset: words("-nocomplain --"),
  return: words("-code -level -errorcode -errorinfo -options"),
  glob: words("-directory -join -nocomplain -path -tails -types --"),
  lseq: words("-to -count -by"),
  join: [],
  error: []
}

// The functions and the word operators of `expr`.
const exprOptions: readonly Completion[] = [
  ...words("abs acos asin atan atan2 bool ceil cos cosh double entier exp floor fmod hypot int isinf isnan isqrt log log10 max min pow rand round sin sinh sqrt srand tan tanh wide")
    .map(label => ({label, type: "function"})),
  ...words("eq ne in ni true false").map(label => ({label, type: "keyword"}))
]

const commandNodes = new Set([
  "Command", "ProcCommand", "IfCommand", "WhileCommand", "ForCommand", "ForeachCommand",
  "ExprCommand", "SetCommand", "NamespaceCommand"
])

// Where a name is being declared, so there is nothing to offer.
const declaring = new Set(["ProcName", "Params", "NamespaceName", "VarList"])

function text(doc: Text, node: SyntaxNode) {
  return doc.sliceString(node.from, node.to)
}

// The body of `proc` and of `namespace eval` is the last word of the command.
function isProcBody(node: SyntaxNode) {
  return node.name == "BracedWord" && node.parent?.name == "ProcCommand" && !node.nextSibling
}

function isNamespaceBody(node: SyntaxNode) {
  return node.name == "BracedWord" && node.parent?.name == "NamespaceCommand" &&
    !!node.parent.getChild("eval") && !node.nextSibling
}

// The names in a word that names variables: one name, or a braced list of
// them. An array element counts as its array, and a name built from a
// substitution can't be known.
function namesIn(doc: Text, node: SyntaxNode | null | undefined, before = Infinity): string[] {
  if (!node || node.to > before) return []
  const inner = node.firstChild
  if ((node.name == "VarList" || node.name == "VariableDefinition") && !inner?.nextSibling &&
      (inner?.name == "BracedList" || inner?.name == "QuotedWord")) node = inner
  let value = text(doc, node)
  if (node.name == "BracedWord" || node.name == "BracedList" || node.name == "QuotedWord") value = value.slice(1, -1)
  return value.split(/\s+/)
    .map(name => name.replace(/\(.*$/, ""))
    .filter(name => name && !/[$[\]{}"\\]/.test(name))
}

// The names declared by one command: by `set`, `foreach` and the commands
// that write to a variable named in one of their words. A name counts once
// the word that holds it is written, so the body of a `foreach` sees its
// loop variables.
function declared(doc: Text, command: SyntaxNode, before: number): string[] {
  if (command.name == "SetCommand") return namesIn(doc, command.getChild("VariableDefinition"), before)
  if (command.name == "ForeachCommand") return namesIn(doc, command.getChild("VarList"), before)
  if (command.name != "Command") return []
  const name = command.firstChild
  if (name?.name != "CommandName") return []
  const args: SyntaxNode[] = []
  for (let ch = name.nextSibling; ch; ch = ch.nextSibling) args.push(ch)
  const at = (...indices: number[]) => indices.flatMap(i => namesIn(doc, args[i], before))
  switch (text(doc, name)) {
    case "global": return at(...args.keys())
    case "variable": return at(...[...args.keys()].filter(i => i % 2 == 0))
    case "upvar": {
      // A level is optional, and the names come in pairs after it: the
      // caller's name, then the local one.
      const start = args.length % 2
      return at(...[...args.keys()].filter(i => i > start && (i - start) % 2 == 1))
    }
    case "lassign": return at(...[...args.keys()].slice(1))
    case "scan": return at(...[...args.keys()].slice(2))
    case "incr": case "append": case "lappend": case "lmap": return at(0)
    case "gets": case "catch": return at(1)
    case "array": return args[0] && text(doc, args[0]) == "set" ? at(1) : []
    case "dict": {
      const sub = args[0] ? text(doc, args[0]) : ""
      return /^(set|unset|lappend|append|incr|for|map|update|with)$/.test(sub) ? at(1) : []
    }
  }
  return []
}

// The parameter names of a `proc`, from `{a {b 1} args}` or a bare `args`.
function parameters(doc: Text, proc: SyntaxNode): string[] {
  const params = proc.getChild("Params")?.firstChild
  if (!params) return []
  if (params.name != "BracedList") return namesIn(doc, params)
  const out: string[] = []
  for (let ch = params.firstChild; ch; ch = ch.nextSibling) {
    if (ch.name == "ListWord") out.push(text(doc, ch))
    else if (ch.name == "BracedList") {
      const first = ch.getChild("ListWord")
      if (first) out.push(text(doc, first))
    }
  }
  return out
}

// The variables a scope declares before `before`. A nested `proc` or
// `namespace eval` body keeps its variables to itself.
function scopeVariables(doc: Text, scope: SyntaxNode, before: number, out: Set<string>) {
  const walk = (node: SyntaxNode) => {
    for (let ch = node.firstChild; ch && ch.from < before; ch = ch.nextSibling) {
      if (ch.name == "Comment" || isProcBody(ch) || isNamespaceBody(ch)) continue
      if (commandNodes.has(ch.name)) for (const name of declared(doc, ch, before)) out.add(name)
      walk(ch)
    }
  }
  walk(scope)
}

// The variables in scope at a node. A `proc` body sees its parameters and its
// own variables, and nothing from outside it unless it says `global` or
// `upvar`. A `namespace eval` body sees the variables around it as well.
function variablesAt(doc: Text, node: SyntaxNode, before: number): string[] {
  const out = new Set<string>()
  for (let p: SyntaxNode | null = node; p; p = p.parent) {
    if (isProcBody(p)) {
      for (const name of parameters(doc, p.parent!)) out.add(name)
      scopeVariables(doc, p, before, out)
      break
    }
    if (isNamespaceBody(p) || p.name == "Script") scopeVariables(doc, p, before, out)
  }
  return [...out]
}

// The namespaces a node sits in, outermost first.
function namespacesAround(doc: Text, node: SyntaxNode): string[] {
  const out: string[] = []
  for (let p = node.parent; p; p = p.parent) {
    if (isNamespaceBody(p)) {
      const name = p.parent!.getChild("NamespaceName")
      if (name) out.unshift(text(doc, name).replace(/^::/, ""))
    }
  }
  return out
}

// Every proc and namespace in the file. A proc can be called from anywhere
// once it is defined, and Tcl defines them all before a script's last line
// runs. A proc inside `namespace eval` is offered by its own name and by its
// qualified name.
function fileNames(doc: Text, tree: Tree): Completion[] {
  const procs = new Set<string>()
  const namespaces = new Set<string>()
  tree.iterate({
    enter(ref) {
      if (ref.name == "ProcCommand") {
        const nameNode = ref.node.getChild("ProcName")
        if (!nameNode) return
        const name = text(doc, nameNode)
        procs.add(name)
        const around = namespacesAround(doc, ref.node)
        if (around.length && !name.startsWith("::")) procs.add([...around, name].join("::"))
      } else if (ref.name == "NamespaceName") {
        namespaces.add(text(doc, ref.node).replace(/^::/, ""))
      }
    }
  })
  return [
    ...[...procs].filter(name => !/[$[]/.test(name)).map(label => ({label, type: "function", boost: 1})),
    ...[...namespaces].filter(name => !/[$[]/.test(name)).map(label => ({label, type: "namespace"}))
  ]
}

const variableOptions = (names: string[]) => names.map(label => ({label, type: "variable", boost: 2}))

function dedupe(options: readonly Completion[]): Completion[] {
  const seen = new Set<string>()
  return options.filter(o => {
    const key = o.label + "\u0000" + (o.detail ?? "")
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

// What the cursor stands in, read from the nodes above it.
function contextOf(node: SyntaxNode): "comment" | "string" | "expr" | "declaring" | "definition" | "code" {
  for (let p: SyntaxNode | null = node; p; p = p.parent) {
    if (p.name == "Comment") return "comment"
    if (p.name == "QuotedWord") return "string"
    if (p.name == "BracedExpr" || p.name == "ExprWord" || p.name == "FunctionName") return "expr"
    if (declaring.has(p.name)) return "declaring"
    if (p.name == "VariableDefinition") return "definition"
    if (p.name == "CommandSubstitution" || p.name == "BracedWord" || commandNodes.has(p.name)) return "code"
  }
  return "code"
}

// The command a word belongs to, and which of its words it is: 0 for the
// command's name.
function wordOf(node: SyntaxNode): {command: SyntaxNode, index: number} | null {
  for (let p: SyntaxNode | null = node; p?.parent; p = p.parent) {
    if (commandNodes.has(p.parent.name)) {
      let index = 0
      for (let ch = p.prevSibling; ch; ch = ch.prevSibling) index++
      return {command: p.parent, index}
    }
    if (p.name == "CommandSubstitution" || p.name == "BracedWord") return null
  }
  return null
}

/// Completion for Tcl: the built-in commands and their subcommands and
/// switches, snippets, the functions of `expr`, and the procs, namespaces and
/// variables declared in the file. A variable is offered in the scope that
/// declares it, once it has been declared, and after a `$`. Nothing is
/// offered in comments, and inside a quoted string only after a `$`.
export const tclCompletion: CompletionSource = (context: CompletionContext): CompletionResult | null => {
  const {state, pos} = context
  const doc = state.doc
  const tree = syntaxTree(state)
  const here = tree.resolveInner(pos, -1)
  const where = contextOf(here)
  if (where == "comment") return null

  const dollar = context.matchBefore(/\$[\w:]*$/)
  if (dollar) {
    return {from: dollar.from + 1, options: variableOptions(variablesAt(doc, here, dollar.from)), validFor: /^[\w:]*$/}
  }
  if (where == "string" || where == "declaring") return null

  const word = context.matchBefore(/[\w:\-]*$/)!
  if (word.from == word.to && !context.explicit) return null
  const result = (options: readonly Completion[]): CompletionResult =>
    ({from: word.from, options: dedupe(options), validFor: /^[\w:\-]*$/})

  if (where == "expr") return result(exprOptions)
  const variables = variableOptions(variablesAt(doc, here, word.from))
  if (where == "definition") return result(variables)

  // Find the word being typed. With nothing typed yet, it is the word after
  // the last one on the line, or the name of a new command.
  let found: {command: SyntaxNode, index: number} | null
  if (word.from < word.to) {
    found = wordOf(tree.resolveInner(word.from, 1))
  } else {
    const line = doc.lineAt(pos)
    const before = doc.sliceString(line.from, pos).replace(/[ \t]+$/, "")
    if (!before || /[;[{]$/.test(before)) found = null
    else {
      const last = wordOf(tree.resolveInner(line.from + before.length, -1))
      found = last && {command: last.command, index: countChildren(last.command)}
    }
  }

  const names = fileNames(doc, tree)
  if (!found || found.index == 0) return result([...commandOptions, ...names, ...variables])

  const {command, index} = found
  const commandName = command.firstChild ? text(doc, command.firstChild) : ""
  const typed = doc.sliceString(word.from, word.to)
  if (command.name == "IfCommand") return result([...ifBranches, ...names, ...variables])
  if (typed.startsWith("-")) {
    const list = own(switches, commandName)
    return list ? result(list.map(label => ({label, type: "property"}))) : null
  }
  const subs = index == 1 ? own(subcommands, commandName) : undefined
  if (subs) return result(subs.map(label => ({label, type: "method"})))
  const argument = (i: number) => {
    let ch = command.firstChild
    for (let n = 0; ch && n < i; n++) ch = ch.nextSibling
    return ch ? text(doc, ch) : ""
  }
  if (commandName == "string" && index == 2 && argument(1) == "is") {
    return result(stringClasses.map(label => ({label, type: "constant"})))
  }
  return result([...variables, ...names])
}

// A command named `toString` or `constructor` would otherwise find the
// methods every JavaScript object inherits.
function own<T>(table: {[key: string]: T}, key: string): T | undefined {
  return Object.prototype.hasOwnProperty.call(table, key) ? table[key] : undefined
}

function countChildren(node: SyntaxNode) {
  let n = 0
  for (let ch = node.firstChild; ch; ch = ch.nextSibling) n++
  return n
}
