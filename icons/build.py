"""Max Royale's own icons: drawn here, built into one small font (index.html, @font-face 'MR Icons').
Run:  python -m venv env && env/Scripts/python -m pip install fonttools shapely brotli
      env/Scripts/python icons/build.py            → icons/preview.html, and the font put into index.html
Each icon sits on a 24 x 24 grid, y down, solid shapes that take the text's colour. NAMES' order is the
code point (U+E001 is the first), so only ever add at the end."""
import base64, io, math, os, re, sys
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box, MultiPolygon
from shapely.ops import unary_union

P = lambda *p: Polygon(p)
C = lambda x, y, r: Point(x, y).buffer(r, 24)
R = lambda x, y, w, h: box(x, y, x + w, y + h)
U = lambda *s: unary_union(s)
rot = lambda s, a, o=(12, 12): affinity.rotate(s, a, origin=o)
flip = lambda s: affinity.scale(s, -1, 1, origin=(12, 12))
mv = lambda s, x, y: affinity.translate(s, x, y)
def L(*p, w=2.6, cap=2): return LineString(p).buffer(w / 2, cap_style=cap, join_style=2, mitre_limit=4)
def arc(x, y, r, a, b, w=2.6, n=40):  # degrees, clockwise from 3 o'clock
    return L(*[(x + r * math.cos(math.radians(a + (b - a) * i / n)), y + r * math.sin(math.radians(a + (b - a) * i / n))) for i in range(n + 1)], w=w)
def cut(x, y, w, h, c=3): return P((x, y), (x + w - c, y), (x + w, y + c), (x + w, y + h), (x, y + h))  # the design's cut corner
def star(x, y, r, k=.44, n=5): return Polygon([(x + (r if i % 2 == 0 else r * k) * math.sin(math.pi * i / n), y - (r if i % 2 == 0 else r * k) * math.cos(math.pi * i / n)) for i in range(2 * n)])
def grid(*pts): return Polygon(pts)
FRAME = lambda x, y, w, h, t=2.4, c=3: cut(x, y, w, h, c) - cut(x + t, y + t, w - 2 * t, h - 2 * t, max(c - 1, .1))
SHIELD = P((3, 3), (21, 3), (21, 12), (19, 16.5), (12, 22), (5, 16.5), (3, 12))
UP = P((12, 2), (21.5, 12), (16, 12), (16, 22), (8, 22), (8, 12), (2.5, 12))
CARD = lambda: cut(0, 0, 11, 15, 2.5)

def swords():
    one = U(P((3, 2), (7.5, 2.5), (17.2, 12.2), (14.2, 15.2), (3.5, 6.5)), L((11.6, 17.8), (19.8, 9.6), w=2.6), L((16.4, 14.4), (21, 19), w=3))
    other = flip(one)
    return U(one, other - one.buffer(1.1, join_style=2))
def trophy():
    return U(P((6, 2), (18, 2), (17.4, 9.5), (14.6, 13.5), (9.4, 13.5), (6.6, 9.5)), R(10.7, 13, 2.6, 5), P((7.5, 17.5), (16.5, 17.5), (18, 22), (6, 22)),
             L((6.5, 5), (2.8, 5), (3.6, 9.2), (7.5, 11), w=2), L((17.5, 5), (21.2, 5), (20.4, 9.2), (16.5, 11), w=2))
def coin(): return C(12, 12, 10) - (C(12, 12, 7.6) - C(12, 12, 6.2)) - P((12, 7.6), (15.2, 12), (12, 16.4), (8.8, 12))
def search(): return U(C(10, 10, 7.8) - C(10, 10, 4.9), L((15.2, 15.2), (21, 21), w=3.8))
def medal(): return U(P((4, 1.5), (9.5, 1.5), (13, 8.5), (8, 10)), P((20, 1.5), (14.5, 1.5), (11, 8.5), (16, 10)), C(12, 15, 7.6)) - star(12, 15.2, 4.4) 
def starI(): return star(12, 12.8, 11.6, .46)
def cards():
    back = rot(mv(CARD(), 2.6, 4.2), -13); front = rot(mv(CARD(), 10, 5), 9)
    return U(back - front.buffer(1.2, join_style=2), front - rot(P((15.5, 9), (18.2, 12.5), (15.5, 16), (12.8, 12.5)), 9))
