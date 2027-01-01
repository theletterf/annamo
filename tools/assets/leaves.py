"""Twigs of the trees whose leaves are unlike the others: python tools/assets/leaves.py src/tex
Draws three pictures laid out as foliage.webp, so that src/nature/crown.js reads them alike: above, a twig of each of two trees; below,
a mass of each for trees far off; at the foot, bark, and in its right corner a white patch that fruit is colored from.
ginkgo.webp: ginkgo, magnolia. mulberry.webp: mulberry, orange. weeping.webp: weeping willow, false pepper."""
import sys, math, random
from PIL import Image, ImageDraw
from twigs import T, STRIP, bark, mass, save
O = sys.argv[1]; M = 3
CLEAR = (78, 100, 42, 0); WOOD = (88, 74, 50, 255)
mix = lambda a, b, t: tuple(int(x + (y - x) * t) for x, y in zip(a, b)) + (255,)

def turned(x, y, a, pts):
    """Points of a leaf that lies along 'up' from its stalk at x, y, turned a degrees clockwise."""
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    return [((x + u * c + v * s) * M, (y + u * s - v * c) * M) for u, v in pts]

def ginkgo(d, x, y, a, size, t):
    col = mix((76, 108, 36), (168, 184, 76), t); stalk = size * .45
    fan = [(0, stalk)] + [(math.sin(math.radians(q)) * size * (.82 if abs(q) < 5 else 1), stalk + math.cos(math.radians(q)) * size * (.55 if abs(q) < 5 else .92 + .08 * math.cos(q))) for q in range(-64, 65, 8)]
    d.line(turned(x, y, a, [(0, 0), (0, stalk)]), fill=mix((96, 110, 46), (150, 160, 80), t), width=2 * M)
    d.polygon(turned(x, y, a, fan), fill=col)
    for q in range(-48, 49, 16): d.line(turned(x, y, a, [(0, stalk), (math.sin(math.radians(q)) * size * .85, stalk + math.cos(math.radians(q)) * size * .7)]), fill=mix(col[:3], (200, 214, 120), .35), width=M)

def blade(size, wide, tip=1.0, teeth=0, heart=0):
    pts = []
    for side in (1, -1):
        for i in range(0, 25)[::side]:
            f = i / 24; w = wide * size * math.sin(math.pi * min(1, f ** (.8 - .35 * heart))) ** (.75 if tip > 1 else 1) * (1 - .2 * heart * f)
            if teeth and i % 2: w *= .9
            pts.append((side * w, size * f - heart * size * .12 * (1 - min(1, f * 4))))
    return pts

def broad(d, x, y, a, size, t, wide, dark, lite, vein, **kind):
    col = mix(dark, lite, t)
    d.polygon(turned(x, y, a, blade(size, wide, **kind)), fill=col)
    d.line(turned(x, y, a, [(0, 0), (0, size * .9)]), fill=mix(col[:3], vein, .6), width=2 * M)
    for f in (.22, .42, .62):
        for s in (1, -1): d.line(turned(x, y, a, [(0, size * f), (s * wide * size * .7, size * (f + .18))]), fill=mix(col[:3], vein, .3), width=M)

magnolia = lambda d, x, y, a, s, t: broad(d, x, y, a, s, t, .27, (30, 56, 24), (104, 134, 54), (168, 176, 100))
mulberry = lambda d, x, y, a, s, t: broad(d, x, y, a, s, t, .43, (60, 96, 30), (146, 174, 62), (190, 202, 112), teeth=1, heart=1)
orange = lambda d, x, y, a, s, t: broad(d, x, y, a, s, t, .29, (26, 62, 22), (98, 138, 44), (156, 176, 84))

def fruit(d, x, y, r):
    d.ellipse([(x - r) * M, (y - r) * M, (x + r) * M, (y + r) * M], fill=(216, 112, 16, 255))
    d.ellipse([(x - r * .55) * M, (y - r * .65) * M, (x + r * .25) * M, (y + r * .1) * M], fill=(246, 156, 40, 255))

