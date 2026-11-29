# 8. Track Map, Switches & Trains

The **Track Layout Map** is your station VDU mimic panel. It uses straight mainlines, straight sidings, and crisp 45-degree angled turnouts—just like real station control consoles.

## Contents

- [Horizontal & Vertical Map Modes](#horizontal--vertical-map-modes)
- [Multi-Lamp Signal Previews & Track Colors](#multi-lamp-signal-previews--track-colors)
- [Discrete Train Stepping & Signal Following](#discrete-train-stepping--signal-following)
- [Adding Signals, Presets & Custom Signals](#adding-signals-presets--custom-signals)
- [Active Signal Desk & Auto/Manual Levers](#active-signal-desk--automanual-levers)

---

## Horizontal & Vertical Map Modes

Click **Horizontal / Vertical** on the Track Map toolbar to flip the schematic cleanly:
- **Horizontal:** Ideal for mainline corridors and station throats.
- **Vertical:** Ideal for narrow sidebars and portrait mobile screens.

---

## Multi-Lamp Signal Previews & Track Colors

| Element | Visual Cue | Meaning |
| :--- | :--- | :--- |
| **Track Block** | **Blue** straight line | **Clear & lined** |
| **Track Block** | Thin **Dark Slate** line | **Unlined** turnout leg (switch thrown away from this branch) |
| **Track Block** | Glowing **Emerald Green** line | **Route-Locked** |
| **Track Block** | Glowing **Crimson Red** line | **Occupied** by one or more trains |
| **Switch Blade & Label** | **Blue** (`NORMAL`) / **Amber** (`REVERSE`) + `*` if locked | Active turnout blade direction and lock state |
| **Signal Pill** | Multi-dot housing + matrix tag | Shows **all lit lamps simultaneously** (e.g. German `Hp2` Green+Yellow, `Sh1` Red+2 White, Indian Double Yellow) |

---

## Discrete Train Stepping & Signal Following

Trains do **not** move continuously on their own—they step cleanly **only when you issue a command**:

- **Click a Train** on the map to open its command bar: **`<- Step`**, **`Step ->`**, **`Reverse`**, **`Rename`**, **`Remove`**.
- **Click `Step All ->`** on the toolbar (or in **Network & Presets -> Trains**) to advance every train one step.
- **Teleport-to-Event Behavior:** Each `Step` advances the train directly to just before the next **Signal** or **Switch** ahead.
- **Smart Train Labels:** Train IDs and speed/`[HOLD]` badges automatically offset perpendicular to diagonal and vertical tracks so labels stay clear of the train body.
- **Obeying Signals:** When sitting before a signal:
  - If the signal commands **`STOP`** (`DANGER` / `Hp0`), the train stays held (`[HOLD]`) and will **not** pass.
  - If the signal allows **`MOVE`**, the train steps past it, **adopts that signal's attributes** (such as `Max Speed` in km/h), and advances to the next signal or switch along the active switch path!

---

## Adding Signals, Presets & Custom Signals

Open **Network & Presets -> Signals** to manage every signal on the map:

- **+ Add Signal to Network:** Enter a Signal ID, choose any Preset (`Indian MACLS`, `German DB H/V`, `German DB Ks + Zs3`, `British 4-Aspect`, `French SNCF`, `Ground Dwarf`, or **`Custom Blank Signal (2-Aspect)`**), pick a block and direction, and click **Place Signal on Block**. It immediately joins `next`/`prev` topology and block detection.
- **Per-Signal Preset Assignment:** Every signal card lets you switch its assigned Preset directly, edit its code (`Custom Code` vs `Preset Code`), or save a customized signal as a new reusable preset (`Save Preset`).

---

## Active Signal Desk & Auto/Manual Levers

The **Active Signal Desk** window automatically displays the physical controls belonging to whichever signal is currently selected on the map or in **Network & Presets**.

Signals in network layouts include a **`ModeLever` (`AUTO` / `MANUAL`)** and **`SignalLever`**:
- In **`AUTO`**, the signal evaluates `next`, `block next`, and `switch` interlocking automatically.
- In **`MANUAL`**, the operator controls that individual signal directly from its **Active Signal Desk**!