"""Draws the QTicket flat illustrations (original artwork) into public/illus/."""
import pathlib, random

OUT = pathlib.Path(__file__).resolve().parent.parent / 'public' / 'illus'
RED, DEEP, ROSE, PINK = '#e50936', '#8e0b28', '#ff5470', '#ffb3c0'
CREAM, INK, SLATE, GOLD = '#fff1ea', '#24171c', '#4a3b45', '#ffb545'
SKINS = ['#f2b48c', '#c98662', '#8d5a3f', '#ffcfae']
HAIR = ['#3a1520', '#1c1216', '#7b2a22', '#d9903f']

def line(pts, color, width):
    d = 'M' + ' L'.join(f'{x},{y}' for x, y in pts)
    return f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round"/>'

def circle(x, y, r, fill, extra=''):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" {extra}/>'

def rect(x, y, w, h, fill, r=0, extra=''):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" {extra}/>'

def path(d, fill, extra=''):
    return f'<path d="{d}" fill="{fill}" {extra}/>'

def person(x, y, s=1.0, shirt=RED, pants=INK, skin=0, hair=0, style='short', left=None, right=None,
           headphones=False, dress=False, flip=False, legs=True):
    """A figure standing with its feet at (x, y). Arms are [elbow, hand] in local units."""
    sk, hc = SKINS[skin], HAIR[hair]
    left = left or [(-50, -165), (-48, -118)]
    right = right or [(50, -165), (48, -118)]
    o = []
    if style == 'long':
        o.append(path('M-34,-268 C-38,-312 38,-312 34,-268 C38,-232 46,-214 34,-196 L-34,-196 C-46,-214 -38,-232 -34,-268Z', hc))
    if legs:
        if dress:
            o += [line([(-12, -80), (-14, -6)], sk, 14), line([(12, -80), (16, -6)], sk, 14)]
        else:
            o += [line([(-15, -140), (-20, -75), (-22, -8)], pants, 24), line([(15, -140), (20, -75), (22, -8)], pants, 24)]
        o += [line([(-24, -4), (-36, -4)], CREAM if pants != CREAM else INK, 12), line([(24, -4), (36, -4)], CREAM if pants != CREAM else INK, 12)]
    o.append(line([(0, -245), (0, -222)], sk, 17))
    if dress:
        o.append(path('M-28,-228 Q0,-238 28,-228 L22,-160 L48,-68 Q0,-52 -48,-68 L-22,-160Z', shirt))
    else:
        o.append(path('M-34,-218 Q-32,-232 -16,-232 L16,-232 Q32,-232 34,-218 L28,-130 Q0,-122 -28,-130Z', shirt))
        o.append(path('M-11,-232 L11,-232 L7,-132 L-7,-132Z', CREAM, 'opacity=".92"'))
    for side, (elbow, hand) in ((-1, left), (1, right)):
        arm = line([(27 * side, -215), elbow], shirt, 21) + line([elbow, hand], shirt, 17) + circle(hand[0], hand[1], 11, sk)
        if hand[1] < -225:  # raised arms wave from the shoulder
            arm = f'<g class="wave" style="transform-origin:{27 * side}px -215px;animation-delay:-{(x % 7) / 5}s">{arm}</g>'
        o.append(arm)
    o.append(circle(0, -268, 27, sk))
    top = {'short': 'M-28,-268 C-32,-306 26,-310 29,-274 C16,-282 4,-290 -4,-283 C-12,-278 -22,-280 -28,-268Z',
           'bun': 'M-28,-262 C-34,-308 34,-308 28,-264 C18,-282 6,-286 -2,-282 C-14,-276 -24,-276 -28,-262Z',
           'long': 'M-28,-262 C-34,-308 34,-308 28,-262 C20,-284 4,-290 -6,-284 C-16,-276 -24,-274 -28,-262Z',
           'curly': 'M-30,-266 a13,13 0 0 1 6,-24 a14,14 0 0 1 22,-13 a14,14 0 0 1 22,8 a13,13 0 0 1 10,28 C18,-286 -16,-290 -30,-266Z'}[style]
    o.append(path(top, hc))
    if style == 'bun':
        o.append(circle(-20, -304, 13, hc))
    o.append(f'<path d="M-15,-268 q5,-6 10,0 M5,-268 q5,-6 10,0 M-7,-254 q7,7 14,0" fill="none" stroke="{INK}" stroke-width="2.6" stroke-linecap="round"/>')
    o += [circle(-17, -258, 4.5, ROSE, 'opacity=".55"'), circle(17, -258, 4.5, ROSE, 'opacity=".55"')]
    if headphones:
        o.append(f'<path d="M-30,-268 C-32,-318 32,-318 30,-268" fill="none" stroke="{GOLD}" stroke-width="8"/>')
        o += [rect(-40, -282, 16, 30, GOLD, 8), rect(24, -282, 16, 30, GOLD, 8)]
    return f'<g transform="translate({x},{y}) scale({-s if flip else s},{s})"><g class="bob" style="animation-delay:-{(x % 11) / 4}s">{"".join(o)}</g></g>'

