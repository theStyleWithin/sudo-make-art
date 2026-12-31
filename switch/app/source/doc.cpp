#include "doc.hpp"
#include "picture.hpp"
#include <algorithm>
#include <cmath>

static const float PI = 3.14159265f;

void Doc::create(int width, int height, const std::string &bg) {
    Json page = Json::object();
    page["bg"] = Json(bg);
    page["els"] = Json::array();
    j = Json::object();
    j["w"] = Json(width);
    j["h"] = Json(height);
    j["pages"] = Json::array();
    j["pages"].a.push_back(page);
    j["cur"] = Json(0);
}

bool Doc::load(const std::string &text) {
    Json t;
    if (!Json::parse(text, t) || t.type != Json::OBJ) return false;
    const double w = t.num("w"), h = t.num("h");
    if (w < 1 || h < 1 || w > MAX_SIDE || h > MAX_SIDE) return false;
    if (!t.find("pages")) { // old single-page format
        const Json *els = t.find("els");
        if (!els || els->type != Json::ARR) return false;
        Json page = Json::object();
        page["bg"] = Json(t.str("bg", "#ffffff"));
        page["els"] = *els;
        t.o.erase(std::remove_if(t.o.begin(), t.o.end(), [](const auto &p) { return p.first == "els" || p.first == "bg"; }), t.o.end());
        t["pages"] = Json::array();
        t["pages"].a.push_back(page);
    }
    Json &pages = t["pages"];
    if (pages.type != Json::ARR || pages.a.empty()) return false;
    for (Json &p : pages.a) {
        if (p.type != Json::OBJ) return false;
        Json &els = p["els"];
        if (els.type != Json::ARR) return false;
        for (Json &e : els.a) if (e.type != Json::OBJ) return false;
    }
    const double cur = t.num("cur");
    t["cur"] = Json((int)std::max(0.0, std::min(cur, (double)pages.a.size() - 1)));
    j = std::move(t);
    return true;
}

int Doc::pageCount() const { const Json *p = j.find("pages"); return p ? (int)p->a.size() : 0; }
Json &Doc::page() { return j["pages"].a[cur()]; }
std::vector<Json> &Doc::els() { return page()["els"].a; }
void Doc::goPage(int i) { j["cur"] = Json(std::max(0, std::min(i, pageCount() - 1))); }
void Doc::addPage() {
    Json p = Json::object();
    p["bg"] = Json(page().str("bg", "#ffffff"));
    p["els"] = Json::array();
    j["pages"].a.insert(j["pages"].a.begin() + cur() + 1, p);
    goPage(cur() + 1);
}

Json Doc::newElement(const std::string &type) {
    static int uid = 0;
    int n = ++uid;
    for (const Json &p : j["pages"].a) // stay unique against what was loaded
        if (const Json *els = p.find("els")) n += (int)els->a.size();
    Json e = Json::object();
    char id[32];
    snprintf(id, sizeof id, "sw%d_%d", n, uid);
    e["id"] = Json(id);
    e["type"] = Json(type);
    e["x"] = Json(100); e["y"] = Json(100); e["w"] = Json(300); e["h"] = Json(200); e["rot"] = Json(0);
    e["fill"] = Json("#8b5cf6"); e["stroke"] = Json("#000000"); e["sw"] = Json(0);
    e["opacity"] = Json(1); e["radius"] = Json(0);
    if (type == "text") {
        e["text"] = Json("Your text"); e["fontSize"] = Json(64); e["font"] = Json("Arial");
        e["bold"] = Json(false); e["italic"] = Json(false); e["align"] = Json("start");
        e["fill"] = Json("#111111"); e["h"] = Json(80); e["w"] = Json(400); e["curve"] = Json(0);
    }
    if (type == "line") { e["stroke"] = Json("#111111"); e["sw"] = Json(6); e["fill"] = Json("none"); e["h"] = Json(0); }
    return e;
}

bool supported(const Json &e) {
    const std::string t = e.str("type");
    if (t == "image") { // PNG, JPEG and WebP held inside the design
        const Json *src = e.find("src");
        if (!src || !src->blob) return false;
        const std::string &u = *src->blob;
        return !u.compare(0, 15, "data:image/png;") || !u.compare(0, 16, "data:image/jpeg;") || !u.compare(0, 16, "data:image/webp;");
    }
    return t == "rect" || t == "ellipse" || t == "star" || t == "line" || t == "text" || t == "path";
}

static Pt rotate(Pt p, Pt c, float deg) {
    const float a = deg * PI / 180, s = std::sin(a), k = std::cos(a), x = p.x - c.x, y = p.y - c.y;
    return {c.x + x * k - y * s, c.y + x * s + y * k};
}

