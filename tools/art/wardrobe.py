#!/usr/bin/env python3
"""Hats, glasses, necklaces, wings, gadgets and pets of the shop, painted with the same
brush as the objects of the game (objects.py).
    python3 tools/art/wardrobe.py [preview.png]
Writes attached_assets/wardrobe.webp and client/src/game/renderer/wardrobeTable.ts.
Every piece has an anchor: where it touches the crown of the head, the eye or the neck.
"""
import sys, math
from pathlib import Path
import numpy as np
from multiprocessing import Pool
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
from objects import Art, GOLD, INK, S, K, grid, gold
DARK = '#2a1630'
sin, cos, pi = math.sin, math.cos, math.pi
def starpts(x, y, r, q=.45, n=5, turn=0): return [(x + (r if i % 2 == 0 else r * q) * sin(i * pi / n + turn), y - (r if i % 2 == 0 else r * q) * cos(i * pi / n + turn)) for i in range(2 * n)]
def curve(*p, n=22):
    """Smooth closed line through the points."""
    p = np.array(p, float); m = len(p); out = []
    for i in range(m):
        a, b, c, d = p[i - 1], p[i], p[(i + 1) % m], p[(i + 2) % m]
        for t in np.linspace(0, 1, n, endpoint=False): out.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return out
def heartpts(x, y, r): return [(x + r * 16 * sin(t) ** 3 / 17, y - r * (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)) / 17) for t in np.linspace(0, 2 * pi, 60, endpoint=False)]
def petals(a, x, y, r, top, low, n=5, heart=('#ffe27a', '#f0a02c')):
    for i in range(n):
        t = 2 * pi * i / n - pi / 2; a.put(a.oval(x + cos(t) * r * .62, y + sin(t) * r * .62, r * .46), top, low, bevel=r * .3, gloss=.4, line='#7a1c48', width=.6)
    a.put(a.oval(x, y, r * .36), *heart, bevel=r * .22, gloss=.5, line='#8a4a10', width=.6)

def band(a, cx, top, low, w, r): return a.tube([(cx - cos(t) * w, low - sin(t) * (low - top)) for t in np.linspace(0, pi, 26)], r)

# ---- hats: 24 units wide where they sit -------------------------------------------
def flower():
    a = Art(20, 20); a.put(a.poly(*curve((3, 14), (1.6, 18.4), (8, 17), (9, 12))), '#6ac85a', '#2c7a3a', bevel=1.6, line='#12401c', width=.7); petals(a, 11, 9, 8.6, '#ffb2d8', '#f05aa0'); return a, 10, 11
def bow():
    a = Art(34, 24)
    for s in (-1, 1): a.put(a.poly(*curve((17, 11), (17 + s * 7, 4), (17 + s * 14.6, 3), (17 + s * 15, 12), (17 + s * 13.6, 19), (17 + s * 6, 16))), '#ff7ab4', '#d8286e', bevel=3, dome=2, gloss=.7, line='#6a0c38')
    for s in (-1, 1): m, h = a.tube([(17 + s * 3, 11.4), (17 + s * 10, 10)], .8); a.put(m, '#b81c5a', height=h, width=0)
    a.put(a.box(13, 6.6, 8, 9.6, 3.4), '#ff98c6', '#e03a80', bevel=2.6, gloss=.7, line='#6a0c38'); return a, 17, 18
def cap():
    a = Art(48, 26); a.put(a.poly(*curve((8, 19), (8, 11), (14, 4), (23, 2.4), (31, 5), (35, 12), (35, 19), (22, 20.4))), '#4a94f4', '#1c48b8', bevel=4, dome=5, gloss=.5, line='#0c1c50', width=1.2)
    for p in ([(22, 2.8), (20, 19.6)], [(22, 2.8), (31, 18)]): m, h = a.tube(p, .45); a.put(m, '#173a9a', height=h, width=0)
    a.put(a.oval(22.4, 2.9, 2, 1.4), '#ffffff', '#c0d0f0', bevel=1, line='#0c1c50', width=.6)
    a.put(a.poly(*curve((22, 17), (34, 15.6), (44, 18), (46.4, 22), (40, 23.4), (30, 21.6), (22, 21.4))), '#ff7a5a', '#c8283c', bevel=2.4, dome=1, gloss=.6, line='#4a0c1c', width=1.1); return a, 21, 19
def beanie():
    a = Art(36, 34); x, y = grid(a); a.put(a.poly(*curve((5, 26), (6, 16), (12, 9), (18, 7.6), (24, 9), (30, 16), (31, 26), (18, 27))), '#ff6a5a', '#c02648', bevel=5, dome=5, gloss=.15, line='#4a0c20', width=1.2, texture=np.sin(x * 2.2) * .28)
    a.put(np.minimum(a.poly(*curve((5, 26), (6, 16), (12, 9), (18, 7.6), (24, 9), (30, 16), (31, 26), (18, 27))), a.box(2, 16, 32, 4, 0)), '#fff4dc', '#ffd8a0', bevel=.6, gloss=.1, width=0, texture=np.sin(x * 2.2) * .28)
    a.put(a.box(3, 23, 30, 7.6, 3.4), '#fff6e4', '#e0b88a', bevel=2.6, gloss=.15, line='#5a2a20', width=1.1, texture=np.sin(x * 2.6) * .34)
    for i in range(9): t = 2 * pi * i / 9; a.put(a.oval(18 + cos(t) * 2.9, 5.6 + sin(t) * 2.7, 2.2), '#ffffff', '#e8d0b0', bevel=1.4, gloss=.1, line='#6a3a30', width=.7)
    a.put(a.oval(18, 5.6, 3.6), '#fffdf6', '#f0dcc0', bevel=2.4, gloss=.1, width=0); return a, 18, 26
