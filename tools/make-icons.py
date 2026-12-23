# Erzeugt das Logo (icons/logo.svg) und die App-Icons (PNG) aus einer Geometrie. Ausführen: python3 tools/make-icons.py
# Logo „König Darthur" (ab 0.19.2): König mit Krone und spitzem Bart vor der Dartscheibe. Die 20 liegt oben, die Felder
# wechseln dunkel/rot und hell/grün wie auf der Scheibe. Der Triple-Ring fehlt, damit das Gesicht klein lesbar bleibt.
# Die App zeigt icons/logo.svg (app.js, logo()). SVG und PNG kommen aus derselben Geometrie, damit sie nicht
# auseinanderlaufen. Bei einem neuen Logo auch die Dateinamen ändern (hier und im Manifest): Chrome lädt die Icons einer
# installierten App nur neu, wenn sich ihre Adresse im Manifest ändert.
import re
from math import cos, radians, sin
from pathlib import Path
from PIL import Image, ImageDraw

BG, RIM_C, DARK, CREAM, RED, GREEN, WIRE = '#0e1113', '#0a0a0a', '#16191b', '#efe2c2', '#e5484d', '#2fa266', '#c9c9c9'
GOLD, GOLD_D, SKIN, SKIN_D, BEARD, BEARD_L = '#f5b83d', '#d18f1c', '#f0b48a', '#dc9468', '#9c4a22', '#c8692f'
# Radien im 200er-Feld: Double innen, Double außen, Rand
D_IN, D_OUT, RIM = 78, 94, 99
C = 100
LINE = 7  # dunkle Kontur um die Figur
OUT = Path(__file__).resolve().parent.parent / 'icons'


def pt(r, deg):
    # Winkel ab oben im Uhrzeigersinn
    a = radians(deg)
    return C + r * sin(a), C - r * cos(a)


def seg(r1, r2, a1, a2, steps=6):
    ring = [pt(r2, a1 + (a2 - a1) * k / steps) for k in range(steps + 1)] + [pt(r1, a2 - (a2 - a1) * k / steps) for k in range(steps + 1)]
    return 'M' + 'L'.join(f'{x:.2f} {y:.2f}' for x, y in ring) + 'Z'


def dot(x, y, rx, ry=None):
    ry = ry or rx
    k = 0.5523
    return (f'M{x - rx} {y}C{x - rx} {y - ry * k:.2f} {x - rx * k:.2f} {y - ry} {x} {y - ry}C{x + rx * k:.2f} {y - ry} {x + rx} {y - ry * k:.2f} {x + rx} {y}'
            f'C{x + rx} {y + ry * k:.2f} {x + rx * k:.2f} {y + ry} {x} {y + ry}C{x - rx * k:.2f} {y + ry} {x - rx} {y + ry * k:.2f} {x - rx} {y}Z')


CROWN = 'M57 82L47 39L74 58L100 22L126 58L153 39L143 82Z'
BEARD_P = 'M57 80C49 118 62 152 100 184C138 152 151 118 143 80Z'
FACE = 'M66 80L134 80C137 108 128 126 100 128C72 126 63 108 66 80Z'
MOUSTACHE = 'M100 119C90 111 70 118 61 136C76 143 93 139 100 129C107 139 124 143 139 136C130 118 110 111 100 119Z'
TIPS = [(47, 38), (100, 21), (153, 38)]


def shapes():
    """Alle Flächen in Zeichenreihenfolge: (Pfad, Farbe, Konturfarbe, Konturbreite)."""
    out = [(dot(C, C, RIM), RIM_C, None, 0)]
    for i in range(20):
        a1, a2 = i * 18 - 9, i * 18 + 9
        single, ring = (DARK, RED) if i % 2 == 0 else (CREAM, GREEN)
        out += [(seg(10, D_IN, a1, a2), single, WIRE, 0.5), (seg(D_IN, D_OUT, a1, a2), ring, WIRE, 0.5)]
    out += [(p, RIM_C, RIM_C, LINE) for p in [CROWN, BEARD_P] + [dot(x, y, 7) for x, y in TIPS]]
    out += [(BEARD_P, BEARD, None, 0), (FACE, SKIN, None, 0), (CROWN, GOLD, None, 0),
            ('M55 72L145 72L142 86L58 86Z', GOLD_D, None, 0)]
    out += [(dot(x, y, 7), RED, None, 0) for x, y in TIPS]
    # Edelstein in der Krone ist das Bull
    out += [(dot(100, 64, 10), GREEN, None, 0), (dot(100, 64, 4.5), RED, None, 0)]
    out += [(dot(83, 104, 4.6, 5.6), DARK, None, 0), (dot(117, 104, 4.6, 5.6), DARK, None, 0),
            ('M72 97C76 90 88 89 93 94L92 98C86 95 79 95 73 100Z', BEARD_L, None, 0),
            ('M128 97C124 90 112 89 107 94L108 98C114 95 121 95 127 100Z', BEARD_L, None, 0),
            (dot(100, 136, 9, 7), '#8f2b30', None, 0), (MOUSTACHE, BEARD_L, None, 0), (dot(100, 114, 8, 7.5), SKIN_D, None, 0)]
    return out


def svg():
    parts = ['<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">']
    for d, fill, line, w in shapes():
        stroke = f' stroke="{line}" stroke-width="{w}" stroke-linejoin="round"' if line else ''
        parts.append(f'<path d="{d}" fill="{fill}"{stroke}/>')
    return ''.join(parts) + '</svg>'


def flat(d):
    """Pfad (M, L, C, Z) als Punktliste."""
    pts = []
    for cmd, nums in re.findall(r'([MLC])([^MLCZ]*)', d):
        v = [float(n) for n in nums.split()]
        if cmd != 'C':
            pts.append((v[0], v[1]))
            continue
        x0, y0 = pts[-1]
        x1, y1, x2, y2, x3, y3 = v
        for k in range(1, 25):
            t = k / 24
            a, b, c, e = (1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3
            pts.append((a * x0 + b * x1 + c * x2 + e * x3, a * y0 + b * y1 + c * y2 + e * y3))
    return pts


def png(size, scale):
    # scale: Anteil der Kantenlänge, den die Scheibe einnimmt (Maskable braucht Rand für die Safe Zone)
    s = 4  # Supersampling gegen Treppenkanten
    W = size * s
    img = Image.new('RGB', (W, W), BG)
    d = ImageDraw.Draw(img)
    u = W * scale / (2 * RIM)  # Pixel je Einheit im 200er-Feld
    off = W / 2 - C * u
    for path, fill, line, w in shapes():
        p = [(off + x * u, off + y * u) for x, y in flat(path)]
        d.polygon(p, fill=fill)
        if line:
            px = max(1, round(w * u))
            d.line(p + p[:1], fill=line, width=px)
            if px > 4 * s:  # runde Ecken wie stroke-linejoin="round" im SVG
                for x, y in p:
                    d.ellipse([x - px / 2, y - px / 2, x + px / 2, y + px / 2], fill=line)
    return img.resize((size, size), Image.LANCZOS)


OUT.mkdir(exist_ok=True)
(OUT / 'logo.svg').write_text(svg(), encoding='utf-8')
png(192, 0.92).save(OUT / 'darthur-192.png')
png(512, 0.92).save(OUT / 'darthur-512.png')
png(512, 0.72).save(OUT / 'darthur-maskable-512.png')
print('Logo und Icons geschrieben nach', OUT)
