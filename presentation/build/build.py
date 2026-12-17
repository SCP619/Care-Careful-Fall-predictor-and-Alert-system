"""Build the final SafeStep 7 deck from the team's pitch deck (stdlib only).

usage: python3 build.py <unpacked_template_dir> <out_dir> <dashboard_png>
"""
import os, re, shutil, sys
from xml.sax.saxutils import escape

SRC, OUT, SHOT = sys.argv[1], sys.argv[2], sys.argv[3]
if os.path.exists(OUT):
    shutil.rmtree(OUT)
shutil.copytree(SRC, OUT)
P = lambda *a: os.path.join(OUT, *a)

def rd(p):
    with open(P(p), encoding="utf-8") as f:
        return f.read()

def wr(p, s):
    with open(P(p), "w", encoding="utf-8") as f:
        f.write(s)

def sub1(s, old, new):
    assert s.count(old) == 1, (old, s.count(old))
    return s.replace(old, new)

NAVY, TEAL, MUTED, BG = "102C39", "007D80", "47636D", "F6FAFA"
RED, RED_BG, AMB, AMB_BG, GRN, GRN_BG = "B23837", "FCEBEA", "A35D08", "FFF3E1", "197451", "E5F4EB"

_id = [100]
def nid():
    _id[0] += 1
    return _id[0]

def run(text, sz, bold=False, color=NAVY, italic=False):
    return ('<a:r><a:rPr lang="en-GB" sz="%d" b="%d"%s dirty="0"><a:solidFill><a:srgbClr val="%s"/></a:solidFill></a:rPr><a:t>%s</a:t></a:r>'
            % (sz, 1 if bold else 0, ' i="1"' if italic else "", color, escape(text)))

def para(runs, algn="l", spc_after=0):
    if isinstance(runs, str):
        runs = [runs]
    sa = '<a:spcAft><a:spcPts val="%d"/></a:spcAft>' % spc_after if spc_after else ""
    return '<a:p><a:pPr algn="%s">%s</a:pPr>%s</a:p>' % (algn, sa, "".join(runs))

def shape(name, x, y, w, h, paras=None, fill=None, line=None, anchor="t", geom="rect", inset=0, descr=None):
    i = nid()
    fill_x = '<a:solidFill><a:srgbClr val="%s"/></a:solidFill>' % fill if fill else "<a:noFill/>"
    line_x = '<a:ln w="12700"><a:solidFill><a:srgbClr val="%s"/></a:solidFill></a:ln>' % line if line else '<a:ln><a:noFill/></a:ln>'
    geom_x = '<a:prstGeom prst="%s"><a:avLst/></a:prstGeom>' % geom
    tx = ""
    if paras is not None:
        ins = int(inset)
        tx = ('<p:txBody><a:bodyPr wrap="square" lIns="%d" tIns="%d" rIns="%d" bIns="%d" anchor="%s"><a:normAutofit/></a:bodyPr><a:lstStyle/>%s</p:txBody>'
              % (ins, ins, ins, ins, anchor, "".join(paras) or "<a:p><a:endParaRPr lang=\"en-GB\"/></a:p>"))
    d = ' descr="%s"' % escape(descr, {'"': "&quot;"}) if descr else ""
    return ('<p:sp><p:nvSpPr><p:cNvPr id="%d" name="%s"%s/><p:cNvSpPr%s/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="%d" y="%d"/><a:ext cx="%d" cy="%d"/></a:xfrm>%s%s%s</p:spPr>%s</p:sp>'
            % (i, escape(name), d, ' txBox="1"' if paras is not None and not fill else "", x, y, w, h, geom_x, fill_x, line_x, tx))

def pic(name, rid, x, y, w, h, descr):
    i = nid()
    return ('<p:pic><p:nvPicPr><p:cNvPr id="%d" name="%s" descr="%s"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>'
            '<p:blipFill><a:blip r:embed="%s"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>'
            '<p:spPr><a:xfrm><a:off x="%d" y="%d"/><a:ext cx="%d" cy="%d"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>'
            '<a:ln w="12700"><a:solidFill><a:srgbClr val="A1BABB"/></a:solidFill></a:ln></p:spPr></p:pic>'
            % (i, escape(name), escape(descr, {'"': "&quot;"}), rid, x, y, w, h))

