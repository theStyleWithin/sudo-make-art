#include "app.hpp"
#include <algorithm>
#include <cmath>
#include <dirent.h>
#include <sys/stat.h>

static const float PI = 3.14159265f;
static const float CX = 96, CY = 64, CW = 944, CH = 656; // canvas area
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

void App::push(const std::string &s) {
    undoS.push_back(s);
    if (undoS.size() > 60) undoS.erase(undoS.begin());
    redoS.clear();
}
void App::commitFrom(const std::string &s) {
    if (doc.save() == s) return;
    push(s);
    unsaved = true;
    idle = 0;
}
void App::edit(const std::function<void()> &f) {
    const std::string s = doc.save();
    f();
    commitFrom(s);
    changed();
}
void App::undo() {
    if (undoS.empty()) return;
    redoS.push_back(doc.save());
    doc.load(undoS.back()); undoS.pop_back();
    sel = -1; unsaved = true; idle = 0; changed();
}
void App::redo() {
    if (redoS.empty()) return;
    undoS.push_back(doc.save());
    doc.load(redoS.back()); redoS.pop_back();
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
    if (!keyboard("Type your words", "", t) || t.empty()) return;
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
    if (!e || e->str("type") != "text" || !keyboard("Change the words", e->str("text"), t) || t.empty()) return;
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
        if (s.x >= b.x && s.x < b.x + b.w && s.y >= b.y && s.y < b.y + b.h) {
            auto act = b.act; // the list is rebuilt by the action
            if (act) act();
            dirty = true;
            return;
        }
    }
    if (dialog != NO_DIALOG || s.x < CX || s.x >= CX + CW || s.y < CY) return;
    const Pt p = toPage(s);
    before = doc.save();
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
    if (drag == PAN) { ox += s.x - last.x; oy += s.y - last.y; changed(); }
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
            } else { (*e)["w"] = Json(w); (*e)["h"] = Json(h); }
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
        doc.load(before);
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

