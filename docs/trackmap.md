# 8. Track Map, Switches & Trains

The **Track Layout Map** is your station VDU / mimic panel. It shows every track block, switch turnout, signal aspect, and train in real timeâ€”and lets you build or modify the layout visually.

## Contents

- [Horizontal & Vertical Map Modes](#horizontal--vertical-map-modes)
- [Reading Track Colors, Switches & Signals](#reading-track-colors-switches--signals)
- [Toolbar Modes (`Operate`, `+ Signal`, `+ Branch`, `+ Train`, `Move Nodes`)](#toolbar-modes-operate--signal--branch--train-move-nodes)
- [Managing Trains & Block Detection](#managing-trains--block-detection)
- [Signal Presets vs. Custom Signal Code](#signal-presets-vs-custom-signal-code)
- [Network & Presets Manager](#network--presets-manager)

---

## Horizontal & Vertical Map Modes

Click **Horizontal / Vertical** on the Track Map toolbar to flip the schematic orientation at any time:
- **Horizontal:** Ideal for wide corridors, stations, and landscape monitors.
- **Vertical:** Ideal for narrow sidebars, tall portrait phone screens, and metro line diagrams.

Pan by dragging empty background space and zoom with the mouse wheel (or click **Fit** to center the whole network).

---

## Reading Track Colors, Switches & Signals

| Element | Visual Cue | Meaning |
| :--- | :--- | :--- |
| **Track Block** | Dark slate line | Block is **Clear** |
| **Track Block** | Glowing **Emerald Green** line | Block is **Route-Locked** for an active route |
| **Track Block** | Glowing **Crimson Red** line | Block is **Occupied** by one or more trains |
| **Switch Badge** | `SW1` with blue `N` | Switch is set **NORMAL** (straight/main) |
| **Switch Badge** | `SW1` with amber `R` | Switch is set **REVERSE** (diverging/branch) |
| **Switch Badge** | `*` next to ID (`SW1*`) | Switch is **Locked** by an active route and cannot be thrown manually |
| **Signal Icon** | Colored lamp dot + ID | Shows live signal head color (`RED`, `YELLOW`, `GREEN`, `WHITE`) |
| **Signal Ring** | Dashed blue ring | Currently **Active Signal** (shown in Active Signal View, Creator, and Script Editor) |
| **Train Pill** | Colored box + direction nose | Shows train ID, direction arrow, and `[HOLD]` when stopped at a Red signal |

---

## Toolbar Modes (`Operate`, `+ Signal`, `+ Branch`, `+ Train`, `Move Nodes`)

| Tool | What Clicking / Dragging Does |
| :--- | :--- |
| **Operate** *(default)* | Click a **Signal** to select it; click a **Switch** to throw `NORMAL` / `REVERSE`; click or drag a **Train** to select or move it between blocks |
| **+ Signal** | Click any track block to mount a new signal on that block (defaults to your chosen preset and auto-selects it) |
| **+ Branch** | Click any track node to sprout a new diverging branch track and automatically create a switch turnout |
| **+ Train** | Click any track block to spawn a train on that block |
| **Move Nodes** | Drag any grey track node to reshape the map on a 20px grid |

---

## Managing Trains & Block Detection

Trains automatically trigger track circuit occupancy on whatever block they occupy:

- **Place a Train:** Switch to **+ Train** and click a block (or open **Network & Presets -> Trains -> + Spawn Train**).
- **Move a Train Manually:** In **Operate** mode, drag a train pill onto any other track block, or click the train to open the bottom action bar (**`<- Step`**, **`Step ->`**, **`Reverse`**, **`Remove`**).
- **Auto-Run Trains:** Click **Run Trains** on the map toolbar to let trains drive continuously along the network.
  - Trains automatically follow switches in their current (`NORMAL` or `REVERSE`) position.
  - When **Stop at Red Signals (ATP)** is enabled (under **Network & Presets -> Trains**), trains automatically brake and hold (`[HOLD]`) just before any signal displaying `DANGER`, and resume automatically as soon as the signal clears!

---

## Signal Presets vs. Custom Signal Code

When managing many signals, you rarely want to rewrite the same 4-aspect cascade script ten timesâ€”while station home signals often need extra feather or approach logic. Rail Signal Studio supports both:

1. **Using Preset Code (Inherited):**
   - In **Signal Script Editor** or **Network & Presets**, assign a preset (e.g. `ABS 4-Aspect Auto`) to a signal.
   - While in **Using Preset Code** mode, editing the script and clicking **Update Preset** updates **all signals** sharing that preset at once!
2. **Custom Code (Per-Signal Override):**
   - Click **Using Preset Code (Click to Customize)**â€”or simply start typing in the Signal Script Editorâ€”to detach that specific signal into **Custom Code** mode.
   - Its hardware can still match the preset, while its script adds custom station, junction feather, matrix, or speed behavior without affecting other signals.
   - You can revert back to **Using Preset Code** at any time with one click.

---

## Network & Presets Manager

Open **+ Window -> Network & Presets** for an overview dashboard with five tabs:
- **Signals:** View every signal's block, preset mode, and live aspect; select, open editor, or delete.
- **Presets:** Save the active signal's hardware and script as a reusable preset, or assign any preset to the active signal.
- **Switches:** Throw switches and set/clear named routes.
- **Trains:** Toggle ATP signal stopping, spawn/step/remove trains, and monitor live `OCCUPIED` / `CLEAR` block status.
- **Log:** Live timestamped event log of switch throws, route conflicts, train movements, and compile messages.