def shield(): return SHIELD - P((12, 5.6), (12, 18.6), (7.2, 15), (5.6, 11.4), (5.6, 5.6))
def copy():
    f = cut(8, 7, 13, 15, 3.5); return U(cut(3, 2, 13, 15, 3.5) - f.buffer(1.4, join_style=2), f - U(R(11, 12.4, 7, 1.9), R(11, 16.2, 7, 1.9)))
def crown(): return U(P((2, 5.5), (7.2, 10), (12, 3), (16.8, 10), (22, 5.5), (20.2, 16), (3.8, 16)), R(3.8, 17.6, 16.4, 3.4))
def globe():
    hole = lambda s: s.intersection(C(12, 12, 7.6)); e = affinity.scale(C(12, 12, 9.8), .46, 1)
    return U(C(12, 12, 10) - C(12, 12, 7.8), (e - affinity.scale(C(12, 12, 9.8), .24, .92)).intersection(C(12, 12, 9)), R(3, 11, 18, 2))
def drop():
    pts = [(12, 1.5), (18.2, 10.5)] + [(12 + 7 * math.cos(math.radians(a)), 15 + 7 * math.sin(math.radians(a))) for a in range(-20, 201, 10)] + [(5.8, 10.5)]
    return Polygon(pts).buffer(0) - (arc(12, 14.8, 3.9, 95, 178, 1.9))
def target(): return U(C(12, 12, 10) - C(12, 12, 7.5), C(12, 12, 5) - C(12, 12, 2.3), R(11, 0.8, 2, 5), R(11, 18.2, 2, 5), R(.8, 11, 5, 2), R(18.2, 11, 5, 2))
def calc(): return cut(4, 2, 16, 20, 4) - U(R(7, 5.4, 8.6, 3.6), *[R(7 + 3.7 * i, 11.4 + 3.7 * j, 2.4, 2.4) for i in range(3) for j in range(2)])
def up(): return UP
def down(): return rot(UP, 180)
def refresh():
    return U(arc(12, 12, 7.8, -20, -165, 2.8), arc(12, 12, 7.8, 160, 15, 2.8), P((22.6, 3.2), (22.6, 11.6), (14.4, 11.6)), P((1.4, 20.8), (1.4, 12.4), (9.6, 12.4)))
def trend(): return U(L((2.5, 18.5), (9, 11.8), (13, 15.4), (19.2, 8), w=3), P((13.5, 3.8), (22, 3.8), (22, 12.6)))
def fall(): return affinity.scale(trend(), 1, -1, origin=(12, 12))
def flag():
    f = P((6.4, 2.5), (22, 2.5), (19.4, 8), (22, 13.5), (6.4, 13.5)); return U(R(2.6, 1.5, 2.6, 21), f - U(R(9.6, 2.5, 3.6, 3.7), R(6.4, 6.2, 3.2, 3.6), R(13.2, 6.2, 3.4, 3.6), R(9.6, 9.8, 3.6, 3.7)))
def scales():
    pan = lambda x: U(P((x - 4.8, 13.5), (x + 4.8, 13.5), (x + 2.8, 17.6), (x - 2.8, 17.6)), L((x - 3.8, 14), (x, 6), (x + 3.8, 14), w=1.4))
    return U(R(10.9, 2, 2.2, 18), R(4, 4.4, 16, 2.4), R(6.5, 19.6, 11, 2.6), pan(5.6), pan(18.4))
