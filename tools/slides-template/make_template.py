"""Builds the designed report template as a .pptx with {{PLACEHOLDER}} text and tagged shapes.

Upload the result to Google Drive (it converts to Google Slides) and paste its link into the
sheet menu "Use a different report template". No student data is involved: every piece of text is a
placeholder. Usage:  python3 make_template.py <pp|ryw> <Sam Build Package folder> <out.pptx>
Needs python-pptx.  Layout numbers come from Shelly's reference/build.py; see src/ReportDoc.js
("Slides template") for the shape tags the code looks for.
"""
import sys, os
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR

BRANDS = {
 'pp':  dict(c1='#1F5C3E', t1='#EAF4EE', c2='#3F86C7', t2='#D6E6F7', name='Peaceful Pathway', site='peacefulpathway.us', logo='pp_logo.png'),
 'ryw': dict(c1='#014D86', t1='#D6E6F7', c2='#6B3FA0', t2='#EDE6F6', name='Ride Your Wave!', site='rideyourwave.us', logo='ryw_logo.png'),
}
brand, pkg, out = sys.argv[1], sys.argv[2], sys.argv[3]
BR = BRANDS[brand]
HERE = os.path.dirname(os.path.abspath(__file__))
TRAITS = ['O', 'C', 'E', 'A', 'N']
LEVELS = ['Very Low', 'Low', 'Medium', 'High', 'Very High']
X0, CX, CW, RIGHT, BH = .63, .87, 7.0, 7.87, 1.48
PH0 = 2.57   # base height of the portrait box; the script resizes it per report

def rgb(h): h = h.lstrip('#'); return RGBColor(int(h[:2], 16), int(h[2:4], 16), int(h[4:], 16))
prs = Presentation(); prs.slide_width = Inches(8.5); prs.slide_height = Inches(11)

def tag(shape, t): shape._element.xpath('.//p:cNvPr')[0].set('descr', t)
def tb(s, x, y, w, h, text, font, size, color, bold=False, italic=False, align=PP_ALIGN.LEFT, ls=None):
    t = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h)); tf = t.text_frame; tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    p = tf.paragraphs[0]; p.alignment = align
    if ls: p.line_spacing = ls
    r = p.add_run(); r.text = text; f = r.font; f.name = font; f.size = Pt(size); f.bold = bold; f.italic = italic; f.color.rgb = rgb(color)
    return t
def rect(s, kind, x, y, w, h, fill=None, line=None, lw=1.5, radius=None):
    sh = s.shapes.add_shape(kind, Inches(x), Inches(y), Inches(w), Inches(h))
    if fill: sh.fill.solid(); sh.fill.fore_color.rgb = rgb(fill)
    else: sh.fill.background()
    if line: sh.line.color.rgb = rgb(line); sh.line.width = Pt(lw)
    else: sh.line.fill.background()
    if radius is not None and kind == MSO_SHAPE.ROUNDED_RECTANGLE: sh.adjustments[0] = radius
    return sh
def footer(s, p):
    rect(s, MSO_SHAPE.RECTANGLE, X0, 10.35, 7.24, .01, fill='#CCCCCC')
    tb(s, X0, 10.42, 2, .2, '{{NAME_INITIAL}}', 'Didact Gothic', 9, '#777777')
    tb(s, X0 + 2, 10.42, 3.2, .2, BR['name'] + ' Self-Discovery Report', 'Didact Gothic', 9, '#777777', align=PP_ALIGN.CENTER)
    tb(s, X0 + 4.7, 10.42, 2.54, .2, f"{BR['site']} | Page {p} of 4", 'Didact Gothic', 9, '#777777', align=PP_ALIGN.RIGHT)