def straw():
    a = Art(54, 28); x, y = grid(a); weave = np.sin(x * 2.1 + y) * np.sin(y * 2.4 - x * .7) * .32
    a.put(a.oval(27, 20, 25.4, 6.4), '#ffe59a', '#d49a3c', bevel=3, dome=1, gloss=.2, line=INK, width=1.2, texture=weave)
    m = a.poly(*curve((14.6, 19), (15, 9), (20, 3.4), (27, 2.4), (34, 3.4), (39, 9), (39.4, 19), (27, 22))); a.put(m, '#fff0b8', '#e0ac4c', bevel=4, dome=4, gloss=.2, line=INK, width=1.1, texture=weave)
    a.put(np.minimum(m, a.poly((10, 13), (27, 15.6), (44, 13), (44, 19), (27, 21.6), (10, 19))), '#ff6a8a', '#c82458', bevel=1.4, gloss=.4, line='#5a0c28', width=.6); petals(a, 37, 16, 4.6, '#ffffff', '#ffd6e4'); return a, 27, 20
def party():
    a = Art(28, 38); x, y = grid(a); m = a.poly(*curve((14, 5), (19, 18), (24.6, 32), (14, 35), (3.4, 32), (9, 18), n=8)); h = np.sqrt(np.clip(1 - ((x - 14) / np.maximum(.1, (y - 3) * .36)) ** 2, 0, 1)) * 8
    for i, c in enumerate((('#ff6a7a', '#d82a58'), ('#ffe06a', '#f0a02a'), ('#5ad0f0', '#2a7ad0'), ('#a07af0', '#6a3ac8'))): a.put(m * (np.floor((y + x * .6) / 6.4) % 4 == i), *c, height=h, gloss=.5, width=0)
    a.put(m * 1, '#ffffff', height=h, width=0) if 0 else None
    b = Art(28, 38); b.put(m, '#5a1c58', bevel=.1, width=1.2, line='#3a1048'); b.over(a.px); a = b
    a.put(a.poly(*starpts(14, 5, 5, .5, 7)), '#fff2a0', '#ffb82c', bevel=1.4, gloss=.6, line='#7a3a08', width=.7)
    for i in range(6): a.put(a.oval(5 + i * 3.6, 33.4 - abs(i - 2.5) * -.1 + .4 * (2.5 - abs(i - 2.5)), 2), '#ffffff', '#ffd0e4', bevel=1.2, line='#7a2858', width=.5)
    return a, 14, 32
def cat():
    a = Art(36, 22); m, h = band(a, 18, 8, 20.6, 13.4, 1.5); a.put(m, '#3c3448', '#1c1626', height=h, line='#0a0610', width=.8)
    for s in (-1, 1):
        a.put(a.poly(*curve((18 + s * 5, 9.4), (18 + s * 7.6, 3), (18 + s * 11, 1.6), (18 + s * 13, 6), (18 + s * 13.4, 13.6), n=10)), '#4c4258', '#241c30', bevel=2, gloss=.3, line='#0a0610')
        a.put(a.poly(*curve((18 + s * 7.6, 9.6), (18 + s * 9, 5.4), (18 + s * 10.6, 4.6), (18 + s * 11.6, 7.6), (18 + s * 11.7, 11.4), n=10)), '#ffb0c8', '#e8708e', bevel=1.4, gloss=.2, width=0)
    return a, 18, 13
def tophat():
    a = Art(40, 34); a.put(a.oval(20, 27, 18.6, 5), '#4c4664', '#1c182c', bevel=2.4, dome=1, gloss=.7, line='#08060e', width=1.2)
    m = a.poly(*curve((9.6, 26), (9, 12), (7.6, 4), (20, 2.4), (32.4, 4), (31, 12), (30.4, 26), (20, 28.6), n=10)); a.put(m, '#544c70', '#1e1a30', bevel=4, dome=5, gloss=.7, line='#08060e', width=1.2); a.put(np.minimum(m, a.poly((6, 18), (20, 20.6), (34, 18), (34, 24.4), (20, 27), (6, 24.4))), '#ff6a5a', '#b81c3c', bevel=1.6, gloss=.6, line='#3a0814', width=.6)
    a.put(a.box(17, 20.4, 7, 6.4, 1.4), *GOLD, bevel=1.4, gloss=.8, line=INK, width=.6); return a, 20, 27