// ---------- interface ----------
void App::buildButtons() {
    buttons.clear();
    auto add = [&](float x, float y, float w, float h, const std::string &label, std::function<void()> act, bool on = false) {
        buttons.push_back({x, y, w, h, label, act, on, -1});
    };
    if (dialog != NO_DIALOG) {
        add(0, 0, SCREEN_W, SCREEN_H, "", nullptr); // swallow taps outside
        add(340, 80, 600, 560, "", nullptr);
        if (dialog == NEW_DIALOG) {
            const struct { const char *n; int w, h; } sizes[] = {{"Square  1080 x 1080", 1080, 1080}, {"Wide  1920 x 1080", 1920, 1080},
                {"Tall  1080 x 1920", 1080, 1920}, {"Thumbnail  1280 x 720", 1280, 720}, {"Small  512 x 512", 512, 512}};
            for (int i = 0; i < 5; i++) { const int w = sizes[i].w, h = sizes[i].h; add(390, 150 + i * 80, 500, 68, sizes[i].n, [=] { newDesign(w, h); }); }
        } else {
            for (int i = 0; i < 6 && openPage * 6 + i < (int)files.size(); i++) {
                const std::string n = files[openPage * 6 + i];
                add(390, 140 + i * 68, 500, 60, n, [=] { openFile(n); });
            }
            if (openPage > 0) add(390, 560, 120, 60, "Prev", [this] { openPage--; });
            if ((openPage + 1) * 6 < (int)files.size()) add(520, 560, 120, 60, "Next", [this] { openPage++; });
        }
        add(730, 560, 160, 60, "Cancel", [this] { dialog = NO_DIALOG; changed(); });
        return;
    }
    const std::string pageLabel = std::to_string(doc.cur() + 1) + "/" + std::to_string(doc.pageCount());
    const struct { const char *n; float w; std::function<void()> f; } top[] = {
        {"New", 96, [this] { dialog = NEW_DIALOG; }}, {"Open", 96, [this] { openList(); }},
        {"Save", 96, [this] { save(true); }}, {"Export", 120, [this] { exportPNG(); }},
        {"Undo", 110, [this] { undo(); }}, {"Redo", 110, [this] { redo(); }}, {"Fit", 80, [this] { fit(); }},
        {"<", 72, [this] { doc.goPage(doc.cur() - 1); sel = -1; changed(); }}, {"page", 88, nullptr},
        {">", 72, [this] { doc.goPage(doc.cur() + 1); sel = -1; changed(); }},
        {"+Page", 110, [this] { edit([this] { doc.addPage(); sel = -1; }); }},
        {"Quit", 90, [this] { quit = true; }}};
    float x = 70;
    for (const auto &t : top) {
        add(x + 2, 4, t.w - 4, 56, std::string(t.n) == "page" ? pageLabel : t.n, t.f);
        x += t.w;
    }
    const char *tools[] = {"Move", "Pen", "Marker", "Box", "Circle", "Star", "Line", "Text"};
    for (int i = 0; i < 8; i++)
        add(6, CY + 4 + i * 81, 84, 75, tools[i], [this, i] { tool = (Tool)i; if (tool != SELECT) sel = -1; changed(); }, tool == i);

    const char *targets[] = {"Fill", "Edge", "Page"};
    for (int i = 0; i < 3; i++) add(1046 + i * 77, 70, 74, 50, targets[i], [this, i] { target = i; changed(); }, target == i);
    for (int i = 0; i < 16; i++) {
        add(1046 + i % 4 * 57, 128 + i / 4 * 57, 54, 54, "", [this, i] { paintColor(PALETTE[i]); }, color == PALETTE[i]);
        buttons.back().swatch = i;
    }
    add(1046, 362, 60, 58, "-", [this] { resizeValue(-1); });
    add(1112, 362, 100, 58, std::string(selected() && selected()->str("type") != "text" && selected()->str("type") != "line" && selected()->str("type") != "path" ? "Edge " : "Size ") + std::to_string((int)std::lround(sizeValue())), nullptr);
    add(1218, 362, 56, 58, "+", [this] { resizeValue(1); });
    if (Json *e = selected()) {
        add(1046, 426, 60, 58, "-", [this] { opacityValue(-1); });
        add(1112, 426, 100, 58, std::to_string((int)std::lround(e->num("opacity", 1) * 100)) + "%", nullptr);
        add(1218, 426, 56, 58, "+", [this] { opacityValue(1); });
        add(1046, 494, 111, 52, "Copy", [this] { copy(); });
        add(1163, 494, 111, 52, "Delete", [this] { del(); });
        add(1046, 550, 111, 52, "Raise", [this] { order(1); });
        add(1163, 550, 111, 52, "Lower", [this] { order(-1); });
        if (e->str("type") == "text") {
            add(1046, 606, 228, 52, "Change words", [this] { editText(); });
            add(1046, 662, 111, 52, "Bold", [this] { edit([this] { Json &t = *selected(); t["bold"] = Json(!t.flag("bold")); }); }, e->flag("bold"));
            add(1163, 662, 111, 52, "Italic", [this] { edit([this] { Json &t = *selected(); t["italic"] = Json(!t.flag("italic")); }); }, e->flag("italic"));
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
        canvas.clear({55, 58, 70, 255});
        const float w = doc.w() * zoom, h = doc.h() * zoom;
        const std::string bg = doc.page().str("bg", "#ffffff");
        const int x0 = std::max(CX, std::floor(ox)), y0 = std::max(CY, std::floor(oy));
        const int x1 = std::min(CX + CW, std::ceil(ox + w)), y1 = std::min(CY + CH, std::ceil(oy + h));
        if (x1 > x0 && y1 > y0) {
            canvas.clip(x0, y0, x1 - x0, y1 - y0);
            if (bg == "transparent") {
                canvas.clear({255, 255, 255, 255});
                for (int y = y0; y < y1; y += 16)
                    for (int x = x0 + ((y - y0) / 16 % 2) * 16; x < x1; x += 32) canvas.rect(x, y, 16, 16, {212, 212, 212, 255});
            } else canvas.clear(parseColor(bg, {255, 255, 255, 255}));
            renderPage(canvas, doc, font, ox, oy, zoom, true);
        }
    }
    img = canvas;
    img.noClip();
    img.clip(CX, CY, CW, CH);
    const Color white{255, 255, 255, 255}, accent{139, 92, 246, 255};
    if (!stroke.empty()) {
        Poly p;
        for (Pt q : stroke) p.push_back(toScreen(q));
        img.fill(strokePath({p}, std::max(1.0f, (tool == MARKER ? penSize * 3 : penSize) * zoom), false), parseColor(color), tool == MARKER ? 0.45f : 1);
    }
    if (Json *e = selected()) {
        Pt c[4];
        corners(*e, c);
        for (Pt &q : c) q = toScreen(q);
        auto knob = [&](Pt q) { img.fill({ellipse(q.x, q.y, 14, 14)}, white); img.fill({ellipse(q.x, q.y, 10, 10)}, accent); };
        if (e->str("type") == "line") {
            const float r = e->num("rot") * PI / 180, hw = e->num("w") / 2, x = e->num("x") + hw, y = e->num("y");
            knob(toScreen({x - std::cos(r) * hw, y - std::sin(r) * hw}));
            knob(toScreen({x + std::cos(r) * hw, y + std::sin(r) * hw}));
        } else {
            img.fill(strokePath({{c[0], c[1], c[2], c[3]}}, 2, true), accent);
            const Pt top = rotateKnob(*e), a{(c[0].x + c[1].x) / 2, (c[0].y + c[1].y) / 2}, b{(c[2].x + c[3].x) / 2, (c[2].y + c[3].y) / 2};
            const bool above = std::hypot(top.x - a.x, top.y - a.y) < std::hypot(top.x - b.x, top.y - b.y);
            img.fill(strokePath({{above ? a : b, top}}, 2, false), accent);
            knob(top);
            for (Pt q : c) knob(q);
        }
    }
    img.noClip();
    img.rect(0, 0, SCREEN_W, CY, {30, 32, 40, 255});
    img.rect(0, CY, CX, CH, {30, 32, 40, 255});
    img.rect(CX + CW, CY, SCREEN_W - CX - CW, CH, {30, 32, 40, 255});
    img.fill(font.outline("SMA", 24, 8, 40, true, false), accent);

    for (const Button &b : buttons) {
        if (dialog != NO_DIALOG && b.w == SCREEN_W) { img.rect(0, 0, SCREEN_W, SCREEN_H, {0, 0, 0, 160}); continue; }
        if (b.swatch >= 0) {
            if (b.on) img.rect(b.x - 2, b.y - 2, b.w + 4, b.h + 4, white, 12);
            const std::string c = PALETTE[b.swatch];
            img.rect(b.x + 2, b.y + 2, b.w - 4, b.h - 4, c == "none" ? white : parseColor(c), 10);
            if (c == "none") img.fill(strokePath({{{b.x + 10, b.y + b.h - 10}, {b.x + b.w - 10, b.y + 10}}}, 5, false), {239, 68, 68, 255});
            continue;
        }
        const bool panel = dialog != NO_DIALOG && b.w == 600;
        img.rect(b.x, b.y, b.w, b.h, panel ? Color{30, 32, 40, 255} : b.on ? accent : b.act ? Color{58, 62, 78, 255} : Color{40, 43, 54, 255}, 10);
        const float fs = dialog != NO_DIALOG ? 28 : 22, tw = font.width(b.label, fs);
        drawText(img, font, b.label, b.x + (b.w - tw) / 2, b.y + b.h / 2 + fs * 0.35f, fs, white);
    }
    if (dialog != NO_DIALOG)
        drawText(img, font, dialog == NEW_DIALOG ? "New design" : files.empty() ? "No saved designs yet" : "Open a design", 390, 122, 30, white);
    if (toastTime > 0) {
        const float tw = font.width(toast, 24);
        img.rect(CX + (CW - tw) / 2 - 20, SCREEN_H - 70, tw + 40, 48, {0, 0, 0, 210}, 24);
        drawText(img, font, toast, CX + (CW - tw) / 2, SCREEN_H - 38, 24, white);
    }
    if (showCursor) {
        const Pt c = cursor;
        img.fill({{{c.x, c.y}, {c.x, c.y + 28}, {c.x + 8, c.y + 21}, {c.x + 20, c.y + 20}}}, white);
        img.fill(strokePath({{{c.x, c.y}, {c.x, c.y + 28}, {c.x + 8, c.y + 21}, {c.x + 20, c.y + 20}}}, 2, true), {0, 0, 0, 255});
    }
    return true;
}
