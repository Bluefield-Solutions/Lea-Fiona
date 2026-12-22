#!/usr/bin/env python3
"""Cuts one painted hero into the parts the game animates.

    python3 tools/hero-parts.py lea [--debug folder]

Arms and legs are "unrolled" along a centre line, so that the painting becomes
a straight ribbon the renderer can bend. All coordinates are pixels of one cell
of the source sheet. The result is one atlas and one table of rectangles.
Needs: pip install pillow numpy opencv-python-headless
"""
import json, os, sys
import cv2
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SS = 4  # supersampling of the masks


def cell(sheet, box, scale=1):
    im = Image.open(f'{ROOT}/attached_assets/{sheet}').convert('RGBA').crop(box)
    if scale != 1:
        im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32) / 255
    a[..., :3] *= a[..., 3:]
    return a  # premultiplied


def polygon(shape, pts, feather=.8):
    m = np.zeros((shape[0] * SS, shape[1] * SS), np.uint8)
    cv2.fillPoly(m, [np.round(np.array(pts, np.float32) * SS).astype(np.int32)], 255)
    m = cv2.GaussianBlur(m, (0, 0), feather * SS)
    return cv2.resize(m, (shape[1], shape[0]), interpolation=cv2.INTER_AREA).astype(np.float32) / 255


def fill(a, holes, radius=5):
    """Paint covered places from their surroundings (premultiplied in and out)."""
    solid = a[..., 3] > .02
    rgb = np.where(solid[..., None], a[..., :3] / np.maximum(a[..., 3:], .02), 0)
    todo = (holes > .5) & ~(a[..., 3] > .97)
    known = (np.clip(rgb, 0, 1) * 255).astype(np.uint8)
    far = ((~(a[..., 3] > .97)).astype(np.uint8)) * 255
    done = cv2.inpaint(known, far, radius, cv2.INPAINT_TELEA).astype(np.float32) / 255
    out = a.copy()
    alpha = np.maximum(a[..., 3], np.where(todo, holes, 0))
    w = a[..., 3:]
    out[..., :3] = (rgb * w + done * (1 - w)) * alpha[..., None]
    out[..., 3] = alpha
    return out


def spline(pts, n):
    p = np.array(pts, np.float32)
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    # Natural smoothing through the points: Catmull-Rom on the arc length.
    s = np.linspace(0, d[-1], n)
    q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    k = np.r_[-d[1], d, 2 * d[-1] - d[-2]]
    out = []
    for v in s:
        i = min(max(np.searchsorted(d, v, 'right') - 1, 0), len(p) - 2) + 1
        t = (v - k[i]) / (k[i + 1] - k[i])
        m0 = (q[i + 1] - q[i - 1]) / (k[i + 1] - k[i - 1]) * (k[i + 1] - k[i])
        m1 = (q[i + 2] - q[i]) / (k[i + 2] - k[i]) * (k[i + 1] - k[i])
        out.append((2 * t**3 - 3 * t**2 + 1) * q[i] + (t**3 - 2 * t**2 + t) * m0 + (3 * t**2 - 2 * t**3) * q[i + 1] + (t**3 - t**2) * m1)
    return np.array(out), d


def unroll(a, line, half):
    """Straighten the picture along `line`. Row = distance, column = side."""
    length = int(round(sum(np.hypot(*(np.array(q) - np.array(p))) for p, q in zip(line, line[1:]))))
    c, d = spline(line, length + 1)
    t = np.gradient(c, axis=0)
    t /= np.hypot(t[:, 0], t[:, 1])[:, None]
    k = cv2.getGaussianKernel(9, 2.5)
    t = cv2.filter2D(t, -1, k, borderType=cv2.BORDER_REPLICATE)
    t /= np.hypot(t[:, 0], t[:, 1])[:, None]
    side = np.arange(-half, half + 1, dtype=np.float32)
    # Looking down the limb, the viewer's right is +x on the picture.
    mx = c[:, :1] + t[:, 1:] * side
    my = c[:, 1:] - t[:, :1] * side
    out = cv2.remap(a, mx.astype(np.float32) - .5, my.astype(np.float32) - .5, cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT)
    return np.clip(out, 0, 1), d


def trim(a):
    ys, xs = np.where(a[..., 3] > .01)
    x0, y0, x1, y1 = max(0, xs.min() - 1), max(0, ys.min() - 1), xs.max() + 2, ys.max() + 2
    return a[y0:y1, x0:x1], x0, y0


def to_image(a):
    al = np.clip(a[..., 3:], 0, 1)
    rgb = np.where(al > .004, a[..., :3] / np.maximum(al, .004), 0)
    return Image.fromarray((np.clip(np.concatenate([rgb, al], 2), 0, 1) * 255 + .5).astype(np.uint8), 'RGBA')


def solid(a):
    """Colour without alpha, continued beyond the silhouette, as 8 bit."""
    rgb = np.clip(np.where(a[..., 3:] > .5, a[..., :3] / np.maximum(a[..., 3:], .5), 0), 0, 1)
    out = (rgb * 255).astype(np.uint8)
    return cv2.inpaint(out, (a[..., 3] < .97).astype(np.uint8) * 255, 4, cv2.INPAINT_TELEA)