def notes(x, y, s=1.0, color=ROSE):
    return (f'<g transform="translate({x},{y}) scale({s})" fill="{color}" stroke="{color}" stroke-width="4" stroke-linecap="round"><g class="float" style="animation-delay:-{(x % 5) / 2}s">'
            '<ellipse cx="0" cy="30" rx="8" ry="6"/><path d="M7,30 V0 l18,6" fill="none"/>'
            '<ellipse cx="44" cy="14" rx="8" ry="6"/><ellipse cx="70" cy="8" rx="8" ry="6"/><path d="M51,14 V-16 L77,-22 V8" fill="none"/></g></g>')

def confetti(n, w, h, seed):
    rnd = random.Random(seed)
    return ''.join(circle(rnd.randint(30, w - 30), rnd.randint(20, h), rnd.choice([2, 3, 4]), rnd.choice([RED, ROSE, GOLD, PINK]), f'class="twinkle" style="animation-delay:-{i % 9 / 4}s"') for i in range(n))

MOTION = ('<style>.bob{animation:bob 2.6s ease-in-out infinite alternate}.wave{animation:wave 1.1s ease-in-out infinite alternate}'
          '.float{animation:float 2.2s ease-in-out infinite alternate}.twinkle{animation:twinkle 1.8s ease-in-out infinite alternate}'
          '@keyframes bob{to{transform:translateY(-6px)}}@keyframes wave{from{transform:rotate(-7deg)}to{transform:rotate(9deg)}}'
          '@keyframes float{to{transform:translateY(-16px)}}@keyframes twinkle{to{opacity:.2}}'
          '@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>')

def svg(name, body, w=600, h=440):
    base = (f'<ellipse cx="{w / 2}" cy="{h / 2 + 20}" rx="{w * .46}" ry="{h * .44}" fill="{RED}" opacity=".13"/>'
            f'<ellipse cx="{w / 2}" cy="{h - 22}" rx="{w * .42}" ry="14" fill="#000" opacity=".35"/>')
    (OUT / f'{name}.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">{MOTION}{base}{body}</svg>')

# 1. Listening to music
svg('listener', notes(105, 110, 1.1) + notes(420, 80, .9, GOLD)
    + person(200, 418, 1.15, RED, SLATE, 0, 2, 'bun', headphones=True, left=[(-58, -205), (-30, -262)], right=[(56, -196), (30, -240)])
    + person(400, 418, 1.15, ROSE, INK, 1, 1, 'curly', headphones=True, left=[(-66, -262), (-74, -322)], right=[(66, -262), (74, -322)]))

# 2. Concert
beams = ''.join(path(f'M{x},40 L{x - 75},300 L{x + 75},300Z', c, 'opacity=".16"') for x, c in ((150, ROSE), (300, GOLD), (450, ROSE)))
lamps = rect(80, 26, 440, 10, SLATE, 5) + ''.join(circle(x, 42, 11, GOLD) for x in (150, 300, 450))
crowd = ''.join(person(x, 540 + (i % 2) * 14, .82, (INK, DEEP, SLATE)[i % 3], INK, i % 4, i % 4, ('short', 'bun', 'curly', 'long')[i % 4],
                       left=[(-58, -250), (-52, -312)] if i % 2 else None, right=[(58, -250), (52, -312)] if i % 3 == 0 else None, legs=False)
                for i, x in enumerate(range(70, 560, 80)))
