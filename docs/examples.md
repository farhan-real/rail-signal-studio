# 8. Recipes & Troubleshooting

This cookbook brings together complete, production-ready signal scripts modeled after real railway signaling systems, followed by a quick troubleshooting reference for common syntax pitfalls.

## Contents

- [Recipe 1: Automatic Block Signal (ABS) Cascade](#recipe-1-automatic-block-signal-abs-cascade)
- [Recipe 2: French SNCF Combined Panel with Flashing Warning](#recipe-2-french-sncf-combined-panel-with-flashing-warning)
- [Recipe 3: Speed-Supervised Junction with Approach Delay & Trip](#recipe-3-speed-supervised-junction-with-approach-delay--trip)
- [Troubleshooting & Common Mistakes](#troubleshooting--common-mistakes)

---

## Recipe 1: Automatic Block Signal (ABS) Cascade

### Hardware & Desk Setup
- **Signal Head Lamps:** `RED`, `YELLOW1` (top yellow), `GREEN`, `YELLOW2` (bottom yellow).
- **Desk Controls:**
  - `AheadKnob` — 4-position rotary selector simulating the signal *ahead*: `RED`, `YELLOW`, `DOUBLE_YELLOW`, `GREEN`
  - `TrackSwitch` — toggle switch with states `OCCUPIED` (bat down) and `CLEAR` (bat up)
  - **Row 1 LEDs (`AheadLeds`):** `AheadRed`, `AheadYellow`, `AheadDblYellow`, `AheadGreen`
  - **Row 2 LEDs (`CurrLeds`):** `CurrRed`, `CurrYellow`, `CurrDblYellow`, `CurrGreen`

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

%% Automatic Block Progression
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

%% Row 1 LEDs: Ahead Signal Repeater
mainloop {
    unset AheadLeds;
    if AheadKnob is RED {
        set AheadRed;
    } elif AheadKnob is YELLOW {
        set AheadYellow;
    } elif AheadKnob is DOUBLE_YELLOW {
        set AheadDblYellow;
    } else {
        set AheadGreen;
    }
}

%% Row 2 LEDs: Current Signal Repeater
mainloop {
    unset CurrLeds;
    if RED set {
        set CurrRed;
    } elif GREEN set {
        set CurrGreen;
    } elif YELLOW2 set {
        set CurrDblYellow;
    } else {
        set CurrYellow;
    }
}
```

### Simple Explanation
- In a 4-aspect automatic block system, a signal automatically steps one level safer behind the signal ahead: if the block ahead is `OCCUPIED`, this signal shows `RED`; if the next signal is `RED`, this signal shows single `YELLOW`; if the next signal is `YELLOW`, this signal shows `DOUBLE_YELLOW`; otherwise it clears to `GREEN`.
- Splitting the repeater LEDs into separate `mainloop` blocks with `unset AheadLeds;` and `unset CurrLeds;` keeps the desk synchronized without wiping out the signal head lamps.

---

## Recipe 2: French SNCF Combined Panel with Flashing Warning

### Hardware & Desk Setup
- **Signal Head Lamps:** `CARRE_RED1`, `CARRE_RED2` (two reds), `VERT` (green), `JAUNE` (yellow), `BLANC` (lunar white shunting light).
- **Desk Controls:**
  - `SNCFLever` — 4-position lever:
    - Notch `0`: **Carré** (Absolute Stop — 2 Reds)
    - Notch `1`: **Sémaphore** (Stop & Proceed — 1 Red)
    - Notch `2`: **Avertissement** (Caution — Flashing Yellow)
    - Notch `3`: **Voie Libre** (Proceed — Green)
  - `ManoeuvreKnob` — 2-position rotary knob: `Normal`, `Manoeuvre`

```text
%% Aspect Definitions
aspect CARRE         { unset ALL; set CARRE_RED1; set CARRE_RED2; }
aspect SEMAPHORE     { unset ALL; set CARRE_RED1; }
aspect AVERTISSEMENT { unset ALL; set JAUNE; }
aspect VOIE_LIBRE    { unset ALL; set VERT; }
aspect MANOEUVRE     { unset ALL; set BLANC; }

%% SNCF Interlocking Logic
mainloop {
    // Manoeuvre shunting mode overrides main lever positions
    if ManoeuvreKnob is Manoeuvre {
        aspect MANOEUVRE;
    } elif SNCFLever is 0 {
        aspect CARRE;
    } elif SNCFLever is 1 {
        aspect SEMAPHORE;
    } elif SNCFLever is 2 {
        aspect AVERTISSEMENT;
    } else {
        aspect VOIE_LIBRE;
    }

    // Pulse yellow automatically whenever Avertissement (JAUNE) is displayed
    if JAUNE set {
        blink JAUNE 700ms;
    }
}
```

### Simple Explanation
- Turning `ManoeuvreKnob` to `Manoeuvre` overrides the main lever and displays the white shunting indication (`BLANC`).
- In `Normal` mode, moving `SNCFLever` across its four notches steps through `CARRE` (double red), `SEMAPHORE` (single red), `AVERTISSEMENT` (yellow), and `VOIE_LIBRE` (green), with `JAUNE` flashing at 700ms whenever Warning is active.

---

## Recipe 3: Speed-Supervised Junction with Approach Delay & Trip

### Hardware & Desk Setup
- **Signal Head Lamps:** `RED`, `YELLOW`, `GREEN`.
- **Desk Controls:**
  - `EmergencySwitch` — toggle switch (`1` = **ON / Trip Active**, `0` = **OFF / Normal**)
  - `SpeedKnob` — 3-position knob with states `20`, `45`, `80` (km/h)

```text
%% Variables & Aspects
int speed = 45;

aspect DANGER  { unset ALL; set RED; }
aspect CAUTION { unset ALL; set YELLOW; }
aspect PROCEED { unset ALL; set GREEN; }

%% Speed Supervision & Approach Timing
mainloop {
    // EmergencySwitch: 1 = ON (trip triggered), 0 = OFF (normal)
    if EmergencySwitch is 1 {
        jump TriggerStop;
    }

    if SpeedKnob is 0 {
        speed = 20;
    } elif SpeedKnob is 1 {
        speed = 45;
    } else {
        speed = 80;
    }

    if speed > 60 {
        aspect CAUTION;
        delay 2s;
        aspect PROCEED;
    } else {
        aspect CAUTION;
        if speed < 30 {
            blink YELLOW 350ms;
        }
    }
    end;

    label TriggerStop;
    aspect DANGER;
}
```

### Simple Explanation
- Turning `SpeedKnob` to `80` (`speed > 60`) holds Yellow for 2 seconds via `delay 2s;` before upgrading to Green (`PROCEED`).
- Choosing `45` displays steady Yellow, while choosing `20` (`speed < 30`) flashes Yellow rapidly as a low-speed turnout warning.
- Flipping `EmergencySwitch` **ON** immediately jumps past `end;` straight to `label TriggerStop;` and forces Red (`DANGER`).

---

## Troubleshooting & Common Mistakes

| Symptom / Error | Cause | Fix |
| :--- | :--- | :--- |
| Condition never triggers or linter complains | Used `==`, `!=`, `&&`, `\|\|`, or `!` | Replace with `is`, `is NOT`, `AND`, `OR`, `NOT` |
| `delay 500ms;` waits way too long (500 seconds!) | `delay` / `resume after` check for `s` and multiply by `1000` | Use `delay 500;` (plain integer ms) or `delay 2s;` (seconds) |
| Second `mainloop` turns off the main signal head | Called `unset ALL;` inside an LED repeater `mainloop` | Put LEDs in a `group` and call `unset MyLeds;` instead |
| Signal always stays at Danger even when clear | Placed `label Emergency;` at bottom without `end;` above it | Add `end;` right before `label Emergency;` |
| Typed enum variable fails to parse | Declared `RouteType r = MAIN;` *above* `enum RouteType` | Always put `enum` declarations *above* variables of that type |
| Momentary button stops working the instant you release | Momentary buttons return to `0` on release | Add `resume after 4s;` or `resume after nextaction;` inside the `if` block |
| Feather or matrix stays lit during Red | Forgot to blank route hardware on Danger | Start `DANGER` with `unset ALL;` or add `if RED set { unset FEATHERS; unset matrix; }` |