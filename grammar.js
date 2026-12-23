/**
 * @file Tree-sitter grammar for Askem
 * @license MIT
 *
 * Reverse-engineered from the Askem TextMate grammar (source.askem).
 * The TextMate grammar only tokenizes; this file defines an actual
 * context-free grammar (statements, expressions, precedence) consistent
 * with every construct that grammar highlights:
 *   - line comments: #...
 *   - uses/package <namespace> directives (to end of line)
 *   - export? (struct|enum) Name { ... }
 *   - export? (set|const) Name = expr
 *   - fn name(params) -> type? { ... }
 *   - control keywords: if else while loop for in inspect is break continue return
 *   - primitive types: i32 u32 u8 u16 i8 i16 f32 bool str array map any
 *   - statements anywhere, including the top level of a script
 *   - namespaced calls: foo.bar(...)
 *   - literals: decimal, hex and binary ints, float, true/false, nil, "strings"
 *   - operators: and or ! == != < > <= >= + - * / % & | ^ ~ << >> and the
 *     compound forms; .. and ..= in `for`
 */

/* eslint-disable arrow-parens */

const PREC = {
  ASSIGN: 1,
  OR: 2,
  AND: 3,
  EQUALITY: 4,
  RELATIONAL: 5,
  // Bitwise operators bind tighter than comparisons.
  BIT_OR: 6,
  BIT_XOR: 7,
  BIT_AND: 8,
  SHIFT: 9,
  ADDITIVE: 10,
  MULTIPLICATIVE: 11,
  UNARY: 12,
  CALL: 13,
  FIELD: 14,
  INDEX: 15,
};

