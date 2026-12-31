#include "app.hpp"
#include "logo.hpp"
#include <algorithm>
#include <cmath>
#include <cstring>
#include <dirent.h>
#include <sys/stat.h>

static const float PI = 3.14159265f;
static const float CX = 72, CY = 56, CW = 948, CH = 608; // canvas area
// The desktop app's default theme (src/style.css).
static const Color BG{30, 31, 38, 255}, PANEL{39, 41, 50, 255}, EDGE{58, 61, 74, 255}, BTN{50, 52, 63, 255},
                   WELL{20, 21, 26, 255}, FG{232, 233, 238, 255}, DIM{150, 152, 162, 255}, ACC{139, 92, 246, 255}, WHITE{255, 255, 255, 255};
static const char *EXT = ".smart.json";
static const char *PALETTE[16] = {"#111111", "#ffffff", "#9ca3af", "#92400e", "#ef4444", "#f97316", "#facc15", "#84cc16",
                                  "#16a34a", "#14b8a6", "#38bdf8", "#2563eb", "#8b5cf6", "#ec4899", "#fbcfa8", "none"};

static bool readFile(const std::string &path, std::string &out) {
    FILE *f = fopen(path.c_str(), "rb");
    if (!f) return false;
    out.clear();
    char t[65536];
    size_t n;
    while ((n = fread(t, 1, sizeof t, f)) > 0 && out.size() < (64u << 20)) out.append(t, n);
    fclose(f);
    return true;
}
static bool exists(const std::string &p) { struct stat st; return stat(p.c_str(), &st) == 0; }

// Write beside the target first, so a power-off never leaves half a design.
bool App::writeFile(const std::string &path, const std::string &data) {
    const std::string tmp = path + ".tmp", bak = path + ".bak";
    FILE *f = fopen(tmp.c_str(), "wb");
    if (!f) return false;
    bool ok = fwrite(data.data(), 1, data.size(), f) == data.size();
    ok = fclose(f) == 0 && ok;
    if (!ok) { remove(tmp.c_str()); return false; }
    remove(bak.c_str());
    rename(path.c_str(), bak.c_str()); // the SD card cannot rename onto a file
    return rename(tmp.c_str(), path.c_str()) == 0;
}

App::App(const std::string &d, const Font &f, Keyboard kb) : dir(d), font(f), keyboard(kb) {
    mkdir(dir.c_str(), 0777);
    mkdir((dir + "/projects").c_str(), 0777);
    mkdir((dir + "/exports").c_str(), 0777);
    std::string last, text;
    if (readFile(dir + "/current.txt", last) && !last.empty() && last.find('/') == std::string::npos &&
        readFile(dir + "/projects/" + last + EXT, text) && doc.load(text))
        name = last;
    else {
        doc.create(1080, 1080, "#ffffff");
        name = freeName();
    }
    fit();
}

std::string App::freeName() {
    for (int i = 1;; i++) {
        std::string n = "design-" + std::to_string(i);
        if (!exists(dir + "/projects/" + n + EXT)) return n;
    }
}
void App::save(bool tell) {
    const bool ok = writeFile(dir + "/projects/" + name + EXT, doc.save()) && writeFile(dir + "/current.txt", name);
    if (ok) unsaved = false;
    if (!ok) say("Could not save - is the SD card full?");
    else if (tell) say("Saved " + name);
}
void App::autosave() { if (unsaved) save(false); }
void App::shutdown() { release(); autosave(); }

void App::newDesign(int w, int h) {
    autosave();
    doc.create(w, h, "#ffffff");
    name = freeName();
    undoS.clear(); redoS.clear(); sel = -1; unsaved = true; dialog = NO_DIALOG;
    fit();
}
void App::openList() {
    autosave();
    files.clear();
    if (DIR *d = opendir((dir + "/projects").c_str())) {
        while (dirent *e = readdir(d)) {
            std::string n = e->d_name;
            const size_t k = std::string(EXT).size();
            if (n.size() > k && n.compare(n.size() - k, k, EXT) == 0) files.push_back(n.substr(0, n.size() - k));
        }
        closedir(d);
    }
    std::sort(files.begin(), files.end());
    openPage = 0;
    dialog = OPEN_DIALOG;
}
void App::openFile(const std::string &n) {
    std::string text;
    Doc d;
    dialog = NO_DIALOG;
    if (!readFile(dir + "/projects/" + n + EXT, text) || !d.load(text)) {
        say("Cannot open " + n + " (damaged, or larger than 4096 px)");
        return;
    }
    doc = d;
    name = n;
    undoS.clear(); redoS.clear(); sel = -1;
    writeFile(dir + "/current.txt", name);
    int skipped = 0;
    for (const Json &e : doc.els()) skipped += !supported(e);
    if (skipped) say(std::to_string(skipped) + " item(s) show as grey boxes: kept, not drawn");
    fit();
}
void App::exportPNG() {
    Image out;
    out.reset(doc.w(), doc.h());
    const std::string bg = doc.page().str("bg", "#ffffff");
    out.clear(parseColor(bg, {255, 255, 255, 255}));
    renderPage(out, doc, font, 0, 0, 1, false);
    std::string file = name;
    if (doc.pageCount() > 1) file += "-page" + std::to_string(doc.cur() + 1);
    if (!out.savePNG(dir + "/exports/" + file + ".png")) { say("Export failed - is the SD card full?"); return; }
    int skipped = 0;
    for (const Json &e : doc.els()) skipped += !supported(e);
    say("Exported " + file + ".png" + (skipped ? " (" + std::to_string(skipped) + " unsupported item(s) left out)" : ""));
}

Json *App::selected() { return sel >= 0 && sel < (int)doc.els().size() ? &doc.els()[sel] : nullptr; }

void App::fit() {
    zoom = std::min((CW - 48) / doc.w(), (CH - 48) / doc.h());
    ox = CX + (CW - doc.w() * zoom) / 2;
    oy = CY + (CH - doc.h() * zoom) / 2;
    changed();
}
void App::zoomAt(Pt s, float factor) {
    const Pt p = toPage(s);
    zoom = std::max(0.05f, std::min(8.0f, zoom * factor));
    ox = s.x - p.x * zoom;
    oy = s.y - p.y * zoom;
    changed();
}

void App::push(const Json &s) {
    undoS.push_back(s);
    if (undoS.size() > 60) undoS.erase(undoS.begin());
    redoS.clear();
}
void App::commitFrom(const Json &s) {
    if (doc.j == s) return;
    push(s);
    unsaved = true;
    idle = 0;
}
void App::edit(const std::function<void()> &f) {
    const Json s = doc.j;
    f();
    commitFrom(s);
    changed();
}
void App::undo() {
    if (undoS.empty()) return;
    redoS.push_back(doc.j);
    doc.j = undoS.back(); undoS.pop_back();
    sel = -1; unsaved = true; idle = 0; changed();
}
void App::redo() {
    if (redoS.empty()) return;
    undoS.push_back(doc.j);
    doc.j = redoS.back(); redoS.pop_back();
    sel = -1; unsaved = true; idle = 0; changed();
}