def pirate():
    a = Art(56, 32); a.put(a.poly(*curve((3, 20), (12, 14), (17, 5), (28, 2.4), (39, 5), (44, 14), (53, 20), (44, 26), (28, 28.6), (12, 26))), '#4a4460', '#181424', bevel=4, dome=4, gloss=.4, line='#06040c', width=1.2)
    m, h = a.tube([(4, 20.4), (13, 24.4), (28, 26.6), (43, 24.4), (52, 20.4)], 1.4); a.put(m, *GOLD, height=h, line=INK, width=.6)
    for p in ([(20, 19), (36, 10)], [(36, 19), (20, 10)]): m, h = a.tube(p, 1.3); a.put(m, '#fff6e4', '#d8c4a8', height=h, line='#06040c', width=.7)
    a.put(a.oval(28, 12.6, 6.2, 5.4), '#fffaf0', '#e0ccb0', bevel=2, dome=2, gloss=.3, line='#06040c', width=.9); a.put(a.box(24.6, 16, 6.8, 4.4, 1.4), '#fffaf0', '#dcc6a8', bevel=1, width=.7, line='#06040c')
    for x in (25.4, 30.6): a.put(a.oval(x, 12.8, 1.7), '#181424', bevel=.8, width=0)
    a.put(a.poly((28, 14.4), (27.1, 16), (28.9, 16)), '#181424', bevel=.4, width=0); return a, 28, 24
def witch():
    a = Art(52, 46); a.put(a.oval(26, 39, 24.4, 5.6), '#8a5ae8', '#3c1c98', bevel=2.6, dome=1, gloss=.4, line='#180838', width=1.2)
    m = a.poly(*curve((13, 38), (17, 24), (22, 13), (30, 5), (41, 3), (43, 7), (36, 10), (35, 18), (37, 28), (39, 38), (26, 41), n=12)); a.put(m, '#a07af6', '#4422a4', bevel=4, dome=5, gloss=.4, line='#180838', width=1.2)
    a.put(np.minimum(m, a.poly((8, 30), (26, 33), (44, 30), (44, 36), (26, 39), (8, 36))), *GOLD, bevel=1.6, gloss=.7, line=INK, width=.6)
    for x, y, r in ((24, 22, 3.6), (32, 15, 2.6), (31, 26, 2.6), (20, 29.4, 1.9)): a.put(a.poly(*starpts(x, y, r)), '#fff6b0', '#ffc83a', bevel=.8, gloss=.4, line='#3a1470', width=.5)
    return a, 26, 38
def unicorn():
    a = Art(36, 36); m, h = band(a, 18, 21.6, 34, 13.4, 1.6); a.put(m, '#ffffff', '#d8c8f0', height=h, line='#5a3a78', width=.8)
    for s in (-1, 1): a.put(a.poly(*curve((18 + s * 7, 23), (18 + s * 10, 14.4), (18 + s * 13.4, 15), (18 + s * 13.6, 25), n=10)), '#ffffff', '#e0d0f4', bevel=2, gloss=.3, line='#5a3a78'); a.put(a.poly(*curve((18 + s * 9.2, 22.6), (18 + s * 10.6, 17.6), (18 + s * 12.2, 18), (18 + s * 12.2, 23.4), n=10)), '#ffc0dc', '#f490c0', bevel=1.2, width=0)
    x, y = grid(a); m = a.poly((18, 1.4), (22, 23), (14, 23)); h = np.sqrt(np.clip(1 - ((x - 18) / np.maximum(.1, (y - .6) * .185)) ** 2, 0, 1)) * 4; a.put(m, '#fff2b4', '#f4b03c', height=h + np.sin((y + x * .8) * 1.5) * .5, gloss=.9, line=INK, width=.9)
    for i, c in enumerate((('#ff9ac8', '#e85a9c'), ('#9adcff', '#5a9ce8'), ('#c8a4ff', '#8a5ae0'))): petals(a, 11 + i * 7, 24.6 - (i == 1) * 1.2, 3.9, *c)
    return a, 18, 26
def crown():
    a = Art(36, 26); m = a.poly((4, 22), (2.6, 7), (9.6, 13), (13, 4), (18, 11.6), (23, 4), (26.4, 13), (33.4, 7), (32, 22), (18, 24)); gold(a, m, 2.4, dome=3, width=1.1); a.put(np.minimum(m, a.poly((3, 18), (18, 20), (33, 18), (33, 23.4), (18, 25), (3, 23.4))), '#ffe89a', '#e8901c', bevel=1.4, gloss=.8, line=INK, width=.6)
    for x, y, r, c in ((2.8, 6.4, 2.1, ('#ff8ac0', '#d8286e')), (13, 3.6, 2.1, ('#8ad8ff', '#2a7ad8')), (23, 3.6, 2.1, ('#b8f08a', '#3ca048')), (33.2, 6.4, 2.1, ('#ff8ac0', '#d8286e')), (18, 16, 2.9, ('#ff7a8a', '#c01840')), (9.4, 17.4, 1.9, ('#8ad8ff', '#2a7ad8')), (26.6, 17.4, 1.9, ('#8ad8ff', '#2a7ad8'))): a.put(a.oval(x, y, r), *c, bevel=r * .7, gloss=1, line=INK, width=.6)
    return a, 18, 21
