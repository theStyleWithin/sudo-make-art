#include "picture.hpp"
#include <algorithm>
#include <cmath>
#include <csetjmp>
#include <cstdio>
#include <cstring>
#include <jpeglib.h>
#include <list>
#include <png.h>
#include <webp/decode.h>

static const float PI = 3.14159265f;
static const double MAX_PIXELS = 40e6;

struct JpegError { jpeg_error_mgr mgr; jmp_buf jump; };
static void jpegFail(j_common_ptr c) { longjmp(((JpegError *)c->err)->jump, 1); }
static void jpegQuiet(j_common_ptr) {}

static unsigned rd(const unsigned char *p, int n, bool le) {
    unsigned v = 0;
    for (int i = 0; i < n; i++) v |= (unsigned)p[i] << 8 * (le ? i : n - 1 - i);
    return v;
}
// EXIF orientation (1..8) from a JPEG's APP1 segment.
static int orientation(const std::string &b) {
    const unsigned char *d = (const unsigned char *)b.data();
    for (size_t i = 2; i + 4 < b.size() && d[i] == 0xFF;) {
        const size_t len = rd(d + i + 2, 2, false);
        if (d[i + 1] == 0xDA || len < 2 || i + 2 + len > b.size()) break;
        if (d[i + 1] == 0xE1 && len >= 16 && !memcmp(d + i + 4, "Exif\0\0", 6)) {
            const unsigned char *t = d + i + 10;
            const size_t n = len - 8;
            const bool le = t[0] == 'I';
            const size_t ifd = rd(t + 4, 4, le);
            if (ifd > n || n - ifd < 2) return 1;
            const unsigned count = rd(t + ifd, 2, le);
            for (unsigned k = 0; k < count && ifd + 2 + 12 * (k + 1) <= n; k++) {
                const unsigned char *e = t + ifd + 2 + 12 * k;
                if (rd(e, 2, le) == 0x112) { const unsigned o = rd(e + 8, 2, le); return o >= 1 && o <= 8 ? o : 1; }
            }
            return 1;
        }
        i += 2 + len;
    }
    return 1;
}

static void orient(Image &img, int o) {
    if (o <= 1) return;
    const int w = img.w, h = img.h;
    Image r;
    r.reset(o >= 5 ? h : w, o >= 5 ? w : h);
    for (int y = 0; y < r.h; y++)
        for (int x = 0; x < r.w; x++) {
            int sx = x, sy = y;
            if (o == 2) sx = w - 1 - x;
            else if (o == 3) { sx = w - 1 - x; sy = h - 1 - y; }
            else if (o == 4) sy = h - 1 - y;
            else if (o == 5) { sx = y; sy = x; }
            else if (o == 6) { sx = y; sy = h - 1 - x; }
            else if (o == 7) { sx = w - 1 - y; sy = h - 1 - x; }
            else if (o == 8) { sx = w - 1 - y; sy = x; }
            memcpy(&r.px[((size_t)y * r.w + x) * 4], &img.px[((size_t)sy * w + sx) * 4], 4);
        }
    img = std::move(r);
}

static bool decodeJpeg(const std::string &bytes, Image &out, int maxSide) {
    jpeg_decompress_struct c;
    JpegError err;
    c.err = jpeg_std_error(&err.mgr);
    err.mgr.error_exit = jpegFail;
    err.mgr.output_message = jpegQuiet;
    std::vector<unsigned char> row;
    if (setjmp(err.jump)) { jpeg_destroy_decompress(&c); return false; }
    jpeg_create_decompress(&c);
    jpeg_mem_src(&c, (const unsigned char *)bytes.data(), bytes.size());
    jpeg_read_header(&c, TRUE);
    if ((double)c.image_width * c.image_height > MAX_PIXELS) { jpeg_destroy_decompress(&c); return false; }
    c.out_color_space = JCS_RGB;
    const unsigned side = std::max(c.image_width, c.image_height);
    while (maxSide > 0 && c.scale_denom < 8 && side / (c.scale_denom * 2) >= (unsigned)maxSide) c.scale_denom *= 2;
    jpeg_start_decompress(&c);
    out.reset(c.output_width, c.output_height);
    row.resize((size_t)c.output_width * 3);
    while (c.output_scanline < c.output_height) {
        unsigned char *p = row.data(), *d = &out.px[(size_t)c.output_scanline * out.w * 4];
        jpeg_read_scanlines(&c, &p, 1);
        for (int x = 0; x < out.w; x++) { memcpy(d + x * 4, p + x * 3, 3); d[x * 4 + 3] = 255; }
    }
    jpeg_finish_decompress(&c);
    jpeg_destroy_decompress(&c);
    orient(out, orientation(bytes));
    return true;
}