void App::setLine(Json &e, Pt a, Pt b) {
    const float len = std::max(1.0f, std::hypot(b.x - a.x, b.y - a.y));
    e["x"] = Json((a.x + b.x) / 2 - len / 2);
    e["y"] = Json((a.y + b.y) / 2);
    e["w"] = Json(len);
    e["h"] = Json(0);
    e["rot"] = Json(std::atan2(b.y - a.y, b.x - a.x) * 180 / PI);
}

void App::addText(Pt p) {
    std::string t;
    if (!keyboard("Add text", "", t) || t.empty()) return;
    edit([&] {
        Json e = doc.newElement("text");
        const float fs = std::max(24.0f, doc.w() / 14.0f), w = font.width(t, fs) + 8;
        e["text"] = Json(t);
        e["fontSize"] = Json((int)fs);
        e["fill"] = Json(color == "none" ? std::string("#111111") : color);
        e["w"] = Json(w);
        e["x"] = Json(p.x - w / 2);
        e["y"] = Json(p.y - fs * 0.6f);
        layoutText(e);
        doc.els().push_back(e);
        sel = (int)doc.els().size() - 1;
    });
    tool = SELECT;
}
void App::editText() {
    Json *e = selected();
    std::string t;
    if (!e || e->str("type") != "text" || !keyboard("Edit text", e->str("text"), t) || t.empty()) return;
    edit([&] {
        Json &x = *selected();
        x["text"] = Json(t);
        float w = 0;
        std::string line;
        for (char c : t + "\n")
            if (c == '\n') { w = std::max(w, font.width(line, x.num("fontSize", 64))); line.clear(); }
            else line += c;
        x["w"] = Json(std::max((float)x.num("w"), w + 8));
        layoutText(x);
    });
}
void App::del() {
    if (selected()) edit([&] { doc.els().erase(doc.els().begin() + sel); sel = -1; });
}
void App::copy() {
    if (!selected()) return;
    edit([&] {
        Json c = *selected();
        c["id"] = doc.newElement("rect")["id"];
        c["x"] = Json(c.num("x") + 30);
        c["y"] = Json(c.num("y") + 30);
        doc.els().push_back(c);
        sel = (int)doc.els().size() - 1;
    });
}
void App::order(int d) {
    const int n = sel + d;
    if (!selected() || n < 0 || n >= (int)doc.els().size()) return;
    edit([&] { std::swap(doc.els()[sel], doc.els()[n]); sel = n; });
}
void App::paintColor(const std::string &c) {
    if (target == 2) { edit([&] { doc.page()["bg"] = Json(c == "none" ? std::string("transparent") : c); }); return; }
    if (target == 0 && c != "none") color = c;
    Json *e = selected();
    if (!e) { if (c != "none") color = c; changed(); return; }
    edit([&] {
        Json &x = *selected();
        const std::string t = x.str("type");
        if (t == "line" || t == "path") { if (c != "none") x["stroke"] = Json(c); }
        else if (target == 1) {
            x["stroke"] = Json(c);
            if (c == "none") x["sw"] = Json(0);
            else if (x.num("sw") <= 0) x["sw"] = Json(t == "text" ? 4 : 10);
        } else x["fill"] = Json(c);
    });
}
float App::sizeValue() {
    Json *e = selected();
    if (!e) return penSize;
    return e->str("type") == "text" ? e->num("fontSize", 64) : e->num("sw");
}
void App::resizeValue(int d) {
    const float v = sizeValue(), step = v < 10 ? 1 : v < 40 ? 4 : 10;
    Json *e = selected();
    if (!e) { penSize = std::max(1.0f, std::min(200.0f, v + d * step)); changed(); return; }
    edit([&] {
        Json &x = *selected();
        const std::string t = x.str("type");
        if (t == "text") {
            const float fs = std::max(8.0f, std::min(600.0f, v + d * step));
            x["w"] = Json(x.num("w") * fs / v);
            x["fontSize"] = Json(fs);
            layoutText(x);
        } else x["sw"] = Json(std::max(t == "line" || t == "path" ? 1.0f : 0.0f, std::min(200.0f, v + d * step)));
    });
}
void App::opacityValue(int d) {
    if (selected())
        edit([&] {
            Json &x = *selected();
            x["opacity"] = Json(std::max(0.1, std::min(1.0, std::round(x.num("opacity", 1) * 10 + d) / 10)));
        });
}

// The rotate knob sits past the top edge, or past the bottom one if the top has no room.
Pt App::rotateKnob(const Json &e) const {
    Pt c[4];
    corners(e, c);
    const float r = e.num("rot") * PI / 180, ux = std::sin(r) * 48, uy = -std::cos(r) * 48;
    const Pt a = toScreen({(c[0].x + c[1].x) / 2, (c[0].y + c[1].y) / 2}), top{a.x + ux, a.y + uy};
    if (top.x > CX + 14 && top.x < CX + CW - 14 && top.y > CY + 14 && top.y < CY + CH - 14) return top;
    const Pt b = toScreen({(c[2].x + c[3].x) / 2, (c[2].y + c[3].y) / 2});
    return {b.x - ux, b.y - uy};
}

// ---------- one finger (or the controller cursor) ----------
void App::press(Pt s) {
    start = last = s;
    drag = IGNORE;
    for (size_t i = buttons.size(); i-- > 0;) {
        const Button &b = buttons[i];
        if (b.style == BLOCK) break; // dialog backgrounds take no taps of their own
        if (s.x >= b.x && s.x < b.x + b.w && s.y >= b.y && s.y < b.y + b.h) {
            auto act = b.act; // the list is rebuilt by the action
            if (act) act();
            dirty = true;
            return;
        }
    }
    if (dialog == CROP_DIALOG) {
        const float l = cropX + crop.x * cropW, t = cropY + crop.y * cropH, r = l + crop.w * cropW, b = t + crop.h * cropH;
        auto near = [&](float x, float y) { return std::hypot(x - s.x, y - s.y) < 34; };
        cropStart = crop;
        handle = near(l, t) ? 0 : near(r, t) ? 1 : near(r, b) ? 2 : near(l, b) ? 3 : s.x > l && s.x < r && s.y > t && s.y < b ? 4 : -1;
        if (handle >= 0) drag = CROP;
        return;
    }
    if (dialog != NO_DIALOG || s.x < CX || s.x >= CX + CW || s.y < CY) return;
    const Pt p = toPage(s);
    before = doc.j;
    if (tool == PEN || tool == MARKER) { drag = STROKE; stroke = {p}; sel = -1; changed(); return; }
    if (tool == TEXT) { addText(p); return; }
    if (tool != SELECT) {
        Json e = doc.newElement(tool == RECT ? "rect" : tool == ELLIPSE ? "ellipse" : tool == STAR ? "star" : "line");
        if (tool == LINE) { e["stroke"] = Json(color); e["sw"] = Json(std::max(2.0f, penSize)); setLine(e, p, p); }
        else { e["fill"] = Json(color); e["x"] = Json(p.x); e["y"] = Json(p.y); e["w"] = Json(1); e["h"] = Json(1); }
        doc.els().push_back(e);
        sel = (int)doc.els().size() - 1;
        anchor = p;
        drag = CREATE;
        changed();
        return;
    }
    if (Json *e = selected()) { // handles first: they are big, for small fingers
        const float x = e->num("x"), y = e->num("y"), w = e->num("w"), rot = e->num("rot") * PI / 180;
        Pt c[4];
        corners(*e, c);
        auto near = [&](Pt q) { q = toScreen(q); return std::hypot(q.x - s.x, q.y - s.y) < 30; };
        if (e->str("type") == "line") {
            const Pt m{x + w / 2, y}, h{std::cos(rot) * w / 2, std::sin(rot) * w / 2};
            const Pt a{m.x - h.x, m.y - h.y}, b{m.x + h.x, m.y + h.y};
            if (near(a) || near(b)) { anchor = near(a) ? b : a; handle = near(a); orig = *e; drag = ENDPOINT; return; }
        } else {
            if (std::hypot(rotateKnob(*e).x - s.x, rotateKnob(*e).y - s.y) < 30) { orig = *e; drag = ROTATE; return; }
            for (int i = 0; i < 4; i++)
                if (near(c[i])) { handle = i; anchor = c[(i + 2) % 4]; orig = *e; drag = RESIZE; return; }
        }
    }
    auto &els = doc.els();
    for (int i = (int)els.size() - 1; i >= 0; i--)
        if (hit(els[i], p, 16 / zoom)) {
            const bool twice = tapEl == i && tapTime < 0.45f;
            sel = i; tapEl = i; tapTime = 0;
            orig = els[i];
            drag = MOVE;
            changed();
            if (twice && orig.str("type") == "text") { drag = IGNORE; editText(); }
            return;
        }
    sel = -1;
    drag = PAN;
    changed();
}

