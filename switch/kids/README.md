# Sudo Make Art Kids (Switch)

The simpler layout with big buttons. It keeps its own folder, so it can sit beside the main app.

A native Nintendo Switch homebrew remake of the design editor in
[Sudo Make Art](https://github.com/theStyleWithin/sudo-make-art). No browser engine inside.

![The editor (picture from the PC test build)](design/editor.png)

**Status:** 0.1.0. It builds, and the PC tests pass. Reported running well on a real Switch (2026-12-31).

## Install
Copy the `switch` folder from the zip to the root of your SD card, then start it from the
homebrew menu. Designs are in `switch/SudoMakeArtKids/projects`, pictures in `switch/SudoMakeArtKids/exports`.

## Touch (everything works without a controller)
| Do this | To |
|---|---|
| Tap a tool, then drag on the page | Draw, or make a shape or line (a tap makes a ready-made size) |
| Tap something with **Move** | Select it; drag to move it |
| Drag a round handle | Resize or turn it |
| Tap words twice | Change them |
| Drag an empty spot with **Move** | Slide the page |
| Pinch with two fingers | Zoom and slide |

Work saves by itself. New and Open keep the design you were on. Undo and Redo are on the top bar.

## Controller (optional)
Left stick moves a pointer, **A** is your finger. **B** back, **X** delete, **Y** copy, **L/R** undo/redo,
**ZL/ZR** zoom, right stick slides the page, D-pad nudges, **-** fit, **+** save and quit.

## Not in this version
Picture import, filters, shadows, curved text, gradients, the shape library, custom fonts and the other
modes. Desktop items it cannot draw show as grey boxes; they stay in the file but are left out of PNGs.

## Build
    docker run --rm -v "$PWD":/w -w /w devkitpro/devkita64 make
    make test    # PC: simulated fingers; needs freetype, libpng and DejaVu fonts

0BSD licence.