def color(i): return BR['c1'] if i % 2 == 0 else BR['c2']
def tint(i): return BR['t1'] if i % 2 == 0 else BR['t2']
def section(s, i, T):
    t = TRAITS[i]; c = color(i); ck = 'c1' if i % 2 == 0 else 'c2'
    rect(s, MSO_SHAPE.RECTANGLE, X0, T, .08, 4.55, fill=c)
    tb(s, CX, T + .02, 5, .4, '{{%s_NAME}}' % t, 'Comfortaa', 19, c, bold=True)
    p = rect(s, MSO_SHAPE.ROUNDED_RECTANGLE, RIGHT - 1.7, T + .1, 1.7, .27, fill=c, radius=.5)
    tf = p.text_frame; tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0; tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    pp = tf.paragraphs[0]; pp.alignment = PP_ALIGN.CENTER; r = pp.add_run(); r.text = '{{%s_SCORE_LEVEL}}' % t
    r.font.name = 'Comfortaa'; r.font.size = Pt(10.5); r.font.bold = True; r.font.color.rgb = rgb('#FFFFFF')
    tb(s, CX, T + .5, CW, .4, '{{%s_DEFINITION}}' % t, 'Didact Gothic', 11, '#555555', italic=True, ls=1.0)
    pic = s.shapes.add_picture(os.path.join(HERE, f'curve_{brand}_{ck}.png'), Inches(CX), Inches(T + .93), Inches(CW), Inches(CW * 64 / 560))
    tag(pic, f'pp:curve:{t}')
    D = .16   # the dot: the script moves it to (score - 20) / 60 across the curve
    dot = rect(s, MSO_SHAPE.OVAL, CX + CW / 2 - D / 2, T + .93 + .05, D, D, fill=c, line='#FFFFFF', lw=2)
    tag(dot, f'pp:dot:{t}')
    ly = T + 1.72
    for k, lv in enumerate(LEVELS):   # five labels under the curve, left to right
        cx = CX + CW * (.06 + .88 * k / 4)
        tb(s, cx - .5, ly, 1, .2, lv, 'Didact Gothic', 9, '#777777', align=PP_ALIGN.CENTER)
    tb(s, CX, T + 1.98, CW, .3, '{{%s_LABEL}}' % t, 'Comfortaa', 13, '#2B2B2B', bold=True)
    tb(s, CX, T + 2.3, CW, .85, '{{%s_PARAGRAPH}}' % t, 'Didact Gothic', 11.5, '#2B2B2B', ls=1.1)
    bw = (CW - .17) / 2; by = T + 3.12
    rect(s, MSO_SHAPE.ROUNDED_RECTANGLE, CX, by, bw, BH, fill=tint(i), radius=.1)
    rect(s, MSO_SHAPE.ROUNDED_RECTANGLE, CX + bw + .17, by, bw, BH, line=c, radius=.1)
    for bx, title, tok in ((CX, 'Your Gifts', 'GIFTS'), (CX + bw + .17, 'Growth Edge', 'GROWTH_EDGE')):
        tb(s, bx + .15, by + .1, bw - .3, .25, title, 'Comfortaa', 11, c, bold=True)
        tb(s, bx + .15, by + .38, bw - .3, BH - .45, '{{%s_%s}}' % (t, tok), 'Didact Gothic', 11, '#2B2B2B', ls=1.08)

