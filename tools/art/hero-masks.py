#!/usr/bin/env python3
"""Which pixels of a painted hero are hair or cloth, and how light they are.

The shop lets the children dye and exchange the clothes. For that every rig
sheet (attached_assets/rig-*.webp) gets a mask of the same size:
  red    how much of the pixel is hair or cloth (0 skin, print, sole, metal)
  green  light and shade of the cloth without its colour, 128 is the middle

  python3 tools/art/hero-masks.py [preview.png]
"""
import re, sys
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
NAMES = ['lea', 'fiona', 'stephan', 'vio', 'lea-gym', 'fiona-queen', 'stephan-boss', 'vio-chef']

# Face and ear, in pixels of the part "head". Everything outside is hair.
FACE = {
 'lea': [(44,78),(49,70),(58,70),(66,80),(69,83),(71,72),(81,64),(93,55),(104,45),(112,34),(116,29),(119,38),(123,47),(125,54),(125,62),(126,92),(116,114),(100,115),(66,100),(62,96),(52,97),(45,88)],
 'fiona': [(45,81),(50,72),(59,73),(67,82),(70,86),(72,74),(83,66),(95,57),(107,47),(113,38),(117,33),(121,41),(126,50),(128,57),(127,66),(129,96),(119,117),(103,118),(68,104),(63,99),(53,100),(46,91)],
 'stephan': [(4,74),(12,72),(24,74),(25,82),(27,70),(27,52),(32,42),(38,33),(48,30),(60,29),(72,28),(80,29),(86,36),(92,60),(97,90),(90,130),(50,130),(28,112),(22,101),(12,99),(5,84)],
 'vio': [(39,76),(45,69),(53,72),(57,76),(60,66),(62,48),(64,38),(70,31),(78,28),(92,28),(104,31),(113,40),(119,55),(122,82),(112,116),(100,119),(80,112),(60,95),(50,96),(42,88)],
 'lea-gym': [(17,76),(21,70),(30,70),(38,80),(41,84),(43,72),(53,64),(64,56),(76,46),(84,36),(89,26),(93,34),(99,42),(103,52),(103,62),(104,92),(94,111),(78,112),(46,103),(35,97),(24,97),(18,88)],
 'fiona-queen': [(37,100),(42,93),(50,94),(57,102),(60,105),(62,95),(71,88),(82,79),(93,69),(100,59),(104,53),(108,62),(113,70),(116,78),(115,88),(116,116),(106,134),(90,135),(58,124),(52,120),(44,119),(38,110)],
 'stephan-boss': [(4,75),(12,73),(24,74),(25,82),(27,70),(27,52),(32,42),(38,33),(48,28),(58,26),(70,25),(78,27),(84,36),(98,55),(101,90),(88,130),(50,130),(27,110),(22,101),(12,99),(5,84)],
 'vio-chef': [(37,93),(42,87),(50,89),(55,93),(57,84),(58,68),(61,58),(66,52),(74,49),(86,49),(96,52),(103,60),(107,72),(109,98),(100,126),(88,128),(70,121),(55,107),(48,107),(40,102)],
}
# Crown and cook's cap are not hair.
CAP = {
 'fiona-queen': [12,18,34,0,62,-2,86,12,86,27,62,29,42,35,22,47,12,34],
 'vio-chef': [0,30,20,6,54,-2,76,12,77,26,60,33,44,40,30,56,16,60,2,48],
}

def hsv(rgb):
    h = cv2.cvtColor(rgb.astype(np.float32)/255, cv2.COLOR_RGB2HSV)
    return h[...,0], h[...,1], h[...,2]

def hue(h, a, b):
    return (h >= a) & (h <= b) if a <= b else (h >= a) | (h <= b)

