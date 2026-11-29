# 9. Network & Interlock Scripting

In **Network Mode**, scripts inspect neighboring signals along switches, detect trains on blocks, control turnouts, assign **train attributes** (`stop`, `move`, `maxspeed`), and coordinate with a **Common Station Interlock**.

## Contents

- [Relative Signal Lookup (`next`, `prev`, `next2`, `prev2`)](#relative-signal-lookup-next-prev-next2-prev2)
- [Block & Train Occupancy Detection (`block`)](#block--train-occupancy-detection-block)
- [Train Attributes (`train stop`, `train move`, `train maxspeed`)](#train-attributes-train-stop-train-move-train-maxspeed)
- [Switches, Routes & Interlock Overrides](#switches-routes--interlock-overrides)

---

## Relative Signal Lookup (`next`, `prev`, `next2`, `prev2`)

Relative references automatically follow active switch positions:

```text
if next.aspect is DANGER {
    aspect CAUTION;
} elif next2.aspect is DANGER {
    aspect ATTENTION;
} else {
    aspect PROCEED;
}
```

You can also inspect specific lamps or named signals (`if next.RED set`, `if HOME_1.aspect is PROCEED`).

---

## Block & Train Occupancy Detection (`block`)

```text
if block current occupied { ... }
if block next occupied    { aspect DANGER; }
if block next2 occupied   { aspect ATTENTION; }
if block prev clear       { ... }
if block B3 occupied      { set LoopLed; }
```

---

## Train Attributes (`train stop`, `train move`, `train maxspeed`)

Signals can command trains passing them with explicit movement and speed attributes inside `aspect { ... }` or `mainloop { ... }`:

```text
aspect DANGER {
    unset ALL;
    set RED1;
    train stop;
    train maxspeed 0;
}

aspect SLOW_40 {
    unset ALL;
    set GREEN;
    set YELLOW;
    train move;
    train maxspeed 40;
}

aspect PROCEED {
    unset ALL;
    set GREEN;
    train move;
    train maxspeed 160;
}
```

You can also restrict speed dynamically inside `mainloop`:

```text
if switch SW1 is REVERSE {
    set FEATHER_L1;
    train maxspeed 35;
}
```

When a train steps past a signal, its `Status` (`MOVE`/`HOLD`) and `Max Speed` (`km/h`) update immediately on the Track Map and in **Network -> Trains**.

---

## Switches, Routes & Interlock Overrides

```text
// Read or throw switches
if switch SW1 is REVERSE { ... }
SW1 = REVERSE;
switch SW2 = NORMAL;

// Set or clear named routes
set route LOOP_ROUTE;
unset route LOOP_ROUTE;

// Common Interlock override (holds signal aspect for that tick)
HOME_1.aspect DANGER;
override S1.aspect DANGER;
```