void App::move(Pt s) {
    const Pt p = toPage(s);
    if (drag == CROP) {
        const float dx = (s.x - start.x) / cropW, dy = (s.y - start.y) / cropH;
        float l = cropStart.x, t = cropStart.y, r = l + cropStart.w, b = t + cropStart.h;
        if (handle == 4) {
            const float mx = std::max(-l, std::min(1 - r, dx)), my = std::max(-t, std::min(1 - b, dy));
            l += mx; r += mx; t += my; b += my;
        } else {
            if (handle == 0 || handle == 3) l = std::max(0.0f, std::min(r - 0.05f, l + dx));
            else r = std::min(1.0f, std::max(l + 0.05f, r + dx));
            if (handle < 2) t = std::max(0.0f, std::min(b - 0.05f, t + dy));
            else b = std::min(1.0f, std::max(t + 0.05f, b + dy));
        }
        crop.x = l; crop.y = t; crop.w = r - l; crop.h = b - t;
        dirty = true;
    } else if (drag == PAN) { ox += s.x - last.x; oy += s.y - last.y; changed(); }
    else if (drag == STROKE) {
        const Pt q = toScreen(stroke.back());
        if (std::hypot(s.x - q.x, s.y - q.y) > 2 && stroke.size() < 4000) { stroke.push_back(p); dirty = true; }
    } else if (Json *e = selected()) {
        const float far = std::hypot(s.x - start.x, s.y - start.y);
        if (drag == MOVE && far > 8) {
            (*e)["x"] = Json(orig.num("x") + (s.x - start.x) / zoom);
            (*e)["y"] = Json(orig.num("y") + (s.y - start.y) / zoom);
            changed();
        } else if (drag == CREATE) {
            if (e->str("type") == "line") setLine(*e, anchor, p);
            else {
                (*e)["x"] = Json(std::min(p.x, anchor.x)); (*e)["y"] = Json(std::min(p.y, anchor.y));
                (*e)["w"] = Json(std::max(1.0f, std::fabs(p.x - anchor.x))); (*e)["h"] = Json(std::max(1.0f, std::fabs(p.y - anchor.y)));
            }
            changed();
        } else if (drag == ENDPOINT) {
            setLine(*e, handle ? p : anchor, handle ? anchor : p);
            changed();
        } else if (drag == ROTATE) {
            const float cx = orig.num("x") + orig.num("w") / 2, cy = orig.num("y") + orig.num("h") / 2;
            float deg = std::atan2(p.y - cy, p.x - cx) * 180 / PI + 90;
            if (std::fabs(std::remainder(deg, 45.0f)) < 4) deg = std::round(deg / 45) * 45; // snap
            (*e)["rot"] = Json(std::round(deg));
            changed();
        } else if (drag == RESIZE && far > 4) {
            const float rot = orig.num("rot") * PI / 180, k = std::cos(rot), n = std::sin(rot);
            const float sx = handle == 1 || handle == 2 ? 1 : -1, sy = handle >= 2 ? 1 : -1;
            const float dx = p.x - anchor.x, dy = p.y - anchor.y;
            float w = std::max(10.0f, sx * (dx * k + dy * n)), h = std::max(10.0f, sy * (-dx * n + dy * k));
            if (orig.str("type") == "text") {
                const float ow = std::max(1.0, orig.num("w")), ofs = orig.num("fontSize", 64);
                const float fs = std::max(8.0f, std::round(ofs * w / ow));
                (*e)["fontSize"] = Json(fs);
                w = ow * fs / ofs;
                (*e)["w"] = Json(w);
                layoutText(*e);
                h = e->num("h");
            } else {
                if (orig.str("type") == "image") {
                    const float ow = std::max(1.0, orig.num("w")), oh = std::max(1.0, orig.num("h")), k2 = std::max(w / ow, h / oh);
                    w = ow * k2; h = oh * k2;
                }
                (*e)["w"] = Json(w); (*e)["h"] = Json(h);
            }
            const float hx = sx * w / 2, hy = sy * h / 2;
            (*e)["x"] = Json(anchor.x + hx * k - hy * n - w / 2);
            (*e)["y"] = Json(anchor.y + hx * n + hy * k - h / 2);
            changed();
        }
    }
    last = s;
}

