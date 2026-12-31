// Small JSON tree. The open document IS this tree, so fields this port does not
// understand (filters, shadows, curves...) survive an open + save.
#pragma once
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <memory>
#include <string>
#include <utility>
#include <vector>

struct Json {
    enum Type { NUL, BOOL, NUM, STR, ARR, OBJ };
    Type type = NUL;
    bool b = false;
    double n = 0;
    std::string s;
    // Long strings (pictures) are shared, so copying the tree for undo stays cheap.
    std::shared_ptr<const std::string> blob;
    std::vector<Json> a;
    std::vector<std::pair<std::string, Json>> o;

    Json() = default;
    Json(bool v) : type(BOOL), b(v) {}
    Json(double v) : type(NUM), n(v) {}
    Json(int v) : type(NUM), n(v) {}
    Json(const char *v) : type(STR), s(v) {}
    Json(const std::string &v) : type(STR), s(v) { share(); }
    const std::string &text() const { return blob ? *blob : s; }
    void share() {
        if (s.size() > 1024) { blob = std::make_shared<const std::string>(std::move(s)); s.clear(); }
    }
    bool operator==(const Json &r) const {
        return type == r.type && b == r.b && n == r.n && (blob && blob == r.blob ? true : text() == r.text()) && a == r.a && o == r.o;
    }
    void erase(const std::string &k) {
        for (size_t i = 0; i < o.size(); i++)
            if (o[i].first == k) { o.erase(o.begin() + i); return; }
    }
    static Json array() { Json j; j.type = ARR; return j; }
    static Json object() { Json j; j.type = OBJ; return j; }

    const Json *find(const std::string &k) const {
        for (auto &p : o) if (p.first == k) return &p.second;
        return nullptr;
    }
    Json &operator[](const std::string &k) {
        if (type == NUL) type = OBJ;
        for (auto &p : o) if (p.first == k) return p.second;
        o.emplace_back(k, Json());
        return o.back().second;
    }
    double num(const std::string &k, double d = 0) const {
        const Json *j = find(k);
        return j && j->type == NUM && std::isfinite(j->n) ? j->n : d;
    }
    std::string str(const std::string &k, const std::string &d = "") const {
        const Json *j = find(k);
        return j && j->type == STR ? j->text() : d;
    }
    bool flag(const std::string &k) const {
        const Json *j = find(k);
        return j && ((j->type == BOOL && j->b) || (j->type == NUM && j->n != 0));
    }

    static void quote(const std::string &v, std::string &out) {
        out += '"';
        for (unsigned char c : v) {
            if (c == '"' || c == '\\') { out += '\\'; out += (char)c; }
            else if (c == '\n') out += "\\n";
            else if (c < 32) { char t[8]; snprintf(t, sizeof t, "\\u%04x", c); out += t; }
            else out += (char)c;
        }
        out += '"';
    }
    void dump(std::string &out) const {
        switch (type) {
        case NUL: out += "null"; break;
        case BOOL: out += b ? "true" : "false"; break;
        case NUM: { char t[32]; snprintf(t, sizeof t, "%.12g", std::isfinite(n) ? n : 0.0); out += t; break; }
        case STR: quote(text(), out); break;
        case ARR:
            out += '[';
            for (size_t i = 0; i < a.size(); i++) { if (i) out += ','; a[i].dump(out); }
            out += ']'; break;
        case OBJ:
            out += '{';
            for (size_t i = 0; i < o.size(); i++) { if (i) out += ','; quote(o[i].first, out); out += ':'; o[i].second.dump(out); }
            out += '}'; break;
        }
    }
    std::string dump() const { std::string r; dump(r); return r; }

