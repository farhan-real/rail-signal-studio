# Modes, Layout Templates & Window Workspace

Rail Signal Studio provides **Signal Mode** for single-signal design and **Network Mode** for multi-signal station/corridor simulation with magnetic windows.

## Contents

- [Header Layout & Mode Switching](#header-layout--mode-switching)
- [Signal Mode vs. Network Mode & "Active" Autosave](#signal-mode-vs-network-mode--active-autosave)
- [Network Layouts & Workspaces](#network-layouts--workspaces)
- [The Magnetic Window Workspace](#the-magnetic-window-workspace)

---

## Header Layout & Mode Switching

The top bar is organized into three groups:
- **Left:** App title (**Rail Signal Studio**) and **`+ Window`** (in Network Mode).
- **Middle:** **`Signal | Network`** mode switch and the **Workspace Switcher** (in Network Mode).
- **Right:** **`+ New`** and **`Presets...`** (Signal Mode) or **`Layout:`** selector (Network Mode), the four action icons (**Library**, **Save**, **Export JSON**, **Import JSON**), plus the **Signal Creator** and **Script Editor** toggles in Signal Mode.

---

## Signal Mode vs. Network Mode & "Active" Autosave

Use the **`Signal | Network`** toggle in the center of the header to switch modes anytime:
- **Layouts are for Networks, just like Presets are for Signals.**
- Your in-progress network workspace is continuously autosaved as the **`Layout: Active (Autosaved)`** entry. Switching between **Signal** and **Network** preserves both your Signal Mode work and your Active Network layout without losing any changes!

---

## Network Layouts & Workspaces

The right-side Layout selector displays your currently active network layout:
- **Layout: Active (Autosaved)** — Your live autosaved network.
- **Layout: ABS 4-Block Corridor** — 4-block automatic mainline with `Auto/Manual` signal levers.
- **Layout: Station Junction & Loop** — Straight mainline + 45-degree angled loop siding with `SW1`/`SW2` and Station Interlock.
- **Layout: German DB Ks & H/V Junction** — German Ks (`Zs3`) and H/V multi-lamp junction (`Hp0/Hp1/Hp2/Sh1`).
- **Layout: Terminal Station (3 Platforms)** — 3-platform terminal throat with shunt dwarfs.
- **Layout: Double-Track Crossover** — Parallel Up/Down tracks with angled crossover switches.
- **Layout: Vertical Metro Corridor** — Vertical VDU layout with British 4-Aspect signals.

Each network layout ships with four pre-arranged workspaces (`1 Dispatch`, `2 Network`, `3 Logic`, `4 Designer`). Switch workspaces from the center pill bar or with **`Alt+1`..`Alt+9`**, click **`+`** to add a workspace, or close the current workspace from **`+ Window`**.

---

## The Magnetic Window Workspace

- **Free Placement + Magnet Snapping:** Drag titlebars anywhere—leave empty space if you want, or snap flush (`6px` gap) to workspace borders, centerlines, and other windows with live blue guide lines.
- **Win11 Edge/Corner Zones:** Drag a titlebar to the left/right/top/corners for half/quarter/full snap previews, or tap the **Snap Layout** titlebar button for 9 quick tiles.
- **Available Windows (`+ Window`):** Open **Track Layout Map**, **Signal View**, **Control Desk** (**Global Interlock Desk**, **Active Signal Desk**, or pinned signal desks), **Signal Creator**, **Signal Script Editor**, **Interlock Script Editor**, and **Network & Presets**, or click **Auto-Tile All Windows** to arrange the current workspace cleanly.