module.exports = grammar({
  name: "askem",

  extras: ($) => [/\s/, $.comment],

  word: ($) => $.identifier,

   conflicts: ($) => [[$.block, $.map_literal]],

  inline: ($) => [$._statement, $._expression],

  rules: {
    source_file: ($) => repeat($._top_level_item),

    _top_level_item: ($) =>
      choice(
        $.uses_directive,
        $.package_directive,
        $.struct_declaration,
        $.enum_declaration,
        $.function_declaration,
        $._statement
      ),

    // ---------------------------------------------------------------
    // Comments
    // ---------------------------------------------------------------
    comment: (_) => token(seq("#", /.*/)),

    // ---------------------------------------------------------------
    // Directives: `uses foo.bar` / `package foo`
    // ---------------------------------------------------------------
    // A `{` right after the path is the import list, not a block.
    uses_directive: ($) =>
      prec.right(
        seq(
          "uses",
          field("path", $.namespace_path),
          optional(
            seq("{", sep(",", $.identifier), optional(","), "}")
          )
        )
      ),
    package_directive: ($) => seq("package", field("path", $.namespace_path)),

    namespace_path: ($) => seq($.identifier, repeat(seq(".", $.identifier))),

    // ---------------------------------------------------------------
    // Struct / enum declarations
    // ---------------------------------------------------------------
    struct_declaration: ($) =>
      seq(
        optional(field("export", "export")),
        "struct",
        field("name", $.identifier),
        field("body", $.struct_body)
      ),

    struct_body: ($) =>
      seq("{", repeat(seq($.field_declaration, optional(","))), "}"),

    field_declaration: ($) =>
      seq(field("name", $.identifier), ":", field("type", $._type)),

    enum_declaration: ($) =>
      seq(
        optional(field("export", "export")),
        "enum",
        field("name", $.identifier),
        field("body", $.enum_body)
      ),

    enum_body: ($) =>
      seq("{", sep(",", $.enum_variant), optional(","), "}"),

    enum_variant: ($) =>
      seq(
        field("name", $.identifier),
        optional(seq("(", sep(",", $._type), ")"))
      ),

    // ---------------------------------------------------------------
    // Bindings: `set`/`const` at top level or as a statement
    // ---------------------------------------------------------------
    const_declaration: ($) =>
      seq(
        optional(field("export", "export")),
        field("kind", choice("set", "const")),
        field("name", $.identifier),
        optional(seq(":", field("type", $._type))),
        optional(seq("=", field("value", $._expression))),
        optional(";")
      ),

    // ---------------------------------------------------------------
    // Functions
    // ---------------------------------------------------------------
    function_declaration: ($) =>
      seq(
        optional(field("export", "export")),
        "fn",
        field("name", $.identifier),
        field("parameters", $.parameter_list),
        optional(seq("->", field("return_type", $._type))),
        field("body", $.block)
      ),

    parameter_list: ($) => seq("(", sep(",", $.parameter), optional(","), ")"),

    parameter: ($) =>
      seq(
        field("name", $.identifier),
        optional(seq(":", field("type", $._type)))
      ),

    // ---------------------------------------------------------------
    // Types
    // ---------------------------------------------------------------
    _type: ($) => choice($.primitive_type, $.identifier),

    primitive_type: (_) =>
      choice(
        "i32", "u32", "u8", "u16", "i8", "i16",
        "f32", "bool", "str", "array", "map", "any"
      ),

    // ---------------------------------------------------------------
    // Statements
    // ---------------------------------------------------------------
    block: ($) => seq("{", repeat($._statement), "}"),

    _statement: ($) =>
      choice(
        $.const_declaration,
        $.assignment_statement,
        $.if_statement,
        $.inspect_statement,
        $.while_statement,
        $.loop_statement,
        $.for_statement,
        $.break_statement,
        $.continue_statement,
        $.return_statement,
        $.expression_statement,
        $.block
      ),

    expression_statement: ($) => seq($._expression, optional(";")),

    assignment_statement: ($) =>
      prec.right(
        PREC.ASSIGN,
        seq(
          field("left", $._expression),
          field(
            "operator",
            choice("=", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "<<=", ">>=")
          ),
          field("right", $._expression),
          optional(";")
        )
      ),

    if_statement: ($) =>
      prec.right(
        seq(
          "if",
          field("condition", $._expression),
          field("consequence", $.block),
          optional(
            seq("else", field("alternative", choice($.if_statement, $.block)))
          )
        )
      ),

    inspect_statement: ($) =>
      seq(
        "inspect",
        field("target", $._expression),
        "{",
        repeat(seq(choice($.inspect_arm, $.inspect_else), optional(","))),
        "}"
      ),

    inspect_arm: ($) =>
      seq("is", field("pattern", $.identifier), "=>", field("body", $.block)),

    inspect_else: ($) => seq("else", "=>", field("body", $.block)),

    while_statement: ($) =>
      seq("while", field("condition", $._expression), field("body", $.block)),

    loop_statement: ($) => seq("loop", field("body", $.block)),

    for_statement: ($) =>
      seq(
        "for",
        field("loop_variable", $.identifier),
        "in",
        field("start", $._expression),
        field("op", choice("..", "..=")),
        field("end", $._expression),
        field("body", $.block)
      ),

    break_statement: ($) => seq("break", optional(";")),

    continue_statement: ($) => seq("continue", optional(";")),

    return_statement: ($) =>
      prec.right(
        1,
        seq("return", optional(field("value", $._expression)), optional(";"))
      ),

    // ---------------------------------------------------------------
    // Expressions
    // ---------------------------------------------------------------
    _expression: ($) =>
      choice(
        $.binary_expression,
        $.unary_expression,
        $.call_expression,
        $.field_expression,
        $.index_expression,
        $.parenthesized_expression,
        $.identifier,
        $._literal
      ),

    parenthesized_expression: ($) => seq("(", $._expression, ")"),

    unary_expression: ($) =>
      prec(
        PREC.UNARY,
        seq(field("operator", choice("!", "-", "~")), field("argument", $._expression))
      ),

    binary_expression: ($) => {
      const table = [
        [PREC.OR, "or"],
        [PREC.AND, "and"],
        [PREC.EQUALITY, choice("==", "!=")],
        [PREC.RELATIONAL, choice("<", ">", "<=", ">=")],
        [PREC.BIT_OR, "|"],
        [PREC.BIT_XOR, "^"],
        [PREC.BIT_AND, "&"],
        [PREC.SHIFT, choice("<<", ">>")],
        [PREC.ADDITIVE, choice("+", "-")],
        [PREC.MULTIPLICATIVE, choice("*", "/", "%")],
      ];

      return choice(
        ...table.map(([precedence, operator]) =>
          prec.left(
            precedence,
            seq(
              field("left", $._expression),
              field("operator", operator),
              field("right", $._expression)
            )
          )
        )
      );
    },

    field_expression: ($) =>
      prec(
        PREC.FIELD,
        seq(field("object", $._expression), ".", field("field", $.identifier))
      ),

    index_expression: ($) =>
      prec(
        PREC.INDEX,
        seq(
          field("object", $._expression),
          "[",
          field("index", $._expression),
          "]"
        )
      ),

    array_literal: ($) =>
      seq("[", sep(",", $._expression), optional(","), "]"),

    map_literal: ($) =>
      seq(
        "{",
        sep(",", seq(field("key", $._expression), ":", field("value", $._expression))),
        optional(","),
        "}"
      ),

    call_expression: ($) =>
      prec(
        PREC.CALL,
        seq(
          field(
            "function",
            choice($.identifier, $.field_expression)
          ),
          field("arguments", $.argument_list)
        )
      ),

    argument_list: ($) => seq("(", sep(",", $.argument), optional(","), ")"),

    argument: ($) =>
      choice(
        $._expression,
        seq(field("name", $.identifier), "=", field("value", $._expression))
      ),

    // ---------------------------------------------------------------
    // Literals
    // ---------------------------------------------------------------
    _literal: ($) =>
      choice(
        $.float_literal,
        $.integer_literal,
        $.boolean_literal,
        $.nil_literal,
        $.string_literal,
        $.array_literal,
        $.map_literal
      ),

    float_literal: (_) => /\d+\.\d+/,
    integer_literal: (_) =>
      token(choice(/0[xX][0-9a-fA-F_]+/, /0[bB][01_]+/, /\d+/)),
    boolean_literal: (_) => choice("true", "false"),
    nil_literal: (_) => "nil",

    string_literal: ($) =>
      seq('"', repeat(choice($.string_content, $.escape_sequence)), '"'),

    string_content: (_) => token.immediate(prec(1, /[^"\\]+/)),
    escape_sequence: (_) => token.immediate(seq("\\", /./)),

    // ---------------------------------------------------------------
    // Identifiers
    // ---------------------------------------------------------------
    identifier: (_) => /[a-zA-Z_][a-zA-Z0-9_]*/,
  },
});

/**
 * Helper: comma (or other separator) separated list, zero or more.
 */
function sep(separator, rule) {
  return optional(seq(rule, repeat(seq(separator, rule))));
}
