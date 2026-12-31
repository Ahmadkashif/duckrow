# Draws the brand files. Usage: python3 scripts/logo.py (needs fonttools and brotli)
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
f = instantiateVariableFont(TTFont("node_modules/@fontsource-variable/gabarito/files/gabarito-latin-wght-normal.woff2"), {"wght": 760})
gs, cm, s = f.getGlyphSet(), f.getBestCmap(), 40 / f["head"].unitsPerEm
INK, POND, BILL = "#12343B", "#0E5E6F", "#F28C28"
# One duck in a box of 40 by 36: a round head, a body like a boat, a tail that points up.
BODY = "M2 13.500C1.700 11.800 3.300 11 4.600 11.900 8.300 14.600 12.500 15.800 17.800 14.900 20 14.500 20.600 13.300 20 11.600 18.300 6 21.700 1 27 1 32 1 35 4.900 34.400 9.300 34 12.300 32.800 14.200 32.600 17 31.800 28.500 25.500 34.500 16.500 34.500 7.500 34.500 3.200 26 2 13.500Z"
BEAK = "M33.700 6.200C36 6.200 38 7 39.400 8.500 38.200 10.400 36 11.300 33.900 11.100Z"
def duck(x, y, k, body, beak, eye): return f'<g transform="translate({x} {y}) scale({k})"><path fill="{body}" d="{BODY}"/><path fill="{beak}" d="{BEAK}"/><circle cx="28" cy="7.500" r="1.900" fill="{eye}"/></g>'
def row(body, beak, eye): return duck(29, 7, 1.18, body, beak, eye) + duck(14.5, 30.5, .5, body, beak, eye) + duck(-1, 30.5, .5, body, beak, eye)
def word(x, fill):
    d = ""
    for c in "Duckrow":
        g = cm[ord(c)]; pen = SVGPathPen(gs, ntos=lambda v: ("%.2f" % v).rstrip("0").rstrip("."))
        gs[g].draw(TransformPen(pen, (s, 0, 0, -s, x, 46))); d += pen.getCommands(); x += gs[g].width * s - .4
    return f'<path fill="{fill}" d="{d}"/>', round(x + 1)
def save(name, box, body): open(name, "w").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}" role="img" aria-label="Duckrow">{body}</svg>\n')
save("brand/symbol.svg", "0 2 78 50", row(POND, BILL, "#fff"))
save("brand/symbol-one-colour.svg", "0 2 78 50", row("currentColor", "currentColor", "#fff"))
for name, ink, body in (("logo", INK, POND), ("logo-white", "#fff", "#fff")):
    w, width = word(86, ink)
    save(f"brand/{name}.svg", f"0 0 {width} 58", row(body, BILL, "#fff" if ink == INK else POND) + w)
save("brand/favicon.svg", "0 0 64 64", f'<rect width="64" height="64" rx="14" fill="{POND}"/>' + duck(7, 9, 1.27, "#fff", BILL, POND))
pond = '<path d="M0 118q26-10 52 0t52 0 52 0 52 0 52 0 52 0 52 0 56 0v42H0Z" fill="#7CC4CF"/>'
open("public/row.svg", "w").write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 160">' + duck(272, 12, 3.1, "#fff", BILL, INK) + "".join(duck(x, 84, 1.15, "#FFD65A", BILL, INK) for x in (18, 78, 138, 198)) + pond + "</svg>\n")