void App::release() {
    if (drag == STROKE && !stroke.empty()) {
        float x0 = 1e9f, y0 = 1e9f, x1 = -1e9f, y1 = -1e9f;
        for (Pt p : stroke) { x0 = std::min(x0, p.x); y0 = std::min(y0, p.y); x1 = std::max(x1, p.x); y1 = std::max(y1, p.y); }
        const float w = std::max(1.0f, x1 - x0), h = std::max(1.0f, y1 - y0);
        Json e = doc.newElement("path");
        e["x"] = Json(x0); e["y"] = Json(y0); e["w"] = Json(w); e["h"] = Json(h);
        e["fill"] = Json("none"); e["stroke"] = Json(color);
        e["sw"] = Json(tool == MARKER ? penSize * 3 : penSize);
        e["brush"] = Json(tool == MARKER ? "highlighter" : "pen");
        Json pts = Json::array();
        for (Pt p : stroke) {
            Json q = Json::array();
            q.a.push_back(Json(std::round((p.x - x0) / w * 10000) / 10000));
            q.a.push_back(Json(std::round((p.y - y0) / h * 10000) / 10000));
            pts.a.push_back(q);
        }
        if (stroke.size() == 1) pts.a.push_back(pts.a[0]);
        e["pts"] = pts;
        doc.els().push_back(e);
        stroke.clear();
        commitFrom(before);
        changed();
    } else if (drag == CREATE) {
        if (Json *e = selected()) {
            if (std::hypot(last.x - start.x, last.y - start.y) < 12) { // a tap places a ready-made size
                const float d = std::max(40.0f, doc.w() * 0.25f);
                if (e->str("type") == "line") setLine(*e, {anchor.x - d / 2, anchor.y}, {anchor.x + d / 2, anchor.y});
                else { (*e)["x"] = Json(anchor.x - d / 2); (*e)["y"] = Json(anchor.y - d / 2); (*e)["w"] = Json(d); (*e)["h"] = Json(d); }
            }
            commitFrom(before);
            tool = SELECT;
            changed();
        }
    } else if (drag == MOVE || drag == RESIZE || drag == ROTATE || drag == ENDPOINT) commitFrom(before);
    drag = NONE;
}

// A second finger means zoom: take back whatever the first finger started.
void App::cancelGesture() {
    if (drag == MOVE || drag == RESIZE || drag == ROTATE || drag == ENDPOINT || drag == CREATE) {
        doc.j = before;
        if (drag == CREATE) sel = -1;
    }
    stroke.clear();
    changed();
}

void App::update(const Input &in) {
    const float dt = in.dt;
    tapTime += dt;
    if (toastTime > 0 && (toastTime -= dt) <= 0) dirty = true;
    buildButtons();

    const bool stick = std::hypot(in.stickL.x, in.stickL.y) > 0.15f;
    if (stick || (in.held & BTN_A)) {
        if (stick) {
            cursor.x = std::max(0.0f, std::min(SCREEN_W - 1.0f, cursor.x + in.stickL.x * 700 * dt));
            cursor.y = std::max(0.0f, std::min(SCREEN_H - 1.0f, cursor.y + in.stickL.y * 700 * dt));
        }
        showCursor = dirty = true;
    }
    if (in.touches && showCursor) { showCursor = false; dirty = true; }

    if (in.touches >= 2) {
        const Pt mid{(in.t[0].x + in.t[1].x) / 2, (in.t[0].y + in.t[1].y) / 2};
        const float dist = std::max(1.0f, std::hypot(in.t[0].x - in.t[1].x, in.t[0].y - in.t[1].y));
        if (drag != PINCH) { if (drag != IGNORE) cancelGesture(); drag = PINCH; }
        else if (dialog == NO_DIALOG) {
            ox += mid.x - last.x; oy += mid.y - last.y;
            zoomAt(mid, dist / pinchDist);
        }
        pinchDist = dist;
        last = mid;
        wasDown = true;
    } else {
        const bool finger = in.touches == 1, down = finger || (in.held & BTN_A);
        const Pt s = finger ? in.t[0] : cursor;
        if (drag == PINCH) { if (!down) drag = NONE; } // wait until both fingers lift
        else if (down && !wasDown) press(s);
        else if (down) move(s);
        else if (wasDown) release();
        wasDown = down;
    }

    if (dialog != NO_DIALOG) { if (in.down & BTN_B) { dialog = NO_DIALOG; changed(); } }
    else if (drag == NONE) {
        if (in.down & BTN_B) { sel = -1; tool = SELECT; changed(); }
        if (in.down & BTN_X) del();
        if (in.down & BTN_Y) copy();
        if (in.down & BTN_L) undo();
        if (in.down & BTN_R) redo();
        if (in.down & BTN_MINUS) fit();
        const int dx = !!(in.down & BTN_RIGHT) - !!(in.down & BTN_LEFT), dy = !!(in.down & BTN_DOWN) - !!(in.down & BTN_UP);
        if ((dx || dy) && selected())
            edit([&] { Json &e = *selected(); e["x"] = Json(e.num("x") + dx * 5); e["y"] = Json(e.num("y") + dy * 5); });
    }
    if (in.down & BTN_PLUS) quit = true;
    if (in.held & (BTN_ZL | BTN_ZR)) zoomAt({CX + CW / 2, CY + CH / 2}, std::pow(2.0f, (in.held & BTN_ZR ? dt : -dt)));
    if (std::hypot(in.stickR.x, in.stickR.y) > 0.15f) { ox -= in.stickR.x * 600 * dt; oy -= in.stickR.y * 600 * dt; changed(); }

    if (drag == NONE && unsaved && (idle += dt) > 2) { idle = 0; autosave(); }
}

// ---------- pictures ----------
static bool pictureName(const std::string &n) {
    const size_t dot = n.rfind('.');
    std::string x = dot == std::string::npos ? "" : n.substr(dot + 1);
    for (char &c : x) c = tolower((unsigned char)c);
    return n[0] != '.' && (x == "png" || x == "jpg" || x == "jpeg" || x == "webp");
}
static void findPictures(const std::string &dir, int depth, std::vector<std::pair<time_t, std::string>> &out) {
    DIR *d = opendir(dir.c_str());
    if (!d) return;
    while (dirent *e = readdir(d)) {
        if (e->d_name[0] == '.' || out.size() >= 2000) continue;
        const std::string path = dir + "/" + e->d_name;
        struct stat st;
        if (stat(path.c_str(), &st)) continue;
        if (S_ISDIR(st.st_mode)) { if (depth < 4) findPictures(path, depth + 1, out); }
        else if (pictureName(e->d_name)) out.push_back({st.st_mtime, path});
    }
    closedir(d);
}
void App::pictureList() {
    std::vector<std::pair<time_t, std::string>> found;
    for (const std::string &d : pictureDirs) findPictures(d, 0, found);
    std::sort(found.rbegin(), found.rend()); // newest first
    pictures.clear();
    for (auto &p : found) pictures.push_back(p.second);
    openPage = 0;
    dialog = PICTURE_DIALOG;
    loadThumbs();
}
void App::loadThumbs() {
    thumbs.clear();
    for (int i = openPage * 12; i < (int)pictures.size() && i < openPage * 12 + 12; i++) {
        std::string bytes;
        Image t;
        if (!readFile(pictures[i], bytes) || !decodePicture(bytes, t, 100)) t.reset(0, 0);
        thumbs.push_back(std::move(t));
    }
    changed();
}
void App::addPicture(const std::string &path) {
    std::string bytes, url;
    int w = 0, h = 0;
    dialog = NO_DIALOG;
    changed();
    if (!readFile(path, bytes) || !importPicture(bytes, url, w, h)) { say("Cannot read that picture"); return; }
    if (doc.save().size() + url.size() > (48u << 20)) { say("This design is full of pictures - start a new one"); return; }
    edit([&] {
        Json e = doc.newElement("image");
        const float k = std::min({1.0f, doc.w() * 0.6f / w, doc.h() * 0.6f / h});
        e["src"] = Json(url);
        e["nw"] = Json(w); e["nh"] = Json(h);
        e["w"] = Json(w * k); e["h"] = Json(h * k);
        e["x"] = Json((doc.w() - w * k) / 2); e["y"] = Json((doc.h() - h * k) / 2);
        doc.els().push_back(e);
        sel = (int)doc.els().size() - 1;
    });
    tool = SELECT;
}
void App::openCrop() {
    Json *e = selected();
    if (!e || e->str("type") != "image") return;
    const std::vector<Image> *levels = supported(*e) ? elementPicture(*e) : nullptr;
    if (!levels) { say("This picture cannot be read here"); return; }
    const Image &src = (*levels)[0];
    const float k = std::min(820.0f / src.w, 470.0f / src.h);
    cropW = std::max(1.0f, std::floor(src.w * k));
    cropH = std::max(1.0f, std::floor(src.h * k));
    cropX = std::floor((SCREEN_W - cropW) / 2);
    cropY = std::floor(150 + (470 - cropH) / 2);
    cropView.reset(cropW, cropH);
    for (int y = 0; y < cropView.h; y++)
        for (int x = 0; x < cropView.w; x++)
            memcpy(&cropView.px[((size_t)y * cropView.w + x) * 4],
                   &src.px[((size_t)(y * src.h / cropView.h) * src.w + x * src.w / cropView.w) * 4], 4);
    crop = cropOf(*e);
    dialog = CROP_DIALOG;
    changed();
}

