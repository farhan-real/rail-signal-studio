# 6. Hardware, Feathers & Route Matrix

Rail Signal Studio connects your script directly to the physical signal hardware configured in the **Signal Creator** drawer: optical Fresnel lamps, multi-arm directional junction feathers, and 5x7 alphanumeric route matrix boxes.

## Contents

- [Optical Signal Lamps](#optical-signal-lamps)
- [Directional Junction Feathers](#directional-junction-feathers)
- [5x7 Route Matrix Stencils (`1x` and `2x`)](#5x7-route-matrix-stencils-1x-and-2x)
- [Supported Matrix Character Set](#supported-matrix-character-set)
- [Full Working Example: Junction MACLS Signal with Feathers & 2x Route Matrix](#full-working-example-junction-macls-signal-with-feathers--2x-route-matrix)

---

## Optical Signal Lamps

Every lamp created in **Signal Creator -> Lamps** (available in `red`, `yellow`, `green`, `white`, `violet`, and `blue`) is referenced in scripts by its **Lamp ID**:

```text
set RED;
unset GREEN;
blink YELLOW1 450ms;

if RED set {
    // Runs whenever the RED lamp is illuminated
}
```

- **Case-insensitive IDs:** `RED`, `Red`, and `red` all match a lamp whose ID is `RED`.
- **Multiple lamps of the same color:** Give each lamp a unique ID such as `YELLOW1` (upper yellow) and `YELLOW2` (lower yellow) so you can control them individually or group them with `group CautionLamps { YELLOW1, YELLOW2 };`.

---

## Directional Junction Feathers

Junction route feathers (added in **Signal Creator -> Routes**) mount onto the polygonal hub above your main signal box in six standard positions:
- **Left divergences:** `left1` (45° down-left), `left2` (90° horizontal left), `left3` (45° up-left)
- **Right divergences:** `right1` (45° down-right), `right2` (90° horizontal right), `right3` (45° up-right)

### Addressing Feathers in Scripts

```text
// Turn on a specific feather by its ID
set FEATHER_L1;

// Turn off ALL feathers at once using the built-in keyword
unset FEATHERS;

// Check whether any feather arm is currently illuminated
if FEATHERS set {
    set DivergeLed;
}
```

### Automatic Single-Route Mutual Exclusion & Hub Lamp
- **One route at a time:** Whenever you call `set FEATHER_L1;`, the runtime **automatically extinguishes every other feather arm** (and cancels their blink states). You do not need to manually `unset FEATHER_L2;` or `unset FEATHER_R1;` when switching routes.
- **Automatic central hub lamp:** The common center lamp on the feather hub illuminates automatically whenever at least one feather arm is lit, and turns off automatically when all feathers are off.
- **Safety tip:** Always extinguish feathers when the main signal displays Danger (`if RED set { unset FEATHERS; }`), or rely on `unset ALL;` inside your `DANGER` aspect.

---

## 5x7 Route Matrix Stencils (`1x` and `2x`)

The 5x7 LED route indicator mounts above the main head or feather hub and supports two widths in **Signal Creator -> Routes**:
- **`1x` Matrix:** Single 5x7 cell for 1-character routes (such as `"M"`, `"1"`, `"2"`, `"S"`).
- **`2x` Matrix:** Dual 5x7 cells for 2-character routes (such as `"L1"`, `"L2"`, `"M1"`, `"2A"`). Passing a 2-character string automatically switches rendering to 2-cell mode.

### Four Ways to Control the Route Matrix

| Command | Where Allowed | Behavior |
| :--- | :--- | :--- |
| `matrix = "L2";` | `aspect` or `mainloop` | Stores `"L2"` as the route text without turning the display on or off |
| `set matrix "L2";` | `aspect` or `mainloop` | Stores `"L2"` **and** turns the matrix ON immediately |
| `set matrix;` | `aspect` or `mainloop` | Turns the matrix ON showing whatever text was previously stored |
| `unset matrix;` | `aspect` or `mainloop` | Blanks the matrix display while remembering the stored text |

```text
// Pattern 1: Separate route text selection from Danger blanking
if RouteKnob is MAIN {
    matrix = "M";
} elif RouteKnob is LOOP_1 {
    matrix = "L1";
} else {
    matrix = "L2";
}

if RED set {
    unset matrix;
} else {
    set matrix;
}
```

You can also test whether the matrix is currently illuminated using `if matrix set { ... }` or `if matrix is NOT set { ... }`.

---

## Supported Matrix Character Set

The built-in 5x7 pixel font supports:
- **Letters:** `A` through `Z` (lowercase letters are automatically converted to uppercase)
- **Digits:** `0` through `9`
- **Symbols & Spacing:** Space (`" "`), hyphen (`"-"`), slash (`"/"`), and period (`"."`)

---

## Full Working Example: Junction MACLS Signal with Feathers & 2x Route Matrix

### Signal & Control Desk Setup
- **Signal Head Lamps:** `RED`, `YELLOW1`, `GREEN`, `YELLOW2`, plus two white shunt lamps (`SHUNT_WHITE1`, `SHUNT_WHITE2`).
- **Route Hardware:** Three directional feathers (`FEATHER_L1`, `FEATHER_L2`, `FEATHER_R1`) and a `2x` 5x7 Route Matrix box.
- **Desk Controls:**
  - `SignalLever` — 4-position lever:
    - Notch `0`: **Stop (Danger)**
    - Notch `1`: **Caution (Single Yellow)**
    - Notch `2`: **Attention (Double Yellow)**
    - Notch `3`: **Proceed (Green)**
  - `RouteSelector` — 4-position rotary knob with states: `Main`, `Left 1`, `Left 2`, `Right`
  - `ShuntSwitch` — toggle switch (`1` = **ON / Shunt Permitted**, `0` = **OFF**)

### Complete Script

```text
%% Component Groups
group Shunt { SHUNT_WHITE1, SHUNT_WHITE2 };

%% Aspect Definitions
aspect DANGER {
    unset ALL;
    set RED;
}

aspect CAUTION {
    unset ALL;
    set YELLOW1;
}

aspect ATTENTION {
    unset ALL;
    set YELLOW1;
    set YELLOW2;
}

aspect PROCEED {
    unset ALL;
    set GREEN;
}

%% Main Signal, Feathers & Route Matrix Logic
mainloop {
    // 1. Select main aspect from lever notch (0=Stop, 1=Caution, 2=Attention, 3=Proceed)
    if SignalLever is 0 {
        aspect DANGER;
    } elif SignalLever is 1 {
        aspect CAUTION;
    } elif SignalLever is 2 {
        aspect ATTENTION;
    } else {
        aspect PROCEED;
    }

    // 2. Prepare matrix route code and directional feather arm
    if RouteSelector is Main {
        matrix = "M";
        unset FEATHERS;
    } elif RouteSelector is "Left 1" {
        matrix = "L1";
        set FEATHER_L1;
    } elif RouteSelector is "Left 2" {
        matrix = "L2";
        set FEATHER_L2;
    } else {
        matrix = "R1";
        set FEATHER_R1;
    }

    // 3. Safety interlock: blank both feathers and route matrix whenever signal is Red
    if RED set {
        unset FEATHERS;
        unset matrix;
    } else {
        set matrix;
    }

    // 4. Subsidiary position-light shunt control (1 = Switch ON, 0 = Switch OFF)
    if ShuntSwitch is 1 {
        set Shunt;
    } else {
        unset Shunt;
    }
}
```

### Simple Explanation of What This Signal Does
1. **Main signal aspects:** Moving `SignalLever` through its four notches steps the main signal head from Red (`DANGER`) to Yellow (`CAUTION`), Double Yellow (`ATTENTION`), and Green (`PROCEED`).
2. **Route feathers & 2x stencil:** Turning `RouteSelector` picks which track the train is routed onto. Selecting `Main` sets the matrix to `"M"` with all feathers dark. Selecting `"Left 1"`, `"Left 2"`, or `Right` lights that matching feather arm (automatically turning off any other feather) and prepares `"L1"`, `"L2"`, or `"R1"` on the 2x matrix.
3. **Danger interlocking protection:** If the main head is showing Red (`RED set`), both the feathers and the route matrix are forced dark so no diverging route is advertised while at Stop. As soon as `SignalLever` clears to Caution, Attention, or Proceed, the selected feather and route code light up together.
4. **Independent shunt light:** Flipping `ShuntSwitch` **ON** lights both white `SHUNT_WHITE1` and `SHUNT_WHITE2` lamps at once via `group Shunt`.