// Area average, weighted by alpha so clear pixels do not tint the edges.
static Image shrink(const Image &s, int w, int h) {
    Image d;
    d.reset(w, h);
    for (int y = 0; y < h; y++) {
        const int y0 = (int)((long long)y * s.h / h), y1 = std::max(y0 + 1, (int)((long long)(y + 1) * s.h / h));
        for (int x = 0; x < w; x++) {
            const int x0 = (int)((long long)x * s.w / w), x1 = std::max(x0 + 1, (int)((long long)(x + 1) * s.w / w));
            uint64_t r = 0, g = 0, b = 0, a = 0;
            for (int j = y0; j < y1; j++)
                for (int i = x0; i < x1; i++) {
                    const uint8_t *p = &s.px[((size_t)j * s.w + i) * 4];
                    r += p[0] * p[3]; g += p[1] * p[3]; b += p[2] * p[3]; a += p[3];
                }
            uint8_t *q = &d.px[((size_t)y * w + x) * 4];
            if (a) { q[0] = r / a; q[1] = g / a; q[2] = b / a; }
            q[3] = a / ((uint64_t)(x1 - x0) * (y1 - y0));
        }
    }
    return d;
}

bool decodePicture(const std::string &bytes, Image &out, int maxSide) {
    bool ok = false;
    if (bytes.size() < 12) return false;
    if (!bytes.compare(0, 4, "\x89PNG")) {
        png_image img;
        memset(&img, 0, sizeof img);
        img.version = PNG_IMAGE_VERSION;
        if (png_image_begin_read_from_memory(&img, bytes.data(), bytes.size())) {
            img.format = PNG_FORMAT_RGBA;
            if ((double)img.width * img.height <= MAX_PIXELS) {
                out.reset(img.width, img.height);
                ok = png_image_finish_read(&img, nullptr, out.px.data(), 0, nullptr) != 0;
            }
            png_image_free(&img);
        }
    } else if ((unsigned char)bytes[0] == 0xFF && (unsigned char)bytes[1] == 0xD8) {
        ok = decodeJpeg(bytes, out, maxSide);
    } else if (!bytes.compare(0, 4, "RIFF") && !bytes.compare(8, 4, "WEBP")) {
        int w = 0, h = 0;
        const uint8_t *d = (const uint8_t *)bytes.data();
        if (WebPGetInfo(d, bytes.size(), &w, &h) && (double)w * h <= MAX_PIXELS) {
            out.reset(w, h);
            ok = WebPDecodeRGBAInto(d, bytes.size(), out.px.data(), out.px.size(), w * 4) != nullptr;
        }
    }
    if (ok && maxSide > 0 && std::max(out.w, out.h) > maxSide) {
        const double k = (double)maxSide / std::max(out.w, out.h);
        out = shrink(out, std::max(1, (int)std::lround(out.w * k)), std::max(1, (int)std::lround(out.h * k)));
    }
    return ok;
}