static const struct { const char *name, *key; double step, lo, hi; } ADJUST[] = {
    {"Brightness", "brightness", 0.1, 0, 2}, {"Contrast", "contrast", 0.1, 0, 2}, {"Saturation", "saturate", 0.2, 0, 3},
    {"Hue", "hue", 15, -180, 180},           {"Blur", "blur", 1, 0, 20},          {"Grayscale", "gray", 0.1, 0, 1},
    {"Sepia", "sepia", 0.1, 0, 1}};
void App::stepFilter(int d) {
    if (!selected()) return;
    edit([&] {
        const auto &a = ADJUST[adjust];
        Json &e = *selected();
        const double v = std::max(a.lo, std::min(a.hi, filterValue(e, a.key) + d * a.step));
        setFilter(e, a.key, std::round(v * 100) / 100);
    });
}
void App::picturePanel(const std::function<void(float, float, float, float, const std::string &, std::function<void()>)> &add) {
    const Json &e = *selected();
    add(1032, 62, 90, 22, "PICTURE", nullptr);
    add(1030, 86, 119, 40, "Crop\xE2\x80\xA6", [this] { openCrop(); });
    add(1153, 86, 119, 40, "Reset crop", [this] { edit([this] { setCrop(*selected(), Crop()); }); });
    auto page = [this](bool fill) {
        edit([this, fill] {
            Json &p = *selected();
            const Crop c = cropOf(p);
            const double w = p.num("nw", p.num("w")) * c.w, h = p.num("nh", p.num("h")) * c.h;
            const double k = fill ? std::max(doc.w() / w, doc.h() / h) : std::min(doc.w() / w, doc.h() / h);
            p["w"] = Json(w * k); p["h"] = Json(h * k); p["rot"] = Json(0);
            p["x"] = Json((doc.w() - w * k) / 2); p["y"] = Json((doc.h() - h * k) / 2);
        });
    };
    add(1030, 130, 119, 40, "Fill page", [page] { page(true); });
    add(1153, 130, 119, 40, "Fit page", [page] { page(false); });
    add(1032, 182, 90, 22, "FILTERS", nullptr);
    const int preset = filterPresetOf(e);
    auto pick = [this, preset](int d) {
        const int n = preset < 0 ? 0 : (preset + d + FILTER_PRESETS) % FILTER_PRESETS;
        edit([this, n] { applyFilterPreset(*selected(), n); });
    };
    add(1030, 206, 44, 40, "<", [pick] { pick(-1); });
    add(1078, 206, 146, 40, preset < 0 ? "Custom" : filterPresetName(preset), nullptr);
    add(1228, 206, 44, 40, ">", [pick] { pick(1); });
    const int count = sizeof ADJUST / sizeof *ADJUST;
    add(1030, 254, 44, 40, "<", [this, count] { adjust = (adjust + count - 1) % count; changed(); });
    add(1078, 254, 146, 40, ADJUST[adjust].name, nullptr);
    add(1228, 254, 44, 40, ">", [this, count] { adjust = (adjust + 1) % count; changed(); });
    const double v = filterValue(e, ADJUST[adjust].key);
    add(1030, 302, 60, 40, "\xE2\x88\x92", [this] { stepFilter(-1); });
    add(1096, 302, 110, 40, adjust == 3 || adjust == 4 ? std::to_string((int)std::lround(v)) : std::to_string((int)std::lround(v * 100)) + "%", nullptr);
    add(1212, 302, 60, 40, "+ ", [this] { stepFilter(1); });
}

// ---------- interface ----------
void App::renameDesign() {
    std::string t;
    if (!keyboard("Design name", name, t)) return;
    std::string n;
    for (char c : t)
        if (!strchr("/\\:*?\"<>|\n", c) && (unsigned char)c >= 32 && n.size() < 40) n += c;
    while (!n.empty() && (n[0] == '.' || n[0] == ' ')) n.erase(n.begin());
    while (!n.empty() && (n.back() == '.' || n.back() == ' ')) n.pop_back();
    if (n.empty() || n == name) return;
    if (exists(dir + "/projects/" + n + EXT)) { say("A design called " + n + " already exists"); return; }
    const std::string old = dir + "/projects/" + name + EXT;
    name = n;
    unsaved = true;
    save(false);
    if (!unsaved) { remove(old.c_str()); remove((old + ".bak").c_str()); }
    changed();
}

bool App::where(const std::string &label, Pt &p) {
    buildButtons();
    for (size_t i = buttons.size(); i-- > 0;)
        if (buttons[i].label == label && buttons[i].act) { p = {buttons[i].x + buttons[i].w / 2, buttons[i].y + buttons[i].h / 2}; return true; }
    return false;
}

struct Preset { const char *name; int w, h; };
static const Preset PRESETS[2][9] = {
    {{"Full HD", 1920, 1080}, {"HD", 1280, 720}, {"QHD", 2560, 1440}, {"4K UHD", 3840, 2160}, {"Square", 1024, 1024},
     {"Portrait", 1080, 1920}, {"Photo 3:2", 3000, 2000}, {"Photo 4:3", 2048, 1536}, {"Icon", 512, 512}},
    {{"Instagram Post", 1080, 1350}, {"YouTube Thumbnail", 3840, 2160}, {"YouTube Banner", 2560, 1440}, {"Twitch Banner", 1200, 480},
     {"Twitch Offline", 1920, 1080}, {"Kick Banner", 3000, 335}, {"Rumble Thumbnail", 1280, 720}, {"Odysee Cover", 2048, 320}, {"Avatar", 1000, 1000}}};

