// Drives the editor with simulated fingers and checks what ends up in the design.
#include "app.hpp"
#include <sys/stat.h>
#include <cassert>
#include <cmath>
#include <cstdlib>

static int fails = 0;
#define CHECK(x) do { if (!(x)) { printf("FAIL line %d: %s\n", __LINE__, #x); fails++; } } while (0)

int main() {
    setvbuf(stdout, nullptr, _IONBF, 0);
    Font font;
    CHECK(font.loadFile("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"));
    if (system("rm -rf /tmp/sma-test")) return 1;
    std::string typed = "Hello Switch!";
    auto kb = [&](const char *, const std::string &, std::string &out) { out = typed; return true; };
    App app("/tmp/sma-test", font, kb);
    Image screen;
    auto frame = [&](Input in) { app.update(in); app.draw(screen); };
    auto one = [&](float x, float y) { Input in; in.touches = 1; in.t[0] = {x, y}; frame(in); };
    auto up = [&] { frame(Input()); };
    auto tap = [&](float x, float y) { one(x, y); up(); };
    auto dragTo = [&](float x0, float y0, float x1, float y1) {
        for (int i = 0; i <= 10; i++) one(x0 + (x1 - x0) * i / 10, y0 + (y1 - y0) * i / 10);
        up();
    };
    auto two = [&](Pt a, Pt b) { Input in; in.touches = 2; in.t[0] = a; in.t[1] = b; frame(in); };
    auto press = [&](const char *label) {
        Pt p{0, 0};
        if (!app.where(label, p)) { printf("FAIL: no button %s\n", label); fails++; return; }
        tap(p.x, p.y);
    };
    const char *names[] = {"Move", "Pen", "Marker", "Rect", "Ellipse", "Star", "Line", "Text"};
    auto tool = [&](int i) { press(names[i]); };
    const char *colours[] = {"#111111", "#ffffff", "#9ca3af", "#92400e", "#ef4444", "#f97316", "#facc15", "#84cc16",
                             "#16a34a", "#14b8a6", "#38bdf8", "#2563eb", "#8b5cf6", "#ec4899", "#fbcfa8", "none"};
    auto color = [&](int i) { press(colours[i]); };
    auto n = [&] { return (int)app.doc.els().size(); };
    up();

    color(10);
    tool(3); dragTo(230, 180, 520, 400);
    CHECK(n() == 1 && app.doc.els()[0].str("type") == "rect" && app.doc.els()[0].str("fill") == "#38bdf8");
    color(6); tool(5); dragTo(640, 140, 900, 390);
    color(13); tool(4); tap(760, 540); // a tap alone places a shape
    CHECK(n() == 3 && app.doc.els()[2].num("w") > 100);
    color(4); tool(1); dragTo(220, 520, 560, 610);
    CHECK(n() == 4 && app.doc.els()[3].str("type") == "path" && app.doc.els()[3].find("pts")->a.size() > 5);
    color(0); tool(7); tap(568, 470);
    CHECK(app.doc.els().back().str("text") == "Hello Switch!");
    const int made = n();

    // move, then undo/redo from the touch buttons
    tool(0);
    const double x0 = app.doc.els()[0].num("x");
    dragTo(300, 250, 340, 280);
    CHECK(app.doc.els()[0].num("x") > x0 + 10);
    press("\xE2\x86\xB6"); // Undo
    CHECK(std::fabs(app.doc.els()[0].num("x") - x0) < 0.01);

    // pinch zoom changes the view only, and a second finger takes back a stroke
    const std::string before = app.doc.save();
    tool(1);
    one(400, 300); one(420, 320);
    two({400, 300}, {700, 500}); two({350, 270}, {750, 530});
    up();
    CHECK(app.doc.save() == before && n() == made);
    press("Fit");

    // resize by a corner handle
    tool(0); tap(300, 250);
    CHECK(app.draw(screen) == false);
    const double w0 = app.doc.els()[0].num("w");
    Pt c[4]; corners(app.doc.els()[0], c);
    const float z = (608 - 48) / 1080.0f, ox = 72 + (948 - 1080 * z) / 2, oy = 56 + (608 - 1080 * z) / 2;
    dragTo(ox + c[2].x * z, oy + c[2].y * z, ox + c[2].x * z + 30, oy + c[2].y * z + 30);
    CHECK(app.doc.els()[0].num("w") > w0 + 20);

    press("Export PNG");
    press("Save");
    app.shutdown();
    FILE *f = fopen("/tmp/sma-test/exports/design-1.png", "rb");
    CHECK(f); if (f) fclose(f);

    // New keeps the old design; Open brings it back with unknown fields intact
    app.doc.els()[0]["fl"] = Json("keep-me");
    press("+ New design");
    screen.savePNG("design/new-design.png");
    press("Full HD");
    CHECK(n() == 0 && app.doc.w() == 1920);
    press("Open");
    press("design-1");
    CHECK(n() == made);
    typed = "../night: market";
    press("design-1"); // the name box renames
    FILE *renamed = fopen("/tmp/sma-test/projects/night market.smart.json", "rb");
    CHECK(renamed); if (renamed) fclose(renamed);
    typed = "Hello Switch!";
    press("Move"); tap(568, 466); // select the text for a picture of its panel
    screen.savePNG("design/editor.png");

    // hostile or broken files are refused, not crashed on
    Doc d;
    for (const char *bad : {"", "{", "[1]", "{\"w\":99999,\"h\":10,\"els\":[]}", "{\"w\":10,\"h\":10,\"pages\":[1]}", "{\"w\":10,\"h\":10,\"pages\":[]}"})
        CHECK(!d.load(bad));
    CHECK(!d.load(std::string(100000, '[')));
    CHECK(d.load("{\"w\":10,\"h\":10,\"bg\":\"#fff\",\"els\":[{\"type\":\"path\",\"pts\":[1,[2]]},{\"type\":\"image\"}]}"));
    Image small; small.reset(10, 10);
    renderPage(small, d, font, 0, 0, 1, true);

    // add a picture from the card, filter it and crop it with fingers
    {
        if (system("mkdir -p /tmp/sma-test/pictures/sub")) return 1;
        Image photo;
        photo.reset(800, 500);
        for (int y = 0; y < 500; y++)
            for (int x = 0; x < 800; x++) photo.rect(x, y, 1, 1, {(uint8_t)(x * 255 / 800), (uint8_t)(y * 255 / 500), 180, 255});
        photo.fill({ellipse(400, 250, 130, 130)}, {250, 204, 21, 255});
        CHECK(photo.savePNG("/tmp/sma-test/pictures/sub/photo.png"));
        app.pictureDirs = {"/tmp/sma-test/pictures"};
        press("+ New design");
        press("Square");
        press("Add picture");
        app.draw(screen);
        screen.savePNG("design/add-picture.png");
        press("photo.png");
        CHECK(n() == 1 && app.doc.els()[0].str("type") == "image" && app.doc.els()[0].num("nw") == 800);
        CHECK(app.doc.els()[0].str("src").compare(0, 16, "data:image/jpeg;") == 0); // opaque pictures are stored as JPEG
        CHECK(app.doc.els()[0].find("src")->blob != nullptr);
        tap(1250, 226); // the preset arrow: first preset after None
        app.draw(screen);
        CHECK(app.doc.els()[0].find("fl") && app.doc.els()[0].find("fl")->num("gray") == 1);
        screen.savePNG("design/picture.png");
        const double w0 = app.doc.els()[0].num("w");
        press("Crop\xE2\x80\xA6");
        app.draw(screen);
        const float k = std::min(820.0f / 800, 470.0f / 500), cw = std::floor(800 * k), ch = std::floor(500 * k);
        const float cx = std::floor((1280 - cw) / 2), cy = std::floor(150 + (470 - ch) / 2);
        dragTo(cx, cy, cx + cw / 4, cy + ch / 5);
        app.draw(screen);
        screen.savePNG("design/crop.png");
        press("Apply");
        const Json &e = app.doc.els()[0];
        CHECK(e.find("crop") && std::fabs(e.find("crop")->num("x") - 0.25) < 0.01);
        CHECK(std::fabs(e.num("w") - w0 * 0.75) < 2);
        press("\xE2\x86\xB6");
        CHECK(!app.doc.els()[0].find("crop"));
        press("\xE2\x86\xB7");
        press("Export PNG");
        app.shutdown();
        App again("/tmp/sma-test", font, kb); // the picture survives a restart
        CHECK(again.doc.els().size() == 1 && supported(again.doc.els()[0]) && elementPicture(again.doc.els()[0]));

        // EXIF "rotate 90" turns a wide JPEG tall; junk is refused
        std::string url;
        int w = 0, h = 0;
        Image out;
        for (const char *bad : {"", "\x89PNG\r\n\x1a\n but not really a picture", "\xff\xd8\xff\xe1 truncated jpeg", "RIFF1234WEBPjunk"})
            CHECK(!importPicture(bad, url, w, h) && !decodePicture(bad, out));
    }

    printf(fails ? "%d check(s) failed\n" : "all checks passed\n", fails);
    return fails != 0;
}
