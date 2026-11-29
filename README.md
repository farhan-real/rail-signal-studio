# Rail Signal Studio

A standalone, offline 2D railway signal designer, visual layout creator, and interlocking simulator. Design complex modern railway signals, wire up custom physical control desks, and write signal logic using an intuitive, dedicated railway scripting language running on a deterministic 20 TPS execution clock.

- **Live Simulator:** [https://farhan-real.github.io/rail-signal-studio/](https://farhan-real.github.io/rail-signal-studio/)
- **Interactive Language Docs (Docsify):** [https://farhan-real.github.io/rail-signal-studio/docs/](https://farhan-real.github.io/rail-signal-studio/docs/)
- **Browse Docs on GitHub:** [docs/README.md](docs/README.md)

---

## Language Guide & Documentation

The complete scripting manual, beginner guide, and syntax specification live in the [`docs/`](docs/README.md) directory (powered by Docsify with sidebar navigation and full-text search):

| Guide Chapter | What It Covers |
| :--- | :--- |
| [Home & Quick Start](docs/README.md) | 20 TPS execution model, script lifecycle, and 60-second Signal & Network quick starts |
| [Modes, Layouts & Windows](docs/modes.md) | Signal/Network modes, header layout, workspaces, and magnetic window snapping |
| [1. Language Basics & Structure](docs/basics.md) | Comments, `%%` visual sections, identifiers, time literals, and semicolons |
| [2. Aspects, Lamps & Outputs](docs/aspects.md) | `aspect` blocks, `set`, `unset`, `ALL`, `blink`, and fail-safe ordering |
| [3. Conditions & Interlocking Logic](docs/conditions.md) | `mainloop`, `if`/`elif`/`else`, `is`/`is NOT`, lamp checks, and `AND`/`OR`/`NOT` |
| [4. Variables, Enums & Groups](docs/variables.md) | `int`, `enum`, rotary knob binding, `group` batching, and `=` assignments |
| [5. Timing, Delays, Latches & Jumps](docs/flow.md) | Non-blocking `delay`, `resume after`, `nextaction`, `label`/`jump`, and `end` |
| [6. Hardware, Feathers & Route Matrix](docs/components.md) | Lamps, single-route feathers, and `1x`/`2x` 5x7 alphanumeric matrix stencils |
| [7. Desk Controls & Editor Tools](docs/controls.md) | Levers, knobs, switches, buttons, panel LEDs, linter, and autocomplete |
| [8. Track Map, Switches & Trains](docs/trackmap.md) | Horizontal/vertical VDU schematic, switches, routes, and discrete train stepping |
| [9. Network & Interlock Scripting](docs/network.md) | `next`/`prev`, `block` occupancy, `train` speed/stop attributes, and overrides |
| [10. Recipes & Troubleshooting](docs/examples.md) | Complete real-world scripts (MACLS, ABS cascade, speed supervision, overrides) |

---

## Key Features

### 1. Scripting Language and Syntax Highlighting
- **Integrated Syntax Highlighting:** Real-time token highlighting for keywords, commands, logic operators, built-in components, signal lamps, strings, numbers, and section dividers.
- **Deterministic 20 TPS Engine:** 50ms fixed-rate execution decoupled from browser frame rates.
- **Visual Code Sections:** Organize complex scripts into named sections (`%% Section Title`) with shared variables and state.
- **Context-Aware Autocompletion:** Inline suggestions for keywords, aspect names, lamps, feathers, controls, and variables.
- **State Latching and Timed Recovery:** `resume after <time>;` holds states non-blockingly and automatically restores aspect evaluation upon expiration. `resume after nextaction;` latches states until the next operator input.
- **Blinking Logic:** Millisecond-accurate pulsing that activates automatically and maintains phase across simulation ticks.

### 2. Modular Signal Geometry and Plates
- **Target Plates and Shapes:** Rounded rectangular heads, rectangular spacer boxes, circle sector caps (top and bottom semicircular hoods), and multi-directional triangle brackets.
- **Main Signal Box Designation:** Set any plate as the primary signal box to anchor junction feathers, route matrices, and service platforms so secondary brackets or spacer plates never displace mounted hardware.
- **Physical Mounting Structures:** Tubular steel masts, lattice towers, overhead gantry clamps, maintenance footplates, access ladders, and ground dwarf bases with bolted steel plates, concrete pads, or clamp footings.
- **Optical Signal Lamps:** Multi-color Fresnel lenses (Red, Yellow, Green, Lunar White, Violet, Blue) with cutaway round cowls or visorless hoods, customizable brightness, and direct or relative vertical offsets.

### 3. Junction Route Feathers
- **Standard Divergence Alignment:**
  - **Bottom Feathers:** L1 (Bottom Left, 45° down-left) and R1 (Bottom Right, 45° down-right).
  - **Middle Feathers:** L2 (Middle Left, horizontal 90°) and R2 (Middle Right, horizontal 90°).
  - **Top Feathers:** L3 (Top Left, 45° up-left) and R3 (Top Right, 45° up-right).
- **Configurable Base Hub Geometry:** Customize the hub polygon facet count (6-sided hexagon, 8-sided octagon, 10, 12, or custom 3 to 16 sides), adjust base rotation angle, and modify hub radius.
- **Mount Collar:** Adjustable connector height, customizable collar width, auto-connection to the signal head, and an optional bottom mount toggle to allow custom structural brackets.

### 4. Route Matrix Stencils
- **1x and 2x Display Options:** Choose between a standard single-cell (1x) matrix or a wide dual-cell (2x) twin matrix to display multi-character route indications such as `L1`, `L2`, `M1`, or `2A`.
- **Complete Alphanumeric Font:** Full 5x7 LED matrix representation supporting digits `0` through `9`, full alphabet `A` through `Z`, space, and common route symbols (`-`, `/`, `.`).
- **Customizable Base Bracket:** Toggleable base bracket and adjustable connector height for mounting flush on top of the feather hub or using custom angle plates.

### 5. Interactive Control Desk
- **Movable Controls:** Freely drag and position controls on a 20px grid with live coordinate snapping and responsive wrapping on smaller screens.
- **Railway Levers:** 2 to 5 position mechanical interlocking levers with quadrant notches and throw animations.
- **Rotary Selectors:** Multi-position rotary switches with radial dial labels and automatic Enum type binding.
- **Customizable Pushbuttons:** Momentary pushbuttons and latching toggle buttons featuring quick-select color swatches (Red, Yellow, Green, Blue, White, Dark), full custom hex color picker, and configurable operating modes.
- **Panel LEDs:** Independent, multi-color optical indicator LEDs (Red, Yellow, Green, White, Blue) on the desk with scriptable steady and blinking states.
- **Track Markers:** Movable text labels and notes for control desk organization.

---

## Running the Simulator

### Option 1: Live Web App
Open the simulator directly in your browser:
[https://farhan-real.github.io/rail-signal-studio/](https://farhan-real.github.io/rail-signal-studio/)

### Option 2: Run Locally
1. Clone or download this repository:
   ```bash
   git clone https://github.com/farhan-real/rail-signal-studio.git
   ```
2. Open `index.html` in any modern browser.

---

## Quick Scripting Preview

```text
%% Aspect Definitions
aspect DANGER {
    unset ALL;
    set RED;
    unset matrix;
}

aspect PROCEED {
    unset ALL;
    set GREEN;
    set matrix "M";
}

%% Interlocking Logic
mainloop {
    if SignalLever is 0 {
        aspect DANGER;
        end;
    }

    if RouteKnob is MAIN {
        aspect PROCEED;
    } else {
        aspect DANGER;
        set FEATHER_L1;
        set matrix "L1";
    }
}
```

For full explanations, operators, edge cases, and multi-section interlocking patterns, read the **[Language Guide](docs/README.md)**.

---

## Included Presets & Examples

- **Indian Railways 4-Aspect MACLS:** 4-aspect head with 3 directional feathers, position-light shunt signal, and alphanumeric stencil indicator.
- **German DB H/V (`Hp0/Hp1/Hp2/Sh1`):** Classic German main/shunt multi-lamp signal head.
- **German DB Ks (`Hp0/Ks1/Ks2 + Zs3`):** Modern German combination signal with `Zs3` speed indicator stencil.
- **French SNCF Combined Target Panel:** Combined panel featuring Carré, Sémaphore, Avertissement, and Voie Libre.
- **British Rail 4-Aspect with Matrix:** UK 4-aspect signal head with 5x7 LED stencil route box.
- **Ground Dwarf Position-Light Shunt:** Compact ground-mounted position-light shunting disc signal.
- **6 Network Layouts:** ABS 4-Block Corridor, Station Junction & Loop, German DB Ks & H/V Junction, Terminal Station (3 Platforms), Double-Track Crossover, and Vertical Metro Corridor.
- **9 Built-in Scripting Examples:** Automatic Signal Cascade, Visual Code Sections, Groups & Enum Variables, Delay & Sequencing, If & Conditions, Knobs with Enum, Buttons & Panel LEDs, Feathers & Route Matrix, and Jumps & Variables.

---

## License

This project is licensed under the MIT License.