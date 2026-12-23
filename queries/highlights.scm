; highlights.scm for tree-sitter-askem
;
; Capture names follow tree-sitter/Zed conventions and are chosen to
; mirror the original TextMate scopes as closely as possible, e.g.
;   keyword.control.askem        -> @keyword
;   entity.name.type.askem       -> @type
;   entity.name.function.askem   -> @function
;   support.function.builtin     -> @function.builtin
;   variable.other.definition    -> @variable

; Any identifier is a variable unless a later rule says otherwise: the last
; matching rule wins.
(identifier) @variable

; --- Comments ---------------------------------------------------------
(comment) @comment

; --- Directives (uses / package) --------------------------------------
"uses" @keyword
"package" @keyword
(namespace_path (identifier) @namespace)

; --- Declarations -------------------------------------------------------
"export" @keyword
"struct" @keyword
"enum" @keyword
"fn" @keyword
"set" @keyword
"const" @keyword

(struct_declaration name: (identifier) @type)
(enum_declaration name: (identifier) @type)
(enum_variant name: (identifier) @constructor)

(field_declaration name: (identifier) @property)
(parameter name: (identifier) @variable.parameter)

(function_declaration name: (identifier) @function)
(const_declaration name: (identifier) @variable)

; --- Control flow keywords ---------------------------------------------
[
  "if"
  "else"
  "while"
  "loop"
  "for"
  "return"
  "inspect"
  "is"
] @keyword.control

(break_statement) @keyword.control
(continue_statement) @keyword.control

"in" @keyword

; --- Types ---------------------------------------------------------------
(primitive_type) @type.builtin
(field_declaration type: (identifier) @type)
(parameter type: (identifier) @type)
(function_declaration return_type: (identifier) @type)

; --- Literals --------------------------------------------------------------
(integer_literal) @number
(float_literal) @number.float
(boolean_literal) @constant.builtin.boolean
(nil_literal) @constant.builtin

(string_literal) @string
(escape_sequence) @string.escape

; --- Map Literals ----------------------------------------------------------
(map_literal key: (identifier) @property)

; --- Operators ---------------------------------------------------------------
[
  "and"
  "or"
] @keyword.operator

[
  "=="
  "!="
  "<="
  ">="
  "+="
  "-="
  "*="
  "/="
  "%="
  "&="
  "|="
  "^="
  "<<="
  ">>="
  "&"
  "|"
  "^"
  "~"
  "<<"
  ">>"
  "=>"
  ".."
  "..="
  "!"
  "+"
  "-"
  "*"
  "/"
  "%"
  "<"
  ">"
  "="
] @operator

"->" @operator

; --- Punctuation --------------------------------------------------------------
[ "(" ")" "{" "}" "[" "]" ] @punctuation.bracket
[ "," "." ":" ] @punctuation.delimiter

; --- Identifier resolution -------------------------------------------------
; NOTE: capture order matters — Zed/tree-sitter highlighting uses the LAST
; matching pattern for a given node, so these run least-specific to
; most-specific and each later rule intentionally overrides earlier ones
; for the same identifier node.

; 2. A field access (a.b) is a property by default...
(field_expression
  field: (identifier) @property)

; 3. ...unless that field is itself being called (a.b(...)), in which case
;    the object is a namespace and the field is the function being called.
(call_expression
  function: (field_expression
    object: (identifier) @namespace
    field: (identifier) @function.call))

; 4. A bare identifier being called directly (f(...)) is a function call.
(call_expression
  function: (identifier) @function.call)

; 5. An arm of `inspect` names an enum variant.
(inspect_arm pattern: (identifier) @constructor)

; 6. Functions the core, math and std namespaces provide.
((call_expression
  function: (identifier) @function.builtin)
  (#any-of? @function.builtin
    "as_int" "as_float" "as_bool" "type" "len" "to_str"
    "sin" "cos" "tan" "sqrt" "pow" "abs" "min" "max" "floor" "ceil" "round"
    "print" "println" "input" "read_file" "time" "sleep"))
