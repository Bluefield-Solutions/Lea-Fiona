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


def cell(sheet, box):
    im = Image.open(f'{ROOT}/attached_assets/{sheet}').convert('RGBA').crop(box)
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


class Cutter:
    def __init__(self):
        self.parts = {}

    def flat(self, name, src, poly, pivot, feather=.8, extra=None, **more):
        a = src * polygon(src.shape, poly, feather)[..., None]
        if extra is not None:
            a = extra(a)
        cut, x, y = trim(a)
        self.parts[name] = (cut, {'x': pivot[0] - x, 'y': pivot[1] - y, **more})

    def hand(self, name, src, poly, pivot, start, end, turn=0):
        """Hands fade into the forearm instead of ending in an edge."""
        y, x = np.mgrid[0:src.shape[0], 0:src.shape[1]].astype(np.float32)
        d = np.array(end, np.float32) - start
        v = np.clip(((x - start[0]) * d[0] + (y - start[1]) * d[1]) / (d @ d), 0, 1)
        self.flat(name, src, poly, pivot, extra=lambda a: a * (v * v * (3 - 2 * v))[..., None], turn=round(np.radians(turn), 3))

    def ribbon(self, name, src, poly, line, half, marks, feather=.8, extra=None, neck=None):
        a = src * polygon(src.shape, poly, feather)[..., None]
        if extra is not None:
            a = extra(a)
        r, d = unroll(a, line, half)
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


def sheet():
    return [cell('jungle-heroes.webp', (i * 288, 0, i * 288 + 288, 320)) for i in range(8)], cell('jungle-gym.webp', (0, 0, 1066, 1066))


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
    ramp = lambda v: np.clip(v, 0, 1)**2 * (3 - 2 * np.clip(v, 0, 1))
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


HEROES = {'lea': lea, 'lea-gym': lea_gym}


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