def bolt(): return P((14.5, 1), (4, 13.6), (10.6, 13.6), (8.6, 23), (20, 9.6), (13, 9.6))
def person(): return U(C(12, 7, 5), P((2.8, 22), (4.4, 16), (8, 13.6), (16, 13.6), (19.6, 16), (21.2, 22)))
def helmet():  # a hero: plumed helmet
    head = P((4, 11), (7, 6.6), (12, 5.4), (17, 6.6), (20, 11), (20, 18), (15, 22.5), (13.2, 22.5), (13.2, 15), (17, 13.6), (17, 11.6), (7, 11.6), (7, 13.6), (10.8, 15), (10.8, 22.5), (9, 22.5), (4, 18))
    return U(head, P((10.4, 1), (13.6, 1), (14.4, 4.6), (9.6, 4.6)))
def calendar(): return U(cut(3, 4, 18, 18, 3.5) - U(R(5.4, 10, 13.2, 9.6)), R(6.5, 1.5, 2.8, 4.6), R(14.2, 1.5, 2.8, 4.6), R(7.6, 12, 3.4, 2.4), R(13, 12, 3.4, 2.4), R(7.6, 15.6, 3.4, 2.4))
def boat(): return U(P((1.5, 15.5), (22.5, 15.5), (18.8, 21.8), (5.2, 21.8)), P((11, 1.5), (11, 13.6), (2.8, 13.6)), P((13, 4), (20.5, 13.6), (13, 13.6)))
def burst(): return star(12, 12, 11.5, .52, 9) - star(12, 12, 4.6, .55, 9)
def pause(): return U(R(5, 3, 5, 18), R(14, 3, 5, 18))
def warn(): return P((12, 1.8), (23, 21.5), (1, 21.5)) - U(P((10.5, 8.4), (13.5, 8.4), (13, 14.8), (11, 14.8)), R(10.7, 16.4, 2.6, 2.6))
def bars(): return U(R(2.5, 13, 5, 9), R(9.5, 3, 5, 19), R(16.5, 8, 5, 14))
def link():
    a = FRAME(1.5, 8, 12, 8, 2.5, .1); one = rot(a, -45, (12, 12)); other = rot(FRAME(10.5, 8, 12, 8, 2.5, .1), -45, (12, 12)); bar = rot(R(8, 10.8, 8, 2.4), -45)
    return U(one - rot(R(8.6, 5, 8, 14), -45).difference(one) , other, bar) - rot(U(R(10.2, 7, 3.6, 3), R(10.2, 14, 3.6, 3)), -45)
def key(): return U(C(7.5, 12, 6) - C(7.5, 12, 2.7), R(12.4, 10.6, 10, 2.9), R(19.4, 12, 3, 5.4), R(14.8, 12, 2.8, 4))
def pair():  # two together
    a = U(C(8, 7.4, 4.2), P((1, 21), (2.2, 15.4), (5, 13.2), (11, 13.2), (13.8, 15.4), (15, 21))); b = U(C(16.4, 7.4, 4.2), P((9.4, 21), (10.6, 15.4), (13.4, 13.2), (19.4, 13.2), (22, 15.4), (23, 21)))
    return U(a, b - a.buffer(1.2, join_style=2))
