// Pictures in designs: decoding, importing and the desktop app's photo filters.
#pragma once
#include "doc.hpp"

// PNG, JPEG (turned upright by its EXIF tag) or WebP. maxSide > 0 shrinks to fit.
bool decodePicture(const std::string &bytes, Image &out, int maxSide = 0);
// Re-encodes a picture file as the data: URL stored in a design (max 2048 px, no camera metadata).
bool importPicture(const std::string &bytes, std::string &dataUrl, int &w, int &h);

// The filtered picture of an image element with half-size copies, or nullptr if it cannot be read.
const std::vector<Image> *elementPicture(const Json &e);
void drawImageElement(Image &img, const std::vector<Image> &levels, const Json &e, float ox, float oy, float z);

struct Crop { float x = 0, y = 0, w = 1, h = 1; };
Crop cropOf(const Json &e);
// Same rule as the desktop app: the pixels that stay do not move or change scale.
void setCrop(Json &e, Crop c);

double filterValue(const Json &e, const char *key); // with the desktop defaults
void setFilter(Json &e, const char *key, double v); // drops "fl" when everything is default
extern const int FILTER_PRESETS;
const char *filterPresetName(int i);
void applyFilterPreset(Json &e, int i);
int filterPresetOf(const Json &e); // -1 = custom