EMU = 914400
def inch(v):
    return int(v * EMU)

def frame(title, subtitle, footer, num):
    """Shared frame identical in position/size to the team's content slides."""
    return "".join([
        shape("Top band", 0, 0, 12192000, 114300, fill=TEAL),
        shape("Title", 609600, 400050, 10972800, 552450, [para(run(title, 3225, True))], anchor="ctr"),
        shape("Subtitle", 609600, 1047750, 10953750, 381000, [para(run(subtitle, 1875, False, MUTED))], anchor="ctr"),
        shape("Footer rule", 609600, 6334125, 10972800, 19050, fill="D0E0E2"),
        shape("Footer", 609600, 6448425, 10287000, 247650, [para(run(footer, 1200, False, MUTED))], anchor="ctr"),
        shape("Slide number", 10896600, 6448425, 685800, 247650, [para(run(num, 1200, False, MUTED), algn="r")], anchor="ctr"),
    ])

ROOT = '<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
def slide_xml(body):
    return ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + ROOT +
            '<p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="%s"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>'
            '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm/></p:grpSpPr>%s</p:spTree></p:cSld>'
            '<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>') % (BG, body)

# ---------------------------------------------------------------- slide 2 edits
s2 = rd("ppt/slides/slide2.xml")
s2 = sub1(s2, "<a:t>Clinical fall-risk assessment and vitals</a:t>", "<a:t>FRAT fall-risk score [4] and ward vitals</a:t>")
old_src = re.search(r"<a:t>Source: PMID 39808766[^<]*</a:t>", s2).group(0)
s2 = s2.replace(old_src, "<a:t>Sources: [1] Adams 2024; [2] NICE NG249; [4] FRAT; [8–10] device evidence; full list on slide 06</a:t>")
wr("ppt/slides/slide2.xml", s2)

# ---------------------------------------------------------------- slide 3 (dashboard) edits
s3 = rd("ppt/slides/slide3.xml")
s3 = re.sub(r"<p:sld\b[^>]*>", ROOT, s3, count=1)
for nm_id in ("28", "29", "30"):
    m = re.search(r'<p:sp><p:nvSpPr><p:cNvPr id="%s" .*?</p:sp>' % nm_id, s3, flags=re.S)
    assert m, nm_id
    s3 = s3.replace(m.group(0), "", 1)
# image area = the team's placeholder frame (4781550, 1666875, 6800850 x 3695700); keep screenshot aspect 1.84
img_w = 6800850
img_h = int(img_w * 1600 / 2944)
img = pic("Dashboard screenshot", "rIdShot", 4781550, 1666875 + (3695700 - img_h) // 2, img_w, img_h,
          "SafeStep 7 care queue: four fictional patients sorted HIGH, MODERATE, UNKNOWN, LOW with separate data-quality and FRAT fall-risk columns")
cap = shape("Screenshot caption", 4781550, 1666875 + (3695700 + img_h) // 2 + 60000, img_w, 260000,
            [para(run("Live mock-up: care queue with alert priority, data quality and FRAT fall-risk status shown as separate columns", 1200, False, MUTED))])
s3 = s3.replace("</p:spTree>", img + cap + "</p:spTree>", 1)
s3 = sub1(s3, "<a:t>03</a:t>", "<a:t>04</a:t>")
s3 = re.sub(r"<a:t>Mock-up uses fictional patient data;[^<]*</a:t>",
            "<a:t>Mock-up uses fictional patient data; alert priorities are illustrative, not clinical thresholds. FRAT per Stapleton et al. 2009 [4].</a:t>", s3)
