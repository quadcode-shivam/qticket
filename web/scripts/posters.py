"""Draws one original poster per demo event into public/posters/ (names come from demo-events.json)."""
import json, math, pathlib, random
from illustrations import person, circle, rect, path, line, notes, RED, ROSE, PINK, GOLD, CREAM, INK, SLATE, DEEP

ROOT = pathlib.Path(__file__).resolve().parent
OUT = ROOT.parent / 'public' / 'posters'
W, H = 1200, 675
GREEN, TEAL, BLUE, VIOLET, ORANGE = '#1f7a4d', '#0f6b73', '#2447a8', '#5b2a9d', '#e8641e'

def poly(pts, fill, extra=''):
    return f'<polygon points="{" ".join(f"{x:.0f},{y:.0f}" for x, y in pts)}" fill="{fill}" {extra}/>'
def ell(x, y, rx, ry, fill, extra=''):
    return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{fill}" {extra}/>'
def ring(x, y, r, color, width, extra=''):
    return circle(x, y, r, 'none', f'stroke="{color}" stroke-width="{width}" {extra}')
def arc(d, color, width, extra=''):
    return path(d, 'none', f'stroke="{color}" stroke-width="{width}" stroke-linecap="round" {extra}')
def dots(seed, n, y0, y1, colors, r=(2, 5)):
    g = random.Random(seed)
    return ''.join(circle(g.randint(0, W), g.randint(y0, y1), g.randint(*r), g.choice(colors), f'opacity="{g.uniform(.35, .95):.2f}"') for _ in range(n))
def beams(xs, color, y=675, spread=150):
    return ''.join(poly([(x, 0), (x - spread, y), (x + spread, y)], color, 'opacity=".13"') for x in xs)
def crowd(color=INK, seed=1, y=650):
    g = random.Random(seed); o = ''
    for x in range(20, W, 62):
        h = y - g.randint(0, 45)
        o += circle(x, h, 27, color) + rect(x - 36, h + 18, 72, 90, color, 30)
        if g.random() > .55: o += line([(x + 24, h + 30), (x + 42, h - 50)], color, 13)
    return o
def who(x, y, s=1.5, **kw):
    return person(x, y, s, **kw)
UP = dict(left=[(-62, -255), (-70, -318)], right=[(62, -255), (70, -318)])

def raga():
    return (circle(880, 190, 120, GOLD, 'opacity=".9"') + ''.join(line([(x, y), (x - 14, y + 34)], PINK, 3) for x, y in zip(range(40, 1200, 47), [60, 190, 110, 260, 40, 220] * 5))
            + ell(380, 470, 130, 105, ORANGE) + ell(380, 470, 45, 36, DEEP) + rect(455, 180, 34, 300, ORANGE, 14, 'transform="rotate(38 472 330)"')
            + ''.join(line([(340 + i * 14, 500), (590 + i * 8, 190)], CREAM, 2) for i in range(4)) + notes(150, 190, 2, GOLD) + notes(700, 400, 1.6, CREAM))
def bass():
    g = random.Random(3)
    return (beams((200, 600, 1000), ROSE) + ''.join(rect(x, 560 - h, 38, h, RED if x % 100 < 50 else ROSE, 8) for x in range(40, 1180, 52) for h in [g.randint(90, 360)])
            + ''.join(rect(x, 180, 190, 290, INK, 18) + circle(x + 95, 255, 42, SLATE) + circle(x + 95, 380, 66, SLATE) + circle(x + 95, 380, 24, RED) for x in (130, 880)) + crowd(INK, 3, 640))
def acoustic():
    return (dots(5, 110, 20, 330, [CREAM, GOLD], (1, 4)) + circle(980, 130, 70, CREAM) + circle(1012, 112, 62, '#101a3a')
            + path('M0,520 Q300,430 620,520 T1200,500 V675 H0Z', '#122018') + who(560, 600, 1.5, shirt=ORANGE, hair=3, style='long', left=[(-52, -170), (10, -150)], right=[(62, -176), (30, -160)])
            + ell(585, 405, 70, 56, GOLD) + ell(520, 380, 48, 40, GOLD) + circle(575, 402, 18, INK) + line([(520, 380), (400, 300)], '#8a5200', 18) + notes(780, 260, 1.6, GOLD))