def halo():
    a = Art(40, 36); m, h = band(a, 20, 21.4, 34, 13.4, 1.5); a.put(m, '#e0c8ff', '#8a5ae0', height=h, line='#341468', width=.8)
    for x, y, r in ((9, 18, 4.4), (31, 18, 4.4)):
        m, h = a.tube([(x, 25), (x, 18)], .6); a.put(m, '#e8d8ff', height=h, width=.4); a.put(a.poly(*starpts(x, y, r)), '#fff2a8', '#ffb02c', bevel=1.4, gloss=.7, line='#6a3a08', width=.8)
    m, h = a.tube([(20, 22), (20, 12)], .7); a.put(m, '#e8d8ff', height=h, width=.4); a.put(a.poly(*starpts(20, 10, 9)), '#fff6b8', '#ffae24', bevel=2.6, dome=1, gloss=.9, line='#6a3a08', width=1.1); return a, 20, 26

# ---- glasses: one lens, 12 units wide ----------------------------------------------
def lens(kind):
    a = Art(18, 16); f = '#1a1420'
    if kind == 'sonne':
        a.put(a.poly(*curve((2, 4), (9, 2.6), (16, 4), (15.6, 10), (11, 13.4), (5, 12.6), (2, 9))), '#2c2838', '#0c0a14', bevel=1.6, gloss=.5, line='#060408', width=1)
        q = a.poly(*curve((3.8, 5), (9, 4), (14.2, 5), (13.8, 9.4), (10.4, 11.8), (5.8, 11.2), (3.8, 8.6))); a.put(q, '#4a5a8a', '#1c1838', bevel=1.4, dome=1, gloss=.9, width=0); a.over(np.dstack([np.ones(q.shape + (3,)), np.minimum(q, a.poly((5, 11), (8.6, 4), (10.8, 4), (7.2, 12))) * .4]))
    if kind == 'rund':
        q = a.oval(9, 8, 6); a.over(np.dstack([np.broadcast_to(np.array([.86, .95, 1]), q.shape + (3,)), q * .22])); r = np.clip(a.oval(9, 8, 7) - a.oval(9, 8, 5.4), 0, 1); a.put(r, '#5a3a2c', '#241210', bevel=.8, gloss=.8, line='#120806', width=.5)
        a.over(np.dstack([np.ones(q.shape + (3,)), np.minimum(q, a.poly((5, 10), (8, 3), (9.6, 3), (6.6, 11))) * .4]))
    if kind in ('herz', 'stern'):
        c = (('#ff7a9c', '#d02054'), '#5a0c24', ('#ffb8d0', '#ff5a94')) if kind == 'herz' else (GOLD, INK, ('#fff8c8', '#ffcf4a')); shape = lambda r: heartpts(9, 7.6, r) if kind == 'herz' else starpts(9, 8.8, r + .8, .56)
        a.put(a.poly(*shape(7.6)), *c[0], bevel=1.4, gloss=.8, line=c[1], width=.8); q = a.poly(*shape(5.2)); a.put(q, *c[2], bevel=1.4, gloss=.9, width=0); a.over(np.dstack([np.ones(q.shape + (3,)), np.minimum(q, a.poly((5, 11), (8.4, 2), (10, 2), (6.6, 12))) * .45]))
    return a, 9, 8

# ---- around the neck ---------------------------------------------------------------
def scarf():
    a = Art(30, 30); x, y = grid(a); knit = np.sin(y * 2.6) * np.sin(x * 2.6) * .26
    q = a.poly(*curve((16, 8), (22, 9), (23.6, 18), (24, 27), (18.6, 27.6), (17.4, 18), n=10)); a.put(q, '#ff6a5a', '#c02040', bevel=2, gloss=.15, line='#4a0818', texture=knit)
    for v in (18, 23.4): a.put(np.minimum(q, a.box(14, v, 12, 2, 0)), '#fff0d0', '#f0d0a0', bevel=.4, gloss=.1, width=0)
    a.put(a.poly(*curve((4, 6), (15, 8.4), (26, 5), (27, 9), (24, 13), (15, 14.6), (6, 13), (3, 9.4))), '#ff7a68', '#c82444', bevel=3, dome=1, gloss=.15, line='#4a0818', texture=knit); return a, 15, 9
def chain():
    a = Art(26, 22)
    for i in range(11): t = pi * i / 10; a.put(a.oval(13 - cos(t) * 9.6, 3 + sin(t) * 9.4, 1.25), '#ffe88a', '#e8a02c', bevel=.8, gloss=.9, line=INK, width=.5)
    a.put(a.poly(*heartpts(13, 15, 5)), '#ff8ab0', '#d01c58', bevel=2.2, dome=1, gloss=1, line='#5a0828', width=.8); return a, 13, 3
def bowtie():
    a = Art(26, 14)
    for s in (-1, 1): a.put(a.poly(*curve((13, 6.6), (13 + s * 6, 3), (13 + s * 11, 2), (13 + s * 11.4, 7), (13 + s * 11, 12), (13 + s * 6, 10.6), n=10)), '#9a6af4', '#4a1cb0', bevel=2.4, dome=1, gloss=.7, line='#1c0848')
    a.put(a.box(10.4, 3.6, 5.2, 6.6, 1.8), '#b48cff', '#5a28c8', bevel=1.8, gloss=.7, line='#1c0848', width=.8); return a, 13, 3