wr("ppt/slides/slide3.xml", s3)
r3 = rd("ppt/slides/_rels/slide3.xml.rels")
r3 = r3.replace("</Relationships>", '<Relationship Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="/ppt/media/dashboard.png" Id="rIdShot" /></Relationships>')
wr("ppt/slides/_rels/slide3.xml.rels", r3)
shutil.copy(SHOT, P("ppt/media/dashboard.png"))

# ---------------------------------------------------------------- slide 4 page number
s4 = rd("ppt/slides/slide4.xml")
s4 = sub1(s4, "<a:t>04</a:t>", "<a:t>05</a:t>")
wr("ppt/slides/slide4.xml", s4)

# ---------------------------------------------------------------- new FRAT slide
_id[0] = 1
L = 609600
body = frame("Fall-risk category follows the FRAT",
             "Peninsula Health Falls Risk Assessment Tool: scored by the clinician before discharge, re-checked at home",
             "FRAT 4-item tool: sensitivity 70.2%, specificity 68.8% in subacute/residential care [4]. Screening support, not an individual prediction.",
             "03")
items = [
    ("Recent falls", "none in 12 mo 2 · 3–12 mo ago 4 · last 3 mo 6 · last 3 mo as inpatient 8"),
    ("Medications", "sedatives, antidepressants, anti-Parkinson's, diuretics, antihypertensives, hypnotics: none 1 · one 2 · two 3 · >2 4"),
    ("Psychological", "anxiety, depression, poor cooperation, insight or judgement: none 1 · mild 2 · moderate 3 · severe 4"),
    ("Cognition (AMTS [5])", "9–10/10 1 · 7–8 2 · 5–6 3 · ≤4 4"),
]
y = 1620000
body += shape("Part 1 heading", L, y, 6400000, 320000, [para(run("Part 1 · four items, total 5–20", 1725, True))], anchor="ctr")
y += 380000
row_h = 600000
for k, (lbl, txt) in enumerate(items):
    body += shape("FRAT item %d" % (k + 1), L, y, 6400000, row_h - 70000,
                  [para(run(lbl, 1400, True)), para(run(txt, 1200, False, MUTED))], fill="FFFFFF", line="D0E0E2", anchor="ctr", inset=91440)
    y += row_h
y += 60000
bw = (6400000 - 2 * 120000) // 3
for k, (cat, rng, fg, bg) in enumerate([("LOW", "score 5–11", GRN, GRN_BG), ("MEDIUM", "score 12–15", AMB, AMB_BG), ("HIGH", "score 16–20", RED, RED_BG)]):
    body += shape("Band %s" % cat, L + k * (bw + 120000), y, bw, 560000,
                  [para(run(cat, 1725, True, fg), algn="ctr"), para(run(rng, 1200, False, NAVY), algn="ctr")], fill=bg, anchor="ctr", geom="roundRect")
y += 640000
body += shape("Automatic high", L, y, 6400000, 600000,
              [para([run("Automatic HIGH ", 1400, True, RED), run("if either is ticked: recent change in function or medications affecting safe mobility · dizziness / postural hypotension", 1200, False, NAVY)])],
              fill=RED_BG, anchor="ctr", inset=91440, geom="roundRect")

RX, RW = 7239000, 4343400
panel_paras = [
    para(run("How SafeStep 7 uses it", 1725, True, "FFFFFF"), spc_after=900),
    para([run("1  At discharge  ", 1400, True, "9FD9D9"), run("Clinician scores Part 1 and the Part 2 checklist (vision, mobility, transfers, behaviour, ADLs, environment, nutrition, continence).", 1300, False, "FFFFFF")], spc_after=700),
    para([run("2  HIGH  ", 1400, True, "9FD9D9"), run("starts the falls-alert care-plan flag for the first-week pathway.", 1300, False, "FFFFFF")], spc_after=700),
    para([run("3  At home  ", 1400, True, "9FD9D9"), run("a reported dizziness check-in raises an automatic-HIGH trigger; the nurse confirms or rejects it, audited.", 1300, False, "FFFFFF")], spc_after=700),
    para([run("4  In the queue  ", 1400, True, "9FD9D9"), run("alert priority comes first; FRAT orders patients within it and never downgrades an alert.", 1300, False, "FFFFFF")], spc_after=900),
    para(run("Example (fictional): Sofia L. 6 + 4 + 3 + 2 = 15, MEDIUM band → HIGH (mobility change after hip surgery)", 1200, False, "CFE6E8", italic=True)),
]
body += shape("How it is used", RX, 1620000, RW, y + 600000 - 1620000, panel_paras, fill=NAVY, anchor="t", inset=228600, geom="rect")
wr("ppt/slides/slide5.xml", slide_xml(body))

