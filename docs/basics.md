# 1. Language Basics & Structure

Before writing complex interlocking tables, it helps to understand how the Rail Signal Studio lexer and parser read your script. This chapter covers lexical rules, visual code organization, naming rules, literals, and the editor's automatic formatting behavior.

## Contents

- [Script Anatomy & Declaration Order](#script-anatomy--declaration-order)
- [Visual Code Sections (`%%`)](#visual-code-sections-)
- [Comments (`//` and `/* ... */`)](#comments--and---)
- [Identifiers & Fuzzy Matching](#identifiers--fuzzy-matching)
- [Strings, Integers & Time Literals](#strings-integers--time-literals)
- [Operators & Unsupported Symbols](#operators--unsupported-symbols)
- [Semicolons & Auto-Formatting](#semicolons--auto-formatting)

---

## Script Anatomy & Declaration Order

A script consists of **top-level declarations** and **runtime evaluation blocks**:

- **Top-level declarations:** `int`, `enum`, `<EnumName>` typed variables, `group`, `aspect`
- **Runtime blocks:** `mainloop` (or `loop`)

### Important Ordering Rules

1. **Declare `enum` before using its type name:**
   Because the parser processes top-level statements sequentially, an `enum` must appear *before* you declare a variable of that enum type:
   ```text
   // Correct order:
   enum RouteType { MAIN, LOOP_1, LOOP_2 };
   RouteType activeRoute = MAIN;
   ```
   If `RouteType activeRoute = MAIN;` appears above `enum RouteType`, the parser will not recognize `RouteType` as a type yet.
2. **Multiple `mainloop` blocks are allowed:**
   You can place one `mainloop` per section—for instance, one for signal head aspects, a second for junction feathers and matrix stencils, and a third for desk indicator LEDs. They execute sequentially from top to bottom on every 50ms tick.
3. **`label` targets are scoped per `mainloop`:**
   A `jump` inside a `mainloop` can only jump to a `label` defined inside that same `mainloop` block.

---

## Visual Code Sections (`%%`)

Large interlocking scripts become much easier to read when split into visual sections using `%%` at the start of a line:

```text
%% Component Groups
group Shunt { SHUNT_WHITE1, SHUNT_WHITE2 };

%% Aspect Definitions
aspect DANGER {
    unset ALL;
    set RED;
}

%% Interlocking Control
mainloop {
    if Lever1 is 0 {
        aspect DANGER;
    }
}
```

### How Sections Work
- Any line beginning with `%%` renders a glowing blue separator bar across the editor and highlights its line number in the gutter.
- Clicking **+ Section** in the editor header inserts a numbered `%% Section N` header at the cursor.
- Legacy `section "Name";` lines from older scripts are automatically converted to `%% Name` when loaded into the editor.
- **Sections share global scope:** Variables, `enum` types, `group` bundles, and `aspect` blocks declared in one section are accessible in all other sections.

---

## Comments (`//` and `/* ... */`)

Use comments to document signal numbers, track circuits, and interlocking rules. Comments are completely ignored during compilation:

```text
// Full-line comment explaining safety priority
int speedLimit = 45; // Trailing inline comment

/*
   Multi-line block comment:
   Lever 0 = Danger (Red)
   Lever 1 = Caution (Yellow)
   Lever 2 = Proceed (Green)
*/
```

- **Single-line comments (`//`)** ignore everything from `//` to the end of that line.
- **Block comments (`/* ... */`)** can span one or multiple lines. Line numbers are preserved accurately for error reporting even across multi-line comments.
- Inside the `%%` header line itself, everything after `%%` is treated as the section title.

---

## Identifiers & Fuzzy Matching

Identifiers name your lamps, feathers, controls, aspects, groups, enums, variables, and labels.

### Naming Rules
- Valid characters: letters (`A–Z`, `a–z`), digits (`0–9`), and underscores (`_`).
- Identifiers cannot contain spaces unless wrapped in double quotes (used only for control state strings such as `"Left 1"`).

### Case Sensitivity & Smart Matching
- **Keywords** (`aspect`, `mainloop`, `if`, `elif`, `else`, `set`, `unset`, `blink`, `delay`, `resume`, `after`, `nextaction`, `AND`, `OR`, `NOT`, `is`) are **case-insensitive** in the parser.
- **Lamps, feathers, and LEDs** are matched **case-insensitively** against your Signal Creator and Desk definitions (`red`, `Red`, and `RED` all resolve to `RED`).
- **Control IDs, Labels, and States in `is`:**
  When evaluating `<Control> is <Value>`, the runtime normalizes both sides:
  - On the left side, spaces, underscores (`_`), and hyphens (`-`) are ignored, and it matches against **either** the control's Script ID or its Display Label (for example, a switch with label `Track Clear` or ID `TrackSwitch` matches `TrackSwitch` or `TrackClear`).
  - On the right side, spaces, underscores, quotes (`"`, `'`, `` ` ``), and case are ignored (`"Left 1"`, `Left_1`, and `LEFT1` all match a knob state named `Left 1`).

---

## Strings, Integers & Time Literals

### Strings
Double-quoted strings `"..."` are used for:
- Route matrix characters: `set matrix "L2";`, `matrix = "M";`
- Desk control state names containing spaces: `if RouteSelector is "Left 2" { ... }`

> **Note:** Single quotes `'...'` are not string delimiters in the lexer. Always use double quotes `"..."`.

### Integer Numbers
- Numbers must be whole integers (`0`, `1`, `30`, `120`). Decimal literals like `1.5` or `0.5s` are not tokenized as single numbers—always express fractional seconds in integer milliseconds.

### Time Literals (`delay`, `resume after`, vs `blink`)
Pay close attention to how time units are parsed by different commands:

| Command | Supported Formats | Examples | Result |
| :--- | :--- | :--- | :--- |
| **`delay`** | `<seconds>s` or `<ms>` (plain integer) | `delay 2s;` / `delay 500;` | `2000ms` / `500ms` |
| **`resume after`** | `<seconds>s` or `<ms>` (plain integer) | `resume after 5s;` / `resume after 1500;` | `5000ms` / `1500ms` |
| **`blink`** | `<ms>ms` or `<ms>` (plain integer) | `blink YELLOW 400ms;` / `blink YELLOW 400;` | `400ms` half-period |

> **Pitfall Warning:** Do **not** write `delay 500ms;` or `resume after 500ms;`. Because `delay` and `resume after` check whether the token contains the letter `s` to multiply by `1000`, `500ms` would be treated as `500 * 1000` milliseconds! Use `delay 500;` for milliseconds or `delay 2s;` for whole seconds. For `blink`, `400ms` and `400` both work as `400` milliseconds.

---

## Operators & Unsupported Symbols

The lexer recognizes these symbols:

- Braces & Parens: `{`, `}`, `(`, `)`
- Separators & Terminators: `,`, `;`
- Assignment & Comparisons: `=`, `>`, `<`
- Arithmetic signs: `+`, `-`

### Common Mistakes Coming From C / JavaScript / Python
- **Do NOT use `==` or `!=`:** Use `is` and `is NOT` instead.
  - Wrong: `if Lever1 == 0`
  - Right: `if Lever1 is 0`
  - Wrong: `if Gate is != 1`
  - Right: `if Gate is NOT 1`
- **Do NOT use `&&`, `||`, `!`:** Use `AND`, `OR`, `NOT` instead.
- **Do NOT use `>=` or `<=`:** Only strict `>` and `<` are supported (for example, `if speed > 59` instead of `>= 60`).

---

## Semicolons & Auto-Formatting

Simple statements (`set`, `unset`, `aspect <NAME>;`, `matrix = ...;`, `blink`, `delay`, `resume`, `jump`, `goto`, `end`, `int`, and variable assignments) normally end with a semicolon `;`.

The editor provides built-in Quality-of-Life assistance:
- **Auto-closing pairs:** Typing `{`, `(`, `[`, or `"` automatically inserts the matching closing character and places your cursor inside.
- **Smart Enter:** Pressing **Enter** inside `{}` expands into an indented block; pressing **Enter** after a statement missing `;` automatically inserts `;` and preserves indentation.
- **Apply Auto-Fix:** Clicking **Apply** automatically adds missing trailing semicolons on standalone single-line statements before compiling.
- **Tab Indentation:** Pressing **Tab** (when autocomplete is closed) inserts 4 spaces.
