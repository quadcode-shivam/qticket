"""Theatre chairs seen from behind (facing the stage), drawn as SVG into public/seats/."""
import pathlib

PUBLIC = pathlib.Path(__file__).resolve().parent.parent / 'public'
# fill, outline: flat, calm colours so the numbers stay easy to read
LOOKS = {
    'premium': ('#6e2436', '#b98d52'),
    'normal': ('#3a4250', '#697486'),
    'selected': ('#2f8f5b', '#8fd4ad'),
    'held': ('#8a6422', '#d3a85a'),
    'sold': ('#2c2a2f', '#47444c'),
}

def chair(look, person=False):
    fill, line = LOOKS[look]
    body = ''
    if person:  # someone sitting: head and shoulders show above the chair
        body = '<path d="M11,24 Q11,14 24,14 Q37,14 37,24Z" fill="#5f6470"/><circle cx="24" cy="9" r="7" fill="#8a8f9b"/>'
    top = 17 if person else 7
    return (body
            + f'<rect x="3" y="27" width="6" height="17" rx="3" fill="{line}"/><rect x="39" y="27" width="6" height="17" rx="3" fill="{line}"/>'
            + f'<rect x="14" y="43" width="4" height="7" fill="{line}"/><rect x="30" y="43" width="4" height="7" fill="{line}"/>'
            + f'<path d="M9,{top + 9} Q9,{top} 18,{top} H30 Q39,{top} 39,{top + 9} L38,41 Q38,45 34,45 H14 Q10,45 10,41Z" fill="{fill}" stroke="{line}" stroke-width="1.500"/>')

def svg(name, body):
    (PUBLIC / name).write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 54">{body}</svg>')

if __name__ == '__main__':
    (PUBLIC / 'seats').mkdir(exist_ok=True)
    for look in LOOKS:
        svg(f'seats/{look}.svg', chair(look, person=look == 'sold'))
    print('chairs drawn')
