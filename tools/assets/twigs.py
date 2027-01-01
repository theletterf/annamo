"""What the pictures of leaves.py and needles.py share: their layout, the mass of a crown and the bark."""
import math, random
from PIL import Image, ImageDraw
T = 512; STRIP = 32   # the side of a quarter of the picture, and the strip of bark at its foot

def mass(t, clear, hanging=False):
    """Many twigs `t` over each other, for trees far off."""
    card = Image.new('RGBA', (T, T), clear)
    for i in range(16):
        s = random.randint(220, 290); q = t.resize((s, s), 3); a = i * 137.5; r = 120 * math.sqrt((16 - i) / 16)
        q = q.rotate(180 + random.uniform(-12, 12) if hanging else -a, 3, expand=True)
        x, y = T / 2 + math.sin(math.radians(a)) * r, T / 2 - math.cos(math.radians(a)) * r
        card.alpha_composite(q, (int(min(max(x - q.width / 2, 0), T - q.width)), int(min(max(y - q.height / 2, 0), T - q.height))))
    return card.resize((T, T - STRIP), 3)

def bark(base, dark):
    im = Image.new('RGBA', (T, STRIP), base + (255,)); d = ImageDraw.Draw(im)
    for _ in range(420):
        x, y = random.randrange(T), random.randrange(STRIP)
        d.line((x, y, x + random.randint(3, 16), y + random.randint(-1, 1)), fill=dark + (255,), width=random.randint(1, 3))
    return im

def save(sheet, clear, path, quality):
    """Without dark rims: the colour runs on under the clear parts."""
    a = sheet.getchannel('A'); flat = Image.new('RGB', sheet.size, clear[:3]); flat.paste(sheet.convert('RGB'), mask=a); flat.putalpha(a)
    flat.save(path, quality=quality, method=6, exact=True)
