#include "gfx.hpp"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <png.h>
#include <ft2build.h>
#include FT_FREETYPE_H
#include FT_OUTLINE_H

static const float PI = 3.14159265f;

Color parseColor(const std::string &s, Color fallback) {
    if (s == "none" || s == "transparent") return {0, 0, 0, 0};
    if (s.size() != 4 && s.size() != 7) return fallback;
    if (s[0] != '#') return fallback;
    unsigned v = 0;
    for (size_t i = 1; i < s.size(); i++) {
        char c = s[i];
        int d = c >= '0' && c <= '9' ? c - '0' : (c | 32) >= 'a' && (c | 32) <= 'f' ? (c | 32) - 'a' + 10 : -1;
        if (d < 0) return fallback;
        v = v * 16 + d;
    }
    if (s.size() == 4) return {(uint8_t)((v >> 8) * 17), (uint8_t)(((v >> 4) & 15) * 17), (uint8_t)((v & 15) * 17), 255};
    return {(uint8_t)(v >> 16), (uint8_t)(v >> 8), (uint8_t)v, 255};
}

void Image::reset(int width, int height) {
    w = width; h = height;
    px.assign((size_t)w * h * 4, 0);
    noClip();
}
void Image::clip(int x, int y, int width, int height) {
    cx0 = std::max(0, x); cy0 = std::max(0, y);
    cx1 = std::min(w, x + width); cy1 = std::min(h, y + height);
}

static inline void blend(uint8_t *d, Color c, float a) {
    if (a <= 0) return;
    if (a >= 0.999f) { d[0] = c.r; d[1] = c.g; d[2] = c.b; d[3] = 255; return; }
    float da = d[3] / 255.0f, oa = a + da * (1 - a);
    float s = a / oa, t = 1 - s;
    d[0] = (uint8_t)(c.r * s + d[0] * t + 0.5f);
    d[1] = (uint8_t)(c.g * s + d[1] * t + 0.5f);
    d[2] = (uint8_t)(c.b * s + d[2] * t + 0.5f);
    d[3] = (uint8_t)(oa * 255 + 0.5f);
}

void Image::clear(Color c) {
    for (int y = cy0; y < cy1; y++)
        for (int x = cx0; x < cx1; x++) {
            uint8_t *d = &px[((size_t)y * w + x) * 4];
            d[0] = c.r; d[1] = c.g; d[2] = c.b; d[3] = c.a;
        }
}

// Scanline fill: 4 sub-rows per pixel row, exact horizontal coverage.
void Image::fill(const Path &path, Color c, float opacity) {
    const float alpha = c.a / 255.0f * std::min(1.0f, std::max(0.0f, opacity));
    if (alpha <= 0 || cx1 <= cx0 || cy1 <= cy0) return;
    struct Edge { float y0, y1, x, dx; int dir; };
    std::vector<Edge> edges;
    float miny = 1e30f, maxy = -1e30f;
    for (const Poly &p : path)
        for (size_t i = 0; p.size() > 2 && i < p.size(); i++) {
            Pt a = p[i], b = p[(i + 1) % p.size()];
            if (!std::isfinite(a.x + a.y + b.x + b.y) || a.y == b.y) continue;
            int dir = 1;
            if (a.y > b.y) { std::swap(a, b); dir = -1; }
            edges.push_back({a.y, b.y, a.x, (b.x - a.x) / (b.y - a.y), dir});
            miny = std::min(miny, a.y); maxy = std::max(maxy, b.y);
        }
    if (edges.empty() || maxy <= cy0 || miny >= cy1) return;
    std::sort(edges.begin(), edges.end(), [](const Edge &a, const Edge &b) { return a.y0 < b.y0; });
    const int top = (int)std::floor(std::max((float)cy0, miny));
    const int bot = (int)std::ceil(std::min((float)cy1, maxy));
    std::vector<float> cov(cx1 - cx0 + 1);
    std::vector<const Edge *> live;
    std::vector<std::pair<float, int>> xs;
    size_t next = 0;
    for (int y = top; y < bot; y++) {
        std::fill(cov.begin(), cov.end(), 0.0f);
        int lo = cx1, hi = cx0;
        for (int sub = 0; sub < 4; sub++) {
            const float sy = y + (sub + 0.5f) / 4;
            while (next < edges.size() && edges[next].y0 <= sy) live.push_back(&edges[next++]);
            xs.clear();
            size_t keep = 0;
            for (const Edge *e : live)
                if (e->y1 > sy) { live[keep++] = e; xs.push_back({e->x + (sy - e->y0) * e->dx, e->dir}); }
            live.resize(keep);
            std::sort(xs.begin(), xs.end());
            int wind = 0;
            for (size_t i = 0; i + 1 < xs.size(); i++) {
                wind += xs[i].second;
                if (!wind) continue;
                const float a = std::max((float)cx0, xs[i].first), b = std::min((float)cx1, xs[i + 1].first);
                if (b <= a) continue;
                const int ia = (int)a, ib = (int)b;
                if (ia == ib) cov[ia - cx0] += (b - a) * 0.25f;
                else {
                    cov[ia - cx0] += (ia + 1 - a) * 0.25f;
                    for (int x = ia + 1; x < ib; x++) cov[x - cx0] += 0.25f;
                    cov[ib - cx0] += (b - ib) * 0.25f;
                }
                lo = std::min(lo, ia); hi = std::max(hi, ib + 1);
            }
        }
        for (int x = lo; x < std::min(hi, cx1); x++)
            if (cov[x - cx0] > 0.002f) blend(&px[((size_t)y * w + x) * 4], c, alpha * std::min(1.0f, cov[x - cx0]));
    }
}