# ---------------------------------------------------------------- new references slide (final)
_id[0] = 1
body = frame("Evidence and references",
             "Peer-reviewed studies, clinical guidance and validated tools behind SafeStep 7",
             "All demo data are fictional. Product and open-source assets are candidates to verify; no device or model was deployed.",
             "06")
refs_l = [
    ("[1]", "Adams CM, Tancredi DJ, Bell JF, Catz SL, Romano PS. Risk of home falls among older adults after acute care hospitalization: a cohort study. J Trauma Nurs. 2024;31(6):281–289. doi:10.1097/JTN.0000000000000816"),
    ("[2]", "National Institute for Health and Care Excellence. Falls: assessment and prevention in older people and in people 50 and over at higher risk. NICE guideline NG249; 2025."),
    ("[3]", "Montero-Odasso M, van der Velde N, Martin FC, et al. World guidelines for falls prevention and management for older adults: a global initiative. Age Ageing. 2022;51(9):afac205. doi:10.1093/ageing/afac205"),
    ("[4]", "Stapleton C, Hough P, Oldmeadow L, Bull K, Hill K, Greenwood K. Four-item fall risk screening tool for subacute and residential aged care: the first step in fall prevention. Australas J Ageing. 2009;28(3):139–143. doi:10.1111/j.1741-6612.2009.00375.x"),
    ("[5]", "Hodkinson HM. Evaluation of a mental test score for assessment of mental impairment in the elderly. Age Ageing. 1972;1(4):233–238. doi:10.1093/ageing/1.4.233"),
]
refs_r = [
    ("[6]", "Sucerquia A, López JD, Vargas-Bonilla JF. SisFall: a fall and movement dataset. Sensors (Basel). 2017;17(1):198. doi:10.3390/s17010198"),
    ("[7]", "Saleh M, Abbas M, Le Bouquin Jeannès R. FallAllD: an open dataset of human falls and activities of daily living for classical and deep learning applications. IEEE Sens J. 2021;21(2):1849–1858. doi:10.1109/JSEN.2020.3018335"),
    ("[8]", "U.S. Food and Drug Administration. 510(k) K212153: Biobeat BB-613WP wearable monitor (intended use: spot-check and trending). 2021."),
    ("[9]", "U.S. Food and Drug Administration. Pulse oximeters: accuracy and limitations (motion, perfusion, skin pigmentation)."),
    ("[10]", "ValidateBP. Omron 5 Series upper-arm BP monitor (BP7255): validated device listing. validatebp.org"),
    ("", "Technical assets (to verify licences): Empatica EmbracePlus specifications; Edge Impulse fallBT (project 130968); aaqdas/FallDetection (MIT); TensorFlow Lite Micro (Apache-2.0)."),
]
def ref_paras(lst):
    out = []
    for tag, txt in lst:
        out.append(para([run(tag + "  " if tag else "", 1300, True, TEAL), run(txt, 1300, False, NAVY)], spc_after=900))
    return out
CW = (10972800 - 304800) // 2
body += shape("References A", L, 1600000, CW, 4600000, ref_paras(refs_l), fill="FFFFFF", line="D0E0E2", inset=182880)
body += shape("References B", L + CW + 304800, 1600000, CW, 4600000, ref_paras(refs_r), fill="FFFFFF", line="D0E0E2", inset=182880)
wr("ppt/slides/slide6.xml", slide_xml(body))