def hair(name, rgb, alpha):
    """The hairline is drawn by hand, the colours decide the last pixels."""
    hh, ww = alpha.shape
    big = 4
    face = np.zeros((hh*big, ww*big), np.uint8)
    cv2.fillPoly(face, [np.array(FACE[name], np.int32)*big], 255)
    k = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n*2+1, n*2+1))
    img = cv2.resize(rgb, (ww*big, hh*big), interpolation=cv2.INTER_CUBIC)[..., ::-1].copy()
    mark = np.where(face > 0, cv2.GC_PR_FGD, cv2.GC_PR_BGD).astype(np.uint8)
    mark[cv2.erode(face, k(11)) > 0] = cv2.GC_FGD
    mark[cv2.dilate(face, k(11)) == 0] = cv2.GC_BGD
    if 'stephan' not in name:
        cv2.grabCut(img, mark, None, np.zeros((1,65)), np.zeros((1,65)), 4, cv2.GC_INIT_WITH_MASK)
    skin = np.isin(mark, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8)*255
    skin = cv2.morphologyEx(cv2.morphologyEx(skin, cv2.MORPH_OPEN, k(5)), cv2.MORPH_CLOSE, k(5))
    n, lab, stat, _ = cv2.connectedComponentsWithStats(skin)
    if n > 1:
        skin = np.where(lab == 1+np.argmax(stat[1:, 4]), 255, 0).astype(np.uint8)
    m = 1-cv2.resize(cv2.GaussianBlur(skin, (0,0), 2.4), (ww, hh), interpolation=cv2.INTER_AREA)/255.
    if name in CAP:
        cut = np.zeros((hh, ww), np.uint8)
        cv2.fillPoly(cut, [np.array(CAP[name], np.int32).reshape(-1, 2)], 255)
        m *= 1-cut/255.
    if name == 'lea-gym':
        h, s, v = hsv(rgb)
        m[hue(h, 190, 280) & (s > .4)] = 0
    return m

def cloth(name, part, rgb, alpha):
    h, s, v = hsv(rgb)
    hh, ww = alpha.shape
    row = np.arange(hh)[:, None]*np.ones((1, ww))
    skin = hue(h, 12, 40) & (s > .42) & (v > .42)
    one = np.ones((hh, ww), bool)
    key = f'{name}:{part}'
    if part in ('hair', 'strand'): return one
    if key == 'lea:arm': return (row < 34) | ((row < 40) & ~skin)
    if key == 'lea:leg': return (row < 24) | ((row < 38) & ~skin)
    if name == 'lea' and part in ('shirt', 'hips'): return one
    if key == 'lea:shoe': return hue(h, 165, 205) & (s > .35)
    if key == 'fiona:arm': return (row < 38) | ((row < 43) & ~skin)
    if key == 'fiona:leg': return (row < 28) | ((row < 42) & hue(h, 320, 8))
    if key == 'fiona:shirt':
        print_ = np.zeros((hh, ww), np.uint8)
        cv2.fillPoly(print_, [np.array([(26,28),(36,19),(46,22),(56,17),(62,30),(58,46),(52,61),(40,60),(30,50)], np.int32)], 1)
        return ~((print_ > 0) & ((s > .28) | (v > .42)))
    if key == 'fiona:hips': return one
    if name in ('fiona', 'fiona-queen') and part == 'shoe': return hue(h, 195, 235) & (s > .45)
    if key == 'stephan:arm': return (row < 48) | ((row < 53) & ~(hue(h, 5, 40) & (s > .4)))
    if key == 'stephan:shirt':
        tee = np.zeros((hh, ww), np.uint8)
        cv2.fillPoly(tee, [np.array([(46,20),(54,30),(62,22),(66,40),(67,90),(44,92),(43,60)], np.int32)], 1)
        return ~((cv2.dilate(tee, np.ones((5, 5))) > 0) & (v > .5) & ~hue(h, 180, 260))
    if name == 'stephan' and part in ('leg', 'hips'): return one
    if key == 'stephan:shoe': return row < 31
    if name in ('vio', 'vio-chef') and part == 'arm': return (row < 60) | ((row < 67) & hue(h, 340, 17))
    if key == 'vio:shirt': return (hue(h, 340, 15.5) & (s > .42) & (v > .3)) | ((row > 44) & (np.arange(ww)[None, :] < 20))
    if name in ('vio', 'vio-chef') and part in ('leg', 'hips'): return one
    if name in ('vio', 'vio-chef') and part == 'shoe': return hue(h, 340, 16) & (s > .5) & (row < 29)
    if name == 'lea-gym' and part in ('shirt', 'arm', 'leg', 'hips'): return hue(h, 170, 260) & (s > .42)
    if key == 'lea-gym:shoe': return (row < 32)
    if name == 'fiona-queen' and part in ('skirt', 'arm', 'shirt'):
        m = hue(h, 325, 358) & (s > .22)
        if part == 'skirt': m &= (row > 24) | (np.arange(ww)[None, :] < 50)
        if part == 'arm': m &= row < 40
        if part == 'shirt': m &= row < 52
        return m
    if key == 'fiona-queen:leg': return one
    if key == 'stephan-boss:shirt': return ((s < .5) | hue(h, 200, 280)) & (v < .5) & ~(hue(h, 340, 20) & (s > .45))
    if key == 'stephan-boss:arm': return row < 84
    if name == 'stephan-boss' and part in ('leg', 'hips'): return one
    if key == 'stephan-boss:shoe': return one
    if key == 'vio-chef:shirt' or key == 'vio-chef:skirt' or key == 'vio-chef:bow': return hue(h, 27 if part == 'bow' else 33, 64) & (s > .42)
    return ~one

