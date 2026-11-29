# 9. Network & Interlock Scripting

In **Network Mode**, scripts can look beyond a single signal head. Signals can inspect neighboring signals along switches, detect trains in nearby blocks, read turnout positions, and coordinate with a **Common Station Interlock** script.

## Contents

- [Relative Signal Lookup (`next`, `prev`, `next2`, `prev2`)](#relative-signal-lookup-next-prev-next2-prev2)
- [How Switches Affect `next` & `prev`](#how-switches-affect-next--prev)
- [Block & Train Occupancy Detection (`block`)](#block--train-occupancy-detection-block)
- [Switch & Route Conditions and Commands](#switch--route-conditions-and-commands)
- [Common Station Interlock Script & Overrides](#common-station-interlock-script--overrides)
- [Network Syntax Reference Table](#network-syntax-reference-table)

---

## Relative Signal Lookup (`next`, `prev`, `next2`, `prev2`)

Instead of hardcoding signal IDs inside reusable signal presets, use relative references that automatically resolve along the track ahead of or behind the signal:

| Reference | Meaning | Aliases |
| :--- | :--- | :--- |
| `next` | First signal ahead in facing direction | `next` |
| `next2` | Second signal ahead | `nextnext`, `next_next` |
| `prev` | First signal behind | `prev` |
| `prev2` | Second signal behind | `prevprev`, `prev_prev` |

You can check a neighbor's **current aspect** or **individual lamps**, or address any signal by its exact name (`S2`, `HOME_1`):

```text
if next.aspect is DANGER {
    aspect CAUTION;
} elif next.aspect is CAUTION {
    aspect ATTENTION;
} elif next2.aspect is DANGER {
    // Two blocks ahead is Danger -> show Attention
    aspect ATTENTION;
} else {
    aspect PROCEED;
}
```

Checking a specific lamp or feather on another signal:

```text
if next.RED set {
    aspect CAUTION;
}

if prev.aspect is DANGER AND HOME_1.GREEN set {
    set WarningLed;
}
```

---

## How Switches Affect `next` & `prev`

Relative lookups (`next`, `prev`, `next2`, `prev2`, and `block next`, `block next2`, etc.) **follow the live positions of track switches**:

- Suppose `HOME_1` approaches facing switch `SW1`:
  - When `SW1` is **NORMAL**, `next` resolves to `MAIN_ST` (on the main platform track), and `block next` resolves to `B2`.
  - When `SW1` is **REVERSE**, `next` resolves to `LOOP_ST` (on the diverging loop track), and `block next` resolves to `B3`.
- Because topology updates live every tick, throwing a switch immediately causes `HOME_1` to display the aspect appropriate for whichever branch is selected!

---

## Block & Train Occupancy Detection (`block`)

Signals can detect trains in their own guarded block or neighboring blocks (following switches):

```text
if block current occupied {
    // Train is in this signal's own block
}

if block next occupied {
    // Immediate block ahead has a train -> hold at Danger!
    aspect DANGER;
}

if block next2 occupied {
    // Block two sections ahead is occupied -> slow approach
    aspect ATTENTION;
}

if block prev clear {
    // Rear block is empty
}
```

You can also check a specific block by its ID (`B1`, `B2`, `B3`):

```text
if block B3 occupied {
    set LoopOccupiedLed;
}
```

> **Tip:** Both `block` and `track` are accepted (`if track next is OCCUPIED` works the same as `if block next occupied`).

---

## Switch & Route Conditions and Commands

### Reading Switches & Routes
Both signal scripts and the Common Interlock script can test switch positions and route states:

```text
if switch SW1 is REVERSE {
    set FEATHER_L1;
} else {
    unset FEATHERS;
}

if route LOOP_ROUTE is ACTIVE {
    set LoopLed;
}
```

### Throwing Switches & Setting Routes (in Interlock or Signal Scripts)
```text
// Throw a switch (ignored if locked by an active route)
SW1 = REVERSE;
switch SW2 = NORMAL;

// Activate or clear a named route (automatically sets its switches and locks blocks)
set route LOOP_ROUTE;
unset route LOOP_ROUTE;
route MAIN_ROUTE = ACTIVE;
```

---

## Common Station Interlock Script & Overrides

Open **+ Window -> Interlock Script Editor** to write common station logic that manages switches, global desk controls, conflicting routes, and emergency overrides across the entire network.

### Execution Order & Safe Overrides
1. On every 50ms tick, the **Interlock Script** runs **first**.
2. If the Interlock sets a signal's aspect (e.g., `HOME_1.aspect DANGER;` or `override S1.aspect DANGER;`), that signal is marked **overridden for that tick**â€”its local `mainloop` still evaluates variables/feathers, but cannot overwrite the safety aspect set by Interlock.
3. Global controls on a **Global Interlock Desk** (such as `EmergencyStop` or `RouteKnob`) are visible to **both** the Interlock script and every individual signal script!

### Example: Station Master Interlock Script

```text
%% Station Route & Switch Interlocking
mainloop {
    if RouteKnob is LOOP {
        SW1 = REVERSE;
        SW2 = REVERSE;
        set LoopLed;
        unset MainHoldLed;
        // Hold the unused Main Starter at Danger
        MAIN_ST.aspect DANGER;
    } else {
        SW1 = NORMAL;
        SW2 = NORMAL;
        set MainHoldLed;
        unset LoopLed;
        // Hold the unused Loop Starter at Danger
        LOOP_ST.aspect DANGER;
    }

    // Master Emergency All-Stop Override
    if EmergencyStop is 1 {
        HOME_1.aspect DANGER;
        MAIN_ST.aspect DANGER;
        LOOP_ST.aspect DANGER;
        ADV_1.aspect DANGER;
    }
}
```

---

## Network Syntax Reference Table

| Task | Syntax |
| :--- | :--- |
| Check next signal aspect | `if next.aspect is DANGER { ... }` |
| Check two signals ahead | `if next2.aspect is NOT PROCEED { ... }` |
| Check previous signal aspect | `if prev.aspect is CAUTION { ... }` |
| Check specific signal by ID | `if HOME_1.aspect is PROCEED { ... }` |
| Check lamp on neighbor signal | `if next.RED set { ... }` |
| Check block occupancy | `if block next occupied` / `if block B2 clear` |
| Check switch position | `if switch SW1 is REVERSE` / `if SW1 is NORMAL` |
| Throw switch | `SW1 = REVERSE;` / `switch SW1 = NORMAL;` |
| Check or set route | `if route MAIN_ROUTE is ACTIVE` / `set route MAIN_ROUTE;` |
| Force/override signal aspect | `S1.aspect DANGER;` / `override S1.aspect DANGER;` |
| Force/clear lamp on another signal | `set S1.RED;` / `unset S1.GREEN;` |