def plus(): return cut(2.5, 2.5, 19, 19, 4.5) - U(R(10.6, 6.4, 2.8, 11.2), R(6.4, 10.6, 11.2, 2.8))
def puzzle(): return U(R(3, 8, 13, 13.5), C(9.5, 6, 3.3), C(18, 14.7, 3.3)) - C(9.5, 20.2, 2.7) 
def gem(): return U(P((6, 3), (18, 3), (22.5, 8.6), (1.5, 8.6)), P((1.8, 10.2), (7.4, 10.2), (11.2, 21.5)), P((9, 10.2), (15, 10.2), (12, 21)), P((16.6, 10.2), (22.2, 10.2), (12.8, 21.5)))
def flame(): return P((13, 1), (18, 7), (20, 13), (18.8, 18), (15.4, 22), (8.6, 22), (5.2, 18), (4.2, 13), (6.8, 8), (9.2, 11), (11.6, 7)) - P((12.3, 12), (15.4, 16.4), (14.4, 19.8), (9.8, 19.8), (8.8, 17), (10.4, 15.6))
def castle(): return U(P((4, 2), (7.6, 2), (7.6, 4.6), (10.2, 4.6), (10.2, 2), (13.8, 2), (13.8, 4.6), (16.4, 4.6), (16.4, 2), (20, 2), (20, 8.6), (17.6, 11), (17.6, 18), (6.4, 18), (6.4, 11), (4, 8.6)), R(4, 19.4, 16, 2.8)) - P((10, 18), (10, 13), (12, 11), (14, 13), (14, 18))
def clock(): return C(12, 12, 10) - C(12, 12, 7.4) | L((12, 6.4), (12, 12.6), (16.2, 14.8), w=2.4)
def hourglass(): return U(R(4, 1.5, 16, 3), R(4, 19.5, 16, 3), P((6, 5.8), (18, 5.8), (18, 8), (13.6, 12), (18, 16), (18, 18.2), (6, 18.2), (6, 16), (10.4, 12), (6, 8))) - P((8.6, 16.8), (12, 13.8), (15.4, 16.8))
def pad(): return P((6, 5.5), (18, 5.5), (21, 8), (23, 17), (20, 20), (15.5, 15.6), (8.5, 15.6), (4, 20), (1, 17), (3, 8)) - U(R(5.6, 9.6, 5.4, 1.9), R(7.35, 7.85, 1.9, 5.4), C(17.4, 8.9, 1.25), C(15, 11.6, 1.25))
def people():
    m = U(C(12, 8, 4.2), P((5.2, 21.5), (6.2, 16), (9, 13.8), (15, 13.8), (17.8, 16), (18.8, 21.5))); s = U(C(4.8, 7.6, 3), P((0.4, 18.6), (1.2, 13.8), (3, 12), (7.6, 12), (7.6, 18.6)))
    return U(m, U(s, flip(s)) - m.buffer(1.2, join_style=2))
def reset(): return U(arc(12.6, 12.6, 7.8, -140, 150, 2.8), P((2, 2.6), (2, 11.4), (10.8, 11.4)))
def cloud(): return U(C(7, 14.4, 5), C(13, 10, 6.4), C(18, 15, 4.4), R(7, 13, 11, 6.4)) 
def folder(): return U(P((2, 4), (9, 4), (11.4, 7), (20, 7), (20, 9.4), (2, 9.4)), P((2, 11), (22.6, 11), (20, 20.5), (2, 20.5)))
def share(): return U(L((6, 12), (18, 5.4), w=2.2), L((6, 12), (18, 18.6), w=2.2), C(6, 12, 3.7), C(18, 5.4, 3.7), C(18, 18.6, 3.7))
def gear():
    t = U(*[rot(P((9.8, 1), (14.2, 1), (15.2, 6), (8.8, 6)), 45 * i) for i in range(8)]); return U(C(12, 12, 8.2), t) - C(12, 12, 3.6)
def trash(): return U(P((4.6, 8), (19.4, 8), (18, 22.5), (6, 22.5)) - U(R(9, 10.8, 1.9, 8.6), R(13.1, 10.8, 1.9, 8.6)), R(3, 4.2, 18, 2.6), R(8.6, 1.5, 6.8, 3.4) - R(10.6, 3.2, 2.8, 1.2))
def moon(): return C(11.4, 12.4, 9.8) - C(16.4, 8.4, 8.2)
def sun(): return U(C(12, 12, 5.2), *[rot(P((10.6, 1), (13.4, 1), (12.9, 4.8), (11.1, 4.8)), 45 * i) for i in range(8)])
def arrow():  # archetypes: bow and arrow head
    return U(arc(8.2, 15.8, 11.4, -98, 8, 2.8), L((3, 21), (17.6, 6.4), w=2.4), P((22.6, 1.4), (20.4, 9.6), (14.4, 3.6)), P((1.5, 17.5), (6.5, 17.5), (6.5, 22.5), (1.5, 22.5)) - P((1.4, 22.6), (1.4, 20.6), (3.4, 22.6)))