def twig(leaf, size, per, shoots, fruits=0):
    """A stem with side shoots and leaves all along them."""
    card = Image.new('RGBA', (T * M, T * M), CLEAR); d = ImageDraw.Draw(card); spots = []
    d.line((T / 2 * M, (T - 2) * M, T / 2 * M, T * .3 * M), fill=WOOD, width=6 * M)
    for i in range(shoots):
        f = (i + .5) / shoots; side = -1 if i % 2 else 1; x, y = T / 2, T * (.9 - .55 * f); a = side * random.uniform(35, 70) * (1 - .4 * f)
        n = random.uniform(.26, .36) * T * (1 - .2 * f); X, Y = x + math.sin(math.radians(a)) * n, y - math.cos(math.radians(a)) * n
        d.line((x * M, y * M, X * M, Y * M), fill=WOOD, width=3 * M)
        spots += [(x + (X - x) * (j + 1) / per, y + (Y - y) * (j + 1) / per, a + random.uniform(-75, 75)) for j in range(per)]
    spots += [(T / 2, T * .32, q) for q in (-40, 0, 40)]
    random.shuffle(spots)
    for k, (x, y, a) in enumerate(spots):
        s = size * random.uniform(.75, 1.1); x = min(max(x, s), T - s); y = min(max(y, s * 1.2), T - s * .5)
        leaf(d, x, y, a, s, (k + .5) / len(spots))
    for _ in range(fruits): fruit(d, random.uniform(.2, .8) * T, random.uniform(.2, .75) * T, random.uniform(19, 25))
    return card.resize((T, T), 1)

def strands(kind):
    """Long whips that hang from where the twig is held: drawn from the foot of the picture up, the tree turns them downward."""
    card = Image.new('RGBA', (T * M, T * M), CLEAR); d = ImageDraw.Draw(card); willow = kind == 'willow'
    for i in range(13 if willow else 10):
        lean = random.uniform(-1, 1); long = random.uniform(.6, .97) * T; pts = []
        for j in range(25):
            f = j / 24; pts.append((T / 2 + lean * T * .4 * math.sin(f * 1.7) + 9 * math.sin(f * 7 + i), T - 3 - long * f))
        d.line([(x * M, y * M) for x, y in pts], fill=(128, 128, 56, 255) if willow else (112, 92, 56, 255), width=2 * M)
        t = (i + .5) / 13
        for j in range(3, 25):
            x, y = pts[j]; px, py = pts[j - 1]; a = math.degrees(math.atan2(x - px, py - y))
            if willow:
                for s in (1, -1): broad(d, x, y, a + s * random.uniform(12, 30), random.uniform(34, 48), min(1, t * random.uniform(.6, 1.3)), .11, (74, 108, 40), (170, 188, 86), (206, 214, 130))
            else:
                for s in (1, -1): broad(d, x, y, a + s * random.uniform(40, 65), random.uniform(26, 36), min(1, t * random.uniform(.6, 1.3)), .09, (64, 94, 44), (150, 170, 92), (184, 196, 130))
        if not willow and i % 3 == 0: # the pink "peppercorns", in loose bunches
            x, y = pts[random.randint(10, 20)]
            for _ in range(22):
                u, v = x + random.gauss(0, 9), y + random.gauss(0, 15); d.ellipse([(u - 4.5) * M, (v - 4.5) * M, (u + 4.5) * M, (v + 4.5) * M], fill=(198, 72, 84, 255))
    return card.resize((T, T), 1)

for name, seed, pair, hanging in (('ginkgo', 5, lambda: (twig(ginkgo, 46, 7, 9), twig(magnolia, 108, 4, 8)), False),
                                  ('mulberry', 7, lambda: (twig(mulberry, 92, 4, 8), twig(orange, 76, 5, 9)), False),
                                  ('weeping', 11, lambda: (strands('willow'), strands('pepper')), True)):
    random.seed(seed); sheet = Image.new('RGBA', (2 * T, 2 * T), CLEAR)
    for i, t in enumerate(pair()):
        m = mass(t, CLEAR, hanging)
        if name == 'mulberry' and i: # oranges that show from afar
            d = ImageDraw.Draw(m)
            for _ in range(70):
                a, r = random.uniform(0, 7), random.uniform(0, 1) ** .5 * 170; x, y = T / 2 + math.cos(a) * r, (T - STRIP) / 2 + math.sin(a) * r
                d.ellipse((x - 5, y - 5, x + 5, y + 5), fill=(224, 122, 20, 255))
        # a twig picture stands with its stalk at the foot, also of those that hang
        sheet.paste(t, (i * T, 0)); sheet.paste(m, (i * T, T)); sheet.paste(bark((126, 112, 90), (74, 62, 48)), (i * T, 2 * T - STRIP))
    ImageDraw.Draw(sheet).rectangle((2 * T - 14, 2 * T - STRIP, 2 * T, 2 * T), fill=(255, 255, 255, 255))
    save(sheet, CLEAR, f'{O}/{name}.webp', 84)
