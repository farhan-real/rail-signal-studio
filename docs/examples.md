# 10. Recipes & Troubleshooting

This cookbook collects complete working scripts for both **Signal Mode** (single signal) and **Network Mode** (multi-signal & station interlocking), followed by quick fixes for common issues.

## Contents

- [Recipe 1: Single-Signal Automatic Block Cascade (Signal Mode)](#recipe-1-single-signal-automatic-block-cascade-signal-mode)
- [Recipe 2: Multi-Signal ABS Preset with Train Detection (Network Mode)](#recipe-2-multi-signal-abs-preset-with-train-detection-network-mode)
- [Recipe 3: Station Junction Home Signal with Feathers (Network Mode)](#recipe-3-station-junction-home-signal-with-feathers-network-mode)
- [Recipe 4: Station Master Interlock with Route & Emergency Override](#recipe-4-station-master-interlock-with-route--emergency-override)
- [Troubleshooting & Common Mistakes](#troubleshooting--common-mistakes)

---

## Recipe 1: Single-Signal Automatic Block Cascade (Signal Mode)

Ideal for testing a 4-aspect MACLS head in **Signal Mode** using a rotary knob (`AheadKnob`), a track switch (`TrackSwitch`), and desk repeater LEDs.

```text
%% Declarations
enum AheadAspect { RED, YELLOW, DOUBLE_YELLOW, GREEN };
group CautionLamps { YELLOW1, YELLOW2 };
group AheadLeds    { AheadRed, AheadYellow, AheadDblYellow, AheadGreen };
group CurrLeds     { CurrRed, CurrYellow, CurrDblYellow, CurrGreen };

%% Aspect Definitions
aspect DANGER    { unset ALL; set RED; }
aspect CAUTION   { unset ALL; set YELLOW1; }
aspect ATTENTION { unset ALL; set CautionLamps; }
aspect PROCEED   { unset ALL; set GREEN; }

%% Progression Logic
mainloop {
    if TrackSwitch is OCCUPIED {
        aspect DANGER;
    } elif AheadKnob is RED {
        aspect CAUTION;
    } elif AheadKnob is YELLOW {
        aspect ATTENTION;
    } else {
        aspect PROCEED;
    }
}

%% Desk Repeaters
mainloop {
    unset AheadLeds;
    if AheadKnob is RED { set AheadRed; }
    elif AheadKnob is YELLOW { set AheadYellow; }
    elif AheadKnob is DOUBLE_YELLOW { set AheadDblYellow; }
    else { set AheadGreen; }

    unset CurrLeds;
    if RED set { set CurrRed; }
    elif GREEN set { set CurrGreen; }
    elif YELLOW2 set { set CurrDblYellow; }
    else { set CurrYellow; }
}
```

---

## Recipe 2: Multi-Signal ABS Preset with Train Detection (Network Mode)

Assign this script as a shared **Preset** to any number of mainline signals (`S1`, `S2`, `S3`, `S4`). Each signal automatically watches the block immediately ahead (`block next`) and the next signal (`next.aspect`), plus a global `EmergencyStop` switch.

```text
%% Aspect Definitions
group CautionLamps { YELLOW1, YELLOW2 };
aspect DANGER    { unset ALL; set RED; }
aspect CAUTION   { unset ALL; set YELLOW1; }
aspect ATTENTION { unset ALL; set CautionLamps; }
aspect PROCEED   { unset ALL; set GREEN; }

%% Automatic Block Cascade
mainloop {
    if EmergencyStop is 1 {
        aspect DANGER;
    } elif block next occupied {
        aspect DANGER;
    } elif next.aspect is DANGER {
        aspect CAUTION;
    } elif next.aspect is CAUTION {
        aspect ATTENTION;
    } else {
        aspect PROCEED;
    }
}
```

### How It Works When a Train Moves
- When a train enters `B3` (ahead of `S2`), `block next occupied` becomes true on `S2`, so `S2` drops to `DANGER` (Red).
- `S1` sees `next.aspect is DANGER` and displays `CAUTION` (1 Yellow).
- An earlier signal behind `S1` sees `CAUTION` and displays `ATTENTION` (2 Yellows).
- Once the train clears `B3` into `B4`, `S2` automatically upgrades to `CAUTION`, then `ATTENTION`, then `PROCEED`.

---

## Recipe 3: Station Junction Home Signal with Feathers (Network Mode)

Customize a single station approach signal (`HOME_1`) in **Custom Code** mode so it checks facing switch `SW1`, lights `FEATHER_L1` when diverging into the loop platform, and follows whichever starter signal (`MAIN_ST` or `LOOP_ST`) `SW1` points to:

```text
%% Junction Home Signal (Custom Station Code)
group CautionLamps { YELLOW1, YELLOW2 };
aspect DANGER    { unset ALL; set RED; }
aspect CAUTION   { unset ALL; set YELLOW1; }
aspect ATTENTION { unset ALL; set CautionLamps; }
aspect PROCEED   { unset ALL; set GREEN; }

mainloop {
    if EmergencyStop is 1 OR block next occupied {
        aspect DANGER;
        unset FEATHERS;
    } elif switch SW1 is REVERSE {
        // Diverging into Loop: never show full Green, light Left Feather
        if next.aspect is DANGER {
            aspect CAUTION;
        } else {
            aspect ATTENTION;
        }
        set FEATHER_L1;
    } else {
        // Straight through Mainline: clear feathers
        unset FEATHERS;
        if next.aspect is DANGER {
            aspect CAUTION;
        } elif next.aspect is CAUTION {
            aspect ATTENTION;
        } else {
            aspect PROCEED;
        }
    }
}
```

---

## Recipe 4: Station Master Interlock with Route & Emergency Override

Place this in the **Interlock Script Editor** alongside a **Global Interlock Desk** containing `RouteKnob` (`MAIN`, `LOOP`), `EmergencyStop`, `MainHoldLed`, and `LoopLed`:

```text
%% Station Master Interlocking
mainloop {
    if RouteKnob is LOOP {
        SW1 = REVERSE;
        SW2 = REVERSE;
        set LoopLed;
        unset MainHoldLed;
        MAIN_ST.aspect DANGER;
    } else {
        SW1 = NORMAL;
        SW2 = NORMAL;
        set MainHoldLed;
        unset LoopLed;
        LOOP_ST.aspect DANGER;
    }

    if EmergencyStop is 1 {
        HOME_1.aspect DANGER;
        MAIN_ST.aspect DANGER;
        LOOP_ST.aspect DANGER;
    }
}
```

---

## Troubleshooting & Common Mistakes

| Symptom | Likely Cause | Fix |
| :--- | :--- | :--- |
| **`Unknown component` error in linter** | Lamp, feather, or control ID does not match Signal Creator / Control Desk | Check exact spelling in Signal Creator or Desk Modify menu |
| **`next.aspect` never matches** | Signals are facing opposite directions or separated by an open switch | Check signal direction on the Track Map and verify switch `SW1` points onto the connected block |
| **Signal ignores its own script in Network Mode** | Common **Interlock** script is overriding it (`S1.aspect DANGER;`) or `block next occupied` is active | Check **Interlock Script Editor** and **Track Map** occupancy (red blocks) |
| **Editing one signal changed other signals** | Signal is in **Using Preset Code** mode and you clicked **Update Preset** | Click **Using Preset Code (Click to Customize)** to detach that signal into Custom Code |
| **Train stops and shows `[HOLD]`** | The signal ahead is commanding `STOP` (`DANGER` / `Hp0`) or the block ahead is occupied | Clear the block ahead, throw the route switch, or switch that signal's `ModeLever` to `MANUAL` and clear it via `SignalLever` |
| **Switch refuses to throw** | Switch shows `*` (locked by an active route) | Clear the active route in **Network & Presets -> Switches** or via `unset route ...;` |