def vinyl():
    o = ''.join(poly([(600, 337), (600 + 900 * math.cos(a), 337 + 900 * math.sin(a)), (600 + 900 * math.cos(a + .17), 337 + 900 * math.sin(a + .17))], ORANGE, 'opacity=".35"') for a in [i * .52 for i in range(12)])
    o += circle(600, 337, 270, '#111') + ''.join(ring(600, 337, r, SLATE, 2) for r in range(120, 260, 18)) + circle(600, 337, 92, RED) + circle(600, 337, 14, CREAM)
    return o + line([(930, 90), (900, 250), (790, 300)], CREAM, 16) + circle(930, 90, 34, GOLD) + notes(130, 120, 2) + notes(980, 500, 1.8, GOLD)
def sufi():
    arch = lambda x, w: path(f'M{x},675 V300 Q{x},150 {x + w / 2},90 Q{x + w},150 {x + w},300 V675', 'none', f'stroke="{GOLD}" stroke-width="10"')
    return (arch(120, 260) + arch(470, 260) + arch(820, 260) + dots(8, 60, 40, 300, [GOLD], (2, 4))
            + ''.join(line([(x, 0), (x, y)], GOLD, 2) + ell(x, y + 24, 22, 28, ORANGE) + circle(x, y + 24, 9, GOLD) for x, y in ((250, 180), (600, 220), (950, 180)))
            + who(440, 640, 1.25, shirt=CREAM, style='short', hair=1, left=[(-50, -175), (-6, -200)], right=[(50, -175), (6, -200)])
            + who(600, 650, 1.35, shirt=RED, skin=1, right=[(66, -250), (86, -300)]) + who(760, 640, 1.25, shirt=CREAM, skin=2, left=[(-50, -175), (-6, -200)], right=[(50, -175), (6, -200)]))
def rooftop():
    g = random.Random(9); o = circle(600, 330, 190, ORANGE) + ''.join(rect(400, y, 400, h, '#31102a') for y, h in ((360, 6), (400, 10), (445, 14)))
    for x in range(0, 1200, 95):
        t = g.randint(250, 470); o += rect(x, t, 88, 675 - t, INK) + ''.join(rect(x + 16 + i * 34, t + 22 + j * 42, 14, 20, GOLD, 2) for i in range(2) for j in range(4) if g.random() > .55)
    o += rect(0, 590, 1200, 85, DEEP) + arc('M0,70 Q300,170 600,80 T1200,90', CREAM, 3) + ''.join(circle(x, 80 + 45 * abs(math.sin(x / 190)), 10, GOLD) for x in range(60, 1180, 85))
    return o + who(330, 600, 1.1, shirt=ROSE, style='bun', hair=2, headphones=True) + who(880, 600, 1.1, shirt=RED, skin=1, **UP)
def metal():
    bolt = lambda x, s: poly([(x, 0), (x - 90 * s, 260), (x - 20 * s, 250), (x - 110 * s, 520), (x + 80 * s, 190), (x + 5, 205), (x + 90 * s, 0)], GOLD, 'opacity=".9"')
    return beams((300, 900), RED, spread=240) + bolt(230, 1) + bolt(1010, .8) + who(600, 560, 1.5, shirt=INK, style='long', hair=1, left=[(-60, -185), (-20, -150)], right=[(66, -260), (92, -320)]) + poly([(520, 340), (610, 300), (640, 380), (560, 400)], RED) + line([(600, 350), (730, 250)], CREAM, 12) + crowd('#000', 12, 630)
