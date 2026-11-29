# 7. Desk Controls & Editor Tools

Your scripts interact with physical controls placed on the **Interlocking Control Desk** and are authored inside the **Aspect Logic** editor drawer. This chapter explains how each control type maps to script conditions, how to customize control IDs and states, and how to use the linter and autocomplete tools.

## Contents

- [Customizing Controls via the Blue-Dot Menu](#customizing-controls-via-the-blue-dot-menu)
- [Mechanical Levers & Toggle Switches](#mechanical-levers--toggle-switches)
- [Rotary Selectors (`+ Rotary`)](#rotary-selectors--rotary)
- [Momentary vs. Latching Pushbuttons (`+ Button`)](#momentary-vs-latching-pushbuttons--button)
- [Panel Indicator LEDs (`+ LED`)](#panel-indicator-leds--led)
- [Editor Linter, Autocomplete & Shortcuts](#editor-linter-autocomplete--shortcuts)
- [Full Working Example: Complete Station Control Panel](#full-working-example-complete-station-control-panel)

---

## Customizing Controls via the Blue-Dot Menu

Every control on the desk has a small blue dot in its top-right corner:
- **Drag the blue dot directly** (or click **Move**) to reposition the control on the 20px engineering grid with live `X / Y` snap coordinates.
- **Click the blue dot** to open its menu:
  - **Move:** Enter drag-placement mode.
  - **Resize:** Scale the control (`80%`, `100%`, `120%`, `140%`).
  - **Modify:** Change **Display Label**, **Script Identifier (ID)**, **States / Positions**, **Color**, or **Momentary / Latching** mode.
  - **Delete:** Remove the control from the desk.

> **ID vs. Display Label:** Scripts can reference a control by its **Script ID** (`SignalLever`) or its **Display Label** (spaces and underscores are ignored). Using short, clear Script IDs like `MainLever` or `RouteKnob` keeps scripts clean.

---

## Mechanical Levers & Toggle Switches

### Mechanical Levers (`+ Lever`)
Levers support **2 to 5 positions** (`0` at the leftmost notch up to `N - 1` at the rightmost notch). You can leave them numbered or assign readable state names in **Modify -> States / Positions** (e.g. `STOP, CAUTION, PROCEED`):

```text
// With custom states "STOP, CAUTION, PROCEED" (or numeric notches 0, 1, 2)
if MainLever is STOP {
    aspect DANGER;
} elif MainLever is CAUTION {
    aspect CAUTION;
} else {
    aspect PROCEED;
}
```

### Toggle Switches (`+ Switch`)
Switches have two positions:
- Bat flipped **down** = position `0` (default label `OFF`)
- Bat flipped **up** = position `1` (default label `ON`)

You can customize the two state names in **Modify -> Switch States (Off, On)**—for example `OCCUPIED, CLEAR`—and check them directly by name:

```text
// TrackSwitch configured with states "OCCUPIED, CLEAR"
if TrackSwitch is OCCUPIED {
    aspect DANGER;
}
```

---

## Rotary Selectors (`+ Rotary`)

Rotary knobs arrange named positions radially around the dial. Click any dial label, click a tick mark, drag around the dial, or tap the center cap to cycle positions.

- Configure states via **Modify -> States / Positions** (comma-separated, e.g., `MAIN, LOOP_1, SIDING`), **or** declare an `enum` whose name matches the knob's ID/label.
- Test selected positions in scripts using `if RouteKnob is MAIN` or quoted names `if RouteKnob is "Left 1"`.

---

## Momentary vs. Latching Pushbuttons (`+ Button`)

Pushbuttons support 6 quick color swatches (`Red`, `Yellow`, `Green`, `Blue`, `White`, `Dark`), any custom hex color, and two operating modes under **Modify**:

| Mode | Desk Behavior | Typical Script Pattern |
| :--- | :--- | :--- |
| **Momentary** *(default)* | Outputs `1` (pressed) while held down; automatically returns to `0` (released) on release | Pair with `resume after 3s;` or `resume after nextaction;` so brief clicks latch an effect |
| **Latching** | Click once to lock at `1` (`ON`); click again to return to `0` (`OFF`) | Check directly with `if IsolateBtn is 1 { ... }` |

```text
// Momentary Emergency button locks Danger for 4 seconds after a single tap
if EStopBtn is 1 {
    aspect DANGER;
    set AlarmLed;
    resume after 4s;
}
```

---

## Panel Indicator LEDs (`+ LED`)

Panel LEDs (`red`, `yellow`, `green`, `white`, `blue`) are **output indicators** on the desk—operators cannot click them, and scripts drive them using `set`, `unset`, `blink`, and `group`:

```text
group DeskLeds { StopLed, ClearLed, FaultLed };

mainloop {
    unset DeskLeds;

    if RED set {
        set StopLed;
    } elif GREEN set {
        set ClearLed;
    } else {
        blink FaultLed 350ms;
    }
}
```

Each LED automatically displays its live status (`OFF`, `ON`, or `BLINK`) beneath its label.

---

## Editor Linter, Autocomplete & Shortcuts

- **Live Syntax Linter:** Automatically checks for unclosed `{ }` braces, undefined `jump` labels, and unknown lamp, feather, control, or group names. Errors highlight the line number with a red gutter dot and show the exact message in the bottom status bar.
- **Context-Aware Autocomplete:** As you type, a floating popup suggests matching keywords, built-ins (`ALL`, `FEATHERS`, `MATRIX`), lamps, feathers, controls, aspects, variables, and labels:
  - Press **`Tab`** / **`Shift+Tab`** to move through suggestions.
  - Press **`Enter`** (or click) to insert the highlighted match.
- **Keyboard Editing Helpers:** Auto-closes `{ }`, `( )`, `" "`, indents blocks with 4 spaces, and adds missing trailing `;` when pressing **`Enter`** or **`Apply`**.

---

## Full Working Example: Complete Station Control Panel

### Signal & Control Desk Setup
- **Signal Head Lamps:** `RED`, `YELLOW`, `GREEN`.
- **Desk Controls:**
  - `MainLever` — 3-position lever with states `STOP, CAUTION, PROCEED` (notches `0`, `1`, `2`)
  - `TrackSwitch` — toggle switch with states `OCCUPIED, CLEAR` (down = Occupied, up = Clear)
  - `IsolateBtn` — **Latching** pushbutton (`1` = Maintenance Isolation ON, `0` = Normal)
  - `TestBtn` — **Momentary** pushbutton (`1` while pressed = Lamp Test for 3 seconds)
  - `StopLed` (red LED), `ClearLed` (green LED), `MaintLed` (yellow LED)

### Complete Script

```text
%% Declarations
enum LeverMode { STOP, CAUTION, PROCEED };
group PanelLeds { StopLed, ClearLed, MaintLed };

%% Aspect Definitions
aspect DANGER  { unset ALL; set RED; }
aspect CAUTION { unset ALL; set YELLOW; }
aspect PROCEED { unset ALL; set GREEN; }

%% Main Interlocking & Button Overrides
mainloop {
    // Momentary TestBtn: lights every lamp and LED for 3 seconds after one tap
    if TestBtn is 1 {
        set RED;
        set YELLOW;
        set GREEN;
        set PanelLeds;
        resume after 3s;
    }

    // Latching IsolateBtn: when latched ON (1), forces Danger and blinks MaintLed
    if IsolateBtn is 1 {
        aspect DANGER;
        end;
    }

    // Normal interlocking: occupied track or Stop notch forces Danger
    if TrackSwitch is OCCUPIED OR MainLever is STOP {
        aspect DANGER;
    } elif MainLever is CAUTION {
        aspect CAUTION;
    } else {
        aspect PROCEED;
    }
}

%% Desk Indicator Repeaters
mainloop {
    unset PanelLeds;

    if IsolateBtn is 1 {
        blink MaintLed 400ms;
    }

    if RED set {
        set StopLed;
    } elif GREEN set {
        set ClearLed;
    }
}
```

### Simple Explanation of What This Signal Does
1. **Momentary Lamp Test:** Tapping `TestBtn` once turns on every signal lamp (`RED`, `YELLOW`, `GREEN`) and all three desk LEDs for 3 seconds so the operator can verify no bulbs are burned out, then returns automatically to normal operation.
2. **Latching Maintenance Isolation:** Clicking `IsolateBtn` locks the signal at Red (`DANGER`) regardless of `MainLever`, while `MaintLed` flashes yellow on the desk to remind the signaller that isolation is latched ON. Clicking `IsolateBtn` again releases isolation.
3. **Normal Operation & Repeaters:** When unlocked, moving `MainLever` between `STOP`, `CAUTION`, and `PROCEED` clears the signal only if `TrackSwitch` is `CLEAR` (up). Meanwhile, `StopLed` and `ClearLed` on the desk mirror whether the signal outside is currently at Red or Green.