# page 1
s = prs.slides.add_slide(prs.slide_layouts[6])
from PIL import Image
w, h = Image.open(os.path.join(pkg, 'logos', BR['logo'])).size
lw = 1.5 * w / h
s.shapes.add_picture(os.path.join(pkg, 'logos', BR['logo']), Inches(4.25 - lw / 2), Inches(.55), Inches(lw), Inches(1.5))
tb(s, X0, 2.1, 7.24, .5, 'Self-Discovery Report', 'Comfortaa', 26, BR['c1'], bold=True, align=PP_ALIGN.CENTER)
tb(s, X0, 2.74, 7.24, .3, 'Prepared for {{NAME_INITIAL}}  |  {{VERSION}}  |  {{DATE}}', 'Didact Gothic', 11, '#555555', align=PP_ALIGN.CENTER)
g = rect(s, MSO_SHAPE.RECTANGLE, X0, 3.12, 7.24, .04); g.fill.gradient(); g.fill.gradient_angle = 0
g.fill.gradient_stops[0].color.rgb = rgb(BR['c1']); g.fill.gradient_stops[1].color.rgb = rgb(BR['c2'])
rect(s, MSO_SHAPE.ROUNDED_RECTANGLE, X0, 3.35, 7.24, 1.3, fill=BR['t1'], radius=.08)
tb(s, X0 + .3, 3.5, 6.6, .25, 'Welcome, {{FIRST_NAME}}', 'Comfortaa', 12, BR['c1'], bold=True)
tb(s, X0 + .3, 3.8, 6.65, .8, 'This report is a snapshot of how you tend to think, feel, and act, based on your answers. It describes patterns, not rules, and it is meant to help you notice your strengths and see where you might grow.', 'Didact Gothic', 12, '#2B2B2B', ls=1.15)
tb(s, X0, 4.88, 7.24, .3, 'How to Read This', 'Comfortaa', 14, BR['c1'], bold=True)
tb(s, X0, 5.22, 7.24, .85, 'Each trait sits on a range from Very Low to Very High. Neither end is better. Your dot shows where you landed, and each section describes what that can look like in everyday life, along with your gifts and one growth edge to try. A score of 50 is average. Scores are provisional while we gather more data.', 'Didact Gothic', 11.5, '#2B2B2B', ls=1.15)
tb(s, X0, 6.2, 7.24, .3, 'Your Five Traits at a Glance', 'Comfortaa', 14, BR['c1'], bold=True)
sw = (3.0 - .28) / 5
for i, t in enumerate(TRAITS):
    y = 6.58 + i * .31; c = color(i)
    tb(s, X0, y, 2.3, .22, '{{%s_NAME}}' % t, 'Comfortaa', 10.5, '#2B2B2B')
    for k, lv in enumerate(LEVELS):
        rect(s, MSO_SHAPE.ROUNDED_RECTANGLE, 2.97 + k * (sw + .07), y + .02, sw, .19, fill='#E4E4E4', radius=.5)
    for k, lv in enumerate(LEVELS):   # coloured segment for each of the five levels; the code keeps one
        seg = rect(s, MSO_SHAPE.ROUNDED_RECTANGLE, 2.97 + k * (sw + .07), y + .02, sw, .19, fill=c, radius=.5)
        tag(seg, f'pp:seg:{t}:{lv}')
    tb(s, 6.0, y, 1.87, .22, '{{%s_SCORE_LEVEL}}' % t, 'Comfortaa', 10.5, c, bold=True, align=PP_ALIGN.RIGHT)
footer(s, 1)
for pg, (a, b) in ((2, (0, 1)), (3, (2, 3))):
    s = prs.slides.add_slide(prs.slide_layouts[6]); section(s, a, .55); section(s, b, 5.33); footer(s, pg)
s = prs.slides.add_slide(prs.slide_layouts[6]); section(s, 4, .55)
PY = 5.55
box = rect(s, MSO_SHAPE.ROUNDED_RECTANGLE, X0, PY, 7.24, PH0, fill=BR['t1'], radius=.06); tag(box, 'pp:portrait:box')
tb(s, X0 + .3, PY + .18, 6.6, .3, 'What Makes You, You', 'Comfortaa', 14, BR['c1'], bold=True)
tb(s, X0 + .3, PY + .6, 6.65, PH0 - .7, '{{PORTRAIT}}', 'Delius', 12.5, '#2B2B2B', ls=1.2)
EY = PY + PH0 + .25
t1 = tb(s, X0, EY, 7.24, .3, 'This is Just the Beginning', 'Comfortaa', 13.5, BR['c1'], bold=True); tag(t1, 'pp:end:title')
t2 = tb(s, X0, EY + .36, 7.24, .9, 'Let your five traits be a guide, not a label. Notice what gives you energy and what takes it, when you lose track of time, and where you feel most like yourself. These same five traits can also help you understand other people, and why their strengths and ways of seeing the world may look different from yours.', 'Didact Gothic', 11.5, '#2B2B2B', ls=1.15); tag(t2, 'pp:end:text')
t3 = tb(s, X0, EY + 1.3, 7.24, .25, 'This report describes tendencies, not diagnoses or limits.', 'Didact Gothic', 10, '#666666'); tag(t3, 'pp:end:note')
footer(s, 4)
for sl in prs.slides:
    for sh in sl.shapes:
        for el in sh._element.iter('{http://schemas.openxmlformats.org/drawingml/2006/main}effectRef'): el.set('idx', '0')
prs.save(out)
print('saved', out)