def main():
    sheets = []
    for name in NAMES:
        img = cv2.imread(str(ROOT/f'attached_assets/rig-{name}.webp'), cv2.IMREAD_UNCHANGED)
        rgb, alpha = img[..., 2::-1].copy(), img[..., 3]
        out = np.zeros((*alpha.shape, 3), np.uint8)
        table = (ROOT/f'client/src/game/renderer/rig-{name}.ts').read_text()
        light = cv2.cvtColor(rgb.astype(np.float32)/255, cv2.COLOR_RGB2LAB)[..., 0]
        for part, at in re.findall(r'"(\w+)":\{"at":\[([\d,]+)\]', table):
            x, y, w, h = map(int, at.split(','))
            sel = np.s_[y:y+h, x:x+w]
            a = alpha[sel]
            if part == 'head': m = hair(name, rgb[sel].copy(), a)
            else:
                m = cloth(name, part, rgb[sel], a).astype(np.float32)
                if 0 < m.mean() < 1:
                    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((3, 3)))
                    m = cv2.GaussianBlur(m, (0, 0), .7)
            use = (m > .6) & (a > 200)
            if not use.any(): continue
            l = light[sel]
            low, mid, high = np.percentile(l[use], (4, 50, 96))
            # Dark and light cloth get the same depth of shade.
            s = np.where(l < mid, 128-112*(mid-l)/max(mid-low, 9)*min(1, (mid-low+12)/34), 128+104*(l-mid)/max(high-mid, 7)*min(1, (high-mid+14)/34))
            out[sel][..., 0] = np.round(np.clip(m, 0, 1)*255)
            out[sel][..., 1] = np.round(np.clip(s, 4, 252))
        sheets.append(out)
    # One atlas: two rows of four sheets, 512 wide, every row 264 high.
    atlas = np.zeros((264*2, 512*4, 3), np.uint8)
    for i, s in enumerate(sheets):
        atlas[i//4*264:i//4*264+s.shape[0], i%4*512:i%4*512+512] = s
    cv2.imwrite(str(ROOT/'attached_assets/rig-masks.webp'), atlas[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, 101])
    if len(sys.argv) > 1:
        view = np.full_like(atlas, 150)
        for i, name in enumerate(NAMES):
            img = cv2.imread(str(ROOT/f'attached_assets/rig-{name}.webp'), cv2.IMREAD_UNCHANGED)
            rgb, a = img[..., 2::-1].astype(np.float32), img[..., 3:]/255.
            m, s = sheets[i][..., :1]/255., sheets[i][..., 1:2]/255.
            base = np.array([70, 90, 235], np.float32)
            dyed = np.where(s < .5, base*(.25+1.5*s), base+(255-base)*(s-.5)*1.1)
            o = (rgb*(1-m)+dyed*m)*a+150*(1-a)
            view[i//4*264:i//4*264+o.shape[0], i%4*512:i%4*512+512] = o
        cv2.imwrite(sys.argv[1], cv2.resize(view, None, fx=1.95, fy=1.95, interpolation=cv2.INTER_CUBIC)[..., ::-1])

main()
