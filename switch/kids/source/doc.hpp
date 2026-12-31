// The Sudo Make Art design format (*.smart.json): {w,h,pages:[{bg,els}],cur}.
#pragma once
#include "gfx.hpp"
#include "json.hpp"

const int MAX_SIDE = 4096;

struct Doc {
    Json j;
    void create(int w, int h, const std::string &bg);
    bool load(const std::string &text); // false if it is not a design this port can hold
    std::string save() const { return j.dump(); }
    int w() const { return (int)j.num("w", 1080); }
    int h() const { return (int)j.num("h", 1080); }
    int cur() const { return (int)j.num("cur", 0); }
    int pageCount() const;
    Json &page();
    std::vector<Json> &els();
    void goPage(int i);
    void addPage();
    Json newElement(const std::string &type);
};

// Does this port draw the element, or only keep it in the file?
bool supported(const Json &e);
// The element's box corners and hit test, in page pixels.
void corners(const Json &e, Pt out[4]);
bool hit(const Json &e, Pt p, float slack);
// Sets a text element's height from its lines, as the desktop app does.
void layoutText(Json &e);
// Draws the current page with page (0,0) at (ox,oy), scaled by z.
void renderPage(Image &img, Doc &d, const Font &font, float ox, float oy, float z, bool placeholders);