svg('concert', beams + lamps + rect(70, 290, 460, 26, DEEP, 8) + rect(90, 316, 420, 70, INK, 6)
    + rect(96, 214, 54, 76, SLATE, 8) + circle(123, 252, 17, INK) + rect(450, 214, 54, 76, SLATE, 8) + circle(477, 252, 17, INK)
    + person(300, 292, .72, RED, INK, 0, 2, 'long', left=[(-52, -196), (-14, -238)], right=[(68, -250), (80, -306)])
    + line([(290, 292), (290, 122)], CREAM, 4) + circle(290, 118, 8, CREAM) + notes(190, 130, .8) + notes(350, 100, .8, GOLD) + crowd)

# 3. Party around a table
def glass(x, y):
    return path(f'M{x - 9},{y - 26} h18 q0,17 -9,17 q-9,0 -9,-17Z', CREAM) + path(f'M{x - 7},{y - 20} h14 q-1,9 -7,9 q-6,0 -7,-9Z', RED) + line([(x, y - 10), (x, y)], CREAM, 2.5) + line([(x - 7, y), (x + 7, y)], CREAM, 2.5)

svg('party', confetti(34, 600, 130, 4) + circle(200, 52, 20, CREAM) + line([(200, 0), (200, 34)], CREAM, 3) + circle(400, 52, 20, CREAM) + line([(400, 0), (400, 34)], CREAM, 3)
    + person(92, 420, 1.0, RED, RED, 0, 1, 'long', dress=True, right=[(62, -176), (84, -200)])
    + person(212, 405, .98, GOLD, INK, 1, 0, 'short', right=[(58, -166), (44, -196)])
    + person(385, 405, .98, SLATE, INK, 3, 2, 'long', left=[(-58, -166), (-46, -196)])
    + person(508, 420, 1.0, ROSE, INK, 2, 1, 'curly', left=[(-62, -176), (-84, -200)])
    + rect(150, 290, 300, 14, CREAM, 6) + path('M162,304 H438 L428,398 H172Z', DEEP)
    + ''.join(glass(x, 290) for x in (180, 205, 262, 338, 395, 420)) + rect(282, 268, 36, 22, PINK, 5) + rect(290, 252, 20, 16, ROSE, 4) + circle(300, 248, 5, GOLD)
    + glass(176, 222) + glass(424, 222))

# 4. Red carpet entry
rnd = random.Random(7)
import math
arch = ''.join(circle(round(300 - math.cos(a / 60 * math.pi) * r + rnd.randint(-8, 8)), round(300 - math.sin(a / 60 * math.pi) * r + rnd.randint(-8, 8)),
                      rnd.choice([3, 4, 5]), rnd.choice([GOLD, CREAM, PINK, ROSE])) for r in (205, 232) for a in range(61))
cam = lambda x, y: rect(x - 20, y - 14, 40, 28, INK, 6) + circle(x, y, 9, SLATE) + circle(x, y, 4, CREAM) + rect(x - 14, y - 21, 14, 8, INK, 2)
svg('redcarpet', arch + path('M268,260 H332 L440,425 H160Z', RED) + path('M290,260 H310 L330,425 H270Z', ROSE, 'opacity=".35"')
    + person(300, 330, .62, CREAM, INK, 1, 1, 'short', right=[(58, -240), (50, -300)])
    + person(105, 425, 1.0, SLATE, INK, 0, 0, 'short', left=[(-10, -168), (40, -222)], right=[(64, -188), (66, -228)]) + cam(166, 198)
    + person(500, 425, 1.0, DEEP, INK, 3, 2, 'bun', left=[(-64, -188), (-66, -228)], right=[(10, -168), (-40, -222)]) + cam(434, 198)
    + circle(170, 176, 7, CREAM) + circle(440, 176, 7, CREAM))

# 5. Gate scan
def qr(x, y, size, dark=INK):
    rnd = random.Random(11); c = size / 11; o = rect(x, y, size, size, '#fff', 6)
    o += ''.join(rect(round(x + i * c, 1), round(y + j * c, 1), round(c, 1), round(c, 1), dark) for i in range(1, 10) for j in range(1, 10) if rnd.random() > .5)
    for i, j in ((1, 1), (7, 1), (1, 7)):
        o += rect(x + i * c, y + j * c, 3 * c, 3 * c, dark) + rect(x + (i + .7) * c, y + (j + .7) * c, 1.6 * c, 1.6 * c, '#fff')
    return o

