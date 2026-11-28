import {parser} from "./parser.js"
import {
  LRLanguage,
  LanguageSupport,
  continuedIndent,
  delimitedIndent,
  foldInside,
  foldNodeProp,
  indentNodeProp
} from "@codemirror/language"
import {styleTags, tags as t} from "@lezer/highlight"
import {tclCompletion} from "./complete.js"

const braced = "BracedWord BracedList BracedExpr"

export const tclLanguage = LRLanguage.define({
  name: "tcl",
  parser: parser.configure({
    props: [
      indentNodeProp.add({
        [braced]: delimitedIndent({closing: "}"}),
        CommandSubstitution: delimitedIndent({closing: "]"}),
        ArrayIndex: delimitedIndent({closing: ")"}),
        // A command broken over several lines is continued with a backslash,
        // and what follows stands one step in from the command that owns it.
        "Command ProcCommand IfCommand WhileCommand ForCommand ForeachCommand ExprCommand SetCommand NamespaceCommand":
          continuedIndent(),
        Comment: () => null
      }),
      foldNodeProp.add({
        [braced]: foldInside,
        CommandSubstitution: foldInside
      }),
      styleTags({
        "proc": t.definitionKeyword,
        "if elseif else then while for foreach": t.controlKeyword,
        "expr": t.operatorKeyword,
        ExprOp: t.operator,
        "? :": t.controlOperator,
        Number: t.number,
        // A quoted word is a string from one quote to the other, and the
        // substitutions inside it keep their own colours on top of that.
        "QuotedWord/...": t.string,
        Escape: t.escape,
        Comment: t.lineComment,
        // A variable is written `$name`, and the `$` is part of the name
        // rather than an operator on it.
        VariableName: t.variableName,
        BracedVariableName: t.variableName,
        // The name a `proc` is being given, against the names of the commands
        // it is made of.
        "ProcCommand/ProcName/Text": t.function(t.definition(t.variableName)),
        "CommandName/Text": t.function(t.variableName),
        // `set` and `namespace` are commands like any other, and are only
        // written out in the grammar so the names they declare have nodes.
        "set namespace": t.function(t.variableName),
        "VariableDefinition/Text": t.definition(t.variableName),
        "NamespaceName/Text": t.namespace,
        // A switch is how a command is told what to do, and is not the value
        // it is told to do it with.
        Option: t.attributeName,
        // `{*}` spreads a list into the words of a command, which is a thing
        // done to a word rather than a word.
        Expansion: t.modifier,
        "( )": t.paren,
        "[ ]": t.squareBracket,
        "{ }": t.brace,
        ",": t.separator
      })
    ]
  }),
  languageData: {
    closeBrackets: {brackets: ["(", "[", "{", '"']},
    commentTokens: {line: "#"},
    indentOnInput: /^\s*(\}|\]|\))$/,
    wordChars: "$:"
  }
})

export function tcl(): LanguageSupport {
  return new LanguageSupport(tclLanguage, tclLanguage.data.of({autocomplete: tclCompletion}))
}

export {parser}
export {tclCompletion, snippets, commands} from "./complete.js"