void App::buildButtons() {
    buttons.clear();
    auto add = [&](float x, float y, float w, float h, const std::string &label, std::function<void()> act,
                   bool on = false, Style style = PLAIN, int id = 0) {
        buttons.push_back({x, y, w, h, label, act, on, style, id, ""});
    };
    if (dialog != NO_DIALOG) {
        add(0, 0, SCREEN_W, SCREEN_H, "", nullptr, false, BLOCK); // swallow taps outside
        add(190, 70, 900, 580, "", nullptr, false, BLOCK, 1);
        add(210, 84, 300, 40, dialog == NEW_DIALOG ? "New design" : files.empty() ? "No saved designs" : "Open", nullptr, false, HEADING, 1);
        if (dialog == CROP_DIALOG) {
            buttons.back().label = "Crop";
            add(700, 84, 140, 44, "Whole picture", [this] { crop = Crop(); changed(); });
            add(850, 84, 110, 44, "Apply", [this] {
                dialog = NO_DIALOG;
                if (selected()) edit([this] { setCrop(*selected(), crop); });
                changed();
            }, true);
        }
        add(970, 84, 100, 44, "Close", [this] { dialog = NO_DIALOG; changed(); });
        if (dialog == CROP_DIALOG) return;
        if (dialog == PICTURE_DIALOG) {
            buttons[2].label = pictures.empty() ? "No pictures found" : "Add picture";
            for (int i = 0; i < (int)thumbs.size(); i++) {
                const std::string path = pictures[openPage * 12 + i];
                add(210 + i % 4 * 218, 140 + i / 4 * 142, 206, 132, path.substr(path.rfind('/') + 1), [this, path] { addPicture(path); }, false, THUMB, i);
            }
            if (pictures.empty()) add(230, 200, 820, 40, "Copy PNG, JPG or WebP files to switch/SudoMakeArt/pictures on the SD card", nullptr, false, LABEL);
            if (openPage > 0) add(210, 580, 110, 48, "Previous", [this] { openPage--; loadThumbs(); });
            if ((openPage + 1) * 12 < (int)pictures.size()) add(330, 580, 110, 48, "Next", [this] { openPage++; loadThumbs(); });
            return;
        }
        if (dialog == NEW_DIALOG) {
            add(206, 150, 196, 48, "Image sizes", [this] { category = 0; changed(); }, category == 0);
            add(206, 204, 196, 48, "Social & channels", [this] { category = 1; changed(); }, category == 1);
            for (int i = 0; i < 9; i++) {
                const Preset q = PRESETS[category][i];
                add(418 + i % 3 * 220, 150 + i / 3 * 96, 210, 84, q.name, [this, q] { newDesign(q.w, q.h); }, false, CARD);
                buttons.back().sub = std::to_string(q.w) + " x " + std::to_string(q.h);
            }
        } else {
            for (int i = 0; i < 12 && openPage * 12 + i < (int)files.size(); i++) {
                const std::string n = files[openPage * 12 + i];
                add(210 + i % 3 * 290, 150 + i / 3 * 96, 278, 84, n, [this, n] { openFile(n); }, n == name, CARD);
            }
            if (openPage > 0) add(210, 580, 110, 48, "Previous", [this] { openPage--; changed(); });
            if ((openPage + 1) * 12 < (int)files.size()) add(330, 580, 110, 48, "Next", [this] { openPage++; changed(); });
        }
        return;
    }
    // header
    add(190, 6, 250, 44, name, [this] { renameDesign(); });
    add(448, 6, 130, 44, "+ New design", [this] { dialog = NEW_DIALOG; });
    add(704, 6, 180, 44, "Add picture", [this] { pictureList(); });
    add(586, 6, 48, 44, "\xE2\x86\xB6", [this] { undo(); });
    add(640, 6, 48, 44, "\xE2\x86\xB7", [this] { redo(); });
    add(908, 6, 80, 44, "Open", [this] { openList(); });
    add(994, 6, 80, 44, "Save", [this] { save(true); });
    add(1080, 6, 116, 44, "Export PNG", [this] { exportPNG(); });
    add(1202, 6, 70, 44, "Quit", [this] { quit = true; });
    // tool rail
    const struct { const char *n; Tool t; } tools[] = {{"Move", SELECT}, {"Text", TEXT}, {"Pen", PEN}, {"Marker", MARKER},
                                                       {"Line", LINE}, {"Rect", RECT}, {"Ellipse", ELLIPSE}, {"Star", STAR}};
    for (int i = 0; i < 8; i++) {
        const Tool t = tools[i].t;
        add(8, CY + 6 + i * 75, 56, 70, tools[i].n, [this, t] { tool = t; if (tool != SELECT) sel = -1; changed(); }, tool == t, TOOL, t);
    }
    // page bar
    const int first = std::max(0, std::min(doc.cur() - 3, doc.pageCount() - 8));
    float x = 8;
    for (int i = first; i < doc.pageCount() && i < first + 8; i++, x += 50)
        add(x, 670, 44, 44, std::to_string(i + 1), [this, i] { doc.goPage(i); sel = -1; changed(); }, i == doc.cur());
    add(x, 670, 44, 44, "+", [this] { edit([this] { doc.addPage(); sel = -1; }); });
    add(520, 670, 420, 44, std::to_string(doc.w()) + " x " + std::to_string(doc.h()) + "px  \xC2\xB7  " +
        std::to_string(doc.els().size()) + " layers", nullptr, false, LABEL);
    add(1036, 670, 44, 44, "\xE2\x88\x92", [this] { zoomAt({CX + CW / 2, CY + CH / 2}, 0.8f); });
    add(1084, 670, 68, 44, std::to_string((int)std::lround(zoom * 100)) + "%", nullptr, false, LABEL);
    add(1156, 670, 44, 44, "+ ", [this] { zoomAt({CX + CW / 2, CY + CH / 2}, 1.25f); });
    add(1208, 670, 64, 44, "Fit", [this] { fit(); });

    // properties
    Json *e = selected();
    const std::string type = e ? e->str("type") : "";
    if (type == "image") {
        picturePanel([&](float x, float y, float w, float h, const std::string &label, std::function<void()> act) {
            add(x, y, w, h, label, act, false, act ? PLAIN : h < 30 ? HEADING : LABEL);
        });
    } else {
    add(1032, 62, 200, 22, "COLOUR", nullptr, false, HEADING);
    const char *targets[] = {"Fill", "Outline", "Page"};
    for (int i = 0; i < 3; i++) add(1030 + i * 81, 86, 78, 40, targets[i], [this, i] { target = i; changed(); }, target == i);
    std::string current = color;
    if (target == 2) current = doc.page().str("bg", "#ffffff");
    else if (e) current = e->str(type == "line" || type == "path" || target == 1 ? "stroke" : "fill");
    for (int i = 0; i < 16; i++)
        add(1030 + i % 4 * 61, 132 + i / 4 * 42, 58, 39, PALETTE[i], [this, i] { paintColor(PALETTE[i]); }, current == PALETTE[i], SWATCH, i);
    }
    auto stepper = [&](float y, const std::string &title, const std::string &value, std::function<void()> less, std::function<void()> more) {
        add(1032, y, 90, 40, title, nullptr, false, LABEL, 1);
        add(1124, y, 44, 40, "\xE2\x88\x92", less);
        add(1170, y, 56, 40, value, nullptr, false, LABEL);
        add(1228, y, 44, 40, "+", more);
    };
    const char *sizeName = type == "text" || (!e && tool != RECT && tool != ELLIPSE && tool != STAR) ? "Size" : "Width";
    if (type != "image") stepper(306, sizeName, std::to_string((int)std::lround(sizeValue())), [this] { resizeValue(-1); }, [this] { resizeValue(1); });
    if (!e) return;
    stepper(350, "Opacity", std::to_string((int)std::lround(e->num("opacity", 1) * 100)) + "%", [this] { opacityValue(-1); }, [this] { opacityValue(1); });
    add(1032, 400, 200, 22, "ARRANGE", nullptr, false, HEADING);
    add(1030, 424, 78, 40, "Front", [this] { order((int)doc.els().size() - 1 - sel); });
    add(1111, 424, 84, 40, "Forward", [this] { order(1); });
    add(1198, 424, 74, 40, "Back", [this] { order(-1); });
    add(1030, 468, 82, 40, "Backmost", [this] { order(-sel); });
    add(1115, 468, 86, 40, "Duplicate", [this] { copy(); });
    add(1204, 468, 68, 40, "Delete", [this] { del(); });
    if (type != "text") return;
    add(1032, 518, 200, 22, "TEXT", nullptr, false, HEADING);
    add(1030, 542, 242, 40, "Edit text\xE2\x80\xA6", [this] { editText(); });
    auto toggle = [this](const char *k) { edit([this, k] { Json &t = *selected(); t[k] = Json(!t.flag(k)); }); };
    add(1030, 586, 44, 40, "B", [toggle] { toggle("bold"); }, e->flag("bold"));
    add(1077, 586, 44, 40, "I", [toggle] { toggle("italic"); }, e->flag("italic"));
    const struct { const char *icon, *value; } aligns[] = {{"\xE2\x87\xA4", "start"}, {"\xE2\x86\x94", "middle"}, {"\xE2\x87\xA5", "end"}};
    for (int i = 0; i < 3; i++) {
        const std::string v = aligns[i].value;
        add(1131 + i * 47, 586, 44, 40, aligns[i].icon, [this, v] { edit([this, v] { (*selected())["align"] = Json(v); }); }, e->str("align", "start") == v);
    }
}