class Face:
    """Expressions for one head: features of other paintings of the same child,
    moved onto this head and blended into its skin."""
    def __init__(self, head, marks, area):
        self.a, self.marks, self.area = head, np.array(marks, np.float32), area
        self.skin = solid(head)

    def part(self, rgb, area=None):
        mask = polygon(self.a.shape, area or self.area, 1.6) * self.a[..., 3]
        return np.dstack([rgb.astype(np.float32) / 255 * mask[..., None], mask])

    def take(self, src, marks, area=None):
        m = cv2.getAffineTransform(np.array(marks, np.float32), self.marks)
        size = (self.a.shape[1], self.a.shape[0])
        moved = cv2.warpAffine(solid(src), m, size, flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        mask = (polygon(self.a.shape, area or self.area, .1) > .5).astype(np.uint8) * 255
        x, y, w, h = cv2.boundingRect(mask)
        mixed = cv2.seamlessClone(moved, self.skin, mask, (x + w // 2, y + h // 2), cv2.NORMAL_CLONE)
        return self.part(mixed, area)

    def closed(self, eyes, lashes, lid, colour=(66, 34, 26)):
        hole = np.zeros(self.a.shape[:2], np.uint8)
        for e in eyes:
            hole = np.maximum(hole, (polygon(self.a.shape, e, .1) > .3).astype(np.uint8) * 255)
        bare = cv2.inpaint(self.skin, hole, 6, cv2.INPAINT_TELEA)
        soft = cv2.GaussianBlur(bare, (0, 0), 2.2)
        k = cv2.GaussianBlur(hole, (0, 0), 1)[..., None] / 255.
        rgb = bare * (1 - k) + soft * k
        # The far lid lies against the hairline: take its colour from the bridge of the nose.
        x, y = lid
        far = (hole > 0) & (np.arange(hole.shape[1])[None] > x)
        rgb[far] = self.skin[y - 2:y + 3, x - 2:x + 2].reshape(-1, 3).mean(0) * .985
        rgb = np.where(far[..., None], cv2.GaussianBlur(rgb, (0, 0), 1.2), rgb)
        for pts, width in lashes:
            c, _ = spline(pts, 40)
            line = np.zeros((self.a.shape[0] * SS, self.a.shape[1] * SS), np.uint8)
            for i, (x, y) in enumerate(c):
                r = width * SS * (.35 + .65 * np.sin(np.pi * min(1, .12 + i / 39 * .8)))
                cv2.circle(line, (round(x * SS), round(y * SS)), max(1, round(r)), 255, -1, cv2.LINE_AA)
            line = cv2.resize(line, (self.a.shape[1], self.a.shape[0]), interpolation=cv2.INTER_AREA)[..., None] / 255.
            rgb = rgb * (1 - line) + np.array(colour) * line
        return self.part(rgb)

    def startle(self, eyes, brows, mouth, o, lip, area, zoom=1.24, up=3.2):
        """No painting shows a fright: open the eyes, raise the brows, round the mouth."""
        h, w = self.a.shape[:2]
        y, x = np.mgrid[0:h, 0:w].astype(np.float32)
        mx, my = x.copy(), y.copy()
        for cx, cy, rx, ry in brows:
            my += up * np.exp(-(((x - cx) / rx) ** 2 + ((y - cy + up) / ry) ** 2) ** 2)
        for cx, cy, rx, ry in eyes:
            k = np.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2) ** 2)
            mx += (cx - x) * k * (1 - 1 / (zoom * .5 + .5))
            my += (cy - y) * k * (1 - 1 / zoom)
        hole = (polygon(self.a.shape, mouth, .1) > .3).astype(np.uint8) * 255
        bare = cv2.inpaint(self.skin, hole, 5, cv2.INPAINT_TELEA)
        k = cv2.GaussianBlur(hole, (0, 0), 1.2)[..., None] / 255.
        bare = bare * (1 - k) + cv2.GaussianBlur(bare, (0, 0), 2.4) * k
        rgb = cv2.remap(bare.astype(np.float32), mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        cx, cy, rx, ry = o
        for grow, colour in ((1.5, lip), (0, (104, 34, 34))):
            d = np.hypot((x - cx) / (rx + grow), (y - cy) / (ry + grow))
            v = np.clip((1 - d) * min(rx, ry) + .5, 0, 1)[..., None]
            rgb = rgb * (1 - v) + np.array(colour, np.float32) * v
        return self.part(np.clip(rgb, 0, 255), area)


class Cutter:
    def __init__(self):
        self.parts = {}

    def flat(self, name, src, poly, pivot, feather=.8, extra=None, **more):
        a = src * polygon(src.shape, poly, feather)[..., None]
        if extra is not None:
            a = extra(a)
        cut, x, y = trim(a)
        if 'waist' in more:
            more['waist'] -= y
        self.parts[name] = (cut, {'x': pivot[0] - x, 'y': pivot[1] - y, **more})

    def hand(self, name, src, poly, pivot, start, end, turn=0):
        """Hands fade into the forearm instead of ending in an edge."""
        y, x = np.mgrid[0:src.shape[0], 0:src.shape[1]].astype(np.float32)
        d = np.array(end, np.float32) - start
        v = np.clip(((x - start[0]) * d[0] + (y - start[1]) * d[1]) / (d @ d), 0, 1)
        self.flat(name, src, poly, pivot, extra=lambda a: a * (v * v * (3 - 2 * v))[..., None], turn=round(np.radians(turn), 3))

    def ribbon(self, name, src, poly, line, half, marks, feather=.8, extra=None, neck=None, cap=0):
        a = src * polygon(src.shape, poly, feather)[..., None]
        if extra is not None:
            a = extra(a)
        r, d = unroll(a, line, half)
        if cap:  # a lifted thigh shows its upper end: round it like a hip
            y, x = np.mgrid[0:r.shape[0], 0:r.shape[1]].astype(np.float32)
            up = np.maximum(0, d[marks[0]] - y)
            r = r * np.clip(cap - np.hypot(x - half, up) + .5 + 99 * (up == 0), 0, 1)[..., None]
        meta = {'x': half + .5, 'marks': [round(float(d[i]), 2) for i in marks]}
        if neck:  # hair hangs from the head: where it starts and how it falls
            c, _ = spline(line, 61)
            meta['root'] = [line[0][0] - neck[0], line[0][1] - neck[1]]
            meta['flow'] = [round(float(np.arctan2(*(c[min(60, i + 6)] - c[max(0, i - 6)]))), 3) for i in range(0, 61, 10)]
        self.parts[name] = (r, meta)

    def faces(self, faces, neck):
        for n, a in faces.items():
            cut, x, y = trim(a)
            self.parts[n] = (cut, {'x': neck[0] - x, 'y': neck[1] - y})


def sheet(row=0, star='jungle-gym.webp', size=1066, scale=1):
    return [cell('jungle-heroes.webp', (i * 288, row * 320, i * 288 + 288, row * 320 + 320)) for i in range(8)], cell(star, (0, 0, size, size), scale)


def crisp(a, low=.55, high=.92):
    """Some boards have a pale glow around the figure. Keep the figure only."""
    k = np.clip((a[..., 3:] - low) / (high - low), 0, 1)
    return np.concatenate([a[..., :3] / np.maximum(a[..., 3:], .02) * k, k], 2)


def without(a, pts, feather=.5):
    return a * (1 - polygon(a.shape, pts, feather))[..., None]


def shift(pts, dx, dy):
    return [(x + dx, y + dy) for x, y in pts]


def ramp(v):
    v = np.clip(v, 0, 1)
    return v * v * (3 - 2 * v)


def patch(*pts):
    """Paints the places another part used to cover."""
    return lambda a: fill(a, polygon(a.shape, pts))


FACE = [(182, 84), (190, 81), (206, 82.5), (216, 82.5), (221, 85), (223, 96), (222, 108), (219, 119), (211, 129), (198, 131), (185, 122), (178, 105)]
BROWED = [(182, 85), (186, 78.5), (196, 74.8), (207, 73.5), (218, 73.5), (222, 80), (224, 96), (222, 108), (219, 119), (211, 129), (198, 131), (185, 122), (178, 105)]
LAUGH = [(180, 90), (188, 85.5), (206, 85), (215, 85.5), (221, 87.5), (223.5, 96), (222, 108), (219, 119), (211, 129), (198, 131), (185, 122), (178, 105)]
EYES = [[(181, 97), (185, 88), (193, 85), (201, 87), (203.5, 97), (200, 106), (192, 108.5), (184, 105)], [(211, 97), (212, 90), (217, 86), (221, 89), (221.5, 97), (219, 105), (213.5, 105)]]
LASHES = [([(182.5, 98.5), (187, 102.3), (193, 103.4), (198, 102.4), (202, 99.6)], 1.15), ([(211.5, 100), (214.5, 102.4), (218, 102), (220.3, 99)], .95)]


def lea():
    P, G = sheet()
    cut = Cutter()
    parts, flat, hand, ribbon = cut.parts, cut.flat, cut.hand, cut.ribbon

    # Arm with sleeve, down to the wrist.
    ribbon('arm', P[0], [(146, 132.5), (152.5, 132), (158, 137), (161, 146), (159.5, 155), (156, 166), (151.5, 172.5), (143.5, 186), (141, 200), (140.8, 213), (123.4, 213),
        (123.2, 196), (124.4, 182), (127.4, 168), (125.6, 164.5), (131, 155.8), (138, 145.2)],
        [(149, 131), (146, 147), (140.5, 162), (134.5, 178), (132, 194), (131.8, 207), (132, 213)], 20, [1, 3, 5],
        extra=lambda a: fill(a, polygon(a.shape, [(136, 150), (140, 137), (149, 131), (158, 135), (161, 150), (156, 166), (140, 160)])))
    hand('fist', P[0], [(123.4, 198), (141, 198), (147, 215), (149.4, 226), (146, 234), (142, 239), (120, 240), (114, 222)], (131.8, 207), (132, 200), (131.8, 209))
    # Knuckles towards the viewer: the far hand, and the near one in front of the body.
    hand('fist2', P[5], [(212, 78), (222, 66), (240, 66), (252, 80), (244, 95), (231, 110), (212, 101), (221, 92)], (225, 98), (221.5, 105.5), (226, 96), 156)
    hand('palm', P[6], [(211, 166), (222, 168), (224, 160), (258, 158), (258, 172), (250, 192), (226, 192), (220, 188), (211, 187)], (221, 178), (212, 177), (222, 178), 99)

    # Leg with trouser leg, down into the sock. The far leg of the first pose is
    # the only one that nothing covers.
    ribbon('leg', P[0], [(178, 209), (201, 209), (203, 222), (204.5, 234), (199, 240), (198, 250), (196, 262), (193.3, 268), (193.5, 273.3), (187, 275.5),
        (180, 280.5), (173, 284.5), (168.3, 284), (166.3, 271), (167.6, 262), (169.7, 252), (170.2, 244), (174, 241), (176.3, 230), (181.8, 221)],
        [(189, 208), (188, 221), (184.5, 238), (182.5, 252), (180.5, 270), (179.5, 287)], 18, [1, 3, 5],
        extra=lambda a: fill(a, polygon(a.shape, [(169, 274), (193, 274), (191.5, 284), (188, 290), (173, 290), (169.5, 284)])))
    flat('shoe', P[0], [(126.5, 274), (153.5, 278), (155, 284), (163, 293), (166.6, 299), (168, 304), (167, 309.5), (150, 316), (112, 312), (114, 296), (120, 280)], (138.5, 286))

    # Trunk: shirt with a rounded shoulder under the sleeve, hips seen from the side.
    shirt = [(153.5, 130), (147, 134.5), (140, 142), (137, 152), (143, 164), (151, 172), (146, 181), (143.2, 195), (142.5, 204.5),
        (160, 209), (180, 210), (201.5, 206), (200, 194), (197.5, 180), (195, 166), (196.5, 153), (193, 143), (187, 135), (181, 132),
        (183.5, 138), (179.5, 141.5), (170, 141.7), (161.5, 137.3), (156, 131)]
    flat('shirt', P[0], shirt, (172, 221), spine=87)
    flat('hips', P[5], [(129, 196), (182, 196), (178, 206), (172, 222), (171, 234), (158, 238), (147, 240), (128, 229), (124, 215)], (151, 219))

    # Head, hair and neck all come from one pose, so that the seams match.
    H = P[2]
    neck = [(160, 121), (184, 131), (180, 138), (180, 145.5), (176.5, 146.5), (168, 142.5), (161, 135)]
    flat('neck', H, neck, (169, 143), .5, extra=lambda a: fill(a, polygon(H.shape, [(159, 122), (184, 130), (184, 156), (161, 154)])))
    flat('strand', H, [(186, 138), (197, 139.5), (195, 146.5), (191, 151), (189, 147)], (169, 143), .5,
         extra=lambda a: fill(a, polygon(H.shape, [(176, 128), (198.5, 132), (197.5, 140), (195, 148), (190.5, 152.5), (178, 146)])))
    behind = polygon(H.shape, [(136, 92), (150, 108), (166, 120), (168, 142), (160, 160), (146, 178), (130, 189), (118, 190), (116, 150)], 2)
    ribbon('hair', H, [(146, 40), (90, 40), (50, 100), (50, 205), (120, 205), (119.5, 180), (123, 169), (125, 162), (130, 154), (139, 143), (149, 135), (157, 132), (159, 122), (150, 119.5), (143, 114), (139.5, 106), (139.5, 92), (143, 84)],
        [(137, 62), (124, 88), (112, 114), (103, 140), (97, 166), (96, 194)], 62, [0, 5], 1, extra=lambda a: fill(a, behind, 9), neck=(169, 143))
    head = polygon(H.shape, [(50, 0), (240, 0), (240, 120), (212, 128), (206, 135.5), (199, 136.6), (189, 135), (180, 131.5), (166, 126.5), (161, 121), (158, 134), (120, 150), (50, 150)], .7)
    y, x = np.mgrid[0:H.shape[0], 0:H.shape[1]].astype(np.float32)
    fade = 1 - ramp((y - 66 - (x - 100) * .55) / 34) * ramp((150 - x) / 13)
    below = ramp((y - 118) / 10) * ramp((166 - x) / 6)
    a = H * (head * fade * (1 - below))[..., None]
    part, x0, y0 = trim(a)
    parts['head'] = (part, {'x': 169 - x0, 'y': 143 - y0})
    face = Face(H, [(191.5, 97), (215.5, 97), (204, 120.5)], FACE)
    cut.faces({
        'joy': face.take(P[5], [(173.5, 93.5), (197, 92), (189.5, 116)]),
        'fright': face.take(G, [(193.5, 802), (220.5, 800), (211, 828)], BROWED),
        'laugh': face.take(G, [(879, 829), (905.5, 825), (898.5, 853)], LAUGH),
        'blink': face.closed(EYES, LASHES, (208, 95)),
    }, (169, 143))
    return parts


def lea_gym():
    """The star costume: the same child in her gym suit, with a ponytail."""
    P, G = sheet()
    S = G[:356, :300]
    cut = Cutter()
    flat, hand, ribbon = cut.flat, cut.hand, cut.ribbon
    ribbon('arm', S, [(178, 146), (168, 148), (161, 158), (157, 175), (149.5, 190), (147, 205), (147, 231.5), (167, 232.5), (168, 218), (170, 205), (174, 192), (178, 180), (180.5, 168), (184, 158), (183, 149)],
        [(177, 145), (170, 163), (163, 183), (158, 203), (157, 222), (157, 230), (157, 233)], 20, [1, 3, 5])
    hand('fist', S, [(147, 230), (167, 230), (171.5, 243), (172.6, 249), (171.5, 254), (167.5, 256), (168.5, 263), (150, 264), (142, 246)], (157, 230), (157, 229.5), (157, 232.5))
    hand('fist2', P[5], [(212, 78), (222, 66), (240, 66), (252, 80), (244, 95), (231, 110), (212, 101), (221, 92)], (223, 101), (222.5, 103), (225, 98), 156)
    hand('palm', G, [(272, 857), (284, 836), (296, 829), (308, 836), (306, 872), (284, 874), (272, 871)], (273, 864), (271.5, 864), (275, 863), 112)
    ribbon('leg', S, [(176, 221), (207, 221), (206, 236), (202, 248), (197.3, 266), (192, 276), (187, 293), (182, 317), (160, 318), (160, 304), (161.3, 290), (169.5, 272), (173, 262), (175.5, 244), (175.5, 228)],
        [(190, 222), (188.5, 236), (184, 262), (177, 283), (171, 306), (170.5, 317), (170.5, 319.5)], 21, [1, 3, 5],
        extra=lambda a: fill(a, polygon(a.shape, [(160, 312), (182, 312), (180, 326), (162, 326)])))
    flat('shoe', S, [(156, 319), (162, 317.5), (172, 313.5), (181, 316), (184, 324), (192, 334), (193.5, 349), (152, 349), (154, 330)], (170.5, 317.5))
    stripe = polygon(S.shape, [(174, 222), (190, 222), (187, 250), (184, 264), (172, 264)], .4)

    def plain(a):
        rgb = cv2.inpaint(solid(a), (stripe > .3).astype(np.uint8) * 255, 5, cv2.INPAINT_TELEA) / 255.
        k = stripe[..., None]
        return np.dstack([a[..., :3] * (1 - k) + rgb.astype(np.float32) * a[..., 3:] * k, a[..., 3]])
    flat('hips', plain(S), [(174, 219), (229, 219), (228, 240), (221, 254), (207, 262), (190, 262), (179, 252), (177, 238)], (201, 238))
    flat('shirt', S, [(178, 131.5), (184, 134.5), (200, 139), (207, 135.5), (217, 139), (215, 149), (224, 152), (229, 163), (230, 186), (227.5, 210), (229, 226), (218, 228.5), (205, 227.5),
        (178, 222.5), (177, 217), (182, 208), (179, 192), (179, 178), (172, 167), (168, 157), (174, 148), (178.5, 145)], (201, 238), spine=97)
    neck = (196, 142)
    flat('neck', S, [(184, 127), (212, 134), (209, 138), (198, 136), (186, 132.5)], neck, .5, extra=lambda a: fill(a, polygon(S.shape, [(180, 126), (212, 134), (212, 150), (182, 146)])))
    skull = [(178, 25), (168, 25), (158, 29), (150, 40), (149, 50), (141.5, 65), (139, 85), (143, 102), (152, 115), (163, 124.3), (176, 129.3), (184, 131), (198, 133.6), (211, 136), (222, 135.6), (232, 131), (240, 120), (262, 90), (255, 20)]
    flat('head', S, skull, neck, .6)
    behind = polygon(S.shape, [(140, 40), (160, 36), (166, 60), (164, 100), (172, 130), (150, 150), (136, 100)], 1.5)
    ribbon('hair', S, [(181, 29), (172, 8), (120, 0), (60, 40), (60, 212), (138, 212), (150, 188), (156, 165), (168, 145), (172, 128), (163, 124.5), (152, 115.3), (143, 102), (139, 85), (141.5, 65), (149, 50), (152, 38), (160, 29), (170, 26)],
        [(128, 8), (122, 50), (115, 95), (117, 135), (122, 170), (121, 205)], 58, [0, 5], .8, extra=lambda a: fill(a, behind, 7), neck=neck)
    move = lambda pts: [(x + 16.5, y - 2.5) for x, y in pts]
    # This eye is wider: keep the whole lash inside the exchanged area.
    wide = lambda pts: [(x - (7 if x < 200 else 0), y) for x, y in move(pts)]
    face = Face(S, [(207.5, 95), (233, 93.5), (221, 119)], wide(FACE))
    cut.faces({
        'joy': face.take(G, [(908, 436), (933.5, 433), (925, 459)], wide(LAUGH)),
        'fright': face.take(G, [(193.5, 802), (220.5, 800), (211, 828)], wide(BROWED)),
        'laugh': face.take(G, [(879, 829), (905.5, 825), (898.5, 853)], wide(LAUGH)),
        'blink': face.closed([[(x - (4 if x < 210 else 0), y) for x, y in move(e)] for e in EYES], [(move(p), w) for p, w in LASHES], (224, 92)),
    }, neck)
    return cut.parts


def fiona():
    P, Q = sheet(1, 'jungle-queen.webp')
    cut = Cutter()
    flat, hand, ribbon = cut.flat, cut.hand, cut.ribbon
    ribbon('arm', P[0], [(147, 142), (153, 146), (156, 155), (153, 166), (151, 178), (147.5, 186), (143, 186), (139, 194), (138, 204), (136.3, 215), (114, 215),
        (115, 200), (115.5, 188), (119, 176.5), (117, 173.5), (121, 166), (128, 156), (137, 148)],
        [(146, 141), (142, 156), (136, 170), (130, 183), (127, 197), (125.7, 210), (125.5, 215)], 22, [1, 3, 5],
        extra=patch((131, 160), (136, 147), (146, 141), (155, 145), (157, 158), (151, 175), (136, 170)))
    hand('fist', P[0], [(114, 203), (135.5, 203), (135.8, 209), (140.6, 215), (142.6, 224), (142, 231.5), (138, 235), (138.5, 240), (136, 244), (118, 242), (109, 232), (109, 222)], (125.7, 210), (125.7, 203), (125.7, 212))
    hand('fist2', P[5], [(199, 68), (210, 56), (225, 56), (238, 68), (236, 82), (227, 93), (221, 102), (202, 94), (204.5, 85)], (213, 92), (209.5, 99.5), (214, 90), 156)
    hand('palm', P[6], [(211, 166), (222, 168), (240, 157), (256, 156), (264, 164), (258, 172), (250, 190), (230, 192), (221, 189), (211, 188)], (222, 179), (212, 178), (223, 179), 99)

    ribbon('leg', P[0], [(168, 213), (180, 213), (196, 211), (196.5, 222), (197, 236), (192, 243), (190, 252), (187, 263), (185.5, 273), (187, 274), (186.5, 278.6), (180, 278.6), (173, 282), (167, 285.5), (161, 284), (157.5, 279),
        (157, 271), (157.5, 262), (161.5, 250), (162, 246.5), (169.5, 245), (170, 232), (168, 222)],
        [(182, 211), (181.5, 224), (178.5, 242), (175, 254), (172.5, 272), (171.5, 290)], 20, [1, 3, 5],
        extra=patch((158, 275), (186, 275), (185, 285), (183, 293), (161, 293), (158.5, 285)))
    flat('shoe', P[0], [(114, 284), (118, 281), (121.5, 277.5), (150.5, 280), (153, 285), (154, 290), (160, 292.5), (166.4, 297), (168, 303), (166.5, 311), (160, 316), (112, 316), (111, 300)], (137, 287))

    flat('shirt', P[0], [(149, 143), (143, 145), (137, 152), (134, 160), (137, 172), (147, 186), (142, 191), (139, 198), (138, 207.5), (150, 211.3), (172, 212.5), (195, 209.5), (194.5, 200), (194.2, 188), (194, 176), (193.5, 163), (192, 155.5), (188, 150.5), (181, 148.3), (177.5, 147.5),
        (179.5, 151.5), (175.5, 154), (167, 152.5), (157, 147.5)], (168, 226), spine=79)
    flat('hips', P[5], [(119, 184), (170, 184), (171, 204), (169, 212), (163, 222), (157, 226), (153.5, 237), (140, 237), (125, 231), (111, 221), (114, 210), (117, 198)], (143, 217),
        extra=lambda a: patch((122, 188), (174, 188), (172, 208), (122, 206))(a * (1 - polygon(a.shape, [(110, 180), (120, 193), (134, 201.5), (150, 206), (166, 206), (175, 203.5), (180, 180)], .5))[..., None]))

    H, neck = P[2], (163, 155)
    flat('neck', H, [(151, 131), (175, 143), (171.5, 147), (171, 153), (172, 156.5), (169, 157), (163, 154.5), (152, 145), (151.5, 141), (153, 138)], neck, .5,
         extra=patch((149, 133), (176, 141), (177, 168), (154, 166)))
    flat('strand', H, [(175, 145), (197, 147.5), (198, 153), (192, 159), (186, 162), (182.5, 157), (178, 151)], neck, .5, extra=patch((168, 140), (197, 142), (196, 152), (190, 160), (186, 163), (172, 156)))
    behind = polygon(H.shape, [(130, 103), (144, 119), (160, 131), (162, 146), (154, 158), (140, 168), (125, 176), (112, 178), (110, 150)], 2)
    ribbon('hair', H, [(140, 25), (85, 25), (50, 100), (50, 190), (108, 180), (110.5, 173), (115, 166.5), (120, 161.5), (130, 153.5), (140, 147.5), (148, 144), (152, 140), (151, 131), (144, 130), (137, 125), (133, 117), (133, 104), (137, 95)],
        [(131, 73), (118, 97), (107, 122), (100, 142), (98, 160), (97, 178)], 62, [0, 5], 1, extra=lambda a: fill(a, behind, 9), neck=neck)
    y, x = np.mgrid[0:H.shape[0], 0:H.shape[1]].astype(np.float32)
    fade = 1 - ramp((y - 77 - (x - 94) * .55) / 34) * ramp((144 - x) / 13)
    below = ramp((y - 129) / 10) * ramp((160 - x) / 6)
    flat('head', H * (fade * (1 - below))[..., None], [(40, 0), (250, 0), (250, 131), (207, 139), (201, 146), (194, 148), (184, 146.8), (174, 143.7), (160, 137.5), (154, 131.5), (152, 145), (114, 161), (40, 161)], neck, .7)
    own = lambda pts: shift(pts, -5.5, 10)
    # Above the lashes, below the brows; then above the brows.
    low = [(174, 98), (177, 94.5), (186, 91.8), (200, 92), (208, 92.5), (214, 95)] + own(LAUGH)[5:]
    high = [(174.5, 97), (177, 91.5), (184, 84), (192, 81), (202, 79), (210, 80), (213.5, 86), (217, 104)] + own(BROWED)[7:]
    face = Face(H, [(186.5, 106.5), (209.5, 106.5), (199, 131)], own(FACE))
    G = sheet()[1]
    cut.faces({
        'joy': face.take(P[5], [(166, 95), (190, 94), (181.5, 119.5)], low),
        'fright': face.take(G, [(193.5, 802), (220.5, 800), (211, 828)], high),
        'laugh': face.take(Q, [(850.5, 825), (877.5, 821), (870.5, 849)], low),
        'blink': face.closed([own(e) for e in EYES], [(own(p), w) for p, w in LASHES], (202, 105)),
    }, neck)
    return cut.parts


def fiona_queen():
    """The star costume: candy queen with a crown, a flared skirt and a lollipop."""
    P, Q = sheet(1, 'jungle-queen.webp')
    Q = crisp(Q)
    S, W = Q[:350, :300], Q[700:1066, :300]
    cut = Cutter()
    flat, hand, ribbon = cut.flat, cut.hand, cut.ribbon
    ribbon('arm', S, [(152, 143), (160, 145), (168, 152), (171, 163), (169, 173), (164, 179), (160, 179), (161, 185), (156, 183), (152.5, 188), (150.7, 197), (150, 207), (150, 219), (132, 219), (131.5, 205), (132.5, 193), (136, 178), (130, 176), (134, 170), (131, 165), (134, 156), (142, 147)],
        [(153, 141), (151, 155), (148, 171), (144, 186), (142, 201), (141, 214), (141, 219)], 24, [1, 3, 5])
    hand('fist', S, [(131, 207), (150, 207), (152, 218), (156, 228), (157.5, 236), (151, 239), (150, 244), (144, 246.5), (130, 241), (126, 231), (127.5, 222)], (141, 214), (141, 207), (141, 216))
    hand('fist2', P[5], [(199, 68), (210, 56), (225, 56), (238, 68), (236, 82), (227, 93), (221, 102), (202, 94), (204.5, 85)], (213, 92), (209.5, 99.5), (214, 90), 156)
    hand('palm', P[6], [(211, 166), (222, 168), (240, 157), (256, 156), (264, 164), (258, 172), (250, 190), (230, 192), (221, 189), (211, 188)], (222, 179), (212, 178), (223, 179), 99)
    grip = [(219, 174), (221, 167), (227, 163.5), (234, 164), (240, 166), (241.5, 174), (240, 184), (235, 191), (226, 190), (220, 189), (208, 195), (205, 177)]
    hand('hold', S, grip, (218, 184), (209, 185), (219, 183), 96)
    flat('prop', S, [(247, 98), (258, 100), (267, 109), (270, 121), (265, 133), (257, 141), (256, 150), (253, 163), (244, 158), (240, 153), (236, 165), (240, 168), (230, 190), (227, 199), (218, 197), (224, 187), (229, 170), (233, 155), (222, 156), (219, 150), (223, 143), (224, 135), (231, 137), (226, 126), (227, 112), (235, 102)], (229, 177),
        extra=lambda a: patch((233, 158), (237.5, 160), (227.5, 192), (222.5, 189))(without(a, grip)))

    ribbon('leg', S, [(172, 269), (199.8, 267.5), (199, 275), (197, 290), (196.8, 300), (195.5, 301.5), (190, 301.5), (183, 305), (177, 308), (172.5, 303), (172.5, 293), (171.2, 278)],
        [(187, 237), (187, 249), (186, 265), (184.5, 281), (183.5, 298), (183, 314)], 20, [1, 3, 5],
        extra=lambda a: patch((174, 298), (195.5, 298), (194, 318), (174, 318))(patch((172.5, 232), (201.5, 232), (200, 276), (172, 276))(a)))
    flat('shoe', S, [(128, 322), (130, 308), (134.5, 304), (137, 301), (160.5, 302.5), (164, 308.5), (169, 314), (178, 319), (183, 327), (182.5, 334), (178, 340), (150, 340), (128, 335)], (148, 310))

    # Bodice and skirt from the pose with the arms spread.
    down = lambda pts: shift(pts, 0, -700)
    bodice = down([(157, 838), (165, 847), (172, 851.5), (181, 852.5), (187, 850), (189, 846), (184, 841.5), (190, 842), (195, 850), (197, 862), (198, 875), (197, 883), (203, 883), (208, 889), (208, 897), (195, 898), (178, 900),
        (163, 901), (150, 901), (137, 899), (135.5, 892), (140, 886), (145, 886), (143, 876), (144, 866), (146, 855), (150, 845)])
    sleeve = down([(110, 830), (150, 828), (157, 837), (161, 845), (163.5, 857), (161, 867), (153, 875), (140, 876), (120, 876)])
    flat('shirt', W, bodice, (173, 228), spine=81, extra=lambda a: patch(*down([(157, 838), (166, 846), (166, 872), (148, 884), (145, 884), (143, 876), (144, 866), (146, 855), (150, 845)]))(without(a, sleeve)))
    level = cv2.warpAffine(W, np.float32([[1, 0, 0], [.1, 1, -17.3]]), (W.shape[1], W.shape[0]), flags=cv2.INTER_CUBIC)
    frill = down([(146, 888), (136, 884), (128, 877), (122, 880), (118, 892), (115, 901), (104, 906), (97, 912), (95, 920), (89, 926), (89, 936), (95, 943), (103, 950), (113, 953), (125, 952), (137, 951), (146, 949), (152, 943), (158, 939), (170, 940), (180, 935),
        (188, 936), (195, 939), (203, 934), (212, 930), (222, 931), (236, 928), (247, 919), (242, 911), (230, 904), (215, 899), (208, 893), (200, 889)])
    flat('skirt', np.clip(level, 0, 1), [(x, y + .1 * (x - 173)) for x, y in frill], (173, 228), waist=196)

    neck = (174, 153)
    flat('neck', S, [(159, 124), (186, 137), (183.5, 141), (183, 147), (187, 151), (187.5, 153.5), (183, 153.5), (174, 149.5), (165, 143), (164, 138), (160.5, 133)], neck, .5,
         extra=patch((157, 126), (187, 135), (188, 166), (165, 164)))
    flat('strand', S, [(186, 138), (209, 131), (210, 140), (206, 147), (199, 143.5), (188, 142)], neck, .5, extra=patch((180, 134), (208, 134), (208, 144), (200, 150), (184, 150)))
    behind = polygon(S.shape, shift([(130, 103), (144, 119), (160, 131), (162, 146), (154, 158), (140, 168), (125, 176), (112, 178), (110, 150)], 6, -6), 2)
    ribbon('hair', S, [(146, 60), (125, 54), (90, 56), (60, 100), (60, 172), (124, 170.5), (128, 162), (134, 150.5), (142, 144), (151, 140), (158, 139), (160, 136), (159, 128), (157, 124), (150, 122), (143, 117), (139.5, 110), (139.5, 100), (143, 92)],
        [(137, 67), (124, 91), (113, 116), (107, 136), (105, 152), (105, 169)], 62, [0, 5], 1, extra=lambda a: fill(a, behind, 9), neck=neck)
    y, x = np.mgrid[0:S.shape[0], 0:S.shape[1]].astype(np.float32)
    fade = 1 - ramp((y - 70 - (x - 100) * .55) / 34) * ramp((150 - x) / 13)
    below = ramp((y - 121) / 10) * ramp((166 - x) / 6)
    flat('head', S * (fade * (1 - below))[..., None], [(60, 0), (205, 0), (240, 50), (222, 90), (219.5, 118), (212, 128), (206, 134.5), (199, 137.7), (190, 137.2), (185, 137), (176, 133.5), (166, 128), (160, 123), (158, 136), (121, 154), (60, 154)], neck, .7)
    own = lambda pts: shift(pts, -6.5, 1.5)
    low = [(173, 90), (176, 86.8), (185, 84.8), (198, 85), (208, 85.5), (216, 86), (219.5, 91), (219.5, 97)] + own(LAUGH)[6:]
    high = [(173, 90), (175.5, 84), (183, 76.5), (191, 73.5), (200, 71.5), (209, 73), (213, 79), (217, 97)] + own(BROWED)[7:]
    face = Face(S, [(185, 98.5), (210.5, 98), (200.5, 123)], own(FACE))
    G = sheet()[1]
    cut.faces({
        'joy': face.take(Q, [(208.5, 453.5), (234, 452.5), (221.5, 478)], low),
        'fright': face.take(G, [(193.5, 802), (220.5, 800), (211, 828)], high),
        'laugh': face.take(Q, [(850.5, 825), (877.5, 821), (870.5, 849)], low),
        'blink': face.closed([own(EYES[0]), shift(own(EYES[1]), 3, -1)], [(own(p), w) for p, w in LASHES], (202, 97)),
    }, neck)
    return cut.parts


def vio_body(cut, P):
    """Arms, legs and jeans. The cook wears the same under her apron."""
    flat, hand, ribbon = cut.flat, cut.hand, cut.ribbon
    ribbon('arm', P[0], [(128, 138), (122, 139), (113, 143), (107, 148), (103, 158), (99, 169), (95, 179), (90, 184), (89, 196), (92.5, 199), (93.3, 206), (93.3, 218), (110, 218), (109.5, 210), (111, 202.5), (115, 201.5), (118.5, 191), (120, 184), (123, 176), (127, 168), (130, 155)],
        [(122, 137), (116, 152), (110, 168), (105, 184), (102, 199), (101.5, 213), (101.5, 218)], 22, [1, 3, 5],
        extra=patch((107, 152), (114, 141), (123, 137), (130, 141), (130, 158), (124, 174), (108, 168)))
    hand('fist', P[0], [(92, 205), (109.3, 205), (111, 213), (117, 218), (121.3, 227), (120.7, 235), (116.5, 238.5), (115.5, 243), (110, 246), (96, 243), (87, 233), (87.5, 222)], (101.5, 212), (101.5, 204), (101.5, 213))
    hand('fist2', P[5], [(199, 66), (208, 59), (224, 60), (236, 72), (235, 85), (227, 94), (221, 104), (202, 100), (206, 90), (199, 82)], (213, 95), (209.5, 103), (214, 93), 154)
    hand('palm', P[6], [(216, 149), (229, 151), (240, 145), (256, 141), (269, 141), (270, 150), (262, 157), (251, 160), (252, 170), (240, 170), (229, 166), (216, 166)], (229, 158.5), (218, 158), (230, 158.5), 98)
    ribbon('leg', P[0], [(142, 217.5), (167.3, 217), (168.3, 225), (167.7, 236), (166, 248), (163.7, 262), (163.5, 275), (165.5, 277), (165.3, 280), (160, 282.5), (155, 287.5), (140, 288), (139, 277), (138.5, 268), (140, 258), (141.5, 252), (140.5, 244), (143, 232), (142, 222)],
        [(155.5, 211), (155.5, 226), (153.5, 243), (152, 257), (151, 272), (151, 286), (151, 290)], 19, [1, 3, 5], cap=12.6, extra=lambda a: patch((139, 280), (165, 279), (163, 292), (140, 292))(patch((142.5, 209), (167, 209), (167, 222), (142.5, 222))(a)))
    flat('shoe', P[0], [(137, 303), (139.5, 294), (139.5, 289), (142, 284), (156, 286), (159.5, 282.5), (166, 281), (170, 286), (177, 293), (187, 297), (193, 301), (196, 305), (196, 314), (165, 315), (136, 314)], (151, 286))
    flat('hips', P[0], [(125, 206), (168, 206), (168.3, 222), (166, 234), (155, 238), (147, 236), (138, 242), (130, 240), (125.5, 233), (123.3, 224), (123, 215)], (143, 221),
        extra=lambda a: patch((125.5, 205), (167, 205), (167, 222), (124, 220))(without(a, [(110, 195), (175, 195), (170, 213), (152, 217.5), (138, 216.5), (116, 212)])))


def vio():
    P, C = sheet(3, 'jungle-chef.webp', 1254, .8)
    cut = Cutter()
    vio_body(cut, P)
    flat, ribbon = cut.flat, cut.ribbon
    flat('shirt', P[0], [(125.5, 137), (136, 141), (148, 143), (156, 140.5), (160, 142.5), (167, 148), (173, 157), (175.8, 167), (173.5, 175), (169.5, 184), (168, 196), (169.3, 209.5), (166, 212.5), (152, 214.6), (140, 214), (125, 211), (117, 209),
        (121, 201), (126, 194), (124.5, 189), (120.5, 182), (119, 176), (111, 166), (109, 156), (112, 147), (118, 141)], (143, 221), spine=83)
    H, neck = P[2], (157, 148)
    flat('neck', H, [(141, 122), (170, 140), (167.5, 147), (166.5, 156), (160, 163), (150, 156), (143, 146), (141, 140), (143, 133)], neck, .5, extra=patch((139, 124), (171, 140), (169, 170), (146, 166)))
    flat('strand', H, [(171, 141), (196, 138), (214, 120), (212, 145), (203, 153), (180, 161), (178, 154), (171, 147.5)], neck, .5, extra=patch((158, 130), (190, 130), (198, 122), (205, 124), (203, 149), (182, 157), (172, 149)))
    behind = polygon(H.shape, [(118, 94), (130, 112), (142, 120), (146, 135), (140, 148), (126, 158), (108, 164), (98, 158), (100, 120)], 2)
    ribbon('hair', H, [(135, 20), (85, 20), (50, 100), (60, 165), (104, 161), (108, 156.5), (114, 150.5), (121, 144.5), (132, 140.5), (139, 138.5), (143, 134), (140, 122), (137, 120.5), (130, 120), (123, 111), (119.5, 102), (119.5, 94), (124, 88)],
        [(118, 60), (107, 83), (99, 106), (96, 126), (95, 143), (95, 160)], 62, [0, 5], 1, extra=lambda a: fill(a, behind, 9), neck=neck)
    y, x = np.mgrid[0:H.shape[0], 0:H.shape[1]].astype(np.float32)
    fade = 1 - ramp((y - 67 - (x - 80) * .55) / 34) * ramp((130 - x) / 13)
    below = ramp((y - 119) / 10) * ramp((146 - x) / 6)
    flat('head', H * (fade * (1 - below))[..., None], [(40, 0), (230, 0), (230, 112), (214, 128), (212, 147), (204, 148), (196, 140.5), (190, 142), (183, 144), (175, 143), (170, 141.3), (160, 137), (150, 130), (143, 124), (141, 120.5), (139, 135), (100, 152), (40, 152)], neck, .7)
    low = [(147, 92), (154, 85), (164, 81.5), (175, 83), (183, 88), (188, 82), (196, 81), (199, 88), (201.5, 102), (199, 118), (192, 130), (180, 136), (165, 132), (152, 120), (146, 104)]
    high = [(147, 92), (149, 80), (156, 71), (166, 67), (178, 69), (184, 76), (187, 71), (196, 68), (199, 75)] + low[7:]
    face = Face(H, [(165.5, 90), (194, 89), (179, 121)], low)
    cut.faces({
        'joy': face.take(P[1], [(163, 86), (191.5, 84), (179, 116)]),
        'fright': face.startle([(166, 90, 14, 10), (194, 89, 9, 9)], [(164, 77, 18, 8), (194, 76, 10, 8)], [(163, 118), (180, 114), (192, 114.5), (191, 127), (180, 129), (166, 124)], (181, 122, 3.6, 4.3), (186, 62, 70), high),
        'laugh': face.take(C, [(805, 767.5), (829, 764.5), (824, 790.5)], high),
        'blink': face.closed([[(154, 92), (157, 86), (163, 82), (170, 82.5), (174, 87), (175.5, 93), (170, 96.5), (160, 96)], [(187, 93), (188, 86), (192, 82), (198, 82), (200.5, 88), (199, 94), (193, 96)]],
            [([(155.5, 92), (161, 95), (167, 95.8), (172, 94.5), (175, 92)], 1.15), ([(188, 92.5), (192, 94.7), (196, 94.3), (199.5, 91.5)], .95)], (183, 86), (38, 22, 20)),
    }, neck)
    return cut.parts


def vio_chef():
    """The star costume: a cook with a tall hat, an apron and a wooden spoon."""
    P, C = sheet(3, 'jungle-chef.webp', 1254, .8)
    cut = Cutter()
    vio_body(cut, P)
    flat, hand, ribbon = cut.flat, cut.hand, cut.ribbon
    S, W = C[:330, :330], C[640:, :330]
    down = lambda pts: shift(pts, 0, -640)
    hand('hold', W, down([(240, 806), (250, 807), (256, 800), (262, 797), (268, 800), (272, 797.5), (278, 801), (278.5, 810), (276, 819), (270, 824), (263, 821), (258, 824), (252, 823), (240, 825)]), (249, 175), (241, 176), (250, 175), 96)
    fist = [(224, 140), (226, 130), (231, 128), (236, 130.5), (240, 127), (247.5, 130), (250.5, 140), (249, 150), (243, 156.5), (238, 152), (231.5, 151), (228, 158), (219, 160), (219, 150)]
    flat('prop', S, [(243, 64), (256, 69), (261.5, 82), (258, 95), (248, 106), (244, 118), (243.5, 133), (242, 150), (242.5, 160), (240, 168), (234, 171), (228, 165), (230, 155), (233, 135), (233, 118), (231, 108), (226, 98), (223.7, 84), (229, 70)], (237, 141),
        extra=lambda a: patch((233.5, 124), (243.5, 124), (241.5, 157), (230.5, 157))(without(a, fist)))
    flat('shirt', W, down([(155, 793.5), (164, 798), (174, 802), (183, 799.5), (190, 801), (197, 809), (201, 817), (204.3, 827), (201, 835), (196, 841), (194.5, 847), (197.5, 853.5), (180, 855.5), (165, 854.5), (152, 853), (150.5, 848), (153, 845), (151.5, 837), (147, 823), (141, 815), (141, 803), (147, 796)]), (174, 237), spine=83)
    flat('skirt', W, down([(157, 847), (196, 847), (205, 857), (218, 863.5), (231, 869.5), (241, 874), (240, 880), (230, 882), (222, 884.5), (215, 888), (206, 890.5), (198, 891.5), (190, 894.5), (180, 894), (170, 892.5), (166, 887.5), (158, 884.5), (155.5, 879.5), (149, 877), (147.7, 870), (149.5, 866), (147, 861), (150, 856), (156, 853)]), (174, 237), waist=214)
    flat('bow', W, down([(150, 843), (143, 838.5), (135, 842), (118, 842), (116, 850), (118, 860), (128, 861.5), (139, 859), (130, 867), (114, 877.5), (113, 881), (120, 885), (127, 893.5), (132, 881), (135, 873), (142, 863), (150, 856), (152, 850)]), (151, 210), hang=[-23, -27])

    neck = (173, 131)
    flat('neck', S, [(158, 109), (183, 124.5), (182.5, 131), (184, 138), (180, 142), (170, 136.5), (164, 132), (163.5, 127), (160, 116)], neck, .5, extra=patch((158, 112), (184, 125), (184, 152), (164, 150)))
    flat('strand', S, [(184, 125), (200, 122), (219, 108), (217, 125), (212, 141), (207, 146), (202, 142), (194, 139), (187, 136.5), (183.5, 133)], neck, .5, extra=patch((174, 116), (198, 116), (209, 110), (207, 136), (203, 142), (186, 137)))
    behind = polygon(S.shape, [(136, 84), (148, 100), (160, 108), (164, 123), (158, 136), (144, 146), (126, 153), (116, 148), (118, 110)], 2)
    ribbon('hair', S, [(150, 55), (127, 60), (110, 62), (90, 80), (90, 152), (131, 150.5), (137, 145), (143, 139), (151, 135), (158, 132.5), (161, 128), (160, 115), (156, 108), (147, 107), (141, 101), (137, 93), (136.5, 86), (141, 80)],
        [(135, 55), (126, 77), (121, 100), (119, 120), (120, 136), (122, 152)], 62, [0, 5], 1, extra=lambda a: fill(a, behind, 9), neck=neck)
    y, x = np.mgrid[0:S.shape[0], 0:S.shape[1]].astype(np.float32)
    fade = 1 - ramp((y - 57 - (x - 96) * .55) / 32) * ramp((147 - x) / 13)
    below = ramp((y - 106) / 10) * ramp((162 - x) / 6)
    flat('head', S * (fade * (1 - below))[..., None], [(90, 0), (182, 0), (181, 28), (200, 31), (216, 52), (222.7, 74), (223, 100), (219, 112), (217, 127), (208, 131), (200, 123.5), (196, 126), (187, 126.8), (183, 125.5), (175, 122.5), (166, 115), (158, 108), (155, 122), (125, 145), (90, 145)], neck, .7)
    low = [(158, 84), (164, 77.5), (174, 73.5), (185, 75), (191, 80), (196, 75), (203, 74), (206, 80), (208, 94), (206, 108), (200, 119), (189, 122), (175, 117), (163, 106), (157, 94)]
    high = [(158, 84), (160, 73), (167, 64), (176, 61), (187, 62), (193, 68), (197, 64.5), (204, 63), (206, 70)] + low[7:]
    face = Face(S, [(176.5, 81.5), (201, 82), (189, 107)], low)
    cut.faces({
        'joy': face.take(P[1], [(163, 86), (191.5, 84), (179, 116)]),
        'fright': face.startle([(177, 81.5, 13, 9), (201, 82, 8, 8.5)], [(175, 69.5, 17, 8), (202, 70, 9, 8)], [(176, 103), (190, 100.5), (200, 101.5), (199, 112), (190, 113.5), (179, 109)], (191, 107.5, 3.3, 3.9), (186, 62, 70), high),
        'laugh': face.take(C, [(805, 767.5), (829, 764.5), (824, 790.5)], high),
        'blink': face.closed([[(166, 83), (169, 77), (175, 73.5), (181, 74), (185, 79), (186.5, 85), (181, 88.5), (171, 87.5)], [(196, 85), (197, 78), (200, 74), (205, 74.5), (207, 80), (206, 86), (201, 88)]],
            [([(167.5, 84), (173, 86.5), (178, 87.3), (183, 86), (186, 84)], 1.1), ([(197, 84.5), (200.5, 86.7), (203.5, 86.2), (206, 84)], .9)], (191, 77), (38, 22, 20)),
    }, neck)
    return cut.parts


def stephan():
    P = cell('jungle-papa.webp', (0, 0, 1254, 1254), .8)
    A, J, L, F = P[:330, :290], P[325:660, 720:930], P[660:, 680:900], P[660:, :330]
    cut = Cutter()
    flat, hand, ribbon = cut.flat, cut.hand, cut.ribbon
    ribbon('arm', A, [(163, 141), (152, 145), (146, 152), (143, 160), (139, 170), (137, 174), (133, 176), (131, 183), (130, 190), (133.5, 192), (135, 201), (138, 214), (138, 222), (156.5, 222), (156, 214), (157, 199), (158, 197), (161, 197.5), (164, 187), (163.2, 181), (165, 172), (168, 162), (168, 152), (165, 143)],
        [(157, 142), (153, 156), (149, 170), (147, 184), (146, 198), (147, 214), (147.5, 221)], 24, [1, 3, 5], extra=patch((144, 160), (148, 149), (157, 141), (166, 146), (167.5, 162), (165, 172), (142, 168)))
    hand('fist', A, [(136, 205), (157, 205), (157.5, 218), (165, 222), (170.5, 228.5), (172, 236), (168, 241), (166.5, 245.5), (163, 249), (150, 251), (141, 247), (135, 240), (134.5, 230), (137, 221)], (147, 215), (147, 206), (147, 216))
    hand('fist2', J, shift([(876, 410), (883, 408), (886, 403), (893, 401), (903, 402), (910, 407), (915, 415), (914, 424), (909, 433), (904, 440), (902, 448), (882, 444), (887, 431), (881, 424), (876, 416)], -720, -325), (176, 112), (172, 122), (177, 111), 154)
    hand('palm', F, shift([(240, 808), (262, 819), (275, 814), (296, 802), (311, 805), (311, 813), (303, 817), (306, 824), (300, 831), (290, 829), (285, 834), (285, 845), (277, 849), (266, 843), (256, 841), (240, 835)], 0, -660), (257, 168), (246, 163), (259, 168), 104)
    ribbon('leg', A, [(189.5, 224), (214.5, 224), (215.8, 235), (215.3, 250), (214.3, 266), (215, 277), (218.4, 288), (210, 288.5), (203, 291.5), (196, 294.3), (186.5, 294), (185, 288), (185.5, 279.5), (187.8, 277), (187.5, 262), (187.5, 250), (191, 238)],
        [(202, 212), (202, 227), (201.5, 244), (201, 260), (201, 277), (201, 293), (201, 297)], 20, [1, 3, 5], cap=13.4,
        extra=lambda a: patch((187, 288), (216, 285), (214, 298), (188, 299))(patch((188.5, 210), (215, 210), (215.5, 250), (214.5, 264), (187.5, 264), (187.5, 250))(without(a, [(186, 215), (194, 215), (199, 238), (193, 252), (186, 262)]))))
    flat('shoe', A, [(183, 310), (187, 307), (186.5, 295), (196, 295.5), (204, 292.2), (212, 289.3), (218, 291), (222, 297), (232, 298.5), (240, 303), (243, 310), (246, 312), (246, 320), (232, 322.5), (213, 323), (183, 321)], (201, 293), extra=patch((189, 285), (214, 285), (216, 297), (188, 302)))
    jacket = [(150, 190), (225, 190), (222, 224.5), (213, 223), (211.5, 213), (192, 213), (190, 224), (183, 225), (150, 218)]
    flat('hips', A, [(169, 206), (214, 206), (216, 226), (214.5, 236), (205, 238), (196, 234.5), (189, 246), (180, 245), (172.5, 239), (168, 230), (167, 218), (169, 206)], (189, 222),
        extra=lambda a: patch((169, 206), (214, 206), (215.5, 226), (200, 234), (188, 245), (180, 244), (172.5, 238), (168, 230), (167, 218))(without(a, jacket) * (1 - polygon(a.shape, [(130, 200), (164, 216), (174, 228), (174, 240), (166, 252), (130, 252)]))[..., None]))
    flat('shirt', A, [(168.5, 124.5), (178, 130.5), (187, 137.5), (191, 146), (197.5, 149.3), (202, 146.5), (201, 138), (201.5, 131), (208, 135), (212, 141), (218, 147), (220.5, 160), (221, 170), (219, 178), (217, 190), (217.3, 205), (221.5, 217.5), (219, 222.5), (214.5, 221), (212, 210.8), (200, 211.3), (191, 210.8), (189.5, 220.5), (185, 222.8), (172, 219), (158, 215.7), (163, 203),
        (165, 192), (163.5, 180), (158, 176), (150, 170), (146, 160), (147, 151), (152, 145.5), (162, 140.5), (162.7, 133)], (189, 222), spine=88)
    neck = (189, 134)
    flat('neck', A, [(168, 119), (180, 125), (195, 130.7), (201.5, 131), (201, 138), (202.5, 146), (198, 150), (190.5, 147), (186.5, 138), (171, 127)], neck, .5, extra=patch((168.5, 119), (201.5, 129), (204, 152), (186, 152), (170, 134)))
    flat('head', A, [(120, 0), (240, 0), (240, 80), (228, 100), (223, 115), (212, 128.6), (203, 131.2), (193, 130.8), (183, 127.7), (174, 123.7), (168.7, 119.5), (165, 114.5), (159, 106.8), (150, 107), (140, 100), (120, 85)], neck, .7)
    low = [(166, 80), (170, 72), (179, 68.5), (196, 69), (204, 72), (210, 69), (220.5, 70), (221.5, 85), (221.5, 103), (213, 121), (202, 127), (186, 123), (173, 112), (166, 95)]
    high = [(166, 80), (170, 66), (180, 58), (196, 57), (204, 63), (211, 57), (219.5, 60)] + low[7:]
    face = Face(A, [(187, 76), (215.5, 75.5), (202, 107)], low)
    cut.faces({
        'joy': face.take(J, [(106.4, 73.9), (133.6, 70.6), (126.7, 102.2)], high),
        'fright': face.startle([(187, 76, 13, 8), (215.5, 76, 9, 8)], [(186, 66, 18, 6), (217, 66, 10, 6)], [(183, 104), (195, 103.5), (211, 103.5), (218, 104.5), (211, 112), (202, 113), (190, 110)], (202, 109, 4, 4.8), (196, 104, 84), high),
        'laugh': face.take(L, [(101.4, 108.9), (127.6, 104.1), (121.7, 137)], high),
        'blink': face.closed([[(175, 79), (180, 72), (187, 69.5), (193, 72), (197, 78), (192, 81.5), (181, 82)], [(206, 79), (208, 71.5), (214, 69), (220.5, 70), (224, 74), (224, 80), (218, 82), (209, 82)]],
            [([(176, 78.5), (182, 80.7), (188, 81), (193, 80), (196.5, 78)], 1.05), ([(208.5, 78.5), (213, 80), (217, 80), (221, 78)], .95)], (203, 84)),
    }, neck)
    return cut.parts


def stephan_boss():
    """The star costume: suit, sunglasses and a briefcase in the near hand."""
    B = cell('jungle-boss.webp', (0, 0, 1066, 1066), 1000 / 1066)
    A, J, L, F = B[:333, :290], B[325:660, 720:960], B[660:, 680:900], B[660:, :330]
    cut = Cutter()
    flat, hand, ribbon = cut.flat, cut.hand, cut.ribbon
    ribbon('arm', A, [(150, 140.5), (140, 143.5), (133, 148), (130, 157), (125, 170), (121, 183), (118.3, 197), (117, 210), (117, 221), (120, 224.5), (142, 223.5), (143.3, 215), (143.3, 197), (146, 190), (150, 183), (155, 175), (158, 165), (157, 150)],
        [(147, 139), (143, 154), (138, 170), (133, 187), (131, 203), (130.5, 221), (130.5, 226)], 24, [1, 3, 5], extra=patch((134, 160), (137, 148), (146, 141), (155, 145), (157, 162), (153, 176), (128, 172)))
    grip = [(121, 223.5), (141.5, 222.5), (146, 228), (149.5, 235), (150, 241), (147, 246), (142.5, 241), (140.5, 245), (140, 249.7), (130, 250.8), (122, 246.5), (117.3, 240), (117.3, 232)]
    hand('hold', A, grip, (131, 224), (131, 215), (131, 222))
    flat('prop', A, [(117, 243), (121, 237), (142, 237), (147, 243), (149, 252), (157, 253.5), (161, 259), (160, 303), (156, 306.5), (143, 306.5), (110, 303), (96.5, 301), (95.5, 296), (99, 272), (102.5, 254), (106, 251.5), (114, 251)], (131, 241),
        extra=lambda a: patch((117.5, 245), (121.5, 238.5), (141, 238.5), (147, 245), (143, 247), (138.5, 242.5), (125, 242.5), (122, 248))(without(a, grip)))
    hand('fist', A, [(219.5, 222.5), (229, 218.5), (236, 215.5), (241, 222), (241.5, 227.5), (240, 231), (242.7, 240), (240, 248), (233, 254.3), (226, 253.3), (218.7, 247), (218.7, 240), (221, 230)], (229.5, 221), (227, 210), (229, 217), 12)
    hand('fist2', J, shift([(901.5, 379), (908, 377), (909, 371), (916, 369), (926, 370.5), (933, 377), (937, 384), (935.5, 395), (930, 407), (920, 405), (909.5, 399), (903, 392), (901, 385)], -720, -325), (199.5, 78), (197, 90), (198.5, 82), 156)
    hand('palm', F, shift([(251.5, 810), (260, 807.5), (270, 799), (284, 782), (290.5, 783), (290, 789), (297, 787), (301, 791), (294, 799), (303, 800), (305.5, 805), (299, 811), (288, 816), (282.5, 821), (282.5, 830), (277, 833), (268, 829.5), (261, 830), (254, 832.5), (251.5, 825)], 0, -660), (252.5, 160), (240, 160), (248, 160), 96)
    ribbon('leg', A, [(181, 238), (207.4, 236), (206.5, 260), (205.3, 285), (206.5, 304.5), (197, 306.5), (188, 308.7), (176.5, 307.5), (178, 290), (179, 272), (178.5, 262)],
        [(193, 216), (193, 232), (192.5, 250), (192, 269), (192, 288), (192, 306), (192, 310)], 20, [1, 3, 5], cap=13.6, extra=patch((180, 214), (207, 214), (207, 250), (180, 250)))
    flat('shoe', A, [(176.5, 309), (190, 309), (198, 307), (206, 305), (213, 311), (224, 313.5), (231, 317.5), (234.5, 323), (236.5, 326), (230, 329.5), (212, 330.5), (190, 329.8), (175, 328.5), (175, 320)], (192, 303), extra=patch((180, 296), (205, 296), (206, 310), (178, 314)))
    flat('hips', A, [(158, 214), (207, 214), (207.3, 238), (197, 243), (182, 249), (169, 247), (160, 240), (156, 230)], (180, 224),
        extra=lambda a: patch((158, 214), (207, 214), (207, 238), (197, 242), (182, 248), (169, 246), (160, 239), (156, 230))(without(a, [(120, 200), (230, 200), (230, 237), (120, 237)])))
    flat('shirt', A, [(157.5, 122.5), (167, 127.5), (177, 131.5), (185, 135), (191, 130), (196, 132), (202, 139), (209, 143), (214, 150), (217, 160), (218, 168), (214, 178), (210, 190), (208, 200), (209.3, 212), (211, 233), (205, 234.5), (199, 229), (196.5, 217), (194, 214), (191, 222), (187, 230), (181, 235), (165, 234.8), (147.5, 232.5), (147, 226), (151, 212),
        (155, 199), (154, 190), (149, 183), (144, 178), (138, 170), (135, 160), (137, 147), (145, 143), (153, 138), (154.5, 130)], (180, 224), spine=93)
    neck = (180, 131)
    flat('neck', A, [(159, 113), (170, 120), (183, 126), (191.5, 126), (191.5, 130), (185, 135.5), (175, 132), (159, 124.5)], neck, .5, extra=patch((159, 113), (191, 125), (191, 140), (160, 134)))
    flat('head', A, [(110, 0), (230, 0), (230, 90), (215, 100), (210, 113), (202, 123.7), (193, 127.5), (185, 128), (174, 124.5), (164, 119.5), (157, 113.3), (151, 105.3), (145, 105), (136, 99), (110, 80)], neck, .7)
    low = [(157, 92), (165, 89), (177, 88), (188, 84), (197, 81), (203, 85.5), (211, 86), (210, 100), (204, 115), (195, 123.5), (182, 122.5), (168, 114.5), (159, 104)]
    face = Face(A, [(176, 73), (207.5, 72), (191, 101)], low)
    cut.faces({
        'fright': face.startle([], [], [(172, 101), (185, 99), (200, 99), (208, 100), (201, 108), (191, 111), (179, 107.5)], (191, 105, 4, 4.8), (196, 104, 84), low),
        'laugh': face.take(L, [(116.3, 95), (144.4, 88.6), (135.8, 121)]),
    }, neck)
    return cut.parts


HEROES = {'stephan': stephan, 'stephan-boss': stephan_boss, 'vio': vio, 'vio-chef': vio_chef, 'lea': lea, 'lea-gym': lea_gym, 'fiona': fiona, 'fiona-queen': fiona_queen}


def pack(parts, width=512):
    order = sorted(parts, key=lambda n: -parts[n][0].shape[0])
    x = y = row = 0
    spots = {}
    for n in order:
        h, w = parts[n][0].shape[:2]
        if x + w + 2 > width:
            x, y, row = 0, y + row, 0
        spots[n] = (x + 1, y + 1)
        x += w + 2
        row = max(row, h + 2)
    sheet = np.zeros((y + row, width, 4), np.float32)
    table = {}
    for n, (px, py) in spots.items():
        a, meta = parts[n]
        h, w = a.shape[:2]
        sheet[py:py + h, px:px + w] = a
        table[n] = {'at': [px, py, w, h], **{k: ([round(float(i), 3) for i in v] if isinstance(v, list) else round(float(v), 3)) for k, v in meta.items()}}
    return to_image(sheet), table


if __name__ == '__main__':
    name = sys.argv[1]
    parts = HEROES[name]()
    img, table = pack(parts)
    if '--debug' in sys.argv:  # every expression on its head
        out = sys.argv[sys.argv.index('--debug') + 1]
        h, w = parts['head'][0].shape[:2]
        row = np.zeros((h, w * 5, 4), np.float32)
        for i, n in enumerate(['head', 'joy', 'fright', 'laugh', 'blink']):
            if n not in parts: continue
            a = parts['head'][0].copy(); b, m = parts[n]
            y, x = round(parts['head'][1]['y'] - m['y']), round(parts['head'][1]['x'] - m['x'])
            v = a[y:y + b.shape[0], x:x + b.shape[1]]
            v[:] = v * (1 - b[..., 3:]) + b
            row[:, i * w:(i + 1) * w] = a
        bg = Image.new('RGBA', (w * 5, h), (110, 140, 165, 255)); bg.alpha_composite(to_image(row))
        bg.resize((w * 15, h * 3), Image.LANCZOS).convert('RGB').save(f'{out}/faces-{name}.png')
    img.save(f'{ROOT}/attached_assets/rig-{name}.webp', quality=92, method=6, exact=False)
    with open(f'{ROOT}/client/src/game/renderer/rig-{name}.ts', 'w') as f:
        f.write(f'// Generated by tools/hero-parts.py {name}. Do not edit.\n')
        f.write('export default ' + json.dumps(table, separators=(',', ':')).replace('},"', '},\n"') + ';\n')
    print(img.size, os.path.getsize(f'{ROOT}/attached_assets/rig-{name}.webp') // 1024, 'KB')
    if '--debug' in sys.argv:
        out = sys.argv[sys.argv.index('--debug') + 1]
        bg = Image.new('RGBA', img.size, (110, 140, 165, 255))
        bg.alpha_composite(img)
        bg.resize((img.width * 3, img.height * 3), Image.LANCZOS).convert('RGB').save(f'{out}/atlas-{name}.png')