def lei():
    a = Art(32, 22); c = (('#ff9ac8', '#e84a90'), ('#fff2a0', '#ffb82c'), ('#8ad8ff', '#3a8ae8'), ('#ffb27a', '#f0642c'), ('#ffffff', '#e0c8f0'))
    for i in range(9): t = pi * (i + .0) / 8; petals(a, 16 - cos(t) * 11, 4 + sin(t) * 10.6, 4.2, *c[i % 5])
    return a, 16, 4
def medal():
    a = Art(24, 28)
    for s in (-1, 1): a.put(a.poly((12 + s * 9.4, 1.4), (12 + s * 6, 1.4), (12 - s * .6, 15), (12 + s * 2.6, 16)), '#5a8af4' if s < 0 else '#ff6a5a', '#2448b8' if s < 0 else '#c02040', bevel=1, gloss=.4, line=DARK, width=.7)
    gold(a, a.oval(12, 19, 7.4), 2, dome=1); a.put(a.poly(*starpts(12, 19.2, 4.6)), '#fff8d0', '#ffcf4a', bevel=1.2, gloss=.6, line='#8a4a10', width=.5); return a, 12, 3

# ---- on the back: root of the wing at the anchor, tip to the left ---------------------
def cape():
    a = Art(30, 52); x, y = grid(a); a.put(a.poly(*curve((9, 2), (21, 2), (24, 14), (26, 32), (28, 48), (21, 47), (15, 50), (8, 47), (2, 48.6), (4, 32), (6, 14), n=10)), '#ff5a5a', '#a8143c', bevel=2.4, gloss=.35, line='#40081c', width=1.2, texture=np.sin((x - 15) * .95 * (1.2 - y / 90)) * y * .035)
    a.put(a.poly(*curve((9, 1.8), (21, 1.8), (22, 6), (15, 7.4), (8, 6), n=10)), *GOLD, bevel=1.8, gloss=.7, line=INK, width=.8); return a, 15, 3
def pack():
    a = Art(26, 34); a.put(a.box(4, 5, 18, 26, 7), '#5ac8a0', '#1c7a6a', bevel=4, dome=3, gloss=.3, line='#08302c', width=1.2); a.put(a.box(5.6, 17, 13, 11.6, 3.6), '#ffd86a', '#e8962c', bevel=2.6, gloss=.3, line='#5a3008', width=.9); a.put(a.box(4, 5, 18, 9, 5), '#74dcb4', '#28907a', bevel=2.6, gloss=.3, line='#08302c', width=.8)
    m, h = a.tube([(9, 5.4), (10, 2), (16, 2), (17, 5.4)], 1.1); a.put(m, '#28907a', height=h, line='#08302c', width=.7); a.put(a.poly(*starpts(12, 22.6, 3.6)), '#fffbe0', '#ffe28a', bevel=.8, line='#8a4a10', width=.5); return a, 20, 8
def fairy():
    a = Art(48, 58)
    for p, c, l in ((curve((45, 27), (30, 6), (12, 2), (3, 9), (6, 22), (24, 31)), ('#c8f4ff', '#8a9cff'), '#4a4ab0'), (curve((45, 29), (28, 32), (12, 38), (10, 50), (20, 55), (34, 46)), ('#ffd0f0', '#c88aff'), '#7a3aa0')):
        m = a.poly(*p); b = Art(48, 58); b.put(m, *c, bevel=2.4, gloss=.7, line=l, width=1); b.px[..., 3] *= .86; a.over(b.px)
    for p in ([(45, 27), (26, 14), (9, 10)], [(45, 27), (24, 21), (9, 19)], [(44, 29), (28, 38), (15, 49)]): m, h = a.tube(p, .55); a.put(m, '#ffffff', height=h, width=0)
    for x, y, r in ((13, 8, 2), (21, 19, 1.5), (17, 46, 1.8)): a.put(a.poly(*starpts(x, y, r + 1)), '#fffbe0', '#ffe07a', bevel=.6, width=0)
    return a, 45, 28
def wing():
    a = Art(48, 44); m = a.poly(*curve((45, 24), (37, 9), (24, 3), (6, 2), (12, 10), (4, 19), (14, 22), (12, 33), (23, 30), (27, 39), (37, 33), n=8)); a.put(m, '#ff9a4a', '#c8302c', bevel=2.4, dome=1, gloss=.4, line='#3a0a1c', width=1.2)
    for p in ([(45, 24), (24, 5), (7, 2.6)], [(45, 24), (24, 14), (6, 19)], [(45, 25), (28, 22), (13, 32)], [(45, 25), (36, 30), (27, 38)]): b, h = a.tube(p, 1.2); a.put(b, '#7ac85a', '#2c7a3a', height=h, line='#0c301c', width=.6)
    return a, 45, 25

