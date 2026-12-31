// Drives the editor with simulated fingers and checks what ends up in the design.
#include "app.hpp"
#include <cassert>
#include <cmath>
#include <cstdlib>

static int fails = 0;
#define CHECK(x) do { if (!(x)) { printf("FAIL line %d: %s\n", __LINE__, #x); fails++; } } while (0)

int main() {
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
    auto tool = [&](int i) { tap(48, 105 + i * 81); };
    auto color = [&](int i) { tap(1073 + i % 4 * 57, 155 + i / 4 * 57); };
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
    tap(70 + 96 + 96 + 96 + 120 + 55, 32); // Undo
    CHECK(std::fabs(app.doc.els()[0].num("x") - x0) < 0.01);

    // pinch zoom changes the view only, and a second finger takes back a stroke
    const std::string before = app.doc.save();
    tool(1);
    one(400, 300); one(420, 320);
    two({400, 300}, {700, 500}); two({350, 270}, {750, 530});
    up();
    CHECK(app.doc.save() == before && n() == made);
    tap(70 + 96 + 96 + 96 + 120 + 110 + 110 + 40, 32); // Fit

    // resize by a corner handle
    tool(0); tap(300, 250);
    CHECK(app.draw(screen) == false);
    const double w0 = app.doc.els()[0].num("w");
    Pt c[4]; corners(app.doc.els()[0], c);
    const float z = (656 - 48) / 1080.0f, ox = 96 + (944 - 1080 * z) / 2, oy = 64 + (656 - 1080 * z) / 2;
    dragTo(ox + c[2].x * z, oy + c[2].y * z, ox + c[2].x * z + 30, oy + c[2].y * z + 30);
    CHECK(app.doc.els()[0].num("w") > w0 + 20);
    screen.savePNG("design/editor.png");

    tap(70 + 96 + 96 + 96 + 60, 32); // Export
    tap(70 + 96 + 96 + 48, 32);      // Save
    app.shutdown();
    FILE *f = fopen("/tmp/sma-test/exports/design-1.png", "rb");
    CHECK(f); if (f) fclose(f);

    // New keeps the old design; Open brings it back with unknown fields intact
    app.doc.els()[0]["fl"] = Json("keep-me");
    tap(70 + 48, 32); tap(640, 184);
    CHECK(n() == 0);
    app.draw(screen);
    tap(70 + 96 + 48, 32);
    screen.savePNG("design/open.png");
    tap(640, 170);
    CHECK(n() == made);

    // hostile or broken files are refused, not crashed on
    Doc d;
    for (const char *bad : {"", "{", "[1]", "{\"w\":99999,\"h\":10,\"els\":[]}", "{\"w\":10,\"h\":10,\"pages\":[1]}", "{\"w\":10,\"h\":10,\"pages\":[]}"})
        CHECK(!d.load(bad));
    CHECK(!d.load(std::string(100000, '[')));
    CHECK(d.load("{\"w\":10,\"h\":10,\"bg\":\"#fff\",\"els\":[{\"type\":\"path\",\"pts\":[1,[2]]},{\"type\":\"image\"}]}"));
    Image small; small.reset(10, 10);
    renderPage(small, d, font, 0, 0, 1, true);

    printf(fails ? "%d check(s) failed\n" : "all checks passed\n", fails);
    return fails != 0;
}
