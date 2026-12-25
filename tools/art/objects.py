"""Paints the small objects of the game as reliefs: a height map per shape, lit from
the upper left, warm light and cool shade, dark contour. Same light as the coins,
crates and gems in jungle-loot.webp.
    python3 tools/art/objects.py [preview.png]
Writes attached_assets/world-objects.webp and client/src/game/renderer/objectTable.ts.
"""
import sys, math
import numpy as np
from multiprocessing import Pool
from PIL import Image, ImageDraw
from scipy import ndimage as nd

S = 4          # pixels per game unit in the sheet
Q = 2          # finer while painting
K = S * Q
rgb = lambda h: np.array([int(h[i:i+2], 16) for i in (1, 3, 5)], float) / 255
rng = np.random.default_rng(5)
LIGHT = np.array([-.48, -.68, .56]); LIGHT /= np.linalg.norm(LIGHT)

class Art:
    def __init__(s, w, h, wrap=False):
        s.w, s.h, s.wrap = w, h, wrap
        s.px = np.zeros((h * K, w * K, 4))
    # --- shapes, all in game units -------------------------------------
    def mask(s, draw):
        im = Image.new('L', (s.w * K, s.h * K)); draw(ImageDraw.Draw(im), lambda *p: [v * K for v in p])
        return np.asarray(im, float) / 255
    def poly(s, *pts):
        return s.mask(lambda d, k: d.polygon(k(*[v for p in pts for v in p]), fill=255))
    def oval(s, x, y, a, b=None):
        b = a if b is None else b
        return s.mask(lambda d, k: d.ellipse(k(x - a, y - b, x + a, y + b), fill=255))
    def box(s, x, y, w, h, r=2):
        return s.mask(lambda d, k: d.rounded_rectangle(k(x, y, x + w, y + h), r * K, fill=255))
    def tube(s, pts, r):
        """Distance to a polyline: mask and round height at once."""
        yy, xx = np.mgrid[0:s.h * K, 0:s.w * K]; xx = xx / K; yy = yy / K
        best = np.full(xx.shape, 1e9)
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            dx, dy = x1 - x0, y1 - y0; n = dx * dx + dy * dy or 1
            t = np.clip(((xx - x0) * dx + (yy - y0) * dy) / n, 0, 1)
            best = np.minimum(best, np.hypot(xx - x0 - t * dx, yy - y0 - t * dy))
        return np.clip((r - best) * K + .5, 0, 1), np.sqrt(np.clip(r * r - best * best, 0, None))
    # --- light ----------------------------------------------------------
    def put(s, m, top, low=None, bevel=2.5, dome=0, height=None, gloss=.5, grain=0, line='#2a1630', width=1.1,
            shade=1, hot=None, texture=None):
        """One material. bevel: width of the rounded edge, dome: bulge of the whole."""
        low = low or top
        pad = 3 * K if s.wrap else 0
        mm = np.pad(m, ((pad, pad), (0, 0)), 'wrap') if pad else m
        hh = height
        if hh is None:
            d = nd.distance_transform_edt(np.pad(mm > .5, 1))[1:-1, 1:-1] / K
            b = np.clip(d / max(bevel, .01), 0, 1)
            hh = np.sqrt(1 - (1 - b) ** 2) * bevel * .8
            if dome:
                D = d.max(); u = np.clip(d / D, 0, 1); hh = hh + np.sqrt(1 - (1 - u) ** 2) * dome
        elif pad:
            hh = np.pad(hh, ((pad, pad), (0, 0)), 'wrap')
        if texture is not None:
            hh = hh + (np.pad(texture, ((pad, pad), (0, 0)), 'wrap') if pad else texture)
        hh = nd.gaussian_filter(hh, .28 * K)
        gy, gx = np.gradient(hh * K)
        n = np.dstack([-gx, -gy, np.ones_like(gx)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
        lit = n @ LIGHT
        half = LIGHT + np.array([0, 0, 1]); half /= np.linalg.norm(half)
        spec = np.clip(n @ half, 0, 1) ** 38 * gloss
        rim = np.clip(n @ np.array([.62, .7, .1]), 0, 1) ** 2.4 * .34
        if pad:
            lit, spec, rim = (a[pad:-pad] for a in (lit, spec, rim))
        yy = np.linspace(0, 1, s.h * K)[:, None]
        ys = np.where(m.max(1) > .5)[0]
        if len(ys): yy = np.clip((np.arange(s.h * K)[:, None] - ys[0]) / max(1, ys[-1] - ys[0]), 0, 1)
        base = rgb(top) * (1 - yy[..., None]) + rgb(low) * yy[..., None]
        flat = LIGHT[2]
        up = np.clip((lit - flat) / (1 - flat), 0, 1)[..., None]
        down = np.clip((flat - lit) / (flat + .45), 0, 1)[..., None] * shade
        col = base + (np.array([1, .97, .82]) - base) * up * .62
        col = col * (1 - down * (1 - np.array([.34, .24, .42])))
        col = col + rim[..., None] * np.array([1, .72, .5]) * .7
        if grain:
            big = nd.zoom(rng.random((s.h // 2 + 2, s.w // 2 + 2)), 2 * K, order=3)[:s.h * K, :s.w * K]
            fine = nd.gaussian_filter(rng.random(m.shape), 1.1); fine = (fine - fine.mean()) / fine.std()
            col = col * (1 + (big[..., None] - .5) * grain * .5 + fine[..., None] * grain * .06)
        if hot is not None:
            col = col + hot[..., None] * (rgb('#fff0a8') - col)
        col = np.clip(col + spec[..., None] * np.array([1, .98, .9]), 0, 1)
        if width:
            out = np.pad(m > .5, ((pad, pad), (0, 0)), 'wrap') if pad else m > .5
            d = nd.distance_transform_edt(~out) / K
            if pad: d = d[pad:-pad]
            s.over(np.dstack([np.broadcast_to(rgb(line), m.shape + (3,)), np.clip((width - d) * K * .6 + .5, 0, 1)]))
        s.over(np.dstack([col, m]))
        return s
    def over(s, src):
        a = src[..., 3:]; b = s.px[..., 3:]
        o = a + b * (1 - a)
        s.px[..., :3] = np.where(o > 0, (src[..., :3] * a + s.px[..., :3] * b * (1 - a)) / np.maximum(o, 1e-6), 0)
        s.px[..., 3:] = o
    def shadow(s, m, dx=.8, dy=1.4, blur=1.2, a=.5):
        """Shadow of a part on what lies below it."""
        m = nd.gaussian_filter(nd.shift(m, (dy * K, dx * K)), blur * K) * a * (s.px[..., 3] > .5)
        s.px[..., :3] *= 1 - m[..., None] * np.array([.75, .82, .6])
    def image(s):
        p = s.px.copy(); p[..., :3] *= p[..., 3:]
        p = p.reshape(s.h * S, Q, s.w * S, Q, 4).mean((1, 3))
        p[..., :3] /= np.maximum(p[..., 3:], 1e-6)
        return Image.fromarray((np.clip(p, 0, 1) * 255).round().astype('uint8'), 'RGBA')

GOLD = ('#ffd34a', '#e98a12'); INK = '#4a1f0c'
def gold(a, m, bevel=2.2, **k): return a.put(m, *GOLD, bevel=bevel, gloss=.75, line=INK, **k)
def wave(x, f, amp, ph=0): return np.sin(x * f + ph) * amp
def grid(a): yy, xx = np.mgrid[0:a.h * K, 0:a.w * K]; return xx / K, yy / K

def note(top='#ffe27a', low='#f0931c', line=INK, stone=True):
    """A quaver cast in gold, standing free like the stars. In pale metal the concerts tint it."""
    a = Art(38, 46); x, y = grid(a)
    t = np.radians(-24); u = (x - 13.4) * np.cos(t) + (y - 34.4) * np.sin(t); v = -(x - 13.4) * np.sin(t) + (y - 34.4) * np.cos(t)
    q = np.hypot(u / 10.6, v / 8); head = np.clip((1 - q) * 8 * K + .5, 0, 1)
    stem = a.poly((19, 5.4), (23.6, 5.4), (23.6, 34), (18.4, 34)); stem = np.maximum(stem, a.oval(21.3, 5.6, 2.3))
    flag = a.poly(*smooth((21, 5), (25.6, 11), (32, 15.4), (35, 22), (33.6, 29.4), (31.2, 30.6), (31.6, 24.6), (28.6, 20), (21, 17)))
    a.put(np.maximum.reduce([head, stem, flag]), top, low, bevel=3.4, dome=2.4, gloss=.95, line=line, width=1.9)
    if stone:
        a.put(np.clip((1 - np.hypot(u / 5.4, v / 3.9)) * 4 * K + .5, 0, 1), '#5ce0ff', '#1c68d8', bevel=2.2, dome=1.2, gloss=1, line='#7a3208', width=.9)
    return a
def pad():
    a = Art(34, 12)
    gold(a, a.box(2, 5.5, 30, 5, 2.4), 1.8)
    m = a.box(1.5, 1.5, 31, 7, 3.5); a.put(m, '#ff6a4a', '#c21f2c', bevel=3, dome=1, gloss=.8, line='#4a0c18')
    a.put(a.poly((17, 2.4), (22.5, 5), (17, 7.6), (11.5, 5)), '#fff0b0', '#ffc03a', bevel=1.2, width=.5, line='#7a1420')
    return a
def coil():
    a = Art(24, 12, True)
    for k in range(-1, 3):
        y = k * 6
        for back in (1, 0):
            pts = [(2.6 + 18.8 * i / 14, y + (3 if back else 0) + (3 if not back else -3) * i / 14 + (1.5 if back else -1.5) * 0) for i in range(15)]
            m, h = a.tube(pts, 1.5)
            a.put(m, *(('#9aa6c0', '#7a86a8') if back else ('#f4f8ff', '#b8c4de')), height=h, gloss=.8, line='#28304e', width=.7)
    return a
def base():
    a = Art(34, 9)
    a.put(a.poly((3, 9), (6, 2.4), (28, 2.4), (31, 9)), '#8d98b8', '#4d5678', bevel=1.8, line='#1f2440')
    gold(a, a.box(4.6, 1.4, 24.8, 3.6, 1.8), 1.4); return a
def switch(down):
    a = Art(36, 16); t = 8.8 if down else 4.4
    a.put(a.poly((9.5, 13), (9.5, t + 3), (26.5, t + 3), (26.5, 13)), '#1f9ad8', '#0c4a90', bevel=1.6, line='#0a2450')
    a.put(a.oval(18, t + 3.2, 9, 3.6), '#8df0ff' if not down else '#5ec8e0', '#1f9ad8', bevel=2.6, dome=.8, gloss=.9, line='#0a2450')
    gold(a, a.poly((2, 15.2), (5, 10.4), (31, 10.4), (34, 15.2)), 1.9)
    for x in (7, 29): a.put(a.oval(x, 13, 1.1), '#fff6c0', '#c06a10', bevel=1, width=.4, line=INK)
    return a
def gate():
    a = Art(36, 32, True); x, y = grid(a)
    for i in range(3):
        x0 = 4.5 + 9 * i
        tex = .22 * np.sin(x * 5 + 1.6 * np.sin(y * 2 * math.pi / 32 + i * 2)) + .1 * np.sin(x * 11 + i)
        a.put(a.mask(lambda d, k: d.rectangle(k(x0 + .3, 0, x0 + 8.7, 32), fill=255)), '#b8733a', '#b8733a', bevel=1.5, grain=.5, texture=tex, line='#3a1c10', width=.6)
    for x0 in (1, 31):
        a.put(a.mask(lambda d, k: d.rectangle(k(x0, 0, x0 + 4, 32), fill=255)), '#7c88aa', '#7c88aa', bevel=1.4, line='#1c2242')
    b = a.box(1.4, 12, 33.2, 8, 2); a.shadow(b); a.put(b, '#96a4c8', '#4c577c', bevel=1.7, line='#1c2242')
    for px in (6, 30): a.put(a.oval(px, 16, 1.9), '#ffe68a', '#d07a14', bevel=1.8, width=.6, line=INK)
    return a
def lock():
    a = Art(28, 30)
    m, h = a.tube([(8, 14), (8, 8.5), (9.8, 5), (14, 3.4), (18.2, 5), (20, 8.5), (20, 14)], 2)
    a.put(m, '#f2f6ff', '#9aa8c8', height=h, line='#1c2242')
    gold(a, a.box(3.6, 11.4, 20.8, 16.4, 4), 3)
    a.put(a.poly((14, 14), (19.4, 18.4), (14, 25.6), (8.6, 18.4)), '#8df0ff', '#0f6fc0', bevel=2.4, gloss=1, line='#0a2450', width=.9)
    return a
def thorns():
    a = Art(36, 64, True); P = 2 * math.pi / 64
    paths = [(0, 9.5, '#8a5a34', 3.6), (2.1, 9, '#6d7a34', 3.3), (4.2, 8.5, '#a06a3c', 3.4)]
    for lo in (0, 16, 32, 48):
        for ph, amp, col, r in paths:
            pts = [(18 + amp * math.sin(P * y * 1 + ph + (lo > 100)), y) for y in range(lo - 3, lo + 20, 2)]
            m, h = a.tube(pts, r)
            low = '#4a2f1c' if col != '#6d7a34' else '#37491c'
            a.put(m, col, col, height=h, gloss=.18, grain=.7, line='#22120c', width=.8)
    for i in range(13):
        y = 2.5 + i * 4.9; s = -1 if i % 2 else 1; ph = paths[i % 3]
        x = 18 + ph[1] * math.sin(P * y + ph[0]) + s * 2
        a.put(a.poly((x, y - 1.7), (x + s * 6.5, y - 3.2), (x, y + 1.7)), '#ffe2b4', '#c06038', bevel=.9, line='#2a120c', width=.7)
    for i in range(6): leaf(a, 18 + 12.5 * math.sin(i * 2.4), 6 + i * 10.5, 5.2, i * 1.9, '#8ccb3c', '#2f7a2c')
    return a
def leaf(a, x, y, r, ang, top, low):
    pts = []
    for i in range(24):
        t = i / 23; w = math.sin(t * math.pi) ** .8 * .42
        pts.append((t * 2 - 1, w))
    pts += [(px, -w) for px, w in reversed(pts)]
    c, s = math.cos(ang), math.sin(ang)
    P = [(x + r * (px * c - w * s), y + r * (px * s + w * c)) for px, w in pts]
    m = a.poly(*P); a.shadow(m, a=.35); a.put(m, top, low, bevel=1.5, dome=.4, gloss=.35, line='#123a18', width=.7)
    v, h = a.tube([(x - r * .8 * c, y - r * .8 * s), (x + r * .8 * c, y + r * .8 * s)], .35)
    a.over(np.dstack([np.broadcast_to(rgb('#e2ff9a'), v.shape + (3,)), v * .75]))
def vine(weed=False):
    a = Art(32, 64, True); P = 2 * math.pi / 64
    cols = ('#58b894', '#1c7a72') if weed else ('#7fb83c', '#3f7d28')
    for ph, r in ((0, 2.1), (2.6, 1.6)):
        m, h = a.tube([(16 + 3.4 * math.sin(P * y + ph), y) for y in range(-4, 69, 2)], r)
        a.put(m, cols[0], cols[0], height=h, gloss=.3, line='#12361c', width=.8)
    for i in range(8):
        s = -1 if i % 2 else 1; y = 4 + i * 8
        leaf(a, 16 + s * 7.4 + 3.2 * math.sin(P * y), y, 6.2, (.5 if s > 0 else math.pi - .5), *(('#8fe8c0', '#1c8a7a') if weed else ('#a4e04a', '#2f8a34')))
    return a
def rope():
    a = Art(12, 32, True)
    for k in range(-1, 6):
        y = k * 6.4
        m, h = a.tube([(2.6, y + 5.2), (4.6, y + 3.4), (7.4, y + 1), (9.4, y - .8)], 2.3)
        a.put(m, '#eebf74', '#eebf74', height=h * .9, gloss=.15, grain=.6, line='#5a3414', width=.6)
    return a
def knot():
    a = Art(20, 22)
    a.put(a.poly((6, 12), (14, 12), (16.4, 21), (13, 19), (10, 21.4), (7, 19), (3.6, 21)), '#e2ae62', '#9a6428', bevel=1.2, grain=.6, line='#5a3414')
    m, h = a.tube([(5.6, 7.5), (14.4, 9.5)], 4.6); a.put(m, '#f2c67e', '#b87a38', height=h * .8, grain=.5, gloss=.2, line='#5a3414')
    m, h = a.tube([(5.4, 10.4), (14.6, 6.4)], 1.7); a.put(m, '#ffe0a0', '#d09a50', height=h, gloss=.2, line='#7a4a1c', width=.6)
    return a
def ring():
    a = Art(28, 30); pts = [(14 + 9.6 * math.cos(t), 16 + 9.6 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 40)]
    m, h = a.tube(pts, 2.5); a.put(m, '#f4c484', '#c07a38', height=h, gloss=.6, grain=.4, line='#4a240c')
    gold(a, a.box(10.8, 1.4, 6.4, 7, 2), 1.7); return a
def arrow(top=None, low=None):
    """Up. A golden arrow without a tile behind it."""
    a = Art(28, 30); m = a.poly((14, 2.4), (25.6, 14.6), (19, 14.6), (19, 27.4), (9, 27.4), (9, 14.6), (2.4, 14.6))
    a.put(m, *((top, low) if top else GOLD), bevel=2.8, dome=1.6, gloss=.85, line=DARK if top else INK, width=1.6); return a
def bounce():
    """Springy block: a stuffed cushion on coils over a wooden box."""
    a = Art(36, 36); x, y = grid(a)
    a.put(a.box(2, 20, 32, 14.4, 3), *WOOD, bevel=2.4, dome=1, grain=.5, line=DARK, width=1.4, texture=np.sin(y * 2.4 + np.sin(x * .3)) * .16)
    a.put(a.box(1.4, 18.4, 33.2, 4.6, 2), *GOLD, bevel=1.9, gloss=.7, line=INK, width=.9)
    for q in (9.4, 18, 26.6):
        m, h = a.tube([(q - 3.6, 18.6), (q + 3.6, 16.2), (q - 3.6, 13.8), (q + 3.6, 11.4)], 1.25); a.put(m, '#e4ecff', '#7c88b0', height=h, gloss=.9, line=DARK, width=.7)
    a.put(a.box(1.2, 1.8, 33.6, 11, 5.4), '#ff7a5e', '#c42c46', bevel=4.6, dome=2, gloss=.8, line='#4a0c20', width=1.5)
    for q in (10, 18, 26): m, h = a.tube([(q, 3.6), (q, 11)], .5); a.put(m, '#8a1a34', height=h, width=0)
    a.put(a.oval(14, 7, 1.5), '#ffe68a', '#e09028', bevel=1.3, width=.4); a.put(a.oval(22, 7, 1.5), '#ffe68a', '#e09028', bevel=1.3, width=.4); return a
def pipe_top():
    a = Art(72, 26); x, _y = grid(a)
    round_ = 36 * np.sqrt(np.clip(1.06 - ((x - 36) / 34.5) ** 2, 0, 2))
    m = a.box(2, 5, 68, 19, 3); a.put(m, '#e8ecf4', '#aeb6c8', height=round_ + np.clip(nd.distance_transform_edt(m > .5) / K, 0, 2.4), gloss=.5, line='#26304c')
    for y, h in ((1.4, 6), (20, 4.6)):
        m = a.box(1.2, y, 69.6, h, 2.2); gold(a, m, height=round_ * .8 + np.sqrt(np.clip(1 - ((_y - y - h / 2) / (h / 2)) ** 2, 0, 1)) * 2.4)
    return a
def pipe_body():
    a = Art(72, 32, True); x, y = grid(a)
    m = a.mask(lambda d, k: d.rectangle(k(6, 0, 66, 32), fill=255))
    band = .7 * np.exp(-((y - 16) / 1.1) ** 2) * -1
    a.put(m, '#dfe4ee', '#dfe4ee', height=34 * np.sqrt(np.clip(1.06 - ((x - 36) / 30.5) ** 2, 0, 2)) + band, gloss=.45, grain=.35, line='#26304c')
    for px in (13, 24, 36, 48, 59): a.put(a.oval(px, 24.4, 1.3 if px in (13, 59) else 1.7, 1.7), '#ffffff', '#8d96ac', bevel=1.4, width=.5, line='#3a4460')
    return a
def pole():
    a = Art(12, 32, True); m = a.mask(lambda d, k: d.rectangle(k(3, 0, 9, 32), fill=255))
    a.put(m, '#ffe08a', '#ffe08a', bevel=3, gloss=.7, line=INK)
    for y in (3, 11, 19, 27):
        t, h = a.tube([(3, y + 3), (9, y - 1.5)], 1.1); a.put(np.minimum(t, m), '#ffffff', '#ffffff', height=h * .4, gloss=.2, line='#c07a20', width=.4)
    return a
def foot():
    a = Art(36, 16)
    a.put(a.poly((3, 15), (8, 7), (28, 7), (33, 15)), '#a08cc8', '#4c3c7c', bevel=2.2, grain=.4, line='#1e1238')
    gold(a, a.box(8.6, 2.6, 18.8, 6, 2.6), 2.2); return a
def ball():
    a = Art(18, 18); gold(a, a.oval(9, 9, 7.2), 5, dome=3); return a
def star():
    a = Art(34, 34); P = [(17 + (15 if i % 2 == 0 else 7.2) * math.sin(i * math.pi / 5), 18 - (15 if i % 2 == 0 else 7.2) * math.cos(i * math.pi / 5)) for i in range(10)]
    gold(a, a.poly(*P), 5, dome=1.4)
    a.put(a.oval(17, 18, 3.8), '#9af4ff', '#1580c8', bevel=3, gloss=1, line='#7a3a08', width=.9); return a
def cloth():
    a = Art(66, 40); m = a.poly((1, 2), (64, 2), (54, 20), (64, 38), (1, 38))
    a.put(m, '#f6f6f6', '#dcdce4', bevel=1.2, gloss=.1, line='#2a1630', grain=.25)
    for y in (5.4, 34.6):
        t, h = a.tube([(1.5, y), (62.5 if y < 20 else 62.5, y)], .9); a.put(np.minimum(t, m), '#ffe07a', '#ffc23a', height=h, line='#a05a10', width=.3)
    return a
def spikes():
    a = Art(36, 34)
    for x, h, w in ((9.5, 22, 7), (26.5, 22, 7), (18, 30, 8.6)):
        P = [(x - w / 2 - .6, 31), (x, 31 - h), (x + w / 2 + .6, 31)]
        m = a.poly(*P); X, Y = grid(a); d = np.clip(1 - (Y - (31 - h)) / (h * .55), 0, 1)
        side = 6 * np.clip(1 - np.abs(X - x) / (w / 2 + .6) * h / np.maximum(Y - 31 + h, .5), 0, 1)
        a.put(m, '#dfe6f6', '#6c7698', height=side, gloss=.7, line='#1a1230')
        a.over(np.dstack([np.broadcast_to(rgb('#ff3b2f'), m.shape + (3,)), m * d ** .7 * .92]))
        t, _ = a.tube([(x - w * .1, 31 - h * .72), (x - w * .23, 31 - h * .4)], .5); a.over(np.dstack([np.ones(t.shape + (3,)), t * .8]))
    a.put(a.poly((1.4, 33), (3.6, 27.4), (10, 29), (18, 26.6), (26, 29), (32.4, 27.4), (34.6, 33)), '#6a4a5c', '#2c1a30', bevel=1.9, grain=.8, line='#160c1c')
    return a
def warn():
    a = Art(30, 28); a.put(a.poly((15, 2.4), (27.6, 24.6), (2.4, 24.6)), '#ff5a40', '#c81c20', bevel=2.4, line='#3a0a10')
    a.put(a.poly((15, 7.8), (23.2, 22), (6.8, 22)), '#fff09a', '#ffbe2a', bevel=1, line='#7a1010', width=.7)
    m = np.maximum(a.poly((13.4, 11.6), (16.6, 11.6), (15.9, 17.4), (14.1, 17.4)), a.oval(15, 19.7, 1.35)); a.put(m, '#5a1420', '#3a0a18', bevel=.6, width=0); return a
def gem():
    a = Art(34, 34); T = [(9, 5), (25, 5), (32, 13), (17, 31.5), (2, 13)]
    a.put(a.poly(*T), '#3cc8ff', '#1058d0', bevel=1.2, line='#081c5c', width=1.5)
    f = [((9, 5), (17, 5), (11.5, 13), '#d8ffff'), ((17, 5), (22.5, 13), (11.5, 13), '#8ff4ff'), ((17, 5), (25, 5), (22.5, 13), '#c4fbff'),
         ((9, 5), (11.5, 13), (2, 13), '#7ce8ff'), ((25, 5), (32, 13), (22.5, 13), '#38b0f4'),
         ((2, 13), (11.5, 13), (17, 31.5), '#2fb6f8'), ((11.5, 13), (22.5, 13), (17, 31.5), '#5cdcff'), ((22.5, 13), (32, 13), (17, 31.5), '#1668dc')]
    for p, q, r, c in f: a.put(a.poly(p, q, r), c, c, bevel=.7, gloss=.35, width=0)
    a.put(a.poly((8, 7), (10.6, 7), (6.6, 12), (4.6, 12)), '#ffffff', '#ffffff', bevel=.3, width=0); return a
def plank():
    a = Art(34, 20); x, y = grid(a)
    a.put(a.box(1.5, 1.5, 31, 16, 2.6), '#e8a254', '#8a4a26', bevel=1.8, grain=.6, texture=.25 * np.sin(y * 3.1 + 1.2 * np.sin(x * .32)), line='#35160c')
    a.put(a.box(2.2, 1.8, 29.6, 3.4, 1.5), '#fff0b0', '#ffd070', bevel=1.2, width=0)
    for px in (6.4, 27.6): a.put(a.oval(px, 10.6, 1.9), '#ffe68a', '#c87414', bevel=1.7, width=.6, line=INK)
    return a
def bell():
    a = Art(34, 34); a.put(a.oval(17, 27.6, 3.6), '#ff9a4a', '#a83a14', bevel=3, line=INK)
    P = [(4.5, 25.6), (7.6, 21.6), (8.6, 14), (11, 8.6), (17, 6), (23, 8.6), (25.4, 14), (26.4, 21.6), (29.5, 25.6)]
    gold(a, a.poly(*P), 6, dome=1.5); gold(a, a.box(3.6, 22.8, 26.8, 4.4, 2.2), 1.9); gold(a, a.oval(17, 5, 3), 2.4); return a
def clock():
    a = Art(36, 38); gold(a, a.box(14.6, 1.6, 6.8, 6, 2), 1.8)
    for s in (-1, 1): m, h = a.tube([(18 + s * 9.6, 8.6), (18 + s * 12.6, 5.6)], 2.3); gold(a, m, height=h)
    gold(a, a.oval(18, 21, 15), 3); a.put(a.oval(18, 21, 10.9), '#ffffff', '#cfe4ff', bevel=1, line='#5a2a0c', gloss=.2)
    for k in range(12): t = k * math.pi / 6; a.put(a.oval(18 + 8.6 * math.sin(t), 21 - 8.6 * math.cos(t), .9 if k % 3 == 0 else .5), '#4a2a80', '#4a2a80', width=0)
    for t, l, r in ((.4, 5.2, 1.2), (2.2, 7.4, .9)): m, h = a.tube([(18, 21), (18 + l * math.sin(t), 21 - l * math.cos(t))], r); a.put(m, '#e8304a', '#a01030', height=h, width=.4, line='#4a0818')
    a.put(a.oval(18, 21, 1.8), *GOLD, bevel=1.6, width=.4, line=INK); return a
def sign(w):
    """A carved plank on a post, small enough to be part of the wayside."""
    a = Art(w, 28); x, y = grid(a)
    a.put(a.poly((3, 4), (w - 13, 2.6), (w - 2.4, 13.4), (w - 12, 24.8), (2.2, 23.8), (4, 14)), '#c99058', '#865230', bevel=2.4, dome=1, grain=.6, line=DARK, width=1.3,
        texture=np.sin(y * 1.5 + 1.5 * np.sin(x * .08)) * .13)
    for q in (8.4, w - 16): a.put(a.oval(q, 13.6, 1.2), '#6a4a34', '#2c1a12', bevel=1, width=.3)
    return a
def edge():
    """Mind the edge: two weathered boards on a stick beside the water."""
    a = Art(22, 34); x, y = grid(a); m, h = a.tube([(11, 11), (10.4, 32)], 1.8); a.put(m, '#a8754a', '#5e3a22', height=h, line=DARK, width=1)
    a.put(a.poly((11, 1.8), (20.4, 11.4), (11, 20.8), (1.8, 11.2)), '#d8a266', '#96603a', bevel=2, grain=.6, line=DARK, width=1.2, texture=np.sin(y * 2 + x * .2) * .12)
    m = np.maximum(a.poly((9.8, 6), (12.4, 6), (11.9, 12.4), (10.3, 12.4)), a.oval(11.1, 15, 1.3)); a.put(m, '#5a2a1c', '#3a1810', bevel=.6, width=0); return a
def spent():
    a = Art(36, 36); a.put(a.box(2, 2, 32, 32, 5), '#a98a72', '#5e4a4c', bevel=3, gloss=.3, grain=.5, line='#241418')
    a.put(a.box(6, 6, 24, 24, 3), '#6c5a5c', '#443640', bevel=1.4, gloss=.1, grain=.5, line='#241418')
    for px in (5.6, 30.4):
        for py in (5.6, 30.4): a.put(a.oval(px, py, 1.5), '#e8d2b0', '#7a5a44', bevel=1.3, width=.5, line='#241418')
    return a
def hoop(top, low):
    a = Art(64, 64); pts = [(32 + 26.5 * math.cos(t), 32 + 26.5 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 72)]
    m, h = a.tube(pts, 3.6); a.put(m, top, low, height=h, gloss=.7, line='#2a1230')
    for i in range(8):
        t = i * math.pi / 4 + .2; q, k = a.tube([(32 + 26.5 * math.cos(t + d), 32 + 26.5 * math.sin(t + d)) for d in (-.13, 0, .13)], 3.6)
        a.put(np.minimum(q, m), '#fff6da', '#ffdca0', height=k, gloss=.5, line='#2a1230', width=.3)
    return a
def emitter():
    a = Art(40, 12); a.put(a.box(1.5, 2, 37, 9, 3.6), '#6c78a8', '#2c3460', bevel=2, line='#10142e')
    a.put(a.box(5, 3.2, 30, 3.4, 1.7), '#ffffff', '#d8f4ff', bevel=1.2, line='#1c2450', width=.6); return a
def wheel():
    a = Art(152, 152); C = 76
    for i in range(18):
        t = i * math.pi / 9; c, s = math.cos(t), math.sin(t); R = lambda x, y: (C + x * c - y * s, C + x * s + y * c)
        a.put(a.poly(R(-10, -58), R(-5, -73), R(6, -73), R(11, -58)), '#ffe0a0', '#e08a3a', bevel=2, line='#2a1230')
    a.put(a.oval(C, C, 62), '#ee8a44', '#a83c2c', bevel=4, grain=.5, line='#2a1230', width=1.6)
    a.put(a.oval(C, C, 50), '#5a2c44', '#2c1430', bevel=1.5, line='#1a0a20')
    for i in range(12): t = i * math.pi / 6; gold(a, a.oval(C + 56 * math.sin(t), C - 56 * math.cos(t), 3), 2.6, width=.8)
    return a
def grin():
    a = Art(104, 104); C = 52
    a.put(a.oval(C, C, 49), '#ff9a3c', '#b8283c', bevel=5, dome=14, gloss=.5, grain=.35, line='#2a0c24', width=1.6)
    for s in (-1, 1):
        x = C + 4 + s * 17
        a.put(a.oval(x, 45, 13.4, 14.4), '#fffdf0', '#ffe2a8', bevel=3, dome=2, line='#2a0c24', width=1.4)
        a.put(a.oval(x + 4, 47.4, 7), '#5a1a5c', '#200a30', bevel=3, dome=1, gloss=.9, width=.5); a.put(a.oval(x + 6, 43.6, 2.2), '#ffffff', '#ffffff', width=0)
        m, h = a.tube([(x - 13, 32 + s * 4), (x + 13, 32 - s * 4)], 3.8); a.put(m, '#7a1c34', '#4a0c24', height=h, line='#2a0c24')
    a.put(a.poly((24, 66), (52, 71), (86, 64), (80, 82), (56, 91), (32, 84)), '#4a0a2c', '#200618', bevel=1, line='#2a0c24', width=1.4)
    for i in range(6): x = 30 + i * 9.4; y = 67.4 + 2.6 * math.sin(i * .7); a.put(a.poly((x - 4.6, y), (x + 4.6, y + .6), (x + .3, y + 10)), '#fffbe6', '#ffd9a0', bevel=1.8, line='#2a0c24', width=.6)
    return a

# ---- Machines of the courses ----------------------------------------------
WOOD=('#d79a58', '#8a4f28'); DARK='#2a1230'
def barrel():
    a = Art(56, 60); x, y = grid(a)
    a.put(a.poly((15, 14), (41, 14), (48, 32), (44, 54), (12, 54), (8, 32)), *WOOD, bevel=3, dome=7, grain=.5, line=DARK, width=1.5, texture=np.abs(np.sin(x * .62)) ** 8 * -1.2)
    a.put(a.box(11, 4, 34, 13, 5), '#6a3a20', '#3a1c14', bevel=2.4, line=DARK, width=1.4); a.put(a.oval(28, 8.6, 13.5, 4), '#24101c', '#12060e', bevel=1, line=DARK, width=.6)
    for yy, w in ((19.5, 36), (44, 37)): gold(a, a.box(28 - w / 2, yy, w, 6, 2.4), 1.8); [a.put(a.oval(28 + d, yy + 3, 1.5), '#fff0b0', '#c07a18', bevel=1.4, width=.5) for d in (-12, 0, 12)]
    m = a.poly((28, 26), (35.5, 34), (31, 34), (31, 41), (25, 41), (25, 34), (20.5, 34)); a.shadow(m); a.put(m, '#fff6da', '#ffd890', bevel=1.4, width=.8, line='#5a2418')
    return a
def swap(top, low, sign):
    a = Art(32, 32); a.put(a.box(1, 1, 30, 30, 6), top, low, bevel=3.4, dome=2, gloss=.7, line=DARK, width=1.1)
    q = {'sun': a.oval(16, 16, 6), 'moon': np.clip(a.oval(16, 16, 7) - a.oval(20, 14, 6.4), 0, 1)}[sign]
    a.put(a.box(5.5, 5.5, 21, 21, 4), low, top, bevel=1.4, width=.7, line=DARK); a.put(q, '#fff8d8', '#ffe08a', bevel=2, dome=1, width=.8, line=DARK); return a
def bigleaf():
    a = Art(48, 18); m = a.poly((1.5, 7), (8, 2.6), (24, 1.5), (40, 3), (46.5, 8), (38, 13.5), (24, 16), (9, 13)); x, y = grid(a)
    a.put(m, '#a8ea52', '#2f8f34', bevel=3, dome=2, gloss=.55, line='#12401c', width=1.2, texture=-1.1 * np.exp(-((y - 7.6) / .8) ** 2) - .5 * np.exp(-((((x + np.abs(y - 7.6) * .8) % 7) - 3.5) / .7) ** 2)); return a
def shard():
    a = Art(48, 18)
    for p, c in ((((2, 4), (14, 1.5), (18, 9), (10, 16)), ('#d8b4ff', '#7a3cd8')), (((30, 2), (46, 4), (39, 15), (31, 10)), ('#c8a0ff', '#6a30c8')), (((12, 2), (33, 1.5), (36, 8), (24, 16.5), (13, 9)), ('#eed8ff', '#9a5cf0'))): a.put(a.poly(*p), *c, bevel=2.4, gloss=.95, line='#2a1058', width=1.1)
    return a
def lantern(on):
    a = Art(30, 42); m, h = a.tube([(9, 11), (9, 5), (15, 2.6), (21, 5), (21, 11)], 1.4); a.put(m, *GOLD, height=h, line=INK, width=.8)
    a.put(a.box(6, 12, 18, 22, 7), *(('#fff6b8', '#ffa52a') if on else ('#6f86a8', '#2c3a58')), bevel=4, dome=5, gloss=.8, line=DARK, hot=nd.gaussian_filter(a.oval(15, 24, 4.6, 6.5), 9) * 1.2 if on else None)
    for x in (10.6, 19.4): m, h = a.tube([(x, 13), (x, 33)], .9); a.put(m, *GOLD, height=h, line=INK, width=.5)
    gold(a, a.box(4, 9.4, 22, 5, 2)); gold(a, a.box(4, 33, 22, 5.5, 2)); return a
def relic():
    a = Art(34, 46); gold(a, a.poly((17, 1.6), (32, 21), (17, 44.4), (2, 21)), 3.4, dome=1)
    a.put(a.poly((17, 7), (27.6, 21), (17, 38), (6.4, 21)), '#c79bff', '#4a22b8', bevel=5, dome=4, gloss=1, line='#1c0c4a', width=1)
    a.put(a.poly((17, 9), (17, 21), (8.4, 21)), '#f0e2ff', '#a878f4', bevel=1, width=0); a.put(a.poly((17, 21), (25.4, 21), (17, 35)), '#6a3ae0', '#34149a', bevel=1, width=0); return a
def flail():
    a = Art(44, 44)
    for i in range(8): t = i * math.pi / 4 + .2; c, q = math.cos(t), math.sin(t); a.put(a.poly((22 + 12 * c - 5 * q, 22 + 12 * q + 5 * c), (22 + 21 * c, 22 + 21 * q), (22 + 12 * c + 5 * q, 22 + 12 * q - 5 * c)), '#ffe8b0', '#c88a4a', bevel=2, line=DARK)
    a.put(a.oval(22, 22, 14), '#8a94c0', '#2c2f58', bevel=5, dome=5, gloss=.9, line=DARK, width=1.4); return a
def link():
    a = Art(14, 14); m, h = a.tube([(7 + 3.8 * math.cos(t), 7 + 3.8 * math.sin(t)) for t in np.linspace(0, 6.3, 20)], 1.9); a.put(m, '#c8d2ec', '#7480a8', height=h, gloss=.8, line=DARK); return a
def stamp():
    a = Art(72, 72); a.put(a.box(3, 3, 66, 60, 9), '#a8b0d0', '#4c5080', bevel=5, dome=3, grain=.7, line=DARK, width=1.7)
    for i in range(5): x = 8 + i * 14; a.put(a.poly((x - 5, 60), (x + 5, 60), (x, 70.5)), '#fff2d0', '#d8a868', bevel=2, line=DARK)
    for q in (-1, 1):
        x = 36 + q * 14; a.put(a.oval(x, 28, 9, 9.6), '#fffdf0', '#ffe2a8', bevel=3, line=DARK, width=1.3); a.put(a.oval(x - q * 1.5, 30.4, 4.6), '#c8283c', '#6a0c24', bevel=3, gloss=.9, width=.5)
        m, h = a.tube([(x - 11, 17 - q * -4), (x + 11, 17 + q * -4)], 3.2); a.put(m, '#3c3f6c', '#26284c', height=h, line=DARK)
    m, h = a.tube([(22, 50), (29, 45.5), (43, 45.5), (50, 50)], 2.2); a.put(m, '#26183c', height=h, width=0); return a
def rail_wheel(a, x, y, r): a.put(a.oval(x, y, r), '#aab4d8', '#4a5078', bevel=2.4, line=DARK, width=1.2); gold(a, a.oval(x, y, r * .42), 1.6, width=.7)
def cart():
    a = Art(104, 46)
    for x in (24, 80): rail_wheel(a, x, 36, 8.6)
    a.put(a.poly((3, 6), (101, 6), (91, 33), (13, 33)), '#b06a3c', '#5e2f22', bevel=3, dome=2, grain=.6, line=DARK, width=1.5)
    a.put(a.box(1.5, 1.8, 101, 8, 3), '#a8b2d6', '#59608c', bevel=2.4, gloss=.8, line=DARK, width=1.3)
    for x in (20, 52, 84): a.put(a.box(x - 3.4, 9, 6.8, 23.5, 1.6), '#98a2c8', '#4e5480', bevel=1.8, line=DARK, width=.8); a.put(a.oval(x, 14, 1.5), '#ffffff', '#8a94b8', bevel=1.4, width=.4)
    return a
def wagon():
    a = Art(168, 66)
    for x in (30, 54, 114, 138): rail_wheel(a, x, 57, 7.6)
    a.put(a.box(3, 8, 162, 46, 9), '#ff6a54', '#b82440', bevel=4, dome=2, gloss=.7, line=DARK, width=1.5); a.put(a.box(4.5, 39, 159, 6, 2), '#fff2c8', '#ffd27a', bevel=1.4, width=.6, line='#6a1024')
    for i in range(5): x = 13 + i * 29.4; m = a.box(x, 15, 24, 19, 4); a.put(m, '#bff0ff', '#3a78c8', bevel=1.8, gloss=.8, line='#4a0c20', width=1.2); a.over(np.dstack([np.ones(m.shape + (3,)), np.minimum(m, a.poly((x + 4, 34), (x + 12, 15), (x + 17, 15), (x + 9, 34))) * .4]))
    a.put(a.box(1.5, 1.8, 165, 9, 4), '#e8eefc', '#98a4cc', bevel=2.6, gloss=.7, line=DARK, width=1.3); return a
def log():
    a = Art(112, 30); x, y = grid(a); a.put(a.box(2, 3, 108, 22, 10), *WOOD, bevel=9, grain=.5, line=DARK, width=1.4, texture=np.sin(y * 2.2 + np.sin(x * .16) * 1.6) * .32)
    a.put(a.oval(101, 14, 8, 10.6), '#f4cf98', '#c08848', bevel=2, line=DARK); a.put(a.oval(101, 14, 4.6, 6.4), '#d8a468', '#b07838', bevel=1, width=.5, line='#6a3a1c')
    for q in (28, 72): m, h = a.tube([(q, 2.6), (q + 2.4, 14), (q, 25.6)], 2.4); a.put(m, '#f2d692', '#b8803c', height=h + np.sin(y * 3) * .4, line=INK, width=.8)
    return a
def comet():
    a = Art(120, 44)
    for i, (r, c) in enumerate(((13, ('#6a8cff', '#5a30d8')), (9.5, ('#7ad8ff', '#4a7cff')), (6, ('#f4fdff', '#a8ecff')))): a.put(a.poly((2 + i * 10, 22), (60, 22 - r), (100, 22 - r), (100, 22 + r), (60, 22 + r)), *c, bevel=3, gloss=.3, line='#241058', width=1 if i == 0 else 0)
    a.put(a.oval(96, 23, 20), '#ffe6a0', '#e07a2c', bevel=5, dome=5, grain=.6, line=DARK, width=1.4)
    for x, y, r in ((90, 30, 4), (104, 19, 3.2), (103, 33, 2.4)): a.put(a.oval(x, y, r), '#c86a2c', '#f0a85a', bevel=1.4, width=.4)
    a.put(a.box(20, 3, 96, 7.6, 3.6), '#dff6ff', '#6aa8f0', bevel=2.4, gloss=.9, line='#241058', width=1.2); return a
def sled():
    a = Art(104, 36)
    for y0 in (0, 1): m, h = a.tube([(4, 31), (86, 31), (96, 27), (100, 18), (95, 12)], 2.2); a.put(m, *GOLD, height=h, line=INK)
    for x in (18, 50, 80): a.put(a.box(x, 9, 5, 21, 1.6), '#8a4a30', '#5a2a20', bevel=1.4, line=DARK)
    a.put(a.box(2, 2, 92, 10, 4), '#ff6a6a', '#c02048', bevel=3, dome=1, gloss=.8, line=DARK, width=1.4); a.put(a.box(8, 4, 80, 2.6, 1.2), '#ffe2b0', width=0); return a
def balloon():
    a = Art(104, 124); C = 52
    for i, c in enumerate((('#ff6a6a', '#b8204c'), ('#ffe06a', '#e8881c'), ('#5ac8ff', '#2460c8'), ('#ffe06a', '#e8881c'), ('#ff6a6a', '#b8204c'))):
        m = np.clip(a.oval(C, 38, 36 - 0, 36) , 0, 1); x, y = grid(a); u = (x - C) / np.maximum(1, np.sqrt(np.clip(36 ** 2 - (y - 38) ** 2, 1, None))); band = (u > -1.02 + i * .408) & (u <= -1.02 + (i + 1) * .408)
        d = np.sqrt(np.clip(1 - ((x - C) / 37) ** 2 - ((y - 38) / 37) ** 2, 0, 1)) * 26
        a.put(m * band, *c, height=d, gloss=.8, line=DARK, width=.7)
    for x in (24, 80): m, h = a.tube([(C + (x - C) * .8, 62), (x - (x - C) * .1, 98)], .9); a.put(m, '#f2d692', '#b8803c', height=h, line=INK, width=.5)
    x, y = grid(a); a.put(a.poly((12, 100), (92, 100), (84, 121), (20, 121)), '#e8b068', '#9a5c2c', bevel=3, line=DARK, width=1.3, texture=np.sin(x * 1.3) * np.sin(y * 1.3) * .6)
    a.put(a.box(5, 96, 94, 7, 3.2), '#f6cf90', '#b87a3c', bevel=2.4, line=DARK, width=1.2); return a
def bumper():
    a = Art(48, 48); gold(a, a.oval(24, 24, 21), 3); a.put(a.oval(24, 24, 16), '#ff7ac0', '#c01c78', bevel=4, dome=6, gloss=.9, line='#4a0830', width=1.1)
    a.put(a.poly(*[(24 + (9 if i % 2 == 0 else 4) * math.sin(i * math.pi / 5), 24 - (9 if i % 2 == 0 else 4) * math.cos(i * math.pi / 5)) for i in range(10)]), '#fffbe0', '#ffd860', bevel=1.8, line='#7a1048', width=.8); return a
def gong():
    a = Art(72, 78)
    for x in (6, 66): m, h = a.tube([(x, 75), (x, 8)], 3); a.put(m, '#d8453a', '#8a1c2c', height=h, line=DARK)
    m, h = a.tube([(2.8, 8), (69, 8)], 3); a.put(m, '#d8453a', '#8a1c2c', height=h, line=DARK); gold(a, a.oval(36, 40, 24), 3, dome=3); a.put(a.oval(36, 40, 15), '#ffe27a', '#c87414', bevel=2, dome=2, gloss=.8, line=INK, width=.8); a.put(a.oval(36, 40, 6), '#fff2b0', '#e8a02c', bevel=3, dome=2, gloss=.9, line=INK, width=.7); return a

def smooth(*p, n=14):
    """Closed curve through the points."""
    p = np.array(p, float); m = len(p); out = []
    for i in range(m):
        a, b, c, d = p[i - 1], p[i], p[(i + 1) % m], p[(i + 2) % m]
        for t in np.linspace(0, 1, n, endpoint=False): out.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return out
def scales(a, size, deep):
    """Rows of round scales as relief, each lying over the one below."""
    x, y = grid(a); best = np.zeros(x.shape)
    for r in range(int(a.h / size * 1.7) + 2):
        cy = r * size * .6; u = (x / size + (r % 2) * .5) % 1 - .5
        d = np.hypot(u * size, (y - cy) * .92) / (size * .62)
        best = np.where((d < 1) & (y > cy - size * .3), (1 - d ** 2) * .5 + .5 * np.clip((y - cy) / size + .5, 0, 1), best)
    return best * deep
def eye(shut):
    """A dragon's eye in the rock: scaly skin, horny brow, golden iris."""
    a = Art(120, 76)
    for x, y, tx, ty, w in ((26, 24, 14, 6, 6), (42, 17, 34, 1.5, 7), (60, 14, 58, .8, 7), (78, 16, 83, 1.5, 7), (95, 23, 105, 7, 6)):
        a.put(a.poly(*smooth((x - w, y + 3), (tx, ty), (x + w, y + 3), (x, y + 8))), '#f6e2a8', '#a8743a', bevel=3, dome=2, gloss=.6, line='#0c1c20', width=1.4)
    skin = a.poly(*smooth((3.5, 45), (22, 24), (60, 12), (97, 22), (116.5, 41), (98, 62), (60, 72), (21, 64)))
    a.put(skin, '#4aa86a', '#15523f', bevel=7, dome=6, texture=scales(a, 10, 1.7), gloss=.35, line='#0c1c20', width=1.8)
    slit = a.poly(*smooth((13, 44), (32, 29), (60, 22), (89, 28), (108, 41), (90, 54), (60, 60), (31, 55)))
    if shut:
        a.shadow(slit, 0, 0, 2.4, .7)
        lid = a.poly(*smooth((14, 45), (32, 28), (60, 21), (89, 27), (107, 42), (88, 55), (60, 60.5), (32, 56)))
        a.put(lid, '#86d67c', '#2a7a50', bevel=5, dome=9, texture=scales(a, 8, 1.1), gloss=.45, line='#0c2a20', width=1.2)
        h, z = a.tube([(14, 45), (24, 51), (36, 55.4), (48, 58), (60, 58.8), (73, 58), (85, 55), (97, 49.6), (107, 42)], 2); a.put(h, '#123a2a', height=z, width=0)
        for x, y, dx in ((36, 56, -3), (48, 58.6, -1.6), (60, 59.4, 0), (73, 58.6, 1.6), (85, 55.6, 3)):
            a.put(a.poly((x - 2.2, y), (x + dx, y + 7), (x + 2.2, y)), '#1a4a36', '#0c2a20', bevel=1, width=0)
        return a
    a.shadow(slit, 0, 0, 2.6, .9)
    a.put(slit, '#fff4b8', '#f0b04a', bevel=4, dome=4, gloss=.5, line='#0c2a20', width=1.6)
    x, y = grid(a); turn = np.arctan2(y - 41, x - 61); far = np.hypot(x - 61, y - 41)
    iris = np.minimum(slit, a.oval(61, 41, 18.5))
    ray = (np.sin(turn * 23) + np.sin(turn * 41 + 1) * .7) * np.clip(far / 18, 0, 1) * .5
    a.put(iris, '#ffc21a', '#f0581a', bevel=3, dome=4, texture=ray, gloss=.4, width=1, line='#7a2a08')
    glow = np.clip(1 - np.abs(far - 9) / 5, 0, 1) * iris * .55; a.over(np.dstack([np.broadcast_to(rgb('#fff08a'), glow.shape + (3,)), glow]))
    a.put(np.minimum(slit, a.poly(*smooth((61, 22), (66, 41), (61, 60), (56, 41)))), '#2a0c10', '#12040a', bevel=2, gloss=.9, width=0)
    top = np.clip(nd.gaussian_filter(1 - nd.shift(slit, (7 * K, 0)), 2 * K), 0, 1) * slit * .5   # the brow shades the eye
    s_ = np.dstack([np.broadcast_to(rgb('#3a1430'), top.shape + (3,)), top]); a.over(s_)
    a.put(a.oval(69, 32.5, 3.8, 3.2), '#ffffff', width=0); a.put(a.oval(54, 49, 1.7), '#fff6d0', width=0)
    return a

def floe():
    a = Art(36, 24); a.put(a.poly((1.5, 4), (10, 1.6), (26, 2), (34.5, 5), (31, 15), (22, 22), (12, 20), (4, 13)), '#f2fdff', '#5aa8e8', bevel=3, dome=2, gloss=.95, line='#1c3a78', width=1.2)
    m, h = a.tube([(9, 7), (15, 12), (13, 17)], .7); a.put(m, '#8ad0f6', height=h, width=0); return a
def puff():
    a = Art(44, 28); m = a.oval(10, 16, 8.5, 8)
    for x, y, r in ((19, 11, 9.4), (30, 12, 8.6), (36, 17, 6.6), (22, 18, 9), (30, 19, 7)): m = np.maximum(m, a.oval(x, y, r, r * .9))
    a.put(m, '#ffffff', '#9ec4f4', bevel=5, dome=4, gloss=.3, line='#4a6ab8', width=1.2); return a
def slab():
    a = Art(36, 24); x, y = grid(a); a.put(a.poly((1.5, 3), (34.5, 2), (33, 13), (27, 21), (18, 18), (9, 22), (3, 12)), '#c8a898', '#5c4258', bevel=3, dome=2, grain=1, line=DARK, width=1.3); m, h = a.tube([(20, 3), (17, 9), (21, 15)], .8); a.put(m, '#3a2438', height=h, width=0); return a
def surf():
    a = Art(128, 24); x, y = grid(a); a.put(a.poly((2, 9), (14, 4), (64, 2.4), (112, 4), (126, 10), (112, 17), (64, 20), (14, 17)), '#ffe88a', '#ff8a3a', bevel=4, dome=4, gloss=.9, line='#5a1c2c', width=1.4)
    a.put(a.poly((12, 8), (64, 6.6), (116, 9), (64, 11)), '#ff5a7a', '#d02c5a', bevel=1.4, width=0); a.put(a.poly((22, 17), (34, 17.5), (28, 23.4)), '#3ac8d8', '#1a7898', bevel=1.4, line='#0a3048', width=.8); return a

LIST = dict(note=(note,), tone=(note, '#ffffff', '#c4c0d4', '#241038', False), pad=(pad,), coil=(coil,), base=(base,), switch=(switch, False), switchDown=(switch, True),
    gate=(gate,), lock=(lock,), thorns=(thorns,), vine=(vine,), weed=(vine, True), rope=(rope,), knot=(knot,), ring=(ring,), arrow=(arrow,), arrowPale=(arrow, '#ffffff', '#c4c0d4'), bounce=(bounce,),
    pipeTop=(pipe_top,), pipeBody=(pipe_body,), pole=(pole,), foot=(foot,), ball=(ball,), star=(star,), cloth=(cloth,), spikes=(spikes,), warn=(warn,), gem=(gem,),
    plank=(plank,), bell=(bell,), clock=(clock,), sign=(sign, 104), post=(sign, 62), edge=(edge,), spent=(spent,), hoop=(hoop, '#ff6a4a', '#c2243a'), hoopBlue=(hoop, '#5aa8ff', '#2450c8'), emitter=(emitter,), wheel=(wheel,), grin=(grin,),
    barrel=(barrel,), sun=(swap, '#ff8a5a', '#d02c4c', 'sun'), moon=(swap, '#6aa8ff', '#3438c0', 'moon'), bigleaf=(bigleaf,), shard=(shard,), lantern=(lantern, False), lanternOn=(lantern, True),
    relic=(relic,), flail=(flail,), link=(link,), stamp=(stamp,), cart=(cart,), wagon=(wagon,), log=(log,), comet=(comet,), sled=(sled,), balloon=(balloon,), bumper=(bumper,), gong=(gong,), eye=(eye, False), lid=(eye, True), floe=(floe,), puff=(puff,), slab=(slab,), surf=(surf,))
def run(item): name, (f, *arg) = item; return name, f(*arg).image()

if __name__ == '__main__':
    with Pool(4) as p: art = dict(p.imap_unordered(run, LIST.items()))
    W = 1040; x = y = row = 2; pos = {}
    for name, im in sorted(art.items(), key=lambda t: (-t[1].height, t[0])):
        if x + im.width + 2 > W: x, y, row = 2, y + row + 4, 0
        pos[name] = (x, y); row = max(row, im.height); x += im.width + 4
    sheet = Image.new('RGBA', (W, y + row + 2))
    for n, p in pos.items(): sheet.paste(art[n], p)
    sheet.save('attached_assets/world-objects.webp', quality=86, alpha_quality=92, method=6)
    lines = '\n'.join(f"  {n}: [{pos[n][0]}, {pos[n][1]}, {art[n].width}, {art[n].height}]," for n in LIST)
    open('client/src/game/renderer/objectTable.ts', 'w').write('// Written by tools/art/objects.py. Places in world-objects.webp: x, y, width, height.\n'
        f'// {S} pixels are one unit of the game.\nexport const OBJECT_SCALE = {S};\nexport const OBJECTS = {{\n{lines}\n}} as const;\nexport type ObjectName = keyof typeof OBJECTS;\n')
    print(sheet.size)
    if len(sys.argv) > 1:
        bg = Image.new('RGBA', sheet.size, '#6f8a9c'); bg.alpha_composite(sheet); bg.convert('RGB').save(sys.argv[1])