def save(): return U(P((9, 1.5), (15, 1.5), (15, 9), (20, 9), (12, 17), (4, 9), (9, 9)), P((2.5, 15.5), (5.3, 15.5), (5.3, 19.4), (18.7, 19.4), (18.7, 15.5), (21.5, 15.5), (21.5, 22.3), (2.5, 22.3)))
def road(): return P((8, 2), (16, 2), (22.5, 22), (1.5, 22)) - U(P((11.3, 3.8), (12.7, 3.8), (12.9, 7.6), (11.1, 7.6)), P((11, 10), (13, 10), (13.2, 14), (10.8, 14)), P((10.7, 16.4), (13.3, 16.4), (13.5, 20.6), (10.5, 20.6)))
def layers():
    a = lambda y: P((12, y), (22, y + 5), (12, y + 10), (2, y + 5)); return U(a(1.5), a(6.8) - a(3.5), a(12) - a(8.7))
def check(): return L((3.5, 12.5), (9.5, 18.5), (20.5, 6), w=4)
def lock(): return U(cut(4, 10, 16, 12.5, 3) - U(C(12, 15.2, 1.9), R(11.1, 15.6, 1.8, 3.8)), L((7.6, 11), (7.6, 5.6), (10, 3), (14, 3), (16.4, 5.6), (16.4, 11), w=2.6))
def unlock(): return U(cut(4, 10, 16, 12.5, 3) - U(C(12, 15.2, 1.9), R(11.1, 15.6, 1.8, 3.8)), L((7.6, 11), (7.6, 5.6), (10, 3), (14, 3), (16.4, 5.6), (16.4, 6.6), w=2.6))
def pencil(): return rot(U(R(8.8, 1, 6.4, 3), R(8.8, 5.2, 6.4, 11.4), P((8.8, 17.6), (15.2, 17.6), (12, 23.6))), 45)
def ticket(): return P((1.5, 5), (22.5, 5), (22.5, 9.4), (20.2, 12), (22.5, 14.6), (22.5, 19), (1.5, 19), (1.5, 14.6), (3.8, 12), (1.5, 9.4)) - star(12, 12.4, 4.6)
def bug(): return U(affinity.scale(C(12, 14, 6), 1, 1.35), P((8, 5.8), (9.4, 2.6), (14.6, 2.6), (16, 5.8)), *[f(L((6.5, y), (1.8, y + d), w=2)) for f in (lambda s: s, flip) for y, d in ((9.6, -3), (14, 0), (18, 3.2))]) - R(11.2, 9, 1.6, 12)
def swap(): return U(P((15, 1.5), (22.5, 7.2), (15, 12.9)), R(2, 5.7, 13.5, 3), P((9, 11.1), (1.5, 16.8), (9, 22.5)), R(8.5, 15.3, 13.5, 3))
def box_(): return U(P((12, 1.4), (21.6, 6.2), (12, 11), (2.4, 6.2)) - P((8.4, 4.9), (10, 4.1), (16.6, 7.4), (15, 8.2)), P((2, 8), (11, 12.5), (11, 22.6), (2, 18)), P((22, 8), (13, 12.5), (13, 22.6), (22, 18)))
def wrench(): return rot(U(C(12, 6.2, 5.6) - R(10.2, -1, 3.6, 7), R(9.9, 10, 4.2, 13)), 45) 
def zz(): return U(L((3, 10.5), (12, 10.5), (3, 20.8), (12.4, 20.8), w=2.8), L((14, 3), (21, 3), (14, 10.4), (21.4, 10.4), w=2.4))
def compass(): return C(12, 12, 10.4) - (P((17.6, 6.4), (14, 14), (6.4, 17.6), (10, 10)) - C(12, 12, 1.5))
def rocket(): return rot(U(P((12, .6), (16, 5.6), (16, 16), (8, 16), (8, 5.6)) - C(12, 8.6, 1.9), P((6.8, 10.4), (6.8, 17), (3, 20), (3, 14.6)), P((17.2, 10.4), (17.2, 17), (21, 20), (21, 14.6)), P((9.4, 17.4), (14.6, 17.4), (12, 23.4))), 40)
def versus(): return U(L((2.5, 4), (6.6, 16), (10.7, 4), w=3), P((13.4, 8), (22, 8), (22, 10.8), (16.4, 10.8), (16.4, 12.8), (22, 12.8), (22, 21), (13.4, 21), (13.4, 18.2), (19, 18.2), (19, 15.6), (13.4, 15.6)))
def skull(): return P((7, 2), (17, 2), (21.4, 6.8), (21.4, 13), (18, 16.4), (18, 21.8), (6, 21.8), (6, 16.4), (2.6, 13), (2.6, 6.8)) - U(P((6, 9), (10.6, 10.2), (10, 13.6), (6.6, 13.6)), P((18, 9), (13.4, 10.2), (14, 13.6), (17.4, 13.6)), R(9, 17.8, 1.5, 4.2), R(13.5, 17.8, 1.5, 4.2))
def signal(): return U(R(2, 16.5, 3.8, 5.5), R(7.4, 12, 3.8, 10), R(12.8, 7.4, 3.8, 14.6), R(18.2, 2.4, 3.8, 19.6))
def dot(): return P((12, 4), (20, 12), (12, 20), (4, 12))
def tower(): return U(P((9.6, 1), (14.4, 1), (14.4, 3.4), (9.6, 3.4)), P((6, 4.6), (18, 4.6), (18, 9), (16, 11), (16, 18.6), (8, 18.6), (8, 11), (6, 9)), R(4.6, 19.8, 14.8, 2.8)) - C(12, 11.4, 2)
def image(): return FRAME(2, 3.5, 20, 17, 2.4, 4) | P((5, 18), (10, 10.5), (13, 14.4), (15, 12), (19, 18)) | C(15.6, 8.6, 1.7)
def chest(): return U(P((4.6, 4), (19.4, 4), (22, 10.4), (14.8, 10.4), (14.8, 9), (9.2, 9), (9.2, 10.4), (2, 10.4)), P((2, 12), (9.2, 12), (9.2, 15.4), (14.8, 15.4), (14.8, 12), (22, 12), (22, 21), (2, 21)), R(10.6, 10.4, 2.8, 3.6))