// Tool icons are drawn, so they do not depend on what the console's font holds.
void App::drawIcon(Image &img, int t, float x, float y, Color c) {
    auto line = [&](Poly p, float w, bool closed = false) {
        for (Pt &q : p) q = {q.x + x, q.y + y};
        img.fill(strokePath({p}, w, closed), c);
    };
    switch (t) {
    case SELECT: line({{-7, -11}, {-7, 9}, {-2, 4}, {2, 11}, {5, 9}, {1, 3}, {8, 2}}, 2, true); break;
    case TEXT: line({{-8, -10}, {8, -10}}, 2.5f); line({{0, -10}, {0, 10}}, 2.5f); break;
    case PEN: line({{-10, 10}, {-8, 4}, {5, -9}, {9, -5}, {-4, 8}}, 2, true); break;
    case MARKER: line({{-4, 4}, {7, -7}}, 9); line({{-10, 10}, {10, 10}}, 2.5f); break;
    case LINE: line({{-9, 9}, {9, -9}}, 2.5f); break;
    case RECT: line({{-10, -8}, {10, -8}, {10, 8}, {-10, 8}}, 2, true); break;
    case ELLIPSE: line(ellipse(0, 0, 10, 10), 2, true); break;
    case STAR: {
        Poly p;
        for (int i = 0; i < 10; i++) {
            const float r = i % 2 ? 4.5f : 11, a = -PI / 2 + i * PI / 5;
            p.push_back({std::cos(a) * r, std::sin(a) * r});
        }
        line(p, 2, true);
        break;
    }
    }
}

