"""Builds data/prado/{floors,rooms.geometry,connections} from the museum leaflet of January 2023.

Usage: python scripts/prado/plan.py <leaflet.pdf> [preview folder]

The leaflet is an isometric vector drawing. The script paints its walls and floors seen from above,
places the room outlines on top and finds the doors: two rooms share a door when their floor joins
through a gap in the wall. Needs PyMuPDF, Pillow and NumPy. The PDF is not in the repository.
"""
import json
import math
import sys
from pathlib import Path

import fitz
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFont

PX = 6  # preview pixels per drawing unit; the outlines below use these pixels
METRES_PER_PX = 0.114  # whole building: 210.75 m in OpenStreetMap (relation 7726080), 1848 px here
PAGES = {'0': (2, 400), '1': (3, 345), '2': (4, 345)}  # page index and lower limit of the drawing
# Floor drawings differ a little in scale: x and y of the south-west corner of the old building, and scale.
ALIGN = {'0': (30, 18, 1.0), '1': (33, 18, 0.996), '2': (19, 18, 0.928)}


def box(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def row(y0, y1, **spans):
    return {name.lstrip('r'): box(a, y0, b, y1) for name, (a, b) in spans.items()}


def circle(cx, cy, r, xmin=0, n=24):
    return [(max(xmin, cx + r * math.cos(2 * math.pi * k / n)), cy + r * math.sin(2 * math.pi * k / n)) for k in range(n)]


def octagon(x0, y0, x1, y1, c):
    return [(x0 + c, y0), (x1 - c, y0), (x1, y0 + c), (x1, y1 - c), (x1 - c, y1), (x0 + c, y1), (x0, y1 - c), (x0, y0 + c)]


ROOMS = {
    '0': {
        '71': octagon(38, 26, 120, 112, 20), '72': box(124, 26, 327, 110), '73': octagon(330, 26, 413, 112, 20),
        '74': circle(334, 211, 54, 286), '47': circle(906, 211, 47), '51': circle(1589, 212, 86),
        **row(312, 399, r67=(38, 184), r66=(187, 255), r65=(258, 329), r64=(330, 400)),
        '75': box(449, 168, 795, 255), '49': box(1018, 168, 1371, 256), '50': box(1407, 168, 1487, 258),
        **row(268, 354, r63B=(415, 482), r62B=(486, 549), r61B=(552, 684), r55B=(1062, 1127), r56B=(1130, 1262), r57B=(1265, 1329)),
        **row(365, 442, r63=(415, 482), r62=(486, 549), r61=(552, 685), r60=(688, 752),
              r55=(1062, 1127), r56=(1130, 1262), r57=(1265, 1329), r58=(1333, 1399)),
        **row(453, 535, r63A=(415, 482), r62A=(486, 549), r61A=(553, 685), r60A=(688, 752),
              r55A=(1062, 1127), r56A=(1130, 1262), r57A=(1265, 1329), r58A=(1333, 1399)),
        **row(26, 112, r52C=(1406, 1549), r52B=(1552, 1623), r52A=(1627, 1775)),
        **row(313, 399, r51C=(1407, 1551), r51B=(1554, 1622), r51A=(1626, 1776)),
        'muses': [(842, 283), (971, 283), (971, 376), (1055, 376), (1055, 453), (998, 453), (975, 490), (940, 512),
                  (906, 517), (872, 512), (837, 490), (815, 453), (760, 453), (760, 376), (842, 376)],
        'jeronimos': [(760, 453), (807, 453), (807, 593), (1008, 593), (1008, 453), (1055, 453), (1055, 542), (1320, 542),
                      (1320, 590), (1282, 590), (1282, 660), (1310, 660), (1310, 707), (1231, 707), (1146, 790), (1125, 875),
                      (1085, 1138), (975, 1145), (1020, 820), (978, 812), (975, 762), (302, 660), (302, 599), (513, 599),
                      (513, 542), (760, 542)],
        'corridor-0a': [(38, 122), (381, 122), (381, 140), (166, 140), (166, 166), (38, 166)],
        'corridor-0b': box(149, 284, 337, 300),
        'corridor-0c': [(421, 120), (822, 120), (822, 91), (857, 91), (857, 159), (441, 159), (441, 268), (421, 268)],
        'corridor-0d': [(804, 159), (823, 159), (823, 354), (760, 354), (760, 268), (804, 268)],
        'corridor-0e': [(991, 159), (1010, 159), (1010, 268), (1038, 268), (1038, 354), (991, 354)],
        'corridor-0f': [(957, 91), (993, 91), (993, 120), (1398, 120), (1398, 355), (1331, 355), (1331, 268), (1379, 268),
                        (1379, 159), (957, 159)],
        'stairs-0a': box(1407, 122, 1508, 158), 'stairs-0b': box(1407, 268, 1508, 305),
    },
    '1': {
        **row(26, 112, r38=(40, 116), r37=(120, 185), r36=(189, 257), r35=(261, 330), r34=(334, 413),
              r44=(1414, 1483), r43=(1487, 1558), r42=(1562, 1633), r41=(1637, 1704), r40=(1709, 1785)),
        **row(314, 399, r23=(40, 112), r22=(115, 186), r21=(190, 259), r20=(263, 332), r19=(336, 407),
              r6=(1415, 1484), r5=(1488, 1558), r4=(1563, 1633), r3=(1638, 1704), r2=(1709, 1785)),
        '39': box(40, 170, 141, 253), '32': octagon(279, 152, 394, 266, 34), '1': circle(1596, 208, 89),
        **row(160, 256, r29=(422, 608), r28=(609, 813), r27=(814, 1003), r26=(1004, 1200), r25=(1201, 1407), r24=(1415, 1487)),
        **row(268, 353, r16B=(415, 682), r10B=(1076, 1129), r9B=(1133, 1268), r8B=(1272, 1333)),
        **row(365, 443, r18=(415, 482), r17=(486, 549), r16=(553, 683), r15=(687, 753), r14=(757, 833), r11=(993, 1065),
              r10=(1069, 1130), r9=(1133, 1269), r8=(1273, 1336), r7=(1339, 1408)),
        **row(454, 534, r18A=(415, 482), r17A=(486, 549), r16A=(553, 683), r15A=(687, 753),
              r10A=(1069, 1130), r9A=(1133, 1269), r8A=(1273, 1336), r7A=(1339, 1408)),
        '12': [(886, 267), (939, 267), (971, 303), (980, 327), (980, 432), (974, 456), (939, 491), (887, 491), (851, 456),
               (845, 432), (845, 327), (855, 303)],
        'C': [(1110, 1146), (1299, 1174), (1272, 1361), (1084, 1333)],
        'D': [(1240, 954), (1331, 967), (1320, 1046), (1230, 1033)],
        'corridor-1a': [(40, 119), (410, 119), (410, 179), (394, 179), (394, 137), (168, 137), (168, 283), (394, 283),
                        (394, 239), (410, 239), (410, 300), (40, 300), (40, 262), (149, 262), (149, 161), (40, 161)],
        'corridor-1b': [(421, 125), (818, 125), (818, 96), (845, 96), (845, 151), (421, 151)],
        'corridor-1c': [(979, 96), (1006, 96), (1006, 125), (1407, 125), (1407, 151), (979, 151)],
        'corridor-1d': box(755, 268, 822, 353), 'corridor-1e': box(1003, 268, 1050, 353),
        'stairs-1a': box(1415, 116, 1513, 150), 'stairs-1b': box(1415, 265, 1513, 300),
    },
    '2': {
        **row(27, 119, r86=(27, 109), r87=(113, 184), r88=(188, 261), r89=(265, 428),
              r79=(1491, 1664), r78=(1668, 1737), r77=(1741, 1809), r76=(1813, 1899)),
        **row(334, 425, r90=(28, 108), r91=(112, 186), r92=(189, 263), r93=(267, 340), r94=(343, 428),
              r80=(1492, 1665), r81=(1669, 1737), r82=(1741, 1809), r83=(1813, 1900)),
        '85': box(28, 195, 135, 272), '79B': circle(1702, 231, 89),
        'cloister': [(1159, 1206), (1379, 1238), (1346, 1453), (1128, 1420)],
        'corridor-2a': [(143, 119), (166, 119), (166, 333), (145, 333), (145, 159), (135, 159), (135, 186), (27, 186),
                        (27, 137), (143, 137)],
        'corridor-2b': [(1778, 134), (1813, 134), (1813, 145), (1848, 145), (1848, 172), (1810, 172), (1810, 290), (1848, 290),
                        (1848, 319), (1779, 319), (1779, 290), (1796, 290), (1796, 172), (1778, 172)],
        'stairs-2a': box(28, 281, 135, 315), 'stairs-2b': box(1491, 141, 1605, 178),
    },
}

# Stairs and lifts from the icons of the leaflet, joined to the nearest space on each floor.
VERTICAL = [
    ('stairs-0a', 'stairs-1a', 'stairs'), ('stairs-1a', 'stairs-2b', 'stairs'), ('stairs-0b', 'stairs-1b', 'stairs'),
    ('corridor-0d', 'corridor-1d', 'stairs'), ('corridor-0e', 'corridor-1e', 'lift'),
    ('corridor-0a', 'corridor-1a', 'lift'), ('corridor-1a', 'corridor-2a', 'lift'), ('corridor-1a', 'stairs-2a', 'stairs'),
    ('51', '1', 'lift'), ('1', 'corridor-2b', 'lift'),
    ('jeronimos', 'C', 'lift'), ('jeronimos', 'C', 'stairs'), ('C', 'cloister', 'lift'), ('C', 'cloister', 'stairs'),
]
# Joined by a short corridor that the plan does not name.
EXTRA_DOORS = [('C', 'D'), ('79B', '80')]


def from_above(x, y):
    a, b = x / (2 * math.cos(math.pi / 6)), y
    return a + b, a - b


def outline(drawing):
    paths, current = [], []
    for item in drawing['items']:
        if item[0] == 're':
            r = item[1]
            paths.append([(r.x0, r.y0), (r.x1, r.y0), (r.x1, r.y1), (r.x0, r.y1)])
            continue
        if item[0] == 'qu':
            q = item[1]
            paths.append([(p.x, p.y) for p in (q.ul, q.ur, q.lr, q.ll)])
            continue
        start = item[1]
        if not current or abs(current[-1][0] - start.x) + abs(current[-1][1] - start.y) > 0.02:
            if current:
                paths.append(current)
            current = [(start.x, start.y)]
        if item[0] == 'l':
            current.append((item[2].x, item[2].y))
        else:
            p, q, r, s = item[1:]
            for k in range(1, 11):
                t = k / 10
                w = ((1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t * t, t**3)
                current.append(tuple(sum(c * getattr(pt, axis) for c, pt in zip(w, (p, q, r, s))) for axis in 'xy'))
    return paths + ([current] if current else [])


def paint(page, bottom):
    shapes = []
    for d in page.get_drawings():
        r, fill = d['rect'], d['fill']
        if not fill or r.y1 < 60 or r.y0 > bottom or (r.x0 > 225 and r.y1 < 150):
            continue
        if max(fill) - min(fill) > 0.1 or max(fill) < 0.5 or 0.88 < fill[0] < 0.99:
            continue  # icons, red lines and spaces outside the visit
        if r.width < 9 and r.height < 9 and fill[0] > 0.99:
            continue  # icon backgrounds
        shapes.append((fill[0], [[from_above(*p) for p in path] for path in outline(d)]))
    points = [p for _, paths in shapes for path in paths for p in path]
    left, top = min(p[0] for p in points) - 3, max(p[1] for p in points) + 3
    size = tuple(int((hi - lo) * PX) for lo, hi in ((left, max(p[0] for p in points) + 3), (min(p[1] for p in points) - 3, top)))
    image = Image.new('L', size, 128)
    for shade, paths in shapes:
        mask = Image.new('1', size, 0)
        for path in paths:
            part = Image.new('1', size, 0)
            ImageDraw.Draw(part).polygon([((u - left) * PX, (top - v) * PX) for u, v in path], fill=1)
            mask = ImageChops.logical_xor(mask, part)
        image.paste(255 if shade > 0.99 else 0, mask=mask)
    return image


def find_doors(image, rooms, reach=24):
    """Grows every room through the white floor that no room covers. Rooms that meet share a door."""
    floor = np.array(image) > 250
    names = list(rooms)
    labels_image = Image.new('I', image.size, 0)
    for k, name in enumerate(names, 1):
        ImageDraw.Draw(labels_image).polygon(rooms[name], fill=k)
    labels = np.array(labels_image)
    doors = {}
    for step in range(reach + 1):
        for a, b in ((labels[:-1], labels[1:]), (labels[:, :-1], labels[:, 1:])):
            touch = (a != b) & (a > 0) & (b > 0)
            for x, y in zip(a[touch], b[touch]):
                pair = tuple(sorted((int(x), int(y))))
                doors[pair] = doors.get(pair, 0) + 1
        grown = labels.copy()
        for shifted in (np.roll(labels, 1, 0), np.roll(labels, -1, 0), np.roll(labels, 1, 1), np.roll(labels, -1, 1)):
            grown = np.where((grown == 0) & floor, shifted, grown)
        labels = grown
    return [(names[a - 1], names[b - 1]) for (a, b), width in sorted(doors.items()) if width >= 4 * 3]


def to_metres(floor, points):
    x0, y0, scale = ALIGN[floor]
    return [[round((x - x0) * scale * METRES_PER_PX, 1), round((1347 - (y - y0) * scale) * METRES_PER_PX, 1)] for x, y in points]


def main():
    pdf = fitz.open(sys.argv[1])
    preview = Path(sys.argv[2]) if len(sys.argv) > 2 else None
    data = Path(__file__).resolve().parents[2] / 'data' / 'prado'
    rooms, connections = [], []
    for floor, (page, bottom) in PAGES.items():
        image = paint(pdf[page], bottom)
        doors = find_doors(image, ROOMS[floor])
        connections += [{'from': a, 'to': b, 'kind': 'door'} for a, b in doors]
        rooms += [{'id': name, 'floorId': floor, 'polygon': to_metres(floor, points)} for name, points in ROOMS[floor].items()]
        if preview:
            draw_preview(image, ROOMS[floor], doors).save(preview / f'plan-{floor}.png')
    connections += [{'from': a, 'to': b, 'kind': 'door'} for a, b in EXTRA_DOORS]
    connections += [{'from': a, 'to': b, 'kind': kind} for a, b, kind in VERTICAL]
    (data / 'connections.json').write_text(json.dumps(connections, indent=2) + '\n', encoding='utf8', newline='\n')
    path = data / 'rooms.json'
    texts = {room['id']: room for room in json.loads(path.read_text(encoding='utf8'))}
    merged = [{**texts.get(room['id'], {}), **room} for room in rooms]
    path.write_text(json.dumps(merged, indent=2, ensure_ascii=False) + '\n', encoding='utf8', newline='\n')
    print(len(rooms), 'rooms,', len(connections), 'connections')


def draw_preview(image, rooms, doors):
    out = image.convert('RGB')
    draw = ImageDraw.Draw(out, 'RGBA')
    font = ImageFont.load_default(20)
    centre = {n: (sum(x for x, _ in p) / len(p), sum(y for _, y in p) / len(p)) for n, p in rooms.items()}
    for name, points in rooms.items():
        draw.polygon(points, fill=(60, 120, 255, 70), outline=(0, 60, 220))
    for a, b in doors:
        draw.line([centre[a], centre[b]], fill=(230, 0, 0, 200), width=3)
    for name, (x, y) in centre.items():
        draw.text((x, y), name, fill=(0, 110, 0), font=font, anchor='mm')
    return out


if __name__ == '__main__':
    main()
