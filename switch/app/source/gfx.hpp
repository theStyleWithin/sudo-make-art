// Software 2D: every shape, stroke and letter is a set of polygons filled with
// one anti-aliased rasterizer, so the screen and the PNG export match.
#pragma once
#include <cstdint>
#include <string>
#include <vector>

struct Pt { float x, y; };
typedef std::vector<Pt> Poly;
typedef std::vector<Poly> Path;

struct Color { uint8_t r = 0, g = 0, b = 0, a = 255; };
Color parseColor(const std::string &s, Color fallback = {0, 0, 0, 0}); // "#rgb", "#rrggbb", "none"

struct Image {
    int w = 0, h = 0;
    std::vector<uint8_t> px; // RGBA
    int cx0 = 0, cy0 = 0, cx1 = 0, cy1 = 0; // clip rectangle
    void reset(int width, int height);
    void clip(int x, int y, int width, int height);
    void noClip() { cx0 = cy0 = 0; cx1 = w; cy1 = h; }
    void clear(Color c);
    void fill(const Path &path, Color c, float opacity = 1); // non-zero winding
    void rect(float x, float y, float width, float height, Color c, float radius = 0);
    bool savePNG(const std::string &file) const;
};

Poly roundRect(float x, float y, float w, float h, float r);
Poly ellipse(float cx, float cy, float rx, float ry);
// Round-capped, round-joined stroke. All pieces wind the same way, so overlaps do not double.
Path strokePath(const Path &lines, float width, bool closed);

struct Font {
    std::vector<uint8_t> data;
    void *face = nullptr;
    bool load(const std::vector<uint8_t> &bytes);
    bool loadFile(const std::string &file);
    float width(const std::string &utf8, float size) const;
    // Glyph outlines with the pen starting at (x, baseline).
    Path outline(const std::string &utf8, float size, float x, float baseline, bool bold, bool italic) const;
    ~Font();
};
void drawText(Image &img, const Font &f, const std::string &s, float x, float baseline, float size, Color c);
