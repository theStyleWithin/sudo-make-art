#ifdef __SWITCH__
#include "app.hpp"
#include <SDL.h>
#include <algorithm>
#include <sys/stat.h>
#include <switch.h>

static bool switchKeyboard(const char *title, const std::string &initial, std::string &out) {
    SwkbdConfig kbd;
    char buf[1024] = {0};
    if (R_FAILED(swkbdCreate(&kbd, 0))) return false;
    swkbdConfigMakePresetDefault(&kbd);
    swkbdConfigSetHeaderText(&kbd, title);
    swkbdConfigSetInitialText(&kbd, initial.c_str());
    swkbdConfigSetStringLenMax(&kbd, 200);
    swkbdConfigSetReturnButtonFlag(&kbd, 1);
    const Result rc = swkbdShow(&kbd, buf, sizeof buf);
    swkbdClose(&kbd);
    if (R_FAILED(rc)) return false;
    out = buf;
    return true;
}

int main(int, char **) {
    plInitialize(PlServiceType_User);
    PlFontData sys;
    Font font;
    const bool haveFont = R_SUCCEEDED(plGetSharedFontByType(&sys, PlSharedFontType_Standard)) &&
        font.load(std::vector<uint8_t>((uint8_t *)sys.address, (uint8_t *)sys.address + sys.size));
    plExit();
    if (!haveFont || SDL_Init(SDL_INIT_VIDEO) != 0) return 1;
    SDL_Window *win = SDL_CreateWindow("Sudo Make Art", 0, 0, SCREEN_W, SCREEN_H, 0);
    SDL_Renderer *ren = SDL_CreateRenderer(win, -1, SDL_RENDERER_ACCELERATED | SDL_RENDERER_PRESENTVSYNC);
    SDL_Texture *tex = SDL_CreateTexture(ren, SDL_PIXELFORMAT_ABGR8888, SDL_TEXTUREACCESS_STREAMING, SCREEN_W, SCREEN_H);
    if (!win || !ren || !tex) return 1;

    padConfigureInput(1, HidNpadStyleSet_NpadStandard);
    PadState pad;
    padInitializeDefault(&pad);
    hidInitializeTouchScreen();
    mkdir("sdmc:/switch", 0777);

    {
        App app("sdmc:/switch/SudoMakeArt", font, switchKeyboard);
        mkdir("sdmc:/switch/SudoMakeArt/pictures", 0777);
        app.pictureDirs = {"sdmc:/switch/SudoMakeArt/pictures", "sdmc:/Nintendo/Album"};
        Image screen;
        u64 then = armGetSystemTick();
        const std::pair<u64, unsigned> map[] = {
            {HidNpadButton_A, BTN_A}, {HidNpadButton_B, BTN_B}, {HidNpadButton_X, BTN_X}, {HidNpadButton_Y, BTN_Y},
            {HidNpadButton_L, BTN_L}, {HidNpadButton_R, BTN_R}, {HidNpadButton_ZL, BTN_ZL}, {HidNpadButton_ZR, BTN_ZR},
            {HidNpadButton_Plus, BTN_PLUS}, {HidNpadButton_Minus, BTN_MINUS}, {HidNpadButton_Left, BTN_LEFT},
            {HidNpadButton_Up, BTN_UP}, {HidNpadButton_Right, BTN_RIGHT}, {HidNpadButton_Down, BTN_DOWN}};
        while (appletMainLoop() && !app.quit) {
            SDL_Event ev;
            while (SDL_PollEvent(&ev))
                if (ev.type == SDL_QUIT) app.quit = true;
            padUpdate(&pad);
            Input in;
            const u64 down = padGetButtonsDown(&pad), held = padGetButtons(&pad);
            for (auto &m : map) {
                if (down & m.first) in.down |= m.second;
                if (held & m.first) in.held |= m.second;
            }
            const HidAnalogStickState l = padGetStickPos(&pad, 0), r = padGetStickPos(&pad, 1);
            in.stickL = {l.x / 32767.0f, -l.y / 32767.0f};
            in.stickR = {r.x / 32767.0f, -r.y / 32767.0f};
            HidTouchScreenState touch = {0};
            if (hidGetTouchScreenStates(&touch, 1)) {
                in.touches = touch.count > 2 ? 2 : touch.count;
                for (int i = 0; i < in.touches; i++) in.t[i] = {(float)touch.touches[i].x, (float)touch.touches[i].y};
            }
            const u64 now = armGetSystemTick();
            in.dt = std::min(0.05f, armTicksToNs(now - then) / 1e9f);
            then = now;
            app.update(in);
            if (app.draw(screen)) SDL_UpdateTexture(tex, nullptr, screen.px.data(), SCREEN_W * 4);
            SDL_RenderCopy(ren, tex, nullptr, nullptr);
            SDL_RenderPresent(ren);
        }
        app.shutdown();
    }
    SDL_DestroyTexture(tex);
    SDL_DestroyRenderer(ren);
    SDL_DestroyWindow(win);
    SDL_Quit();
    return 0;
}
#endif