# ---- gadgets: 36 x 36, as an icon ----------------------------------------------------
def magnet():
    a = Art(36, 36); m, h = a.tube([(8, 6), (8, 20)] + [(18 - cos(t) * 10, 20 + sin(t) * 10) for t in np.linspace(0, pi, 14)] + [(28, 20), (28, 6)], 4.6); a.put(m, '#ff6a5a', '#b8183c', height=h, gloss=.8, line='#40081c', width=1.2)
    for x in (8, 28): q = a.box(x - 4.7, 2.4, 9.4, 7.4, .8); a.put(np.minimum(m, a.box(x - 6, 0, 12, 9.6, 0)), '#f4f8ff', '#a0acc8', height=h, gloss=.9, line='#40081c', width=.7)
    for x, y in ((18, 5), (15.6, 11), (20.6, 14)): gold(a, a.oval(x, y, 2.3), .9, width=.6)
    return a, 18, 18
def bubble():
    a = Art(36, 36); m = a.oval(18, 18, 15.6); d = np.hypot(*(v - 18 for v in grid(a))) / 15.6; a.over(np.dstack([np.broadcast_to(np.array([.62, .88, 1]), m.shape + (3,)), m * (.24 + .6 * np.clip(d, 0, 1) ** 5)]))
    a.put(np.clip(m - a.oval(18, 18, 14.4), 0, 1), '#e8fbff', '#7ab4ff', bevel=.6, gloss=.8, line='#1c4a90', width=.8); a.put(a.oval(11.6, 10.6, 3.6, 2.4), '#ffffff', width=0); a.put(a.oval(7.6, 15.6, 1.3), '#ffffff', width=0); a.put(a.poly(*heartpts(18, 19, 6.4)), '#ff8ab0', '#d01c58', bevel=2.4, dome=1, gloss=.8, line='#5a0828', width=.9); return a, 18, 18
def balloon():
    a = Art(36, 36); m, h = a.tube([(18, 24), (16.6, 28), (19, 31), (17.6, 35)], .6); a.put(m, '#f4e0b0', height=h, line=INK, width=.5); a.put(a.poly((15.6, 25.4), (20.4, 25.4), (18, 22.4)), '#d8244c', bevel=.8, line='#40081c', width=.7)
    a.put(a.poly(*curve((18, 1.6), (28, 6), (28.6, 14), (22.6, 21.4), (18, 23.6), (13.4, 21.4), (7.4, 14), (8, 6))), '#ff7a7a', '#c41c4c', bevel=6, dome=6, gloss=1, line='#40081c', width=1.2); a.put(a.oval(13, 7.4, 2, 3), '#ffe4e4', width=0); return a, 18, 34
def feather():
    a = Art(36, 36); m, h = a.tube([(18, 6), (18, 28), (19.4, 32), (23, 32.4), (24.4, 29.6)], 1.3); a.put(m, *GOLD, height=h, line=INK, width=.7); x, y = grid(a)
    m = a.poly(*curve((2, 17), (5, 8), (18, 3), (31, 8), (34, 17), (28.6, 15), (23.4, 17.4), (18, 15), (12.6, 17.4), (7.4, 15), n=8)); u = (x - 18) / np.maximum(4, y * .95)
    for i, c in enumerate((('#c8a4ff', '#7a4ae0'), ('#ffb8e0', '#f05aa8'), ('#fff2a8', '#ffba3a'), ('#a8f0d8', '#3ab89a'), ('#a8dcff', '#4a90f0'))): a.put(m * (u > -1.6 + i * .5) * (u <= -1.1 + i * .5) if 0 < i < 4 else m * (u <= -1.1 if i == 0 else u > .4), *c, bevel=2.6, gloss=.5, line=DARK, width=.6)
    a.put(a.oval(18, 3, 1.8), *GOLD, bevel=1, line=INK, width=.6); return a, 18, 18
def heart():
    a = Art(36, 36); a.put(a.poly(*heartpts(18, 18.6, 15)), '#ff7a8c', '#c8143c', bevel=6, dome=5, gloss=1, line='#40081c', width=1.3); a.put(a.oval(11.4, 11.4, 3.6, 2.4), '#ffe4e8', width=0)
    for q in ((14.6, 11.6, 6.8, 16), (10, 16.2, 16, 6.8)): a.put(a.box(*q, 2), '#ffe27a', '#ffb42c', bevel=1.6, gloss=.7, width=0)
    return a, 18, 18
def clover():
    a = Art(36, 36); m, h = a.tube([(18, 18), (19, 28), (23, 34)], 1.3); a.put(m, '#5ab84a', '#1c6a34', height=h, line='#0a3018', width=.7)
    for t in range(4):
        r = pi / 4 + t * pi / 2; c, s = cos(r), sin(r); p = [(18 + (x * c - y * s), 16 + (x * s + y * c)) for x, y in [(u, v - 9.4) for u, v in heartpts(0, 1.6, 7)]]; a.put(a.poly(*p), '#7ae06a', '#1f8a3c', bevel=2.6, dome=1, gloss=.6, line='#0a3018', width=1)
    gold(a, a.oval(18, 16, 2.2), 1, width=.5); return a, 18, 18
