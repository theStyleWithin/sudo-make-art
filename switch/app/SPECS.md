# Specs
- Target: Switch homebrew (NRO), libnx + SDL2 (display only) + FreeType + libpng + libjpeg + libwebp. 1280x720.
- Software renderer: all shapes, strokes and glyphs are polygons in one anti-aliased rasterizer, so screen and PNG match.
- Font: the console's shared font. Font names in designs are kept but not used.
- Format: `*.smart.json` as the desktop app writes it (`w`, `h`, `pages[{bg, els}]`, `cur`). Unknown fields are preserved.
- Drawn types: rect, ellipse, star, line, path (pen, highlighter), text, image (PNG, JPEG, WebP data URLs, with `crop` and `fl`). Others: placeholder, preserved.
- Images: imported at most 2048 px, re-encoded (EXIF orientation applied, metadata dropped); 48 MB per design; decoded copies cached up to 160 MB.
  Corner drags keep their shape. `picture.cpp` holds decoding, filters and crop.
- Canvas limit 4096 px a side. 60 undo steps.
- Saving: temp file then rename, previous version kept as `.bak`; autosave 2 s after a change and on exit.
- Code: `source/app.cpp` (editor, platform-independent), `doc.cpp` (format, drawing), `gfx.cpp` (raster),
  `main_switch.cpp` (console input and display), `tests/harness.cpp` (simulated input).