void Image::rect(float x, float y, float width, float height, Color c, float radius) {
    fill({roundRect(x, y, width, height, radius)}, c);
}

bool Image::savePNG(const std::string &file) const {
    png_image img;
    memset(&img, 0, sizeof img);
    img.version = PNG_IMAGE_VERSION;
    img.width = w; img.height = h;
    img.format = PNG_FORMAT_RGBA;
    return png_image_write_to_file(&img, file.c_str(), 0, px.data(), 0, nullptr) != 0;
}

Poly roundRect(float x, float y, float w, float h, float r) {
    r = std::max(0.0f, std::min(r, std::min(w, h) / 2));
    if (r <= 0) return {{x, y}, {x + w, y}, {x + w, y + h}, {x, y + h}};
    Poly p;
    const float cx[4] = {x + w - r, x + w - r, x + r, x + r}, cy[4] = {y + r, y + h - r, y + h - r, y + r};
    const int n = std::max(3, std::min(24, (int)(r / 2)));
    for (int q = 0; q < 4; q++)
        for (int i = 0; i <= n; i++) {
            float a = -PI / 2 + (q + (float)i / n) * PI / 2;
            p.push_back({cx[q] + std::cos(a) * r, cy[q] + std::sin(a) * r});
        }
    return p;
}

Poly ellipse(float cx, float cy, float rx, float ry) {
    const int n = std::max(12, std::min(180, (int)(std::max(std::fabs(rx), std::fabs(ry)))));
    Poly p;
    for (int i = 0; i < n; i++) {
        float a = 2 * PI * i / n;
        p.push_back({cx + std::cos(a) * rx, cy + std::sin(a) * ry});
    }
    return p;
}

Path strokePath(const Path &lines, float width, bool closed) {
    Path out;
    const float r = width / 2;
    if (r <= 0) return out;
    for (const Poly &p : lines) {
        const size_t n = p.size();
        for (size_t i = 0; i < n; i++) {
            out.push_back(ellipse(p[i].x, p[i].y, r, r));
            if (i + 1 >= n && !closed) break;
            const Pt a = p[i], b = p[(i + 1) % n];
            const float dx = b.x - a.x, dy = b.y - a.y, len = std::hypot(dx, dy);
            if (len < 1e-4f) continue;
            const float nx = -dy / len * r, ny = dx / len * r;
            // same winding direction as ellipse()
            out.push_back({{a.x - nx, a.y - ny}, {b.x - nx, b.y - ny}, {b.x + nx, b.y + ny}, {a.x + nx, a.y + ny}});
        }
    }
    return out;
}

static FT_Library ftLib() {
    static FT_Library lib = nullptr;
    if (!lib && FT_Init_FreeType(&lib)) lib = nullptr;
    return lib;
}

bool Font::load(const std::vector<uint8_t> &bytes) {
    FT_Face f = nullptr;
    data = bytes;
    if (!ftLib() || data.empty() || FT_New_Memory_Face(ftLib(), data.data(), (FT_Long)data.size(), 0, &f)) return false;
    if (!FT_IS_SCALABLE(f)) { FT_Done_Face(f); return false; }
    face = f;
    return true;
}
bool Font::loadFile(const std::string &file) {
    FILE *f = fopen(file.c_str(), "rb");
    if (!f) return false;
    std::vector<uint8_t> b;
    uint8_t t[65536];
    size_t n;
    while ((n = fread(t, 1, sizeof t, f)) > 0 && b.size() < (32u << 20)) b.insert(b.end(), t, t + n);
    fclose(f);
    return load(b);
}
Font::~Font() { if (face) FT_Done_Face((FT_Face)face); }