def compass():
    a = Art(36, 36); gold(a, a.oval(18, 19.6, 15), 3, width=1.2); gold(a, a.oval(18, 3.4, 2.6), 1, width=.7); a.put(a.oval(18, 19.6, 11.4), '#fffbee', '#dcd0f0', bevel=1.6, gloss=.4, line=INK, width=.8)
    for t in range(4): a.put(a.oval(18 + cos(t * pi / 2) * 9.2, 19.6 + sin(t * pi / 2) * 9.2, .9), '#5a3a78', bevel=.4, width=0)
    a.put(a.poly((25, 11.4), (20.4, 21.6), (16, 17.4)), '#ff6a5a', '#c41c3c', bevel=1.2, gloss=.6, line='#40081c', width=.7); a.put(a.poly((11, 27.8), (20.4, 21.6), (16, 17.4)), '#e0e8ff', '#8a9cc8', bevel=1.2, gloss=.6, line='#1c2450', width=.7); gold(a, a.oval(18.2, 19.5, 1.7), .8, width=.5); return a, 18, 18

# ---- pets: body, and one wing that flaps ----------------------------------------------
def eyes(a, x, y, d, r=1.7, smile=True):
    for q in (-d, d): a.put(a.oval(x + q, y, r, r * 1.25), '#2a1630', '#120818', bevel=.8, gloss=.6, width=0); a.put(a.oval(x + q + r * .34, y - r * .5, r * .38), '#ffffff', width=0)
    if smile: m, h = a.tube([(x - d * .5, y + r * 1.5), (x, y + r * 2.1), (x + d * .5, y + r * 1.5)], .5); a.put(m, '#6a1c30', height=h, width=0)
def star_pet():
    a = Art(32, 32); p = starpts(16, 17, 14, .56); a.put(a.poly(*curve(*p, n=5)), '#fff2a0', '#ffa826', bevel=5, dome=4, gloss=.7, line='#7a3a08', width=1.2); eyes(a, 16.6, 16, 3.2)
    for x in (10.4, 22.8): a.put(a.oval(x, 19.4, 1.7, 1.1), '#ff9a7a', width=0)
    return a, 16, 16
def cloud_pet():
    a = Art(40, 28); m = a.oval(11, 17, 8.6, 8)
    for x, y, r in ((18, 11, 9), (27, 13, 8), (31, 18, 6.6), (21, 18, 9)): m = np.maximum(m, a.oval(x, y, r, r * .92))
    a.put(m, '#ffffff', '#a8ccf8', bevel=5, dome=4, gloss=.3, line='#4a6ab8', width=1.2); eyes(a, 21, 14, 3.4)
    for x in (14.6, 27.6): a.put(a.oval(x, 17.6, 1.9, 1.2), '#ffb0c8', width=0)
    return a, 20, 14
def moth_body():
    a = Art(28, 20)
    for y in (3, 6): m, h = a.tube([(21, 9), (25, y), (26.6, y - 1.6 + (y > 4))], .6); a.put(m, '#5a2c78', height=h, width=.3)
    a.put(a.poly(*curve((2, 13), (9, 9), (17, 8), (18, 12), (10, 15.4))), '#ffe08a', '#e8903a', bevel=2, gloss=.4, line='#4a1c48', width=.9); a.put(a.oval(20, 10.6, 4.8), '#ffeab0', '#f0a24a', bevel=2.4, gloss=.5, line='#4a1c48', width=.9); eyes(a, 21, 9.8, 1.7, 1.05); return a, 14, 9
def moth_wing():
    a = Art(28, 28)
    a.put(a.poly(*curve((16, 26), (10, 16), (3, 12), (3, 4), (12, 2), (20, 8), (21, 25))), '#6ae0f0', '#6a5af0', bevel=2.4, gloss=.7, line='#241458', width=1); a.put(a.poly(*curve((19, 26), (18, 14), (22, 6), (26, 9), (25, 20))), '#ff9ad8', '#c04ae0', bevel=2, gloss=.7, line='#4a1458', width=1)
    for x, y, r in ((9, 7.6, 2.6), (13, 13.6, 1.7), (22.4, 12, 1.5)): a.put(a.oval(x, y, r), '#fff6b8', '#ffd04a', bevel=.8, width=0)
    return a, 18, 26