# ---------------------------------------------------------------- package bookkeeping
layout_rel = re.search(r'Target="(/ppt/slideLayouts/slideLayout\d+\.xml)"', rd("ppt/slides/_rels/slide3.xml.rels")).group(1)
notes_tpl = rd("ppt/notesSlides/notesSlide3.xml")
notes_rel_tpl = rd("ppt/notesSlides/_rels/notesSlide3.xml.rels")
NOTES = {
    5: ["Notes",
        "0:35–1:05 (30 seconds). Say: Before discharge the clinician scores the Peninsula Health Falls Risk Assessment Tool. Four items give a score from 5 to 20: low 5 to 11, medium 12 to 15, high 16 to 20. A recent change in function or medication, or dizziness, makes the patient high risk automatically.",
        "In SafeStep 7 this fall-risk category sets the care-plan flag and orders patients within the same alert priority. If a patient reports dizziness at home, the nurse is asked to confirm the automatic-high criterion. The FRAT never replaces or downgrades an alert, and it is a screening tool, not an individual prediction."],
    6: ["Notes", "Final slide: leave on screen for questions. Point to [1] for the first-week evidence, [4] for the FRAT categorisation and [8–10] for why each signal needs its own validated device. Everything in the demo is fictional."],
}
def notes_xml(n):
    A = ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"'
    paras_x = "".join('<a:p%s><a:r><a:rPr lang="en-GB"%s/><a:t>%s</a:t></a:r></a:p>' % (A, ' b="1"' if k == 0 else "", escape(t)) for k, t in enumerate(NOTES[n]))
    x = notes_tpl
    i = x.index('type="body"')
    j = x.index("<a:lstStyle", i)
    j = x.index(">", j) + 1
    k = x.index("</p:txBody>", j)
    return x[:j] + paras_x + x[k:]

ct = rd("[Content_Types].xml")
pres_rels = rd("ppt/_rels/presentation.xml.rels")
for n in (5, 6):
    wr("ppt/slides/_rels/slide%d.xml.rels" % n,
       '<?xml version="1.0" encoding="utf-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
       '<Relationship Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="%s" Id="rIdLayout" />'
       '<Relationship Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide" Target="/ppt/notesSlides/notesSlide%d.xml" Id="rIdNotes" /></Relationships>' % (layout_rel, n))
    wr("ppt/notesSlides/notesSlide%d.xml" % n, notes_xml(n))
    wr("ppt/notesSlides/_rels/notesSlide%d.xml.rels" % n, notes_rel_tpl.replace("/ppt/slides/slide3.xml", "/ppt/slides/slide%d.xml" % n))
    ct = ct.replace("</Types>",
                    '<Override PartName="/ppt/slides/slide%d.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml" />'
                    '<Override PartName="/ppt/notesSlides/notesSlide%d.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml" /></Types>' % (n, n))
    pres_rels = pres_rels.replace("</Relationships>",
                                  '<Relationship Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="/ppt/slides/slide%d.xml" Id="rIdSlide%d" /></Relationships>' % (n, n))
wr("[Content_Types].xml", ct)
wr("ppt/_rels/presentation.xml.rels", pres_rels)

pres = rd("ppt/presentation.xml")
lst = re.search(r"<p:sldIdLst>(.*?)</p:sldIdLst>", pres, flags=re.S)
ids = re.findall(r"<p:sldId [^>]*/>", lst.group(1))
ns = ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
new5 = '<p:sldId id="260" r:id="rIdSlide5"%s />' % ns
new6 = '<p:sldId id="261" r:id="rIdSlide6"%s />' % ns
order = [ids[0], ids[1], new5, ids[2], ids[3], new6]
pres = pres[:lst.start(1)] + "".join(order) + pres[lst.end(1):]
wr("ppt/presentation.xml", pres)

# docProps title
app = rd("docProps/app.xml")
app = re.sub(r"<Slides>\d+</Slides>", "<Slides>6</Slides>", app)
wr("docProps/app.xml", app)
print("built", OUT)