static const char B64[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
static void base64(const unsigned char *p, size_t n, std::string &out) {
    for (size_t i = 0; i < n; i += 3) {
        const unsigned v = p[i] << 16 | (i + 1 < n ? p[i + 1] << 8 : 0) | (i + 2 < n ? p[i + 2] : 0);
        out += B64[v >> 18]; out += B64[v >> 12 & 63];
        out += i + 1 < n ? B64[v >> 6 & 63] : '=';
        out += i + 2 < n ? B64[v & 63] : '=';
    }
}
static bool unDataUrl(const std::string &url, std::string &out) {
    const size_t comma = url.find(',');
    if (url.compare(0, 11, "data:image/") || comma == std::string::npos || url.rfind(";base64", comma) == std::string::npos) return false;
    unsigned v = 0, bits = 0;
    for (size_t i = comma + 1; i < url.size() && url[i] != '='; i++) {
        const char *q = url[i] ? strchr(B64, url[i]) : nullptr;
        if (!q) continue;
        v = v << 6 | (unsigned)(q - B64);
        if ((bits += 6) >= 8) out += (char)(v >> (bits -= 8));
    }
    return true;
}

bool importPicture(const std::string &bytes, std::string &url, int &w, int &h) {
    Image img;
    if (!decodePicture(bytes, img, 2048)) return false;
    w = img.w; h = img.h;
    bool opaque = true;
    for (size_t i = 3; i < img.px.size() && opaque; i += 4) opaque = img.px[i] == 255;
    if (!opaque) {
        png_image p;
        memset(&p, 0, sizeof p);
        p.version = PNG_IMAGE_VERSION;
        p.width = w; p.height = h; p.format = PNG_FORMAT_RGBA;
        png_alloc_size_t n = PNG_IMAGE_PNG_SIZE_MAX(p);
        std::vector<unsigned char> mem(n);
        if (!png_image_write_to_memory(&p, mem.data(), &n, 0, img.px.data(), 0, nullptr)) return false;
        url = "data:image/png;base64,";
        base64(mem.data(), n, url);
        return true;
    }
    jpeg_compress_struct c;
    JpegError err;
    c.err = jpeg_std_error(&err.mgr);
    err.mgr.error_exit = jpegFail;
    unsigned char *mem = nullptr;
    unsigned long size = 0;
    std::vector<unsigned char> row((size_t)w * 3);
    if (setjmp(err.jump)) { jpeg_destroy_compress(&c); free(mem); return false; }
    jpeg_create_compress(&c);
    jpeg_mem_dest(&c, &mem, &size);
    c.image_width = w; c.image_height = h; c.input_components = 3; c.in_color_space = JCS_RGB;
    jpeg_set_defaults(&c);
    jpeg_set_quality(&c, 92, TRUE);
    jpeg_start_compress(&c, TRUE);
    while (c.next_scanline < c.image_height) {
        for (int x = 0; x < w; x++) memcpy(&row[x * 3], &img.px[((size_t)c.next_scanline * w + x) * 4], 3);
        unsigned char *p = row.data();
        jpeg_write_scanlines(&c, &p, 1);
    }
    jpeg_finish_compress(&c);
    jpeg_destroy_compress(&c);
    url = "data:image/jpeg;base64,";
    base64(mem, size, url);
    free(mem);
    return true;
}

// ---------- filters ----------
static const char *KEYS[] = {"brightness", "contrast", "saturate", "hue", "blur", "gray", "sepia", "invert"};
static const double DEFAULTS[] = {1, 1, 1, 0, 0, 0, 0, 0};
struct Preset { const char *name; double v[8]; };
static const Preset PRESETS[] = { // src/filters.js
    {"None", {1, 1, 1, 0, 0, 0, 0, 0}},           {"Black & white", {1, 1.1, 1, 0, 0, 1, 0, 0}},
    {"Noir", {0.9, 1.5, 1, 0, 0, 1, 0, 0}},       {"Vintage", {1.05, 0.9, 0.85, 0, 0, 0, 0.6, 0}},
    {"Warm", {1.03, 1, 1.2, -8, 0, 0, 0.25, 0}},  {"Cool", {1, 1.05, 1.1, 12, 0, 0, 0, 0}},
    {"Vivid", {1, 1.15, 1.6, 0, 0, 0, 0, 0}},     {"Faded", {1.12, 0.8, 0.8, 0, 0, 0, 0, 0}},
    {"Dream", {1.1, 1, 1.2, 0, 1.5, 0, 0, 0}}};
const int FILTER_PRESETS = sizeof PRESETS / sizeof *PRESETS;
const char *filterPresetName(int i) { return PRESETS[i].name; }

double filterValue(const Json &e, const char *key) {
    int i = 0;
    while (i < 7 && strcmp(KEYS[i], key)) i++;
    const Json *fl = e.find("fl");
    return fl ? fl->num(key, DEFAULTS[i]) : DEFAULTS[i];
}
static void storeFilters(Json &e, const double v[8]) {
    Json fl = Json::object();
    for (int i = 0; i < 8; i++)
        if (std::fabs(v[i] - DEFAULTS[i]) > 1e-6) fl[KEYS[i]] = Json(v[i]);
    if (fl.o.empty()) e.erase("fl");
    else e["fl"] = fl;
}
void setFilter(Json &e, const char *key, double value) {
    double v[8];
    for (int i = 0; i < 8; i++) v[i] = strcmp(KEYS[i], key) ? filterValue(e, KEYS[i]) : value;
    storeFilters(e, v);
}
void applyFilterPreset(Json &e, int i) { storeFilters(e, PRESETS[i].v); }
int filterPresetOf(const Json &e) {
    for (int p = 0; p < FILTER_PRESETS; p++) {
        bool same = true;
        for (int i = 0; i < 8; i++) same = same && std::fabs(filterValue(e, KEYS[i]) - PRESETS[p].v[i]) < 1e-6;
        if (same) return p;
    }
    return -1;
}

static void matrix(float m[3][3], float &r, float &g, float &b) {
    const float x = m[0][0] * r + m[0][1] * g + m[0][2] * b, y = m[1][0] * r + m[1][1] * g + m[1][2] * b,
                z = m[2][0] * r + m[2][1] * g + m[2][2] * b;
    r = std::min(1.0f, std::max(0.0f, x)); g = std::min(1.0f, std::max(0.0f, y)); b = std::min(1.0f, std::max(0.0f, z));
}
static void saturation(float m[3][3], float s) { // feColorMatrix type="saturate"
    const float l[3] = {0.213f, 0.715f, 0.072f};
    for (int i = 0; i < 3; i++)
        for (int j = 0; j < 3; j++) m[i][j] = l[j] * (1 - s) + (i == j ? s : 0);
}

// One box-blur pass along a line of premultiplied pixels.
static void boxLine(std::vector<float> &px, size_t start, size_t step, int n, int r, std::vector<float> &tmp) {
    tmp.resize((size_t)n * 4);
    for (int i = 0; i < n; i++) memcpy(&tmp[i * 4], &px[(start + i * step) * 4], 4 * sizeof(float));
    float sum[4] = {0, 0, 0, 0};
    for (int i = -r; i <= r; i++)
        for (int k = 0; k < 4; k++) sum[k] += tmp[std::max(0, std::min(n - 1, i)) * 4 + k];
    for (int i = 0; i < n; i++)
        for (int k = 0; k < 4; k++) {
            px[(start + i * step) * 4 + k] = sum[k] / (2 * r + 1);
            sum[k] += tmp[std::min(n - 1, i + r + 1) * 4 + k] - tmp[std::max(0, i - r) * 4 + k];
        }
}

static void filter(Image &img, const Json &e, float sigma) {
    const float bright = filterValue(e, "brightness"), contrast = filterValue(e, "contrast"), hue = filterValue(e, "hue") * PI / 180;
    const float sat = filterValue(e, "saturate"), gray = filterValue(e, "gray"), sepia = filterValue(e, "sepia"), inv = filterValue(e, "invert");
    float satM[3][3], grayM[3][3], sepiaM[3][3], hueM[3][3];
    saturation(satM, sat);
    saturation(grayM, 1 - gray);
    const float S[3][3] = {{.393f, .769f, .189f}, {.349f, .686f, .168f}, {.272f, .534f, .131f}};
    for (int i = 0; i < 3; i++)
        for (int j = 0; j < 3; j++) sepiaM[i][j] = (i == j ? 1 : 0) * (1 - sepia) + S[i][j] * sepia;
    const float c = std::cos(hue), s = std::sin(hue);
    const float base[3][3] = {{.213f, .715f, .072f}, {.213f, .715f, .072f}, {.213f, .715f, .072f}};
    const float kc[3][3] = {{.787f, -.715f, -.072f}, {-.213f, .285f, -.072f}, {-.213f, -.715f, .928f}};
    const float ks[3][3] = {{-.213f, -.715f, .928f}, {.143f, .140f, -.283f}, {-.787f, .715f, .072f}};
    for (int i = 0; i < 3; i++)
        for (int j = 0; j < 3; j++) hueM[i][j] = base[i][j] + c * kc[i][j] + s * ks[i][j];
    if (e.find("fl"))
        for (size_t p = 0; p < img.px.size(); p += 4) {
            float v[3];
            for (int k = 0; k < 3; k++) {
                v[k] = std::min(1.0f, img.px[p + k] / 255.0f * bright);
                v[k] = std::min(1.0f, std::max(0.0f, v[k] * contrast + 0.5f - 0.5f * contrast));
            }
            if (sat != 1) matrix(satM, v[0], v[1], v[2]);
            if (gray > 0) matrix(grayM, v[0], v[1], v[2]);
            if (sepia > 0) matrix(sepiaM, v[0], v[1], v[2]);
            if (hue != 0) matrix(hueM, v[0], v[1], v[2]);
            for (int k = 0; k < 3; k++) {
                if (inv > 0) v[k] = inv + v[k] * (1 - 2 * inv);
                img.px[p + k] = (uint8_t)(std::min(1.0f, std::max(0.0f, v[k])) * 255 + 0.5f);
            }
        }
    const int r = (int)std::lround(std::min(sigma, 100.0f)); // three boxes of radius sigma come close to a Gaussian
    if (r < 1) return;
    std::vector<float> f(img.px.size()), tmp;
    for (size_t p = 0; p < f.size(); p += 4) {
        const float a = img.px[p + 3] / 255.0f;
        for (int k = 0; k < 3; k++) f[p + k] = img.px[p + k] * a;
        f[p + 3] = img.px[p + 3];
    }
    for (int pass = 0; pass < 3; pass++) {
        for (int y = 0; y < img.h; y++) boxLine(f, (size_t)y * img.w, 1, img.w, r, tmp);
        for (int x = 0; x < img.w; x++) boxLine(f, x, img.w, img.h, r, tmp);
    }
    for (size_t p = 0; p < f.size(); p += 4) {
        const float a = f[p + 3] / 255.0f;
        for (int k = 0; k < 3; k++) img.px[p + k] = a > 0 ? (uint8_t)std::min(255.0f, f[p + k] / a + 0.5f) : 0;
        img.px[p + 3] = (uint8_t)std::min(255.0f, f[p + 3] + 0.5f);
    }
}

// ---------- cache ----------
struct Entry {
    std::shared_ptr<const std::string> src; // held so its address stays unique
    std::string key;
    std::vector<Image> levels;
    size_t bytes = 0;
};

const std::vector<Image> *elementPicture(const Json &e) {
    static std::list<Entry> cache; // most recent first
    const Json *src = e.find("src");
    if (!src || !src->blob) return nullptr;
    const Crop crop = cropOf(e);
    double sigma = filterValue(e, "blur") * e.num("nw", 1) * crop.w / std::max(1.0, e.num("w", 1));
    sigma = std::max(0.0, std::min(100.0, std::round(sigma)));
    std::string key;
    if (const Json *fl = e.find("fl")) fl->dump(key);
    key += "/" + std::to_string((int)sigma);
    for (auto it = cache.begin(); it != cache.end(); ++it)
        if (it->src == src->blob && it->key == key) {
            cache.splice(cache.begin(), cache, it);
            return cache.front().levels.empty() ? nullptr : &cache.front().levels;
        }
    Entry n;
    n.src = src->blob;
    n.key = key;
    std::string bytes;
    Image img;
    if (unDataUrl(*n.src, bytes) && decodePicture(bytes, img, 4096)) {
        filter(img, e, (float)sigma);
        n.bytes = img.px.size();
        n.levels.push_back(std::move(img));
        while (std::max(n.levels.back().w, n.levels.back().h) > 64) {
            const Image &l = n.levels.back();
            Image half = shrink(l, std::max(1, l.w / 2), std::max(1, l.h / 2));
            n.bytes += half.px.size();
            n.levels.push_back(std::move(half));
        }
    }
    cache.push_front(std::move(n));
    size_t total = 0, count = 0;
    for (auto it = cache.begin(); it != cache.end();) {
        total += it->bytes;
        if (++count > 1 && (total > (160u << 20) || count > 32)) it = cache.erase(it);
        else ++it;
    }
    return cache.front().levels.empty() ? nullptr : &cache.front().levels;
}

Crop cropOf(const Json &e) {
    Crop c;
    if (const Json *j = e.find("crop")) {
        c.x = std::max(0.0, std::min(0.99, j->num("x", 0)));
        c.y = std::max(0.0, std::min(0.99, j->num("y", 0)));
        c.w = std::max(0.01, std::min(1.0 - c.x, j->num("w", 1)));
        c.h = std::max(0.01, std::min(1.0 - c.y, j->num("h", 1)));
    }
    return c;
}

void setCrop(Json &e, Crop n) {
    const Crop old = cropOf(e);
    const double nw = e.num("nw", 1), nh = e.num("nh", 1), w = e.num("w"), h = e.num("h"), a = e.num("rot") * PI / 180;
    const double kx = w / (nw * old.w), ky = h / (nh * old.h), c = std::cos(a), s = std::sin(a);
    const double ax = (n.x - old.x) * nw * kx - w / 2, ay = (n.y - old.y) * nh * ky - h / 2;
    const double wx = e.num("x") + w / 2 + ax * c - ay * s, wy = e.num("y") + h / 2 + ax * s + ay * c; // new top-left corner
    const double W = nw * n.w * kx, H = nh * n.h * ky, hx = W / 2 * c - H / 2 * s, hy = W / 2 * s + H / 2 * c;
    e["w"] = Json(W); e["h"] = Json(H);
    e["x"] = Json(wx + hx - W / 2); e["y"] = Json(wy + hy - H / 2);
    if (n.x < 1e-4 && n.y < 1e-4 && n.w > 0.9999 && n.h > 0.9999) { e.erase("crop"); return; }
    Json j = Json::object();
    j["x"] = Json(n.x); j["y"] = Json(n.y); j["w"] = Json(n.w); j["h"] = Json(n.h);
    e["crop"] = j;
}

void drawImageElement(Image &img, const std::vector<Image> &levels, const Json &e, float ox, float oy, float z) {
    const float x = e.num("x"), y = e.num("y"), w = e.num("w"), h = e.num("h"), a = e.num("rot") * PI / 180;
    const float op = std::max(0.0, std::min(1.0, e.num("opacity", 1)));
    if (w <= 0 || h <= 0 || z <= 0) return;
    const Crop crop = cropOf(e);
    size_t l = 0; // the half-size copy closest above one source pixel per screen pixel
    while (l + 1 < levels.size() && levels[l + 1].w * crop.w >= w * z) l++;
    const Image &src = levels[l];
    const float c = std::cos(a), s = std::sin(a), cx = x + w / 2, cy = y + h / 2;
    const float hw = (std::fabs(w * c) + std::fabs(h * s)) / 2 * z, hh = (std::fabs(w * s) + std::fabs(h * c)) / 2 * z;
    const float mx = ox + cx * z, my = oy + cy * z;
    const int x0 = std::max((float)img.cx0, std::floor(mx - hw)), x1 = std::min((float)img.cx1, std::ceil(mx + hw));
    const int y0 = std::max((float)img.cy0, std::floor(my - hh)), y1 = std::min((float)img.cy1, std::ceil(my + hh));
    for (int py = y0; py < y1; py++)
        for (int px = x0; px < x1; px++) {
            const float dx = (px + 0.5f - mx) / z, dy = (py + 0.5f - my) / z;
            const float ex = dx * c + dy * s + w / 2, ey = -dx * s + dy * c + h / 2; // element space
            const float cover = std::max(0.0f, std::min(1.0f, std::min(ex, w - ex) * z + 0.5f)) *
                                std::max(0.0f, std::min(1.0f, std::min(ey, h - ey) * z + 0.5f));
            if (cover <= 0) continue;
            const float u = (crop.x + std::max(0.0f, std::min(1.0f, ex / w)) * crop.w) * src.w - 0.5f;
            const float v = (crop.y + std::max(0.0f, std::min(1.0f, ey / h)) * crop.h) * src.h - 0.5f;
            const int iu = std::floor(u), iv = std::floor(v);
            const float fu = u - iu, fv = v - iv;
            float rgb[3] = {0, 0, 0}, alpha = 0;
            for (int k = 0; k < 4; k++) {
                const int sx = std::max(0, std::min(src.w - 1, iu + (k & 1))), sy = std::max(0, std::min(src.h - 1, iv + (k >> 1)));
                const uint8_t *p = &src.px[((size_t)sy * src.w + sx) * 4];
                const float weight = (k & 1 ? fu : 1 - fu) * (k >> 1 ? fv : 1 - fv) * p[3];
                for (int i = 0; i < 3; i++) rgb[i] += p[i] * weight;
                alpha += weight;
            }
            const float sa = alpha / 255 * cover * op;
            if (sa <= 0.002f) continue;
            uint8_t *d = &img.px[((size_t)py * img.w + px) * 4];
            const float da = d[3] / 255.0f, oa = sa + da * (1 - sa);
            for (int i = 0; i < 3; i++) d[i] = (uint8_t)((rgb[i] / alpha * sa + d[i] * da * (1 - sa)) / oa + 0.5f);
            d[3] = (uint8_t)(oa * 255 + 0.5f);
        }
}