def smile():  # emotes: a face in a speech bubble
    return U(C(12, 10.8, 9.8), P((4.2, 15), (11, 19.5), (3, 23))) - U(C(8.4, 8.6, 1.7), C(15.6, 8.6, 1.7), arc(12, 10.8, 5, 20, 160, 2.2))
def card(): return cut(4.5, 1.5, 15, 21, 4) - P((12, 6.4), (16, 12), (12, 17.6), (8, 12))

NAMES = ['swords', 'trophy', 'coin', 'search', 'medal', 'starI', 'cards', 'shield', 'copy', 'crown', 'globe', 'drop', 'target', 'calc', 'up', 'down', 'refresh', 'trend', 'fall', 'flag',
         'scales', 'bolt', 'person', 'helmet', 'calendar', 'boat', 'burst', 'pause', 'warn', 'bars', 'link', 'key', 'pair', 'plus', 'puzzle', 'gem', 'flame', 'castle', 'clock', 'hourglass',
         'pad', 'people', 'reset', 'cloud', 'folder', 'share', 'gear', 'trash', 'moon', 'sun', 'arrow', 'save', 'road', 'layers', 'check', 'lock', 'unlock', 'pencil', 'ticket', 'bug',
         'swap', 'box_', 'wrench', 'zz', 'compass', 'rocket', 'versus', 'skull', 'signal', 'dot', 'tower', 'image', 'chest', 'card', 'smile']
