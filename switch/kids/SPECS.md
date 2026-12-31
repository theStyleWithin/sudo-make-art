# Specs
- Target: Switch homebrew (NRO), libnx + SDL2 (display only) + FreeType + libpng. 1280x720.
- Software renderer: all shapes, strokes and glyphs are polygons in one anti-aliased rasterizer, so screen and PNG match.
- Font: the console's shared font. Font names in designs are kept but not used.
- Format: `*.smart.json` as the desktop app writes it (`w`, `h`, `pages[{bg, els}]`, `cur`). Unknown fields are preserved.
- Drawn types: rect, ellipse, star, line, path (pen, highlighter), text. Others: placeholder, preserved.
- Canvas limit 4096 px a side. 60 undo steps.
- Saving: temp file then rename, previous version kept as `.bak`; autosave 2 s after a change and on exit.
- Code: `source/app.cpp` (editor, platform-independent), `doc.cpp` (format, drawing), `gfx.cpp` (raster),
  `main_switch.cpp` (console input and display), `tests/harness.cpp` (simulated input).
