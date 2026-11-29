# 3. Conditions & Interlocking Logic

Interlocking rules decide *which* signal aspect and route indications should be displayed based on lever positions, track circuit switches, emergency buttons, and active lamps. All runtime decisions live inside `mainloop` blocks using `if`, `elif`, `else`, and boolean expressions.

## Contents

- [The `mainloop` Evaluation Block](#the-mainloop-evaluation-block)
- [Branching (`if`, `elif`, `else`) & Shorthand Forms](#branching-if-elif-else--shorthand-forms)
- [Comparing Controls & Variables (`is`, `is NOT`, `>`, `<`)](#comparing-controls--variables-is-is-not--)
- [Checking Live Outputs (`set` and `aspect is`)](#checking-live-outputs-set-and-aspect-is)
- [Boolean Operators & Precedence (`NOT`, `AND`, `OR`)](#boolean-operators--precedence-not-and-or)
- [Full Working Example: Level Crossing & Track-Interlocked Signal](#full-working-example-level-crossing--track-interlocked-signal)

---

## The `mainloop` Evaluation Block

Every `mainloop` block (`loop` is also accepted as an alias) runs continuously at **20 ticks per second** (every 50ms), plus immediately whenever an operator touches a desk control:

```text
mainloop {
    // SignalLever: notch 0 = Stop, notch 1 = Caution, notch 2 = Proceed
    if SignalLever is 0 {
        aspect DANGER;
    } elif SignalLever is 1 {
        aspect CAUTION;
    } else {
        aspect PROCEED;
    }
}
```

### Multiple `mainloop` Blocks
You can include more than one `mainloop` block in a script—for example, one block for the main signal head and a second block below it for desk indicator LEDs. On every tick, the runtime executes all `mainloop` blocks in top-to-bottom order.

---

## Branching (`if`, `elif`, `else`) & Shorthand Forms

Both `elif` and `else if` are valid, and you can chain as many `elif` branches as needed:

```text
// SignalLever: 0 = Stop, 1 = Caution, 2 = Attention, 3 = Proceed
if SignalLever is 0 {
    aspect DANGER;
} elif SignalLever is 1 {
    aspect CAUTION;
} else if SignalLever is 2 {
    aspect ATTENTION;
} else {
    aspect PROCEED;
}
```

### Nested Blocks & Single-Statement Shorthand
You can nest `if` blocks inside each other, or write a single-statement shorthand using a comma:

```text
// Single-statement comma shorthand (EmergencyBtn: 1 = Pressed, 0 = Released)
if EmergencyBtn is 1, aspect DANGER;

// Nested interlocking (SignalLever: 0 = Stop, 1 = Clear)
if SignalLever is 1 {
    if RouteKnob is MAIN {
        aspect PROCEED;
    } else {
        aspect CAUTION;
    }
} else {
    aspect DANGER;
}
```

---

## Comparing Controls & Variables (`is`, `is NOT`, `>`, `<`)

> **Important:** Do **not** use `==`, `!=`, `>=`, or `<=`. Always use `is`, `is NOT`, `>`, and `<`.

### Checking Desk Controls by Named State or Position Index
Controls can be compared against **named state labels** (when customized in the desk menu or matched via an `enum`) or **zero-based position indices** (`0` = first position, `1` = second position, and so on):

```text
// Named states on a customized toggle switch ("OCCUPIED", "CLEAR")
if TrackSwitch is OCCUPIED {
    aspect DANGER;
}

// Quoted state name when the label contains spaces
if RouteKnob is "Left 1" {
    set FEATHER_L1;
}

// Negated check (GateSwitch: 1 = ON / Closed, 0 = OFF / Open)
if GateSwitch is NOT 1 {
    aspect DANGER;
}
```

### Numeric Comparisons (`>` and `<`)
Use `>` and `<` on `int` variables or numeric control positions:

```text
int speed = 45;

if speed > 60 {
    aspect PROCEED;
} elif speed < 30 {
    aspect CAUTION;
    blink YELLOW 400ms;
}
```

---

## Checking Live Outputs (`set` and `aspect is`)

You can test whether a lamp, feather, desk LED, group, route matrix, or named aspect is currently active without creating extra tracking variables:

```text
// Check if the RED lamp is currently lit
if RED set {
    unset matrix;
} else {
    set matrix;
}

// Using "is set" and "is NOT set"
if YELLOW1 is set {
    set CautionLed;
}

if GREEN is NOT set {
    unset ClearLed;
}

// Check if all lamps in a group are lit, or if any feather arm is lit
if CautionLamps set {
    set AttentionLed;
}

if FEATHERS set {
    set RouteDivergeLed;
}

// Check the currently applied aspect name
if aspect is DANGER {
    set StopLed;
}

if aspect is NOT PROCEED {
    set RestrictedLed;
}
```

---

## Boolean Operators & Precedence (`NOT`, `AND`, `OR`)

Combine conditions using `NOT`, `AND`, `OR`, and parentheses `(...)` (do **not** use `&&`, `||`, or `!`):

**Operator precedence (highest to lowest):**
1. Parentheses `( ... )`
2. `NOT`
3. `AND`
4. `OR`

```text
// Require Lever cleared (1), Track clear (1), AND Gate closed (NOT open)
if SignalLever is 1 AND (TrackSwitch is 1 AND NOT GateOpenSwitch is 1) {
    aspect PROCEED;
}
```

Using parentheses `( ... )` guarantees your safety conditions evaluate in the exact order intended whenever `AND` and `OR` appear in the same rule.

---

## Full Working Example: Level Crossing & Track-Interlocked Signal

### Signal & Control Desk Setup
- **Signal Head Lamps:** `RED` (top), `YELLOW` (middle), `GREEN` (bottom).
- **Desk Controls:**
  - `MasterLever` — 3-position lever:
    - Leftmost notch (`0`): **Stop**
    - Middle notch (`1`): **Caution**
    - Rightmost notch (`2`): **Proceed**
  - `TrackClear` — toggle switch (`1` = **ON / Track Clear**, `0` = **OFF / Train on Track**)
  - `GateClosed` — toggle switch (`1` = **ON / Crossing Gate Closed**, `0` = **OFF / Gate Open**)
  - `WarningLed` — yellow desk indicator LED

### Complete Script

```text
%% Aspect Definitions
aspect DANGER {
    unset ALL;
    set RED;
}

aspect CAUTION {
    unset ALL;
    set YELLOW;
}

aspect PROCEED {
    unset ALL;
    set GREEN;
}

%% Interlocking Logic
mainloop {
    // MasterLever: 0 = Stop, 1 = Caution, 2 = Proceed
    // GateClosed:  1 = Gate closed (safe), 0 = Gate open (unsafe)
    // TrackClear:  1 = Track clear (safe), 0 = Train occupying track (unsafe)

    if MasterLever is 0 OR NOT GateClosed is 1 {
        aspect DANGER;
    } elif MasterLever is 1 OR TrackClear is 0 {
        aspect CAUTION;
    } else {
        aspect PROCEED;
    }

    // Light the desk WarningLed whenever the signal is NOT showing Proceed
    if aspect is NOT PROCEED AND GREEN is NOT set {
        set WarningLed;
    } else {
        unset WarningLed;
    }
}
```

### Simple Explanation of What This Signal Does
1. **Safety override for the crossing gate:** Even if the operator pushes `MasterLever` to the **Caution** or **Proceed** notch, leaving the level-crossing gate open (`GateClosed` flipped **OFF**) immediately forces the signal to Red (`DANGER`).
2. **Track occupancy protection:** If the gate is closed (`GateClosed` is **ON**) and the operator requests **Proceed**, but a train is still on the track ahead (`TrackClear` is **OFF**), the interlocking steps the signal down to Yellow (`CAUTION`) instead of allowing Green.
3. **Full clear:** Green (`PROCEED`) only appears when `MasterLever` is at the **Proceed** notch, the crossing gate is **ON** (closed), and the track ahead is **ON** (clear).
4. **Desk warning light:** The desk's `WarningLed` turns on automatically whenever the signal is showing anything less than `PROCEED` (either `DANGER` or `CAUTION`), and turns off once Green is displayed.