void corners(const Json &e, Pt out[4]) {
    const float x = e.num("x"), y = e.num("y"), w = e.num("w"), h = e.num("h"), rot = e.num("rot");
    const Pt c{x + w / 2, y + h / 2};
    const Pt p[4] = {{x, y}, {x + w, y}, {x + w, y + h}, {x, y + h}};
    for (int i = 0; i < 4; i++) out[i] = rotate(p[i], c, rot);
}

bool hit(const Json &e, Pt p, float slack) {
    const float x = e.num("x"), y = e.num("y"), w = e.num("w"), h = e.num("h");
    p = rotate(p, {x + w / 2, y + h / 2}, -e.num("rot"));
    return p.x >= x - slack && p.x <= x + w + slack && p.y >= y - slack && p.y <= y + h + slack;
}

static std::vector<std::string> split(const std::string &s) {
    std::vector<std::string> r(1);
    for (char c : s) if (c == '\n') r.emplace_back(); else r.back() += c;
    return r;
}

void layoutText(Json &e) {
    e["h"] = Json(e.num("fontSize", 64) * 1.2 * split(e.str("text")).size());
}

void renderPage(Image &img, Doc &d, const Font &font, float ox, float oy, float z, bool placeholders) {
    for (const Json &e : d.els()) {
        const std::string type = e.str("type");
        const float x = e.num("x"), y = e.num("y"), w = e.num("w"), h = e.num("h"), rot = e.num("rot");
        const float op = e.num("opacity", 1), sw = e.num("sw");
        const Pt c{w / 2, h / 2};
        // element space -> screen
        auto map = [&](Path &p) {
            for (Poly &q : p)
                for (Pt &v : q) {
                    Pt r = rotate(v, c, rot);
                    v = {ox + (x + r.x) * z, oy + (y + r.y) * z};
                }
        };
        auto paint = [&](Path p, const std::string &col, float opacity) {
            map(p);
            img.fill(p, parseColor(col), opacity);
        };
        const std::string fill = e.str("fill", "none"), stroke = e.str("stroke", "none");
        Path shape;
        if (type == "rect") shape = {roundRect(0, 0, w, h, e.num("radius"))};
        else if (type == "ellipse") shape = {ellipse(w / 2, h / 2, w / 2, h / 2)};
        else if (type == "star") {
            Poly p;
            for (int i = 0; i < 10; i++) {
                const float r = i % 2 ? 0.4f : 1, a = -PI / 2 + i * PI / 5;
                p.push_back({w / 2 + std::cos(a) * r * w / 2, h / 2 + std::sin(a) * r * h / 2});
            }
            shape = {p};
        }
        if (!shape.empty()) {
            paint(shape, fill, op);
            if (sw > 0) paint(strokePath(shape, sw, true), stroke, op);
        } else if (type == "line") {
            paint(strokePath({{{0, 0}, {w, 0}}}, std::max(sw, 1.0f), false), stroke, op);
        } else if (type == "path") { // pen strokes: points are fractions of the box
            Poly p;
            if (const Json *pts = e.find("pts"))
                for (const Json &q : pts->a)
                    if (q.a.size() >= 2) p.push_back({(float)q.a[0].n * w, (float)q.a[1].n * h});
            const bool marker = e.str("brush") == "highlighter";
            paint(strokePath({p}, std::max(sw, 1.0f), false), stroke, marker ? op * 0.45f : op);
        } else if (type == "text") {
            const float fs = e.num("fontSize", 64);
            const std::string align = e.str("align", "start");
            Path glyphs;
            int line = 0;
            for (const std::string &s : split(e.str("text"))) {
                float tx = 0;
                if (align == "middle") tx = (w - font.width(s, fs)) / 2;
                else if (align == "end") tx = w - font.width(s, fs);
                Path g = font.outline(s, fs, tx, fs * (0.85f + line++ * 1.2f), e.flag("bold"), e.flag("italic"));
                glyphs.insert(glyphs.end(), g.begin(), g.end());
            }
            if (sw > 0) paint(strokePath(glyphs, sw, true), stroke, op); // outline behind letters
            paint(glyphs, fill, op);
        } else if (type == "image" && supported(e) && elementPicture(e)) {
            drawImageElement(img, *elementPicture(e), e, ox, oy, z);
        } else if (placeholders) {
            Path box = {roundRect(0, 0, w, h, 0)};
            paint(box, "#888888", 0.25f);
            Path edge = strokePath(box, 2 / std::max(z, 0.01f), true);
            paint(edge, "#888888", 1);
        }
    }
}
