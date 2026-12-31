// The editor. It only sees fingers, controller state and an image to draw into,
// so the same code runs on the Switch and in the PC test harness.
#pragma once
#include "picture.hpp"
#include <functional>

enum { BTN_A = 1, BTN_B = 2, BTN_X = 4, BTN_Y = 8, BTN_L = 16, BTN_R = 32, BTN_ZL = 64, BTN_ZR = 128,
       BTN_PLUS = 256, BTN_MINUS = 512, BTN_LEFT = 1024, BTN_UP = 2048, BTN_RIGHT = 4096, BTN_DOWN = 8192 };

struct Input {
    int touches = 0;
    Pt t[2] = {{0, 0}, {0, 0}};
    unsigned down = 0, held = 0; // controller: newly pressed, held
    Pt stickL{0, 0}, stickR{0, 0}; // -1..1, +y is down
    float dt = 1.0f / 60;
};

const int SCREEN_W = 1280, SCREEN_H = 720;

class App {
public:
    // keyboard(title, initial, result) returns false when cancelled.
    typedef std::function<bool(const char *, const std::string &, std::string &)> Keyboard;
    App(const std::string &dir, const Font &font, Keyboard kb);
    void update(const Input &in);
    bool draw(Image &screen); // false when nothing changed since the last call
    void shutdown();          // autosave
    bool quit = false;
    std::vector<std::string> pictureDirs; // searched by Add picture, with subfolders
    Doc doc;
    bool where(const std::string &label, Pt &centre); // for the test harness

private:
    enum Tool { SELECT, PEN, MARKER, RECT, ELLIPSE, STAR, LINE, TEXT };
    enum Drag { NONE, PAN, MOVE, RESIZE, ROTATE, ENDPOINT, STROKE, CREATE, CROP, PINCH, IGNORE };
    enum Style { PLAIN, TOOL, LABEL, HEADING, SWATCH, CARD, THUMB, BLOCK };
    struct Button { float x, y, w, h; std::string label; std::function<void()> act; bool on = false; Style style = PLAIN; int id = 0; std::string sub; };

    std::string dir, name; // name: project file name without extension
    const Font &font;
    Keyboard keyboard;
    Tool tool = SELECT;
    Drag drag = NONE;
    int sel = -1, handle = 0, target = 0 /*fill, outline, page*/, openPage = 0, category = 0;
    std::string color = "#8b5cf6";
    int adjust = 0; // which filter the panel changes
    Crop crop, cropStart;
    Image cropView; // the whole picture, for the crop window
    float cropX = 0, cropY = 0, cropW = 0, cropH = 0;
    std::vector<std::string> pictures;
    std::vector<Image> thumbs;
    float penSize = 10, zoom = 0.5f, ox = 0, oy = 0;
    Pt cursor{640, 360}, start{0, 0}, last{0, 0}, anchor{0, 0};
    bool showCursor = false, wasDown = false, dirty = true, canvasDirty = true, unsaved = false;
    float idle = 0, toastTime = 0, tapTime = 10, pinchDist = 0;
    int tapEl = -1;
    std::string toast;
    Json orig, before;
    Poly stroke;
    std::vector<Json> undoS, redoS;
    std::vector<std::string> files;
    std::vector<Button> buttons;
    enum Dialog { NO_DIALOG, NEW_DIALOG, OPEN_DIALOG, PICTURE_DIALOG, CROP_DIALOG } dialog = NO_DIALOG;
    Image canvas;

    Json *selected();
    Pt toPage(Pt s) const { return {(s.x - ox) / zoom, (s.y - oy) / zoom}; }
    Pt toScreen(Pt p) const { return {ox + p.x * zoom, oy + p.y * zoom}; }
    Pt rotateKnob(const Json &e) const;
    void fit();
    void zoomAt(Pt s, float factor);
    void say(const std::string &m) { toast = m; toastTime = 3; dirty = true; }
    void changed() { dirty = canvasDirty = true; }
    void push(const Json &snapshot);
    void commitFrom(const Json &snapshot);
    void edit(const std::function<void()> &f);
    void undo();
    void redo();
    void press(Pt s);
    void move(Pt s);
    void release();
    void cancelGesture();
    void setLine(Json &e, Pt a, Pt b);
    void addText(Pt p);
    void editText();
    void del();
    void copy();
    void order(int d);
    void paintColor(const std::string &c);
    void resizeValue(int d);
    void opacityValue(int d);
    float sizeValue();

    bool writeFile(const std::string &path, const std::string &data);
    void save(bool tell);
    void autosave();
    std::string freeName();
    void newDesign(int w, int h);
    void openList();
    void openFile(const std::string &n);
    void exportPNG();
    void pictureList();
    void loadThumbs();
    void addPicture(const std::string &path);
    void openCrop();
    void stepFilter(int d);
    void picturePanel(const std::function<void(float, float, float, float, const std::string &, std::function<void()>)> &add);
    void buildButtons();
    void renameDesign();
    void drawIcon(Image &img, int tool, float x, float y, Color c);
};