CODE = {n: 0xE001 + i for i, n in enumerate(NAMES)}

def font():
    from fontTools.fontBuilder import FontBuilder
    from fontTools.pens.ttGlyphPen import TTGlyphPen
    K, X, Y = 39, 40, 836  # 24 units = 936 of 1000 per em; the box runs from 836 down to -100, centred on capitals
    fb = FontBuilder(1000, isTTF=True); order = ['.notdef'] + NAMES
    fb.setupGlyphOrder(order); fb.setupCharacterMap({CODE[n]: n for n in NAMES})
    glyphs = {'.notdef': TTGlyphPen(None).glyph()}
    for n in NAMES:
        g = globals()[n]().buffer(0).simplify(.03); pen = TTGlyphPen(None)
        for poly in (g.geoms if isinstance(g, MultiPolygon) else [g]):
            for ring, cw in [(poly.exterior, True)] + [(r, False) for r in poly.interiors]:
                pts = [(round(X + x * K), round(Y - y * K)) for x, y in ring.coords[:-1]]
                area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1]))
                if (area < 0) != cw: pts.reverse()
                pen.moveTo(pts[0]); [pen.lineTo(p) for p in pts[1:]]; pen.closePath()
        glyphs[n] = pen.glyph(); glyphs[n].recalcBounds(None)
    fb.setupGlyf(glyphs); # the left bearing must be the drawing's own xMin: with 0 a phone moves every icon to its left edge
    fb.setupHorizontalMetrics({n: (1016, getattr(glyphs[n], 'xMin', 0) or 0) for n in order})
    fb.setupHorizontalHeader(ascent=850, descent=-150); fb.setupNameTable({'familyName': 'MR Icons', 'styleName': 'Regular'})
    fb.setupOS2(sTypoAscender=850, sTypoDescender=-150, usWinAscent=850, usWinDescent=150); fb.setupPost(); fb.font.flavor = 'woff2'
    b = io.BytesIO(); fb.save(b); return b.getvalue()

if __name__ == '__main__':
    here = os.path.dirname(os.path.abspath(__file__)); data = base64.b64encode(font()).decode(); print(len(NAMES), 'icons,', len(data), 'characters')
    face = "@font-face { font-family: 'MR Icons'; src: url(data:font/woff2;base64,%s) format('woff2'); font-weight: 100 900; unicode-range: U+E000-E0FF; }" % data
    cells = ''.join(f'<div><b>&#x{CODE[n]:X};</b><i>&#x{CODE[n]:X}; 14</i><small>{n} {CODE[n]:x}</small></div>' for n in NAMES)
    open(os.path.join(here, 'preview.html'), 'w', encoding='utf-8').write(f"<!DOCTYPE html><meta charset=utf-8><title>Icons</title><style>{face} body{{background:#121413;color:#eef;font-family:Barlow Condensed,'MR Icons',sans-serif;display:grid;grid-template-columns:repeat(11,1fr);gap:8px;margin:12px}} div{{background:#1d211f;padding:8px 4px;text-align:center}} b{{font-size:44px;line-height:1.1;font-weight:400;display:block;color:#d3ff3a}} i{{font-style:normal;font-size:17px}} small{{display:block;opacity:.6;font-size:12px}}</style>{cells}")
    f = os.path.join(here, '..', 'index.html'); s = open(f, encoding='utf-8', newline='').read()
    s2, n = re.subn(r"@font-face \{ font-family: 'MR Icons';[^\n\r]*", lambda m: face, s)
    if n: open(f, 'w', encoding='utf-8', newline='').write(s2)
    print('put into index.html' if n else "index.html has no 'MR Icons' font line yet")
