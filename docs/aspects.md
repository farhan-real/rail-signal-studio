# 2. Aspects, Lamps & Outputs

In Rail Signal Studio, **aspects** represent named signal indications (such as `DANGER`, `CAUTION`, `ATTENTION`, or `PROCEED`), while `set`, `unset`, and `blink` control individual optical lamps, junction feathers, panel LEDs, and the route matrix.

## Contents

- [Defining Aspects (`aspect <NAME> { ... }`)](#defining-aspects-aspect-name--)
- [Applying an Aspect & Anti-Flicker Diffing](#applying-an-aspect--anti-flicker-diffing)
- [Direct Output Control (`set` / `unset`)](#direct-output-control-set--unset)
- [What `unset ALL;` Actually Clears](#what-unset-all-actually-clears)
- [Blinking Lamps & LEDs (`blink`)](#blinking-lamps--leds-blink)
- [Fail-Safe Precedence Order](#fail-safe-precedence-order)
- [Full Working Example: 3-Aspect Signal with Blinking Caution & Shunt](#full-working-example-3-aspect-signal-with-blinking-caution--shunt)

---

## Defining Aspects (`aspect <NAME> { ... }`)

An `aspect` block defines a reusable lighting preset at the top level of your script:

```text
aspect DANGER {
    unset ALL;
    set RED;
    unset matrix;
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
    set matrix "M";
}
```

### Rules Inside `aspect { ... }`
- **Supported statements:** `set <ID>;`, `unset <ID>;`, `unset ALL;`, `set matrix;`, `set matrix "<TEXT>";`, `unset matrix;`, and `matrix = "<TEXT>";`.
- **Always start with `unset ALL;`** so lamps from the previous aspect do not remain lit when switching indications.
- **No logic or timing inside `aspect`:** `if`, `blink`, `delay`, and `resume` belong inside `mainloop { ... }`, not inside `aspect` definitions.
- **Startup aspect:** When you click **Apply**, the **first** `aspect` block in your script becomes the initial signal indication before the first `mainloop` tick runs.

---

## Applying an Aspect & Anti-Flicker Diffing

Inside `mainloop`, activate a defined aspect by name:

```text
aspect CAUTION;
```

### Why Calling `aspect` Every 50ms Never Flickers
On each 50ms tick, the runtime checks whether the aspect is already cleanly applied:
- If `CAUTION` is already active, every lamp it specifies is lit, none of them are blinking, and no extra lamps remain on, `aspect CAUTION;` skips any redundant redraw.
- If you overlay another effect afterwards (such as blinking `YELLOW1` or lighting a shunt lamp), only the changed lamps update.

---

## Direct Output Control (`set` / `unset`)

Use `set` and `unset` inside `mainloop` to control outputs independently of the main aspect—ideal for subsidiary shunt lamps, directional feathers, or panel indicator LEDs:

```text
// ShuntSwitch: position 1 = Switch ON (up), position 0 = Switch OFF (down)
if ShuntSwitch is 1 {
    set SHUNT_WHITE;
} else {
    unset SHUNT_WHITE;
}
```

### Valid Targets
- **Signal Head Lamps:** e.g. `RED`, `YELLOW1`, `GREEN`, `SHUNT_WHITE1`
- **Directional Feathers:** e.g. `FEATHER_L1`, `FEATHER_R2`, or `FEATHERS` (all feathers)
- **Desk Panel LEDs:** e.g. `StopLed`, `AlarmLed`
- **Groups:** any declared `group` name (e.g. `set Shunt;`)
- **Route Matrix:** `set matrix;`, `set matrix "L1";`, `unset matrix;`

---

## What `unset ALL;` Actually Clears

Executing `unset ALL;` (inside an `aspect` block or directly in `mainloop`) resets **every** output in the simulator:

1. Extinguishes all signal head lamps.
2. Extinguishes all directional feathers.
3. Extinguishes all desk indicator LEDs.
4. Cancels all active `blink` timers.
5. Turns off the 5x7 route matrix display.
6. Clears the active aspect name.

> **Important:** Because `unset ALL;` also clears desk LEDs, feathers, and shunt lamps, place independent overlays (such as `set SHUNT_WHITE;` or `set AlarmLed;`) **after** your `aspect ...;` selection, or in a separate `mainloop` block below without calling `unset ALL;` again.

---

## Blinking Lamps & LEDs (`blink`)

Use `blink <TARGET> <RATE>ms;` inside `mainloop` to pulse any lamp, feather, desk LED, or group:

```text
blink YELLOW 400ms;
```

- **How timing works:** `<RATE>` is the half-period in milliseconds (`400ms` means 400ms ON followed by 400ms OFF). The runtime computes `(now % (rate * 2)) < rate`, so the pulse stays smooth across ticks without resetting every 50ms.
- **How blinking stops:** Active blink entries clear at the start of each fresh `mainloop` tick and re-register only if `blink` runs during that tick. As soon as your condition becomes false, blinking stops automatically and returns to steady `set`/`unset` control.
- **Valid targets:** Single lamp (`YELLOW`), group (`CautionLamps`), `FEATHERS`, or `ALL`.

---

## Fail-Safe Precedence Order

Always order your conditions from **most restrictive** to **least restrictive**, and make `DANGER` your fallback `else` branch:

```text
// EmergencySwitch: 1 = ON (emergency active), 0 = OFF (normal)
// TrackClear:      0 = OFF (track occupied),    1 = ON (track clear)
// SignalLever:     0 = Stop notch, 1 = Caution notch, 2 = Proceed notch
if EmergencySwitch is 1 OR TrackClear is 0 {
    aspect DANGER;
} elif SignalLever is 0 {
    aspect DANGER;
} elif SignalLever is 1 {
    aspect CAUTION;
} else {
    aspect PROCEED;
}
```

---

## Full Working Example: 3-Aspect Signal with Blinking Caution & Shunt

### Signal & Control Desk Setup
- **Signal Head Lamps:** `RED` (top), `YELLOW` (middle), `GREEN` (bottom), and a small subsidiary `SHUNT_WHITE` lamp below the main head.
- **Desk Controls:**
  - `MainLever` — 3-position mechanical lever:
    - Position `0` (left notch): **Stop**
    - Position `1` (middle notch): **Caution**
    - Position `2` (right notch): **Proceed**
  - `FlashSwitch` — toggle switch (`0` = **OFF / Steady**, `1` = **ON / Flashing**)
  - `ShuntSwitch` — toggle switch (`0` = **OFF**, `1` = **ON / Shunt Permitted**)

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

%% Main Signal & Overlays
mainloop {
    // MainLever: 0 = Stop notch, 1 = Caution notch, 2 = Proceed notch
    if MainLever is 0 {
        aspect DANGER;
    } elif MainLever is 1 {
        aspect CAUTION;
    } else {
        aspect PROCEED;
    }

    // FlashSwitch: 1 = ON (bat flipped up), 0 = OFF (bat flipped down)
    if YELLOW set AND FlashSwitch is 1 {
        blink YELLOW 450ms;
    }

    // ShuntSwitch: 1 = ON (shunt light lit), 0 = OFF (shunt light dark)
    if ShuntSwitch is 1 {
        set SHUNT_WHITE;
    } else {
        unset SHUNT_WHITE;
    }
}
```

### Simple Explanation of What This Signal Does
1. **Setting the main signal:** When `MainLever` is pulled to the **Stop** notch (leftmost position), the signal lights Red (`DANGER`). Moving it to the **Caution** notch lights Yellow (`CAUTION`), and pushing it to the **Proceed** notch lights Green (`PROCEED`).
2. **Adding flashing caution:** If the signal is currently showing Yellow **and** `FlashSwitch` is flipped **ON** (up), the Yellow lamp pulses on and off every 450ms. Flipping `FlashSwitch` back **OFF** (down) returns Yellow to a steady light.
3. **Controlling the shunt lamp separately:** Flipping `ShuntSwitch` **ON** turns on the white subsidiary shunt light regardless of whether the main head is Red, Yellow, or Green. Because this check is placed *after* the `aspect` statements, the `unset ALL;` inside each aspect does not erase the shunt light.