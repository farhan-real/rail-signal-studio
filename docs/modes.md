# Modes, Layout Templates & Window Workspace

Rail Signal Studio adapts to both quick single-signal prototyping and full station/network control center simulation. You can switch modes at any time from the top bar without losing work.

## Contents

- [Signal Mode vs. Network Mode](#signal-mode-vs-network-mode)
- [Layout Templates (`Layouts...`)](#layout-templates-layouts)
- [The Magnetic Window Workspace](#the-magnetic-window-workspace)
- [Opening Multiple Signal Views & Control Desks](#opening-multiple-signal-views--control-desks)
- [Saving, Exporting & Importing](#saving-exporting--importing)

---

## Signal Mode vs. Network Mode

Use the **Signal | Network** toggle in the header:

| Mode | Best For | Workspace Layout |
| :--- | :--- | :--- |
| **Signal** | Designing a signal head, testing aspect scripts, learning syntax, browsing single-signal presets & examples | Classic fixed layout: Signal Viewport + bottom/side Control Desk + slide-out Creator & Editor drawers |
| **Network** | Simulating multiple signals on a track map, junctions, switches, trains, block detection, and common interlocking | Magnetic floating/tiled window workspace with multiple Signal Views, Desks, Track Map, and Editors |

---

## Layout Templates (`Layouts...`)

The **Layouts...** dropdown loads a complete workspace setup (mode, window arrangement, track map, signals, switches, trains, and interlocking code):

1. **Layout: Classic Signal Mode** â€” Returns to the clean single-signal studio view.
2. **Layout: 4-Signal ABS Corridor** â€” Horizontal 4-block automatic mainline (`S1`â€“`S4`) with two moving trains and automatic aspect cascading.
3. **Layout: Station Junction & Loop** â€” Approach line splitting at facing switch `SW1` into Main (`Plat 1`) and Loop (`Plat 2`) and rejoining at `SW2`, complete with a junction Home signal with feathers, two Starter signals, and Station Master Interlock code.
4. **Layout: Vertical Metro Corridor** â€” Vertical track map layout paired with British 4-Aspect signals and a full-height corridor view.

---

## The Magnetic Window Workspace

In **Network Mode**, every panel is an independent window that behaves like a Windows 11 desktop:

- **Move Freely:** Drag any window's titlebar. Drop it anywhereâ€”you can leave empty gaps between windows to drop in another panel later.
- **Magnetic Edge Snapping:** As you drag or resize near workspace borders, centerlines, or neighboring windows, glowing blue guide lines appear and edges snap cleanly with a consistent `6px` gap.
- **Drag-to-Tile Zones:** Drag a window's titlebar right up to the **Left Edge** (Left 50%), **Right Edge** (Right 50%), **Top Edge** (Full Screen), or any **Corner** (25% Quarter Tile) to preview a translucent snap outline. Release to snap into place.
- **One-Tap Snap Layouts:** Click the **Snap Layout (`&#9638;` / grid)** button on any titlebar to pick from 9 tile layouts (`Top L`, `Top 50`, `Top R`, `Left 50`, `Full`, `Right 50`, `Bot L`, `Bot 50`, `Bot R`)â€”ideal for touchscreens and phones.
- **8-Way Resize:** Drag any border or corner of a window to resize it.
- **Window Controls:** Minimize (`-`), Maximize (`â–¡`), or Close (`Ã—`).
- **Auto-Tile:** Click **+ Window -> Auto-Tile All Windows** in the header to arrange all open windows into a neat grid automatically.

---

## Opening Multiple Signal Views & Control Desks

Click **+ Window** in the header to open any tool or spawn extra windows:

| Window | Multiple Allowed? | Purpose |
| :--- | :--- | :--- |
| **+ Track Layout Map** | Yes | Interactive horizontal/vertical schematic of blocks, switches, signals, and trains |
| **+ Signal View** | Yes | Live SVG signal head; use the titlebar dropdown to **Follow Active** or pin a specific signal (`HOME_1`, `S2`, etc.) |
| **+ Control Desk** | Yes | Interactive levers, knobs, buttons, switches, LEDs; bind to **Global Interlock Desk**, **Active Signal Desk**, or any specific signal |
| **+ Signal Creator** | Yes | Customize plates, lamps, feathers, matrix, and mast for the currently selected signal |
| **+ Signal Script Editor** | Yes | Edit the active signal's script, assign a Preset, or switch to Custom Override code |
| **+ Interlock Script Editor** | Yes | Edit the common Station/Network Interlock script |
| **+ Network & Presets** | Yes | Manage signals, save/assign reusable signal presets, throw switches, spawn trains, and inspect live logs |

---

## Saving, Exporting & Importing

- **Auto-Save:** Your current Signal or Network workspace automatically saves to browser storage as a draft.
- **Save / Export:** In Network Mode, **Save** and **Export** save the entire network (all signals, presets, track map, switches, routes, trains, interlock script, and window layout) as a `.network.json` file.
- **Import:** Clicking **Import** accepts both single-signal `.json` files and `.network.json` files and automatically switches into the matching mode.