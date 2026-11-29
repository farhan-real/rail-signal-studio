# 4. Variables, Enums & Groups

As signals grow beyond simple two-aspect heads, repeating individual lamp IDs or numeric position indices (`0`, `1`, `2`) makes scripts harder to read and maintain. Rail Signal Studio provides `int` variables, `enum` types, and `group` bundles to keep interlocking logic clean and self-documenting.

## Contents

- [Integer Variables (`int`)](#integer-variables-int)
- [Enumerations (`enum`) & Typed Variables](#enumerations-enum--typed-variables)
- [Automatic Enum Binding on Rotary Knobs](#automatic-enum-binding-on-rotary-knobs)
- [Component Groups (`group`)](#component-groups-group)
- [Runtime Assignments (`=`)](#runtime-assignments-)
- [Full Working Example: Junction Route Signal with Groups, Enums & Speed State](#full-working-example-junction-route-signal-with-groups-enums--speed-state)

---

## Integer Variables (`int`)

Declare an integer variable at the top level of your script (outside `aspect` and `mainloop`) using `int <name> = <number>;`:

```text
int speedLimit = 45;
int routeIndex = 0;
```

### Using Integer Variables
- Update them inside `mainloop` with `=`: `speedLimit = 80;`
- Test them with `is`, `is NOT`, `>`, or `<`:
  ```text
  if speedLimit > 60 {
      aspect PROCEED;
  } elif speedLimit < 30 {
      aspect CAUTION;
      blink YELLOW1 400ms;
  }
  ```
- Variables declared with `int` are global across all sections and preserve their values from one 50ms tick to the next.

---

## Enumerations (`enum`) & Typed Variables

An `enum` creates a list of readable named constants:

```text
enum RouteType { MAIN, DIVERGE_LEFT, DIVERGE_RIGHT };
```

You can then declare a typed variable using that `enum` **below** its definition:

```text
enum RouteType { MAIN, DIVERGE_LEFT, DIVERGE_RIGHT };
RouteType activeRoute = MAIN;
```

> **Declaration Order Rule:** Always declare `enum RouteType { ... };` *above* `RouteType activeRoute = MAIN;` so the parser recognizes `RouteType` as a valid type name.

Inside `mainloop`, you can assign and test enum values directly by name:

```text
if activeRoute is MAIN {
    aspect PROCEED;
} else {
    aspect ATTENTION;
}
```

---

## Automatic Enum Binding on Rotary Knobs

Enumerations integrate directly with **Rotary Selectors (`knob`)** on the Interlocking Control Desk:

1. **Matching Control ID or Label:** If an `enum` name matches a knob's ID or Display Label (case-insensitive), the knob automatically displays the enum members around its dial instead of generic `0, 1, 2` numbers.
2. **Matching Position Names:** Even when a knob's states are configured in its blue-dot menu (**Modify -> States / Positions**), any `enum` containing those state names lets you reference positions cleanly by name in your script:

```text
// Knob "Route" with states: MAIN, BRANCH, SIDING
enum Route { MAIN, BRANCH, SIDING };

mainloop {
    if Route is MAIN {
        aspect PROCEED;
    } elif Route is BRANCH {
        aspect CAUTION;
    } elif Route is SIDING {
        aspect CAUTION;
        blink YELLOW1 450ms;
    }
}
```

---

## Component Groups (`group`)

A `group` combines multiple optical lamps, junction feathers, or panel LEDs into a single named batch:

```text
group CautionLamps { YELLOW1, YELLOW2 };
group AllFeathers { FEATHER_L3, FEATHER_R3 };
group RepeaterLeds { StopLed, CautionLed, ClearLed };
```

### Everything You Can Do with a Group

| Operation | Example | Effect |
| :--- | :--- | :--- |
| **Turn all ON** | `set CautionLamps;` | Lights every member (`YELLOW1` and `YELLOW2`) |
| **Turn all OFF** | `unset RepeaterLeds;` | Extinguishes only that group without affecting main lamps |
| **Blink together** | `blink CautionLamps 400ms;` | Pulses all members in phase |
| **Test if all ON** | `if CautionLamps set { ... }` | True only when every member of the group is currently lit |

> **Why Groups Beat `unset ALL;` for Desk LEDs:** If you have a separate `mainloop` block that updates a row of panel indicator LEDs, calling `unset ALL;` there would accidentally extinguish your main signal head! Grouping those LEDs (`unset RepeaterLeds;`) lets you reset just the desk row before lighting the active indicator.

---

## Runtime Assignments (`=`)

Inside `mainloop`, the `=` operator supports four kinds of updates:

1. **Update an `int` or `enum` variable:**
   ```text
   speedLimit = 25;
   activeRoute = DIVERGE_LEFT;
   ```
2. **Update the 5x7 route matrix stencil text (without changing lit/unlit state):**
   ```text
   matrix = "L1";
   ```
3. **Programmatically move a desk control (by enum name or position index):**
   ```text
   // Moves RouteKnob to the MAIN position, or resets MasterLever to Stop (0)
   RouteKnob = MAIN;
   MasterLever = 0;
   ```
4. **Directly turn a lamp or feather on/off:**
   ```text
   SHUNT_WHITE = 1; // 1, ON, SET, or TRUE lights the lamp
   SHUNT_WHITE = 0; // 0 or OFF turns the lamp off
   ```

---

## Full Working Example: Junction Route Signal with Groups, Enums & Speed State

### Signal & Control Desk Setup
- **Signal Head Lamps:** `RED`, `YELLOW1` (upper yellow), `GREEN`, `YELLOW2` (lower yellow), plus directional feathers `FEATHER_L3` (top-left) and `FEATHER_R3` (top-right), and a `1x` 5x7 Route Matrix box.
- **Desk Controls:**
  - `MasterLever` — 3-position lever:
    - Leftmost notch (`0`): **Stop**
    - Middle notch (`1`): **Caution**
    - Rightmost notch (`2`): **Clear for Selected Route**
  - `RouteKnob` — 3-position rotary selector with states `MAIN`, `DIVERGE_LEFT`, `DIVERGE_RIGHT`
  - `DeskLeds` — two panel LEDs: `MainLed` (green) and `DivergeLed` (yellow)

### Complete Script

```text
%% Declarations: Enums, Variables & Groups
enum RouteType { MAIN, DIVERGE_LEFT, DIVERGE_RIGHT };
RouteType selectedRoute = MAIN;
int routeSpeed = 80;

group CautionLamps { YELLOW1, YELLOW2 };
group AllFeathers  { FEATHER_L3, FEATHER_R3 };
group DeskLeds     { MainLed, DivergeLed };

%% Aspect Definitions
aspect DANGER    { unset ALL; set RED; }
aspect CAUTION   { unset ALL; set YELLOW1; }
aspect ATTENTION { unset ALL; set CautionLamps; }
aspect PROCEED   { unset ALL; set GREEN; }

%% Route Selection & Aspect Logic
mainloop {
    // Read rotary selector into typed enum variable and set speed & matrix
    if RouteKnob is MAIN {
        selectedRoute = MAIN;
        routeSpeed = 80;
        matrix = "M";
        unset AllFeathers;
    } elif RouteKnob is DIVERGE_LEFT {
        selectedRoute = DIVERGE_LEFT;
        routeSpeed = 30;
        matrix = "1";
        set FEATHER_L3;
    } else {
        selectedRoute = DIVERGE_RIGHT;
        routeSpeed = 30;
        matrix = "2";
        set FEATHER_R3;
    }

    // MasterLever: 0 = Stop, 1 = Caution, 2 = Clear for Selected Route
    if MasterLever is 0 {
        aspect DANGER;
    } elif MasterLever is 1 {
        aspect CAUTION;
    } elif routeSpeed > 60 {
        aspect PROCEED;
    } else {
        aspect ATTENTION;
    }

    // Keep route matrix dark when signal is at Danger (Red)
    if RED set {
        unset matrix;
    } else {
        set matrix;
    }
}

%% Desk Indicator LEDs
mainloop {
    unset DeskLeds;
    if selectedRoute is MAIN {
        set MainLed;
    } else {
        set DivergeLed;
    }
}
```

### Simple Explanation of What This Signal Does
1. **Reading the route selector:** Turning `RouteKnob` chooses between `MAIN` (high speed, `80`, matrix `"M"`, feathers off), `DIVERGE_LEFT` (restricted speed, `30`, matrix `"1"`, left feather lit), or `DIVERGE_RIGHT` (restricted speed, `30`, matrix `"2"`, right feather lit).
2. **Choosing the main head aspect:** When `MasterLever` is at **Stop**, the head shows Red (`DANGER`). At **Caution**, it shows a single Yellow (`CAUTION`). At **Clear**, the script checks `routeSpeed`: the fast `MAIN` route clears to Green (`PROCEED`), while slower diverging routes show Double Yellow (`ATTENTION` via `group CautionLamps`).
3. **Safety blanking on Danger:** Whenever the Red lamp is lit, `unset matrix;` keeps the route stencil blank so drivers are not shown a route indicator past a Stop signal.
4. **Updating desk LEDs cleanly:** The second `mainloop` resets only `DeskLeds` (not `ALL`) and lights either `MainLed` or `DivergeLed` to show the active route on the panel.