svg('gate', rect(268, 60, 14, 350, SLATE, 7) + rect(470, 60, 14, 350, SLATE, 7) + rect(258, 46, 236, 34, DEEP, 10)
    + ''.join(circle(x, 63, 6, GOLD) for x in range(285, 480, 33))
    + person(160, 420, 1.12, RED, INK, 1, 0, 'curly', right=[(66, -186), (104, -196)])
    + person(440, 420, 1.12, ROSE, SLATE, 0, 2, 'long', left=[(-66, -186), (-102, -200)])
    + rect(268, 178, 38, 62, INK, 8) + rect(273, 184, 28, 46, ROSE, 4) + rect(300, 160, 66, 78, CREAM, 10) + qr(308, 172, 50)
    + line([(292, 210), (374, 210)], RED, 3) + circle(300, 122, 24, '#1fae6b') + line([(289, 122), (297, 130), (312, 114)], '#fff', 6))

# 6. Booking seats on a phone
seats = ''.join(rect(262 + c * 30, 150 + r * 34, 22, 24, GOLD if (r, c) in ((2, 1), (2, 2)) else (SLATE if (r * 3 + c) % 5 == 0 else ROSE), 6) for r in range(5) for c in range(5))
svg('booking', rect(235, 40, 200, 380, INK, 30, f'stroke="{SLATE}" stroke-width="8"') + path('M262,110 Q335,80 408,110', 'none', f'stroke="{RED}" stroke-width="7" stroke-linecap="round"')
    + seats + rect(262, 340, 146, 40, RED, 12) + line([(305, 360), (365, 360)], '#fff', 6)
    + person(150, 420, 1.1, ROSE, INK, 0, 2, 'bun', right=[(70, -170), (116, -188)])
    + person(486, 420, .98, DEEP, INK, 2, 1, 'short', left=[(-58, -250), (-70, -300)], right=[(58, -165), (52, -118)]) + notes(455, 52, .8, GOLD))

# 7. Nothing found
svg('search', person(215, 420, 1.15, SLATE, INK, 3, 0, 'short', left=[(-52, -176), (-14, -156)], right=[(68, -178), (108, -200)])
    + circle(392, 160, 76, '#ffffff', f'opacity=".08"') + circle(392, 160, 76, 'none', f'stroke="{RED}" stroke-width="18"') + line([(338, 214), (340, 190)], RED, 20)
    + f'<text x="392" y="190" font-family="Arial" font-size="88" font-weight="700" fill="{CREAM}" text-anchor="middle">?</text>'
    + confetti(16, 600, 90, 9))

# 8. Refund
coin = lambda x, y, r=30: circle(x, y, r, GOLD) + circle(x, y, r - 7, 'none', 'stroke="#d98a12" stroke-width="3"') + f'<text x="{x}" y="{y + r * .36}" font-family="Arial" font-size="{r}" font-weight="700" fill="#8a5200" text-anchor="middle">&#8377;</text>'
svg('refund', coin(388, 372) + coin(432, 390) + coin(344, 392) + coin(398, 330) + coin(330, 190, 24) + coin(395, 130, 28) + coin(470, 170, 22)
    + f'<path d="M455,120 C400,30 270,55 265,150" fill="none" stroke="{RED}" stroke-width="12" stroke-linecap="round"/>' + line([(243, 130), (265, 157), (290, 133)], RED, 12)
    + person(180, 420, 1.15, RED, SLATE, 1, 2, 'long', right=[(62, -172), (104, -196)]))

# 9. Celebration
svg('cheer', confetti(70, 600, 260, 2)
    + person(160, 420, 1.0, ROSE, INK, 2, 1, 'curly', left=[(-64, -255), (-72, -320)], right=[(64, -255), (68, -316)])
    + person(440, 420, 1.0, SLATE, INK, 3, 3, 'long', left=[(-64, -255), (-68, -316)], right=[(64, -255), (72, -320)])
    + person(300, 424, 1.12, RED, INK, 0, 2, 'bun', left=[(-62, -250), (-66, -312)], right=[(50, -175), (20, -205)])
    + rect(292, 176, 76, 46, CREAM, 8) + line([(345, 182), (345, 216)], RED, 3) + f'<text x="320" y="207" font-family="Arial" font-size="22" font-weight="800" fill="{RED}" text-anchor="middle">Q</text>')
if __name__ == "__main__":
    print(sorted(p.name for p in OUT.glob("*.svg")))