def dragon_body():
    a = Art(44, 36); m, h = a.tube([(18, 25), (10, 28), (4, 24), (3, 18)], 2.6); a.put(m, '#7ad86a', '#2c9048', height=h, line='#0c3420', width=1); a.put(a.poly((3, 19.6), (.8, 14), (7, 16)), '#ffb04a', '#e0602c', bevel=.8, line='#4a1c0c', width=.7)
    a.put(a.poly(*curve((12, 22), (18, 17), (26, 18), (29, 26), (24, 33), (15, 32))), '#84e072', '#2c9048', bevel=4, dome=3, gloss=.4, line='#0c3420', width=1.1); a.put(a.poly(*curve((19, 23), (25, 21.6), (27.4, 27), (23, 31.6), (18, 30))), '#fff2b0', '#e8c060', bevel=2, gloss=.2, width=0)
    for x in (17, 24): a.put(a.oval(x, 33, 3, 2), '#5abc58', '#247a3c', bevel=1.2, line='#0c3420', width=.8)
    a.put(a.poly(*curve((21, 11), (25, 4), (34, 3), (40, 8), (41.6, 14), (36, 18.6), (27, 18.6))), '#94ec7c', '#36a04e', bevel=5, dome=4, gloss=.5, line='#0c3420', width=1.1)
    for x, t in ((25.6, -1), (32.6, 0)): a.put(a.poly((x - 1.6, 5.4), (x - 2.6 + t, .6), (x + 2, 4.2)), '#ffe6a0', '#e0a040', bevel=.8, line='#4a2c0c', width=.7)
    eyes(a, 32.6, 9.6, 3.4, 1.7, False); m, h = a.tube([(32, 14.8), (36, 15.6), (39.6, 13.6)], .5); a.put(m, '#14502c', height=h, width=0)
    for y in (0, 1, 2): a.put(a.poly((20.6 - y * 2.6, 12 + y * 4.6), (16.6 - y * 2.4, 12 + y * 4.4), (19.6 - y * 3, 16 + y * 4.4)), '#ffb04a', '#e0602c', bevel=.7, line='#4a1c0c', width=.6)
    return a, 22, 18
def dragon_wing():
    a = Art(26, 28); a.put(a.poly(*curve((21, 26), (22, 12), (17, 3), (3, 2), (7, 8), (2.6, 13), (9, 15), (8, 21), (14, 20), n=8)), '#ffb45a', '#e0502c', bevel=1.8, gloss=.4, line='#40140c', width=1)
    for p in ([(21, 25), (17, 4), (4, 2.6)], [(20, 21), (4, 13)], [(20, 23), (9, 20)]): m, h = a.tube(p, .8); a.put(m, '#6ac85a', '#2c8040', height=h, line='#0c3420', width=.4)
    return a, 20, 25

LIST = {'hut-blume': (flower,), 'hut-schleife': (bow,), 'hut-cap': (cap,), 'hut-muetze': (beanie,), 'hut-stroh': (straw,), 'hut-party': (party,), 'hut-katze': (cat,), 'hut-zylinder': (tophat,), 'hut-pirat': (pirate,),
    'hut-hexe': (witch,), 'hut-einhorn': (unicorn,), 'hut-krone': (crown,), 'hut-stern': (halo,), 'brille-sonne': (lens, 'sonne'), 'brille-rund': (lens, 'rund'), 'brille-herz': (lens, 'herz'), 'brille-stern': (lens, 'stern'),
    'hals-schal': (scarf,), 'hals-kette': (chain,), 'hals-fliege': (bowtie,), 'hals-blumen': (lei,), 'hals-medaille': (medal,), 'ruecken-umhang': (cape,), 'ruecken-rucksack': (pack,), 'ruecken-fee': (fairy,), 'ruecken-drache': (wing,),
    'ding-magnet': (magnet,), 'ding-blase': (bubble,), 'ding-ballon': (balloon,), 'ding-schirm': (feather,), 'ding-herz': (heart,), 'ding-klee': (clover,), 'ding-kompass': (compass,),
    'tier-sternchen': (star_pet,), 'tier-wolke': (cloud_pet,), 'tier-falter': (moth_body,), 'falter-fluegel': (moth_wing,), 'tier-drache': (dragon_body,), 'drache-fluegel': (dragon_wing,)}
def run(item):
    name, (f, *arg) = item; a, x, y = f(*arg); return name, (a.image(), x, y)

if __name__ == '__main__':
    with Pool(4) as p: art = dict(p.imap_unordered(run, LIST.items()))
    W = 900; x = y = 2; row = 0; pos = {}
    for name, (im, *_) in sorted(art.items(), key=lambda t: (-t[1][0].height, t[0])):
        if x + im.width + 2 > W: x, y, row = 2, y + row + 4, 0
        pos[name] = (x, y); row = max(row, im.height); x += im.width + 4
    sheet = Image.new('RGBA', (W, y + row + 2))
    for n, q in pos.items(): sheet.paste(art[n][0], q)
    sheet.save('attached_assets/wardrobe.webp', quality=88, alpha_quality=94, method=6)
    lines = '\n'.join(f"  '{n}':[{pos[n][0]},{pos[n][1]},{art[n][0].width},{art[n][0].height},{art[n][1]},{art[n][2]}]," for n in LIST)
    open('client/src/game/renderer/wardrobeTable.ts', 'w').write('// Written by tools/art/wardrobe.py. Places in wardrobe.webp: x, y, width, height in\n'
        f'// pixels, then the anchor in units of the game. {S} pixels are one unit.\nexport const WARDROBE: Record<string, readonly [number,number,number,number,number,number]> = {{\n{lines}\n}};\n')
    print(sheet.size)
    if len(sys.argv) > 1:
        bg = Image.new('RGBA', sheet.size, '#6f8a9c'); bg.alpha_composite(sheet); bg.convert('RGB').resize((sheet.width * 2, sheet.height * 2)).save(sys.argv[1])