def strings():
    violin = lambda x, y, s, c: f'<g transform="translate({x},{y}) rotate({s})">' + circle(0, -55, 58, c) + circle(0, 62, 78, c) + rect(-34, -40, 68, 80, c, 20) + rect(-10, -230, 20, 190, INK, 6) + circle(0, -238, 18, c) + ''.join(line([(d, -225), (d, 100)], CREAM, 1.5) for d in (-6, -2, 2, 6)) + arc('M-30,10 q-10,30 0,55 M30,10 q10,30 0,55', INK, 7) + '</g>'
    return (''.join(arc(f'M0,{y} Q300,{y - 90} 600,{y} T1200,{y}', GOLD, 2, 'opacity=".55"') for y in range(150, 560, 36))
            + violin(360, 380, -18, '#b4531f') + violin(620, 400, 0, '#d0702a') + violin(880, 380, 18, '#b4531f') + notes(130, 110, 1.6, CREAM) + notes(960, 560, 1.6, CREAM))
def beach():
    palm = lambda x, d: line([(x, 675), (x + 30 * d, 500), (x + 90 * d, 280)], INK, 26) + ''.join(arc(f'M{x + 90 * d},280 q{a},{b} {a * 1.7},{b + 130}', INK, 20) for a, b in ((-90, -90), (-30, -130), (60, -100), (100, -30), (-110, -10)))
    return circle(600, 360, 170, GOLD) + rect(0, 430, 1200, 245, TEAL) + ''.join(arc(f'M{x},{y} q40,-16 80,0', CREAM, 4) for x, y in ((160, 470), (520, 500), (880, 480), (340, 550), (760, 560))) + path('M0,590 Q500,540 1200,600 V675 H0Z', '#d99a4e') + palm(90, 1) + palm(1110, -1) + who(500, 650, 1.0, shirt=RED, style='curly', **UP) + who(700, 650, 1.0, shirt=ROSE, skin=2, style='long', **UP)