bool App::draw(Image &img) {
    if (!dirty) return false;
    dirty = false;
    buildButtons();
    if (canvasDirty) {
        canvasDirty = false;
        canvas.reset(SCREEN_W, SCREEN_H);
        canvas.clip(CX, CY, CW, CH);
        canvas.clear(WELL);
        const float w = doc.w() * zoom, h = doc.h() * zoom;
        const std::string bg = doc.page().str("bg", "#ffffff");
        for (int i = 8; i > 0; i -= 2) canvas.fill({roundRect(ox - i, oy - i + 4, w + 2 * i, h + 2 * i, i + 2)}, {0, 0, 0, 40});
        const int x0 = std::max(CX, std::floor(ox)), y0 = std::max(CY, std::floor(oy));
        const int x1 = std::min(CX + CW, std::ceil(ox + w)), y1 = std::min(CY + CH, std::ceil(oy + h));
        if (x1 > x0 && y1 > y0) {
            canvas.clip(x0, y0, x1 - x0, y1 - y0);
            if (bg == "transparent") {
                canvas.clear(WHITE);
                for (int y = y0; y < y1; y += 16)
                    for (int x = x0 + ((y - y0) / 16 % 2) * 16; x < x1; x += 32) canvas.rect(x, y, 16, 16, {212, 212, 212, 255});
            } else canvas.clear(parseColor(bg, WHITE));
            renderPage(canvas, doc, font, ox, oy, zoom, true);
        }
    }
    img = canvas;
    img.noClip();
    img.clip(CX, CY, CW, CH);
    if (!stroke.empty()) {
        Poly p;
        for (Pt q : stroke) p.push_back(toScreen(q));
        img.fill(strokePath({p}, std::max(1.0f, (tool == MARKER ? penSize * 3 : penSize) * zoom), false), parseColor(color), tool == MARKER ? 0.45f : 1);
    }
    if (Json *e = selected()) {
        Pt c[4];
        corners(*e, c);
        for (Pt &q : c) q = toScreen(q);
        auto knob = [&](Pt q) { img.rect(q.x - 7, q.y - 7, 14, 14, ACC, 2); img.rect(q.x - 5, q.y - 5, 10, 10, WHITE, 1); };
        if (e->str("type") == "line") {
            const float r = e->num("rot") * PI / 180, hw = e->num("w") / 2, x = e->num("x") + hw, y = e->num("y");
            knob(toScreen({x - std::cos(r) * hw, y - std::sin(r) * hw}));
            knob(toScreen({x + std::cos(r) * hw, y + std::sin(r) * hw}));
        } else {
            img.fill(strokePath({{c[0], c[1], c[2], c[3]}}, 1.5f, true), ACC);
            const Pt top = rotateKnob(*e), a{(c[0].x + c[1].x) / 2, (c[0].y + c[1].y) / 2}, b{(c[2].x + c[3].x) / 2, (c[2].y + c[3].y) / 2};
            const bool above = std::hypot(top.x - a.x, top.y - a.y) < std::hypot(top.x - b.x, top.y - b.y);
            img.fill(strokePath({{above ? a : b, top}}, 1.5f, false), ACC);
            img.fill({ellipse(top.x, top.y, 8, 8)}, ACC);
            for (Pt q : c) knob(q);
        }
    }
    img.noClip();
    // chrome
    img.rect(0, 0, SCREEN_W, CY, PANEL);
    img.rect(0, CY, CX, CH, PANEL);
    img.rect(CX + CW, CY, SCREEN_W - CX - CW, CH, PANEL);
    img.rect(0, CY + CH, SCREEN_W, SCREEN_H - CY - CH, PANEL);
    img.rect(0, CY - 1, SCREEN_W, 1, EDGE);
    img.rect(0, CY + CH, SCREEN_W, 1, EDGE);
    img.rect(CX - 1, CY, 1, CH, EDGE);
    img.rect(CX + CW, CY, 1, CH, EDGE);
    for (int y = 0; y < 30; y++) // logo
        for (int x = 0; x < 30; x++) {
            const unsigned char *q = &LOGO[(y * 30 + x) * 4];
            img.rect(12 + x, 13 + y, 1, 1, {q[0], q[1], q[2], q[3]});
        }
    img.fill(font.outline("Sudo Make Art", 18, 50, 34, true, false), ACC);

    for (const Button &b : buttons) {
        if (b.style == BLOCK) {
            if (!b.id) img.rect(0, 0, SCREEN_W, SCREEN_H, {0, 0, 0, 170});
            else { img.rect(b.x - 1, b.y - 1, b.w + 2, b.h + 2, EDGE, 13); img.rect(b.x, b.y, b.w, b.h, PANEL, 12); }
            continue;
        }
        if (b.style == THUMB) {
            img.rect(b.x, b.y, b.w, b.h, EDGE, 7);
            img.rect(b.x + 1, b.y + 1, b.w - 2, b.h - 2, BTN, 6);
            const Image &t = thumbs[b.id];
            const int tx = b.x + (b.w - t.w) / 2, ty = b.y + 6 + (100 - t.h) / 2;
            for (int y = 0; y < t.h; y++)
                for (int x = 0; x < t.w; x++) {
                    const uint8_t *q = &t.px[((size_t)y * t.w + x) * 4];
                    if (q[3]) img.rect(tx + x, ty + y, 1, 1, {q[0], q[1], q[2], q[3]});
                }
            const float tw = font.width(b.label, 13), fs = tw > b.w - 8 ? 13 * (b.w - 8) / tw : 13;
            drawText(img, font, b.label, b.x + (b.w - font.width(b.label, fs)) / 2, b.y + b.h - 8, fs, DIM);
            continue;
        }
        if (b.style == SWATCH) {
            const std::string c = PALETTE[b.id];
            if (b.on) img.rect(b.x, b.y, b.w, b.h, ACC, 8);
            img.rect(b.x + 3, b.y + 3, b.w - 6, b.h - 6, EDGE, 6);
            img.rect(b.x + 4, b.y + 4, b.w - 8, b.h - 8, c == "none" ? WHITE : parseColor(c), 5);
            if (c == "none") img.fill(strokePath({{{b.x + 14, b.y + b.h - 9}, {b.x + b.w - 14, b.y + 9}}}, 3, false), {239, 68, 68, 255});
            continue;
        }
        const float fs = b.style == TOOL ? 12 : b.style == HEADING ? (b.id ? 24 : 13) : 17;
        float tw = font.width(b.label, fs), size = fs;
        if (tw > b.w - 8 && tw > 0) { size = fs * (b.w - 8) / tw; tw = b.w - 8; }
        if (b.style == HEADING) { drawText(img, font, b.label, b.x, b.y + b.h / 2 + size * 0.35f, size, b.id ? FG : DIM); continue; }
        if (b.style == LABEL) { drawText(img, font, b.label, b.id ? b.x : b.x + (b.w - tw) / 2, b.y + b.h / 2 + size * 0.35f, size, b.id ? FG : DIM); continue; }
        img.rect(b.x, b.y, b.w, b.h, b.on ? ACC : EDGE, 7);
        img.rect(b.x + 1, b.y + 1, b.w - 2, b.h - 2, b.on ? ACC : BTN, 6);
        if (b.style == TOOL) {
            drawIcon(img, b.id, b.x + b.w / 2, b.y + 27, FG);
            drawText(img, font, b.label, b.x + (b.w - tw) / 2, b.y + b.h - 9, size, b.on ? WHITE : DIM);
            continue;
        }
        drawText(img, font, b.label, b.x + (b.w - tw) / 2, b.y + b.h / 2 + size * 0.35f - (b.sub.empty() ? 0 : 11), size, FG);
        if (!b.sub.empty()) drawText(img, font, b.sub, b.x + (b.w - font.width(b.sub, 14)) / 2, b.y + 62, 14, b.on ? WHITE : DIM);
    }
    if (dialog == CROP_DIALOG) {
        const int x0 = cropX, y0 = cropY;
        for (int y = 0; y < cropView.h; y++)
            for (int x = 0; x < cropView.w; x++) {
                const uint8_t *q = &cropView.px[((size_t)y * cropView.w + x) * 4];
                const float fx = (x + 0.5f) / cropView.w, fy = (y + 0.5f) / cropView.h;
                const bool in = fx >= crop.x && fx <= crop.x + crop.w && fy >= crop.y && fy <= crop.y + crop.h;
                const int k = in ? 100 : 35;
                uint8_t *d = &img.px[((size_t)(y0 + y) * img.w + x0 + x) * 4];
                for (int i = 0; i < 3; i++) d[i] = (q[i] * q[3] + 128 * (255 - q[3])) / 255 * k / 100;
            }
        const float l = cropX + crop.x * cropW, t = cropY + crop.y * cropH, r = l + crop.w * cropW, b = t + crop.h * cropH;
        img.fill(strokePath({{{l, t}, {r, t}, {r, b}, {l, b}}}, 2, true), ACC);
        for (Pt q : {Pt{l, t}, Pt{r, t}, Pt{r, b}, Pt{l, b}}) { img.rect(q.x - 9, q.y - 9, 18, 18, ACC, 3); img.rect(q.x - 6, q.y - 6, 12, 12, WHITE, 2); }
    }
    if (toastTime > 0 && dialog != CROP_DIALOG) {
        const float tw = font.width(toast, 18);
        const float x = CX + (CW - tw) / 2;
        img.rect(x - 17, CY + CH - 55, tw + 34, 40, EDGE, 8);
        img.rect(x - 16, CY + CH - 54, tw + 32, 38, PANEL, 7);
        drawText(img, font, toast, x, CY + CH - 29, 18, FG);
    }
    if (showCursor) {
        const Pt c = cursor;
        const Poly arrow = {{c.x, c.y}, {c.x, c.y + 24}, {c.x + 7, c.y + 18}, {c.x + 17, c.y + 17}};
        img.fill({arrow}, WHITE);
        img.fill(strokePath({arrow}, 2, true), {0, 0, 0, 255});
    }
    return true;
}
