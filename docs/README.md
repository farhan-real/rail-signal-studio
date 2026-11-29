# Rail Signal Scripting Language

Welcome to the complete guide and syntax reference for **Rail Signal Studio**. Whether you are wiring your first two-aspect home signal or designing a multi-route junction interlocking with directional feathers, 5x7 matrix stencils, timed overrides, and panel indicator repeaters, this documentation covers every keyword, operator, and execution rule.

> **New to Rail Signal Studio?** Start with [Your First Signal in 60 Seconds](#your-first-signal-in-60-seconds), then read Chapters 1 through 3 in order. Looking up a specific command? Jump straight to the [Complete Syntax Cheat Sheet](#complete-syntax-cheat-sheet) or use the sidebar search box.

## Contents

- [How the Simulator Executes Scripts](#how-the-simulator-executes-scripts)
- [Your First Signal in 60 Seconds](#your-first-signal-in-60-seconds)
- [Understanding the Two-Part Script Model](#understanding-the-two-part-script-model)
- [Documentation Roadmap](#documentation-roadmap)
- [Complete Syntax Cheat Sheet](#complete-syntax-cheat-sheet)

---

## How the Simulator Executes Scripts

Rail Signal Studio models railway interlocking using a **deterministic 20 TPS (ticks per second) scan engine** decoupled from screen rendering:

1. **Compile Phase (When You Click `Apply`):**
   - The **Lexer** strips `//` and `/* ... */` comments, identifies `%%` visual sections, and tokenizes keywords, identifiers, numbers, time literals, and strings.
   - The **Parser** builds an Abstract Syntax Tree (AST) containing all top-level declarations (`int`, `enum`, `group`, `aspect`) and runtime blocks (`mainloop`).
   - The **Runtime** initializes all variables, groups, and enums, resets active timers, and automatically applies the **first `aspect`** declared in your script as the startup indication.
2. **20 TPS Continuous Clock (Every 50ms):**
   - Every 50 milliseconds, the runtime checks whether a `resume after` latch is active.
   - If not latched, it evaluates every `mainloop` block from top to bottom in the exact order they appear in your script.
   - After evaluating all `mainloop` blocks, it updates all `blink` phases using the system clock (`now % (rate * 2) < rate`).
3. **Instant Control Reactivity:**
   - Moving a lever, turning a rotary knob, flipping a toggle switch, or pressing a pushbutton immediately triggers an evaluation tick (without waiting 50ms) and clears any `resume after nextaction` latch if the input value becomes non-zero.
4. **Hardware-Friendly Diffing:**
   - Calling `aspect PROCEED;` or `set RED;` on every 50ms tick does **not** redraw the SVG canvas unless an individual lamp, feather, LED, or matrix text actually changed state.

---

## Your First Signal in 60 Seconds

Suppose you created a signal head with two lamps (`RED` and `GREEN`) and placed a 2-position lever named `SignalLever` on the Interlocking Control Desk.

Open the **Aspect Logic** drawer (`</>` icon) and enter:

```text
%% Aspect Definitions
aspect DANGER {
    unset ALL;
    set RED;
}

aspect PROCEED {
    unset ALL;
    set GREEN;
}

%% Interlocking Logic
mainloop {
    if SignalLever is 0 {
        aspect DANGER;
    } else {
        aspect PROCEED;
    }
}
```

Click **Apply**:
- Immediately, `SignalLever` is at position `0`, so the signal displays steady **Red** (`DANGER`) and the desk badge reads `DANGER`.
- Click or drag `SignalLever` to position `1`: the signal instantly switches to **Green** (`PROCEED`) and the desk badge updates to `PROCEED`.

---

## Understanding the Two-Part Script Model

Every Rail Signal Studio script separates **what an aspect looks like** from **when that aspect is shown**:

| Layer | Purpose | Example Keywords |
| :--- | :--- | :--- |
| **1. Declarations** | Define reusable presets, data types, and lamp bundles | `aspect`, `int`, `enum`, `group` |
| **2. Evaluation (`mainloop`)** | Continuously inspect desk controls and apply outputs | `mainloop`, `if`, `elif`, `else`, `set`, `unset`, `blink`, `delay`, `resume` |

You can divide a long script into clean visual cards using `%% Section Name` headers, and you can write **multiple `mainloop` blocks** (for example: one for main aspects, one for route feathers and matrix, and one for desk indicator LEDs).

---

## Documentation Roadmap

| Chapter | Focus | Recommended For |
| :--- | :--- | :--- |
| [1. Basics & Structure](basics.md) | Lexical rules, comments, `%%` sections, identifiers, time literals, semicolons | Everyone starting out |
| [2. Aspects, Lamps & Outputs](aspects.md) | `aspect` blocks, `set`, `unset`, `ALL`, `blink`, fail-safe priority order | Learning signal indications |
| [3. Conditions & Interlocking](conditions.md) | `mainloop`, `if`/`elif`/`else`, `is`/`is NOT`, `set` checks, `AND`/`OR`/`NOT` | Writing interlocking rules |
| [4. Variables, Enums & Groups](variables.md) | `int`, `enum`, rotary knob binding, `group` batching, `=` assignments | Scaling multi-route scripts |
| [5. Timing, Delays & Jumps](flow.md) | Non-blocking `delay`, `resume after`, `nextaction`, `label`/`jump`, `end` | Sequences, timers, overrides |
| [6. Lamps, Feathers & Matrix](components.md) | Signal head lamps, single-route feathers, `1x`/`2x` 5x7 route matrix | Junctions & route indicators |
| [7. Desk Controls & Editor](controls.md) | Levers, knobs, switches, buttons, panel LEDs, linter, autocomplete | Control desk & IDE workflow |
| [8. Recipes & Troubleshooting](examples.md) | Complete annotated presets and solutions to common mistakes | Copying proven patterns |

---

## Complete Syntax Cheat Sheet

| Category | Keyword / Construct | Syntax Example | Notes |
| :--- | :--- | :--- | :--- |
| **Structure** | Visual section | `%% Route Interlocking` | Draws a divider card in the editor |
| **Comments** | Single / Multi-line | `// note` or `/* note */` | Ignored during compilation |
| **Definitions** | Aspect preset | `aspect CAUTION { unset ALL; set YELLOW; }` | Static lamp/matrix configuration |
| **Definitions** | Integer variable | `int speed = 45;` | Global integer state |
| **Definitions** | Enum type | `enum Route { MAIN, LOOP };` | Named constants; binds to knobs |
| **Definitions** | Enum variable | `Route active = MAIN;` | Typed state variable |
| **Definitions** | Component group | `group Shunt { W1, W2 };` | Batch lamps, feathers, or LEDs |
| **Execution** | Main scan loop | `mainloop { ... }` | Runs every 50ms (`loop` alias works) |
| **Execution** | Early tick exit | `end;` | Stops current `mainloop` for this tick |
| **Branching** | Conditional block | `if A is 1 { ... } elif B is 2 { ... } else { ... }` | `else if` also supported |
| **Branching** | Label & jump | `label Stop; ... jump Stop;` | `goto` alias works; 120-step guard |
| **Conditions** | Control / var match | `Lever1 is 0` / `Knob is NOT MAIN` | Case-insensitive; ignores `_` and spaces |
| **Conditions** | Numeric compare | `speed > 60` / `speed < 30` | Compares numbers or variables |
| **Conditions** | Output check | `RED set` / `FEATHERS is set` / `aspect is DANGER` | Checks current live lamp/aspect state |
| **Logic** | Boolean ops | `NOT`, `AND`, `OR`, `( ... )` | Precedence: `()` > `NOT` > `AND` > `OR` |
| **Outputs** | Apply aspect | `aspect PROCEED;` | Applies aspect without flicker |
| **Outputs** | Steady on / off | `set RED;` / `unset RED;` / `unset ALL;` | Works on lamps, feathers, LEDs, groups |
| **Outputs** | Blink output | `blink YELLOW 400ms;` | Half-period in ms (`400ms` ON / `400ms` OFF) |
| **Outputs** | Route matrix | `matrix = "L1";` / `set matrix "M";` / `unset matrix;` | `1x` (1 char) or `2x` (2 chars) |
| **Assignment** | Runtime update | `speed = 80;` / `RouteKnob = MAIN;` | Updates vars, controls, or lamps |
| **Timing** | Branch delay | `delay 2s;` | Non-blocking; resets if branch exits |
| **Timing** | Timed latch | `resume after 5s;` | Holds state & blinks for duration |
| **Timing** | Input latch | `resume after nextaction;` | Holds until next non-zero input |