static unsigned nextCp(const std::string &s, size_t &i) {
    unsigned char c = s[i++];
    int extra = c >= 0xF0 ? 3 : c >= 0xE0 ? 2 : c >= 0xC0 ? 1 : 0;
    unsigned v = extra ? c & (0x3F >> extra) : c;
    while (extra-- && i < s.size()) v = v << 6 | (s[i++] & 0x3F);
    return v;
}

// Outlines are loaded at a fixed size without hinting and then scaled.
static const float BASE = 128.0f;
static bool loadGlyph(FT_Face f, unsigned cp) {
    FT_Set_Pixel_Sizes(f, 0, (FT_UInt)BASE);
    return !FT_Load_Char(f, cp, FT_LOAD_NO_BITMAP | FT_LOAD_NO_HINTING);
}

float Font::width(const std::string &s, float size) const {
    FT_Face f = (FT_Face)face;
    float x = 0;
    for (size_t i = 0; f && i < s.size();)
        if (loadGlyph(f, nextCp(s, i))) x += f->glyph->advance.x / 64.0f;
    return x * size / BASE;
}

struct Sink { Path *out; float x, y, k, shear; Pt last; };
static Pt place(Sink *s, const FT_Vector *v) {
    float px = v->x / 64.0f, py = v->y / 64.0f;
    return {s->x + (px + py * s->shear) * s->k, s->y - py * s->k};
}
static int moveTo(const FT_Vector *to, void *u) {
    Sink *s = (Sink *)u;
    s->last = place(s, to);
    s->out->push_back({s->last});
    return 0;
}
static int lineTo(const FT_Vector *to, void *u) {
    Sink *s = (Sink *)u;
    s->last = place(s, to);
    s->out->back().push_back(s->last);
    return 0;
}
static int conicTo(const FT_Vector *c, const FT_Vector *to, void *u) {
    Sink *s = (Sink *)u;
    Pt a = s->last, b = place(s, c), d = place(s, to);
    for (int i = 1; i <= 8; i++) {
        float t = i / 8.0f, m = 1 - t;
        s->out->back().push_back({m * m * a.x + 2 * m * t * b.x + t * t * d.x, m * m * a.y + 2 * m * t * b.y + t * t * d.y});
    }
    s->last = d;
    return 0;
}
static int cubicTo(const FT_Vector *c1, const FT_Vector *c2, const FT_Vector *to, void *u) {
    Sink *s = (Sink *)u;
    Pt a = s->last, b = place(s, c1), c = place(s, c2), d = place(s, to);
    for (int i = 1; i <= 12; i++) {
        float t = i / 12.0f, m = 1 - t;
        s->out->back().push_back({m * m * m * a.x + 3 * m * m * t * b.x + 3 * m * t * t * c.x + t * t * t * d.x,
                                  m * m * m * a.y + 3 * m * m * t * b.y + 3 * m * t * t * c.y + t * t * t * d.y});
    }
    s->last = d;
    return 0;
}

Path Font::outline(const std::string &s, float size, float x, float baseline, bool bold, bool italic) const {
    Path out;
    FT_Face f = (FT_Face)face;
    Sink sink{&out, x, baseline, size / BASE, italic ? 0.21f : 0.0f, {0, 0}};
    FT_Outline_Funcs fn = {moveTo, lineTo, conicTo, cubicTo, 0, 0};
    for (size_t i = 0; f && i < s.size();) {
        if (!loadGlyph(f, nextCp(s, i)) || f->glyph->format != FT_GLYPH_FORMAT_OUTLINE) continue;
        const float adv = f->glyph->advance.x / 64.0f;
        if (bold) FT_Outline_Embolden(&f->glyph->outline, (FT_Pos)(BASE / 24 * 64));
        FT_Outline_Decompose(&f->glyph->outline, &fn, &sink);
        sink.x += adv * sink.k;
    }
    return out;
}

void drawText(Image &img, const Font &f, const std::string &s, float x, float baseline, float size, Color c) {
    img.fill(f.outline(s, size, x, baseline, false, false), c);
}
