# 5. Timing, Delays, Latches & Jumps

Railway signals rarely change instantaneously—approach releases take several seconds, emergency stops latch until acknowledged, and fault handlers jump straight to Danger. This chapter explains how Rail Signal Studio manages time and execution flow without ever freezing the 20 TPS simulator.

## Contents

- [The 20 TPS Execution Lifecycle](#the-20-tps-execution-lifecycle)
- [Non-Blocking Branch Delays (`delay`)](#non-blocking-branch-delays-delay)
- [Timed State Latch (`resume after <time>`)](#timed-state-latch-resume-after-time)
- [Input-Driven Latch (`resume after nextaction`)](#input-driven-latch-resume-after-nextaction)
- [Labels & Jumps (`label`, `jump`, `goto`)](#labels--jumps-label-jump-goto)
- [Early Tick Exit (`end`)](#early-tick-exit-end)
- [Full Working Example: Timed Approach Release & Emergency Override](#full-working-example-timed-approach-release--emergency-override)

---

## The 20 TPS Execution Lifecycle

Every **50 milliseconds** (20 ticks per second), the runtime performs one scan:

1. If a `resume after` latch is active and has not expired, all `mainloop` blocks are skipped for this tick while any latched `blink` effects continue pulsing smoothly.
2. Otherwise, each `mainloop` block runs from top to bottom.
3. Calling `end;` exits **only the current `mainloop`** early for that tick; any separate `mainloop` sections below it (such as desk repeater LEDs) still run normally.
4. Calling `resume after ...;` freezes **all** `mainloop` blocks immediately until the latch expires.

---

## Non-Blocking Branch Delays (`delay`)

Use `delay` inside an `if` / `elif` / `else` branch when one state should hold for a duration before automatically advancing to the next state:

```text
// MasterLever: 0 = Stop, 1 = Caution, 2 = Proceed (with 2-second approach upgrade)
mainloop {
    if MasterLever is 0 {
        aspect DANGER;
        unset TimerLed;
    } elif MasterLever is 1 {
        aspect CAUTION;
        unset TimerLed;
    } else {
        aspect CAUTION;
        set TimerLed;
        delay 2s;
        aspect PROCEED;
        unset TimerLed;
    }
}
```

### Key Rules for `delay`
- **Time format:** Write seconds with `s` (`delay 2s;`) or plain integer milliseconds (`delay 500;`). Do **not** write `500ms` with `delay`.
- **Per-branch timer:** Everything *before* `delay` runs immediately when the branch is entered. Everything *after* `delay` runs once the duration elapses.
- **Automatic cancellation:** If the operator moves `MasterLever` away from position `2` before 2 seconds pass, the active branch changes, the pending timer is cancelled immediately, and `DANGER` or `CAUTION` takes effect right away.
- **Runs once per entry:** Once the statements after `delay` finish, they remain in place until the condition switches to a different branch and back again.

---

## Timed State Latch (`resume after <time>`)

Momentary pushbuttons return to `0` (released) the instant you let go. Use `resume after <time>;` to lock an alarm or override indication for a fixed duration after a momentary trigger:

```text
// EStopBtn: momentary button (1 while held, 0 after release)
if EStopBtn is 1 {
    aspect DANGER;
    set AlarmLed;
    blink YELLOW 300ms;
    resume after 3s;
}
```

### How `resume after` Differs from `delay`
- `delay` pauses *only the remaining statements inside one `if` branch* while keeping the rest of your interlocking running.
- `resume after 3s;` **latches the entire signal state** (including active `blink` animations) for 3 seconds and pauses all `mainloop` evaluation across every section until the 3 seconds expire—even after `EStopBtn` returns to `0`.

---

## Input-Driven Latch (`resume after nextaction`)

Use `resume after nextaction;` (alias `resume after onnextaction;`) when an override should remain latched indefinitely until the operator operates another desk control:

```text
// OverrideBtn: momentary pushbutton (1 while pressed, 0 when released)
if OverrideBtn is 1 {
    aspect CALL_ON;
    set OverrideLed;
    resume after nextaction;
}
```

### Important Behavior Detail
- Releasing the momentary button back to `0` does **not** break the latch.
- As soon as the operator moves **any** desk control to a non-zero position (such as flipping a switch ON, moving a lever to notch `1`, or pressing another button), the latch clears immediately and normal `mainloop` evaluation resumes on that same instant.

---

## Labels & Jumps (`label`, `jump`, `goto`)

Inside a `mainloop` block, `label <NAME>;` defines a target point and `jump <NAME>;` (or `goto <NAME>;`) jumps directly to it:

```text
mainloop {
    if FaultSwitch is 1 {
        jump ForceDanger;
    }

    // Normal signal logic runs only when FaultSwitch is OFF (0)
    aspect PROCEED;
    end;

    label ForceDanger;
    aspect DANGER;
    blink RED 500ms;
}
```

### Rules for Jumps
- **Place `end;` before trailing labels:** Without `end;` above `label ForceDanger;`, normal execution would fall straight down into `aspect DANGER;` on every tick.
- **Infinite-loop protection:** The runtime allows at most 120 loop iterations per `mainloop` per tick to prevent accidental backward jumps from hanging the browser.
- **Scope:** A `jump` targets a `label` inside the same `mainloop` block.

---

## Early Tick Exit (`end`)

`end;` immediately stops running the current `mainloop` for the remainder of the current 50ms tick:

```text
mainloop {
    // SignalLever: 0 = Stop notch (skip route/matrix logic below)
    if SignalLever is 0 {
        aspect DANGER;
        end;
    }

    // Lines below only execute when SignalLever is NOT at Stop
    if RouteKnob is MAIN {
        aspect PROCEED;
    } else {
        aspect CAUTION;
    }
}
```

---

## Full Working Example: Timed Approach Release & Emergency Override

### Signal & Control Desk Setup
- **Signal Head Lamps:** `RED`, `YELLOW`, `GREEN`, plus `WHITE` (Call-On lamp).
- **Desk Controls:**
  - `MainLever` — 2-position lever (`0` = **Stop**, `1` = **Clear**)
  - `EStopBtn` — momentary red pushbutton (`1` while held = **Emergency Stop Triggered**)
  - `CallOnBtn` — momentary blue pushbutton (`1` while held = **Call-On Override Triggered**)
  - `TimerLed` (yellow panel LED), `AlarmLed` (red panel LED), `CallOnLed` (white/yellow panel LED)

### Complete Script

```text
%% Aspect Definitions
aspect DANGER  { unset ALL; set RED; }
aspect CAUTION { unset ALL; set YELLOW; }
aspect PROCEED { unset ALL; set GREEN; }
aspect CALL_ON { unset ALL; set WHITE; }

%% Emergency & Approach Timing Logic
mainloop {
    // 1. Highest priority: Emergency Stop latches Danger + blinking alarm for 4 seconds
    if EStopBtn is 1 {
        jump EmergencyTrip;
    }

    // 2. Call-On override latches white Call-On aspect until next operator input
    if CallOnBtn is 1 {
        aspect CALL_ON;
        set CallOnLed;
        resume after nextaction;
    }

    // 3. Normal lever logic: 0 = Stop, 1 = Clear (holds Caution 2s before Proceed)
    if MainLever is 0 {
        aspect DANGER;
        unset TimerLed;
        unset AlarmLed;
        unset CallOnLed;
    } else {
        aspect CAUTION;
        set TimerLed;
        delay 2s;
        aspect PROCEED;
        unset TimerLed;
    }
    end;

    // Fault / Emergency target block
    label EmergencyTrip;
    aspect DANGER;
    set AlarmLed;
    blink YELLOW 350ms;
    resume after 4s;
}
```

### Simple Explanation of What This Signal Does
1. **Normal clearing with delay:** When `MainLever` is moved from **Stop** to **Clear**, the signal first shows Yellow (`CAUTION`) and lights `TimerLed` for 2 seconds, then automatically upgrades to Green (`PROCEED`) and turns `TimerLed` off. Pulling the lever back to **Stop** at any moment cancels the delay and drops immediately to Red.
2. **Timed emergency latch:** Pressing `EStopBtn` jumps to `EmergencyTrip`, forces Red (`DANGER`), turns on `AlarmLed`, flashes Yellow, and **locks** that state for 4 seconds even after you release the button. After 4 seconds, control returns automatically to `MainLever`.
3. **Call-On until next action:** Pressing `CallOnBtn` lights the white `CALL_ON` lamp and `CallOnLed`, holding that state indefinitely until you press or move another control (for example, flipping `MainLever` or pressing `EStopBtn`).