def hiphop():
    g = random.Random(4); o = ''.join(rect(x, y, 112, 52, DEEP if g.random() > .5 else SLATE, 6, 'opacity=".55"') for y in range(0, 520, 60) for x in range(-30 + (y // 60 % 2) * 60, 1200, 120))
    o += ''.join(circle(x, y, r, c, 'opacity=".85"') for x, y, r, c in ((200, 180, 90, ORANGE), (290, 230, 55, GOLD), (980, 150, 80, ROSE), (900, 230, 45, VIOLET)))
    return o + rect(0, 590, 1200, 85, INK) + who(430, 610, 1.45, shirt=GOLD, style='short', skin=2, headphones=True, left=[(-70, -190), (-20, -175)], right=[(72, -250), (20, -270)]) + who(780, 610, 1.45, shirt=RED, skin=1, style='curly', left=[(-74, -260), (-120, -240)], right=[(60, -170), (26, -200)]) + notes(580, 150, 2, CREAM)
def cricket():
    lights = ''.join(rect(x - 6, 90, 12, 330, SLATE) + rect(x - 60, 50, 120, 56, INK, 8) + ''.join(circle(x - 40 + i * 27, 68 + j * 22, 9, CREAM) for i in range(4) for j in range(2)) for x in (130, 1070))
    return dots(2, 90, 130, 380, [ROSE, GOLD, CREAM]) + lights + ell(600, 620, 700, 210, GREEN) + rect(530, 480, 140, 195, '#c79a5b') + ''.join(line([(x, 560), (x, 440)], CREAM, 9) for x in (840, 866, 892)) + who(520, 620, 1.35, shirt=BLUE, pants=CREAM, right=[(68, -240), (30, -285)], left=[(-20, -220), (25, -282)]) + rect(548, 130, 34, 190, GOLD, 12, 'transform="rotate(42 565 225)"') + circle(770, 240, 30, RED) + arc('M748,222 q22,20 44,36', CREAM, 3)
def football():
    ball = circle(760, 300, 105, CREAM) + poly([(760, 260), (798, 288), (783, 332), (737, 332), (722, 288)], INK) + ''.join(line([(760 + 40 * math.cos(a), 300 + 40 * math.sin(a)), (760 + 103 * math.cos(a), 300 + 103 * math.sin(a))], INK, 7) for a in [-1.57 + i * 1.2566 for i in range(5)])
    return ''.join(rect(i * 150, 380, 150, 295, '#1d7a44' if i % 2 else '#166236') for i in range(8)) + ring(600, 520, 100, CREAM, 6) + line([(600, 380), (600, 675)], CREAM, 6) + ''.join(arc(f'M{x},330 h110', SLATE, 8) for x in (880, 930)) + who(420, 620, 1.55, shirt=RED, pants=CREAM, skin=1, left=[(-70, -200), (-110, -160)], right=[(64, -190), (104, -216)]) + ball + arc('M620,330 q-40,20 -80,60', CREAM, 6)
def kabaddi():
    return rect(0, 430, 1200, 245, ORANGE) + rect(70, 470, 1060, 170, '#f08a3c', 10) + line([(600, 470), (600, 640)], CREAM, 8) + line([(330, 470), (330, 640)], CREAM, 4) + line([(870, 470), (870, 640)], CREAM, 4) + beams((250, 950), GOLD) + who(420, 610, 1.6, shirt=BLUE, skin=2, left=[(-70, -190), (-20, -150)], right=[(80, -205), (140, -190)]) + who(810, 610, 1.6, shirt=RED, skin=1, style='curly', flip=True, left=[(-70, -190), (-20, -150)], right=[(80, -225), (138, -245)])
def hoops():
    return rect(0, 560, 1200, 115, '#a8552a') + ring(600, 620, 130, CREAM, 5) + rect(820, 70, 260, 170, CREAM, 10, 'opacity=".92"') + rect(900, 130, 100, 75, 'none', 4, f'stroke="{RED}" stroke-width="9"') + ell(950, 225, 74, 14, 'none', f'stroke="{ORANGE}" stroke-width="12"') + ''.join(line([(x, 232), (950 + (x - 950) * .45, 330)], CREAM, 3) for x in (880, 915, 950, 985, 1020)) + who(440, 560, 1.55, shirt=GOLD, skin=2, left=[(-60, -260), (-10, -320)], right=[(72, -260), (84, -330)]) + circle(600, 45, 56, ORANGE) + arc('M546,45 h108 M600,-9 v108 M560,8 q40,37 0,75 M640,8 q-40,37 0,75', INK, 5) + arc('M670,40 Q850,30 930,180', GOLD, 7, 'stroke-dasharray="4 22"')
def marathon():
    g = random.Random(6); o = circle(960, 140, 76, CREAM) + ''.join(rect(x, t, 82, 430 - t, INK) for x in range(0, 1200, 90) for t in [g.randint(180, 340)]) + poly([(470, 420), (730, 420), (1150, 675), (50, 675)], SLATE) + ''.join(line([(600, y), (600, y + h)], CREAM, w) for y, h, w in ((440, 20, 6), (495, 34, 10), (570, 56, 16)))
    run = dict(left=[(-66, -200), (-30, -170)], right=[(60, -175), (90, -230)])
    return o + who(380, 630, 1.15, shirt=ROSE, style='bun', hair=2, **run) + who(640, 660, 1.45, shirt=RED, skin=2, **run) + who(890, 620, 1.05, shirt=GOLD, skin=1, style='curly', **run)
def badminton():
    court = rect(0, 450, 1200, 225, TEAL) + ''.join(line([(x, 450), (600 + (x - 600) * 1.6, 675)], CREAM, 4) for x in (200, 600, 1000))
    net = rect(0, 300, 1200, 12, CREAM) + ''.join(line([(x, 312), (x, 430)], CREAM, 1.5) for x in range(0, 1200, 26)) + ''.join(line([(0, y), (1200, y)], CREAM, 1.5) for y in range(336, 440, 24))
    cork = f'<g transform="translate(730,170) rotate(35)">' + poly([(-60, -90), (60, -90), (24, 10), (-24, 10)], CREAM) + ''.join(line([(x, -90), (x * .4, 8)], SLATE, 3) for x in (-36, -12, 12, 36)) + circle(0, 26, 27, GOLD) + '</g>'
    return beams((300, 900), CREAM) + court + net + who(330, 640, 1.45, shirt=RED, pants=CREAM, skin=0, style='long', right=[(66, -260), (100, -306)]) + ell(520, 130, 55, 72, 'none', f'stroke="{GOLD}" stroke-width="12" transform="rotate(35 520 130)"') + line([(478, 190), (472, 196)], GOLD, 14) + cork
def karting():
    kart = lambda x, y, c, s: f'<g transform="translate({x},{y}) scale({s})">' + rect(-150, -50, 300, 62, c, 30) + path('M-60,-50 Q-40,-120 40,-110 L70,-50Z', c) + circle(0, -128, 46, CREAM) + rect(-6, -142, 54, 24, INK, 10) + ''.join(circle(w, 22, 44, INK) + circle(w, 22, 17, SLATE) for w in (-112, 112)) + ''.join(line([(-290, d), (-190, d)], CREAM, 7) for d in (-40, -8, 24)) + '</g>'
    flag = ''.join(rect(860 + i * 44, 60 + j * 44, 44, 44, CREAM if (i + j) % 2 else INK) for i in range(6) for j in range(4)) + line([(852, 50), (852, 340)], CREAM, 10)
    return rect(0, 400, 1200, 275, SLATE) + ''.join(rect(i * 80, 390, 80, 24, RED if i % 2 else CREAM) for i in range(15)) + flag + kart(520, 500, RED, 1.1) + kart(880, 590, GOLD, .9)
def mic(x, y, s=1):
    return f'<g transform="translate({x},{y}) scale({s})">' + rect(-6, 0, 12, 230, SLATE) + ell(0, 232, 70, 12, SLATE) + rect(-34, -90, 68, 110, CREAM, 34) + ''.join(line([(-28, v), (28, v)], SLATE, 4) for v in (-60, -40, -20)) + arc('M-48,-30 q0,62 48,62 t48,-62', GOLD, 9) + '</g>'
def brick():
    return ''.join(rect(x, y, 112, 46, DEEP, 4, 'opacity=".55"') for y in range(0, 560, 54) for x in range(-30 + (y // 54 % 2) * 60, 1200, 120))
def openmic():
    return brick() + ell(600, 600, 330, 60, GOLD, 'opacity=".3"') + poly([(520, 0), (680, 0), (930, 600), (270, 600)], GOLD, 'opacity=".17"') + mic(600, 330, 1.3) + ''.join(f'<text x="{x}" y="{y}" font-family="Arial" font-weight="800" font-size="{s}" fill="{c}" transform="rotate({r} {x} {y})">HA</text>' for x, y, s, c, r in ((170, 230, 90, ROSE, -14), (900, 200, 70, GOLD, 12), (260, 440, 50, CREAM, 8), (940, 430, 96, ROSE, -8)))
def standup():
    return ''.join(path(f'M{x},0 q40,340 0,675 h85 q-45,-340 0,-675Z', RED, 'opacity=".55"') for x in (0, 110, 1010, 1120)) + rect(0, 590, 1200, 85, '#3a1a10') + ell(600, 600, 240, 44, GOLD, 'opacity=".35"') + mic(690, 330, 1.1) + who(540, 600, 1.55, shirt=SLATE, skin=1, hair=1, left=[(-70, -210), (-100, -270)], right=[(56, -205), (76, -240)])
def improv():
    bubble = lambda x, y, w, h, c, t: rect(x, y, w, h, c, 40) + poly([(x + 50, y + h - 4), (x + 110, y + h - 4), (x + 44, y + h + 60)], c) + f'<text x="{x + w / 2}" y="{y + h / 2 + 30}" font-family="Arial" font-weight="800" font-size="84" text-anchor="middle" fill="{INK}">{t}</text>'
    return bubble(150, 80, 260, 160, GOLD, '?!') + bubble(800, 60, 250, 150, CREAM, '...') + bubble(470, 40, 250, 130, ROSE, '!') + who(380, 640, 1.35, shirt=RED, **UP) + who(600, 650, 1.35, shirt=TEAL, skin=2, style='curly', left=[(-72, -190), (-116, -230)], right=[(72, -190), (116, -230)]) + who(820, 640, 1.35, shirt=ORANGE, skin=1, style='bun', right=[(62, -255), (20, -285)])
def gala():
    bulbs = ''.join(circle(600 + 420 * math.cos(a), 150 + 100 * math.sin(a), 11, GOLD) for a in [i * math.pi / 18 for i in range(36)])
    face = circle(600, 150, 86, GOLD) + arc('M560,128 q16,-20 32,0 M608,128 q16,-20 32,0', INK, 8) + path('M548,166 Q600,240 652,166Z', INK)
    return dots(14, 130, 0, 420, [RED, GOLD, ROSE, TEAL, CREAM], (3, 7)) + bulbs + face + ''.join(who(x, 650, 1.15, shirt=c, skin=i % 4, hair=i % 4, style=st, **UP) for i, (x, c, st) in enumerate(((270, RED, 'bun'), (480, TEAL, 'short'), (720, ORANGE, 'long'), (930, ROSE, 'curly'))))
def curtain(c=RED):
    return path('M0,0 H1200 V90 Q1100,170 1000,90 Q900,170 800,90 Q700,170 600,90 Q500,170 400,90 Q300,170 200,90 Q100,170 0,90Z', c) + path('M0,0 H190 Q150,300 60,420 Q130,520 90,675 H0Z', c) + path('M1200,0 H1010 Q1050,300 1140,420 Q1070,520 1110,675 H1200Z', c) + rect(0, 590, 1200, 85, '#2b140c')
def drama():
    return ''.join(line([(x, y), (x - 20, y + 50)], PINK, 3, ) for x, y in zip(range(220, 1000, 34), [120, 260, 180, 330] * 6)) + curtain() + who(520, 600, 1.45, shirt=BLUE, style='long', hair=1, dress=True, right=[(66, -200), (108, -222)]) + who(760, 600, 1.45, shirt=SLATE, skin=1, left=[(-66, -200), (-106, -222)]) + path('M520,205 Q640,90 760,205Z', GOLD) + line([(640, 150), (640, 390)], GOLD, 9)
def masks():
    mask = lambda x, y, c, happy, r: f'<g transform="translate({x},{y}) rotate({r})">' + path('M-130,-150 Q0,-200 130,-150 Q140,90 0,170 Q-140,90 -130,-150Z', c) + arc('M-80,-70 q30,-34 60,0 M20,-70 q30,-34 60,0' if happy else 'M-80,-90 q30,34 60,0 M20,-90 q30,34 60,0', INK, 14) + path('M-70,30 Q0,120 70,30Z' if happy else 'M-70,100 Q0,0 70,100Z', INK) + '</g>'
    return dots(21, 70, 100, 560, [GOLD], (2, 4)) + curtain(VIOLET) + mask(450, 320, GOLD, True, -14) + mask(760, 380, CREAM, False, 14) + arc('M330,190 q-120,130 -20,300 M880,240 q130,130 20,300', ROSE, 12)
def dance():
    mandala = ''.join(ell(600, 140, 26, 100, c, f'transform="rotate({a} 600 330)" opacity=".5"') for a in range(0, 360, 24) for c in [ORANGE if a % 48 else GOLD])
    return mandala + rect(0, 600, 1200, 75, DEEP) + who(600, 610, 1.6, shirt=RED, dress=True, style='bun', hair=1, left=[(-72, -230), (-48, -310)], right=[(78, -200), (138, -214)]) + ''.join(circle(x, 604, 9, GOLD) for x in range(575, 630, 12)) + who(300, 610, 1.1, shirt=ORANGE, dress=True, style='bun', skin=1, **UP) + who(900, 610, 1.1, shirt=ORANGE, dress=True, style='bun', skin=2, **UP)
def puppet():
    screen = rect(170, 80, 860, 500, '#f6c675', 24) + circle(600, 300, 220, CREAM, 'opacity=".55"')
    figure = circle(420, 250, 44, INK) + poly([(420, 290), (340, 470), (500, 470)], INK) + line([(420, 320), (540, 270)], INK, 16) + circle(420, 196, 18, INK)
    deer = ell(790, 400, 90, 45, INK) + ''.join(line([(x, 420), (x + d, 520)], INK, 13) for x, d in ((730, -12), (765, 8), (820, -6), (855, 14))) + line([(860, 390), (910, 300)], INK, 24) + ell(925, 292, 40, 24, INK) + arc('M915,270 q-10,-60 -40,-70 M915,270 q20,-55 55,-62 M897,230 l-30,6 M945,235 l26,14', INK, 8)
    return screen + figure + deer + path('M180,540 Q380,470 560,540 T1020,530 V580 H180Z', INK) + line([(420, 470), (400, 640)], '#8a5200', 6) + line([(790, 440), (810, 640)], '#8a5200', 6)
def magic():
    star = lambda x, y, r, c: poly([(x + (r if i % 2 == 0 else r * .4) * math.sin(i * math.pi / 5), y - (r if i % 2 == 0 else r * .4) * math.cos(i * math.pi / 5)) for i in range(10)], c)
    cards = ''.join(f'<g transform="rotate({a} 600 640)">' + rect(560, 130, 82, 118, CREAM, 10) + star(601, 190, 24, RED) + '</g>' for a in (-48, -32, -16, 16, 32, 48))
    return dots(30, 90, 0, 600, [GOLD, VIOLET, CREAM], (1, 4)) + cards + ell(600, 470, 210, 42, SLATE) + path('M490,465 L510,620 Q600,650 690,620 L710,465Z', INK) + rect(503, 560, 194, 34, RED) + ell(600, 468, 110, 24, '#000') + ''.join(star(x, y, r, GOLD) for x, y, r in ((600, 330, 62), (500, 390, 28), (710, 380, 34), (240, 200, 40), (960, 240, 46)))
def code():
    g = random.Random(17); o = ''.join(line([(x, 0), (x, 675)], TEAL, 1) for x in range(0, 1200, 60)) + ''.join(line([(0, y), (1200, y)], TEAL, 1) for y in range(0, 675, 60))
    o += rect(230, 90, 740, 430, '#0b1220', 24, f'stroke="{SLATE}" stroke-width="10"') + ''.join(circle(270 + i * 34, 128, 11, c) for i, c in enumerate((RED, GOLD, GREEN)))
    for row in range(8):
        x = 275 + (row % 3) * 42
        for _ in range(g.randint(2, 4)):
            w = g.randint(50, 150); o += rect(x, 168 + row * 40, w, 16, g.choice([ROSE, GOLD, TEAL, CREAM, VIOLET]), 8); x += w + 18
    return o + poly([(180, 520), (1020, 520), (1070, 565), (130, 565)], SLATE) + who(1070, 660, 1.0, shirt=RED, skin=1, left=[(-66, -230), (-100, -270)]) + who(130, 660, 1.0, shirt=GOLD, style='bun', hair=2)
def startup():
    rocket = '<g transform="translate(720,270) rotate(40)">' + path('M0,-200 Q90,-100 70,90 H-70 Q-90,-100 0,-200Z', CREAM) + circle(0, -60, 36, BLUE) + poly([(-68, 0), (-140, 120), (-66, 90)], RED) + poly([(68, 0), (140, 120), (66, 90)], RED) + path('M-45,100 Q0,260 45,100Z', GOLD) + path('M-22,100 Q0,190 22,100Z', ORANGE) + '</g>'
    bars = ''.join(rect(140 + i * 74, 560 - h, 52, h, ROSE, 8) for i, h in enumerate((70, 120, 160, 240, 320))) + arc('M150,450 L300,350 L380,380 L520,190', GOLD, 9)
    return dots(19, 80, 0, 420, [CREAM], (1, 4)) + bars + rocket + ''.join(circle(x, y, r, CREAM, 'opacity=".3"') for x, y, r in ((560, 520, 60), (640, 560, 80), (520, 600, 70))) + who(990, 660, 1.2, shirt=RED, style='long', hair=1, right=[(30, -225), (-40, -260)])
def robot():
    bot = rect(470, 170, 260, 200, CREAM, 56) + rect(505, 215, 190, 100, INK, 40) + circle(555, 265, 20, '#35e0c8') + circle(645, 265, 20, '#35e0c8') + line([(600, 170), (600, 110)], CREAM, 12) + circle(600, 100, 24, RED) + rect(495, 390, 210, 180, SLATE, 40) + circle(600, 470, 38, RED) + line([(500, 430), (400, 500), (380, 420)], CREAM, 34) + line([(700, 430), (810, 390), (840, 300)], CREAM, 34) + circle(380, 410, 28, GOLD) + circle(842, 290, 28, GOLD) + rect(520, 570, 56, 80, SLATE, 16) + rect(624, 570, 56, 80, SLATE, 16)
    circuit = ''.join(arc(f'M{x},{y} h{dx} v{dy}', TEAL, 6) + circle(x + dx, y + dy, 11, '#35e0c8') for x, y, dx, dy in ((0, 120, 180, 90), (0, 420, 240, -80), (0, 560, 130, 60), (1200, 100, -200, 120), (1200, 380, -150, -70), (1200, 540, -260, 70)))
    return circuit + bot
def design():
    swatch = ''.join(rect(880, 80 + i * 92, 190, 80, c, 16) for i, c in enumerate((RED, ORANGE, GOLD, TEAL, VIOLET)))
    pen = '<g transform="translate(420,360) rotate(-35)">' + poly([(-60, 40), (0, 190), (60, 40)], CREAM) + rect(-60, -40, 120, 80, SLATE) + rect(-48, -250, 96, 210, ROSE, 16) + line([(0, 60), (0, 180)], INK, 5) + circle(0, 62, 14, INK) + '</g>'
    curve = arc('M120,560 C260,80 620,620 800,170', CREAM, 6) + ''.join(rect(x - 13, y - 13, 26, 26, BLUE, 3, f'stroke="{CREAM}" stroke-width="4"') for x, y in ((120, 560), (800, 170))) + line([(120, 560), (210, 260)], GOLD, 3) + circle(210, 260, 12, GOLD)
    return ''.join(circle(x, y, 2.5, CREAM, 'opacity=".3"') for x in range(30, 1200, 48) for y in range(30, 675, 48)) + circle(660, 350, 190, ORANGE, 'opacity=".5"') + rect(230, 110, 250, 250, TEAL, 24, 'opacity=".55"') + curve + pen + swatch

# sky colours per poster: top, bottom
SKY = dict(raga=('#2b0f3f', '#8e2b4f'), bass=('#14021c', '#4a0a55'), acoustic=('#101a3a', '#27406b'), vinyl=('#7a1f12', '#2a0a0a'), sufi=('#052b2e', '#0b4a45'), rooftop=('#4a1546', '#c2416a'),
           metal=('#1a0505', '#5c0d0d'), strings=('#2a1406', '#6b3a12'), beach=('#ff7a59', '#c2306b'), hiphop=('#241332', '#4a1e55'), cricket=('#07132e', '#1c356b'), football=('#08202b', '#14555a'),
           kabaddi=('#3a0f52', '#8a1f4a'), hoops=('#12233f', '#5a2a1c'), marathon=('#0c1030', '#6a2352'), badminton=('#0a2f3a', '#12505c'), karting=('#3d0b0b', '#8f2313'), openmic=('#1d0d10', '#3a1418'),
           standup=('#14060a', '#4a0d1a'), improv=('#0f4c81', '#3a2a7a'), gala=('#3b0a45', '#7a1250'), drama=('#0d1b36', '#3b2d55'), masks=('#1c0630', '#4d0f4a'), dance=('#3a0618', '#8a1030'),
           puppet=('#140a06', '#3d1c0c'), magic=('#0b0524', '#2d0f5c'), code=('#061a1f', '#0c2f3a'), startup=('#08123a', '#31206b'), robot=('#04121f', '#0b3350'), design=('#1b1b4a', '#5a1f5e'))

if __name__ == '__main__':
    for e in json.loads((ROOT / 'demo-events.json').read_text()):
        key = e['poster']
        top, bottom = SKY[key]
        (OUT / f'{key}.svg').write_text(
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice">'
            f'<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{top}"/><stop offset="1" stop-color="{bottom}"/></linearGradient>'
            f'<rect width="{W}" height="{H}" fill="url(#bg)"/>{globals()[key]()}</svg>')
    print(len(list(OUT.glob('*.svg'))), 'posters')