    static bool parse(const std::string &text, Json &out) {
        const char *p = text.c_str(), *end = p + text.size();
        if (!value(p, end, out, 0)) return false;
        ws(p, end);
        return p == end;
    }

private:
    static void ws(const char *&p, const char *end) {
        while (p < end && (*p == ' ' || *p == '\n' || *p == '\r' || *p == '\t')) p++;
    }
    static void utf8(unsigned c, std::string &s) {
        if (c < 0x80) s += (char)c;
        else if (c < 0x800) { s += (char)(0xC0 | c >> 6); s += (char)(0x80 | (c & 63)); }
        else if (c < 0x10000) { s += (char)(0xE0 | c >> 12); s += (char)(0x80 | ((c >> 6) & 63)); s += (char)(0x80 | (c & 63)); }
        else { s += (char)(0xF0 | c >> 18); s += (char)(0x80 | ((c >> 12) & 63)); s += (char)(0x80 | ((c >> 6) & 63)); s += (char)(0x80 | (c & 63)); }
    }
    static bool hex4(const char *&p, const char *end, unsigned &v) {
        if (end - p < 4) return false;
        v = 0;
        for (int i = 0; i < 4; i++, p++) {
            char c = *p;
            int d = c >= '0' && c <= '9' ? c - '0' : (c | 32) >= 'a' && (c | 32) <= 'f' ? (c | 32) - 'a' + 10 : -1;
            if (d < 0) return false;
            v = v * 16 + d;
        }
        return true;
    }
    static bool string(const char *&p, const char *end, std::string &s) {
        if (p >= end || *p != '"') return false;
        for (p++; p < end && *p != '"';) {
            if (*p != '\\') { s += *p++; continue; }
            if (++p >= end) return false;
            char c = *p++;
            if (c == 'n') s += '\n';
            else if (c == 't') s += '\t';
            else if (c == 'r') s += '\r';
            else if (c == 'b') s += '\b';
            else if (c == 'f') s += '\f';
            else if (c == 'u') {
                unsigned u, lo;
                if (!hex4(p, end, u)) return false;
                if (u >= 0xD800 && u < 0xDC00 && end - p >= 6 && p[0] == '\\' && p[1] == 'u') {
                    p += 2;
                    if (!hex4(p, end, lo)) return false;
                    u = 0x10000 + ((u - 0xD800) << 10) + (lo - 0xDC00);
                }
                utf8(u, s);
            } else s += c;
        }
        if (p >= end) return false;
        p++;
        return true;
    }
    static bool value(const char *&p, const char *end, Json &v, int depth) {
        ws(p, end);
        if (p >= end || depth > 64) return false;
        if (*p == '{' || *p == '[') {
            bool obj = *p++ == '{';
            v = obj ? object() : array();
            char close = obj ? '}' : ']';
            ws(p, end);
            if (p < end && *p == close) { p++; return true; }
            for (;;) {
                std::string key;
                if (obj) {
                    ws(p, end);
                    if (!string(p, end, key)) return false;
                    ws(p, end);
                    if (p >= end || *p++ != ':') return false;
                }
                Json child;
                if (!value(p, end, child, depth + 1)) return false;
                if (obj) v.o.emplace_back(std::move(key), std::move(child));
                else v.a.push_back(std::move(child));
                ws(p, end);
                if (p >= end) return false;
                if (*p == ',') { p++; continue; }
                return *p++ == close;
            }
        }
        if (*p == '"') {
            v.type = STR;
            if (!string(p, end, v.s)) return false;
            v.share();
            return true;
        }
        if (!strncmp_(p, end, "true")) { v = Json(true); return true; }
        if (!strncmp_(p, end, "false")) { v = Json(false); return true; }
        if (!strncmp_(p, end, "null")) { v = Json(); return true; }
        char *q;
        double d = strtod(p, &q);
        if (q == p) return false;
        p = q;
        v = Json(d);
        return true;
    }
    static int strncmp_(const char *&p, const char *end, const char *lit) {
        const char *q = p;
        while (*lit) if (q >= end || *q++ != *lit++) return 1;
        p = q;
        return 0;
    }
};
