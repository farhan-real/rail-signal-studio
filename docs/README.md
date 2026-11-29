# Rail Signal Studio

Welcome to the guide and reference for **Rail Signal Studio**. You can use it in two ways:
- **Signal Mode:** Design and script a single railway signal with custom target plates, optical lamps, junction feathers, a 5x7 route matrix, and an interlocking control desk.
- **Network Mode:** Connect multiple named signals on an interactive track map (horizontal or vertical) with switches, routes, moving trains, block occupancy detection, shared station interlock code, and a magnetic multi-window workspace.

> **New here?** Try [Your First Signal in 60 Seconds](#your-first-signal-in-60-seconds) or [Your First Network in 60 Seconds](#your-first-network-in-60-seconds). Use the sidebar search box anytime to look up a keyword or feature.

## Contents

- [How the Simulator Executes Scripts](#how-the-simulator-executes-scripts)
- [Your First Signal in 60 Seconds](#your-first-signal-in-60-seconds)
- [Your First Network in 60 Seconds](#your-first-network-in-60-seconds)
- [Documentation Roadmap](#documentation-roadmap)
- [Complete Syntax Cheat Sheet](#complete-syntax-cheat-sheet)

---

## How the Simulator Executes Scripts

Rail Signal Studio runs on a **deterministic 20 TPS (ticks per second) scan clock** (every 50ms), separate from screen rendering:

1. **Compile Phase (Clicking `Apply`):**
   - The **Lexer** strips comments, marks `%%` sections, and reads keywords, numbers, time literals, dotted references (`next.aspect`, `S1.RED`), and strings.
   - The **Parser** builds an AST of declarations (`int`, `enum`, `group`, `aspect`) and `mainloop` blocks.
   - Each signal initializes its variables and displays its first declared `aspect` on startup.
2. **20 TPS Network & Signal Scan (Every 50ms):**
   - In **Network Mode**, the **Common Interlock** script runs first so station overrides, route rules, and switch positions update immediately.
   - Next, every signal evaluates its own `mainloop` blocks using live switch positions, neighboring signal aspects (`next`, `prev`, `next2`, `prev2`), and block occupancy.
   - If the Interlock script commands an aspect override on a signal during that tick, the signal safely holds that override.
   - Finally, active `blink` timers pulse and auto-running trains advance along track blocks.
3. **Instant Control Reactivity:**
   - Moving a lever, turning a knob, toggling a switch, or clicking a track switch on the map triggers an immediate evaluation tick without waiting 50ms.

---

## Your First Signal in 60 Seconds

In **Signal** mode, open the **Aspect Logic** drawer (`</>`) and enter:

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

Click **Apply**. Moving `SignalLever` between notch `0` and `1` switches the signal immediately between **Red** (`DANGER`) and **Green** (`PROCEED`).

---

## Your First Network in 60 Seconds

1. Click **Network** in the center of the top bar, then pick **Layout: Station Junction & Loop** from the Layout selector on the right.
2. The workspace opens magnetic floating/tiled windows across your workspaces (**Track Layout Map**, **Control Desk**, **Signal View**, **Signal Script Editor**, **Interlock Script Editor**, and **Network & Presets**).
3. Click **`+ Train`** on the Track Map toolbar to place a train on any block, then click **`Step All ->`** (or click a train and use **`Step ->`**):
   - Occupied blocks glow **red**.
   - Behind the train, signals automatically cascade through **Danger -> Caution -> Attention -> Proceed**.
4. Click switch `SW1` on the map or turn the **Route** knob on the Control Desk to throw the turnout—signals and `next` lookups immediately follow the new route.

---

## Documentation Roadmap

| Chapter | Focus | Recommended For |
| :--- | :--- | :--- |
| [Modes, Layouts & Windows](modes.md) | Switching Signal/Network modes, layout templates, magnetic window snapping | Getting around the workspace |
| [1. Basics & Structure](basics.md) | Comments, `%%` sections, identifiers, time literals, semicolons | Everyone starting out |
| [2. Aspects, Lamps & Outputs](aspects.md) | `aspect` blocks, `set`, `unset`, `ALL`, `blink`, fail-safe order | Learning signal indications |
| [3. Conditions & Interlocking](conditions.md) | `mainloop`, `if`/`elif`/`else`, `is`/`is NOT`, `AND`/`OR`/`NOT` | Writing interlocking rules |
| [4. Variables, Enums & Groups](variables.md) | `int`, `enum`, knob binding, `group` batching, `=` assignments | Scaling complex scripts |
| [5. Timing, Delays & Jumps](flow.md) | Non-blocking `delay`, `resume after`, `nextaction`, `label`/`jump` | Sequences, timers, overrides |
| [6. Lamps, Feathers & Matrix](components.md) | Optical lamps, junction feathers, `1x`/`2x` 5x7 route matrix | Junctions & route indicators |
| [7. Desk Controls & Editor](controls.md) | Levers, knobs, switches, buttons, LEDs, linter, autocomplete | Control desk & editor tools |
| [8. Track Map, Switches & Trains](trackmap.md) | Horizontal/vertical map, branches, trains, presets vs custom code | Building & running networks |
| [9. Network & Interlock Scripting](network.md) | `next`/`prev`, `block`, `switch`, `route`, `override`, interlock code | Multi-signal & station logic |
| [10. Recipes & Troubleshooting](examples.md) | Single-signal and network examples plus common fixes | Copying proven patterns |

---

## Complete Syntax Cheat Sheet

| Category | Construct | Example | Notes |
| :--- | :--- | :--- | :--- |
| **Structure** | Visual section | `%% Route Interlocking` | Draws a divider card in the editor |
| **Comments** | Single / Block | `// note` or `/* note */` | Ignored during compilation |
| **Definitions** | Aspect / Var / Enum / Group | `aspect DANGER { unset ALL; set RED; }` | Also `int x = 0;`, `enum R { A, B };`, `group G { L1, L2 };` |
| **Execution** | Scan loop & exit | `mainloop { ... }` / `end;` | Runs at 20 TPS (`loop` alias works) |
| **Branching** | Conditionals & jumps | `if A is 1 { ... } elif B is 2 { ... } else { ... }` | `label L; ... jump L;` (`goto` works) |
| **Logic** | Operators | `NOT`, `AND`, `OR`, `( ... )` | Precedence: `()` > `NOT` > `AND` > `OR` |
| **Outputs** | Aspect, steady, blink | `aspect PROCEED;` / `set RED;` / `blink Y1 400ms;` | `unset ALL;` clears lamps, feathers, LEDs, matrix |
| **Matrix** | 5x7 stencil text | `matrix = "L1";` / `set matrix "M";` / `unset matrix;` | `1x` (1 char) or `2x` (2 chars) |
| **Timing** | Delays & latches | `delay 2s;` / `resume after 5s;` / `resume after nextaction;` | Non-blocking on the 50ms clock |
| **Network: Signals** | Neighbor & named reads | `if next.aspect is DANGER` / `if S2.RED set` | `next`, `prev`, `next2`, `prev2` follow switches |
| **Network: Blocks** | Track occupancy | `if block next occupied` / `if block B1 clear` | Targets: `current`, `next`, `prev`, `next2`, `prev2`, or block ID |
| **Network: Switches** | Read & throw turnouts | `if switch SW1 is REVERSE` / `SW1 = REVERSE;` | Values: `NORMAL` or `REVERSE` |
| **Network: Routes** | Read & set routes | `if route MAIN_ROUTE is ACTIVE` / `set route MAIN_ROUTE;` | Sets switches and locks route blocks |
| **Interlock** | Override signals | `S1.aspect DANGER;` / `override S1.aspect DANGER;` | Prevents signal's own loop from overwriting on that tick |
| **Train Attrs** | Stop, move, speed | `train stop;` / `train move;` / `train maxspeed 40;` | Commands train status & speed limit on step |