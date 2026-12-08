"""최종보고서 원고(reports/최종보고서_원고.md)를 KCC 학술대회 양식 Word · PDF로 만든다.

양식 (reports/양식/보고서양식(KCC학술대회).hwp의 유의사항):
  A4 세로, 여백 위 30mm · 아래 20mm · 왼쪽 10mm · 오른쪽 10mm
  제목(국문) · 제목(영문) · 요약은 1단, 본문 · 참고문헌 · 부록은 2단
  장 · 절 번호는 1., 1.1 / 그림 명칭은 아래, 표 명칭은 위 / 글자 9pt 이상
  글꼴: 국문 바탕체, 영문 Times New Roman

원고 문법 (간단한 마크다운):
  # 1. 서  론            장 제목          ## 1.1 배경        절 제목
  빈 줄로 나눈 문단      **굵게**         @fig:arch / @tbl:std  → "그림 1" / "표 1"
  ![설명](경로){#arch w=8.6}          그림 (w = 폭 cm, 설명은 그림 아래)
  표 {#std w=24,12,12,12,12,18}: 설명  표 설명 (바로 아래 | 로 시작하는 마크다운 표, w는 열 너비 mm, 생략 가능)
  첫 장 "# 요약"의 문단은 1단 요약으로, "# 참 고 문 헌" 아래 "[n] ..." 줄은 참고문헌으로 쓴다.
  <!-- ... --> 줄은 무시한다.

출력: reports/최종보고서.docx, reports/최종보고서.pdf (Word가 설치돼 있으면)
실행: .venv/Scripts/python scripts/build_final_report.py
"""
import re
import subprocess
import sys
from pathlib import Path

import docx
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Mm, Pt, RGBColor

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "reports" / "최종보고서_원고.md"
OUT = ROOT / "reports" / "최종보고서.docx"
FONT_KO = "바탕"             # 국문: 바탕체 (양식 권장: 바탕 · 신명조 · KoPub바탕)
FONT_EN = "Times New Roman"  # 영문 · 숫자
BODY, SMALL = 9.5, 9.0
BODY_ALIGN = WD_ALIGN_PARAGRAPH.LEFT   # 왼쪽 정렬: 양쪽 정렬은 좁은 단에서 단어 사이가 들쭉날쭉 벌어진다
# 간격 체계 (pt): 줄 간격은 고정, 문단 · 제목 · 그림 · 표 앞뒤 간격도 아래 값만 쓴다
LINE_REF = 12                           # 참고문헌 줄 간격
LINE_BODY, LINE_SMALL = 13.5, 12.5        # 본문 9.5pt / 캡션 · 표 · 참고문헌 9pt의 고정 줄 간격
PARA_AFTER = 3                          # 본문 문단 뒤
H1_SIZE, H1_BEFORE, H1_AFTER = 11.5, 14, 6   # 장 제목 (1. 서론)
H2_SIZE, H2_BEFORE, H2_AFTER = 10, 9, 4      # 절 제목 (1.1 ...)
FLOAT_BEFORE, FLOAT_AFTER = 8, 10       # 그림 · 표 덩어리 앞뒤
ABSTRACT_AFTER = 22                      # 1단 요약 끝과 2단 본문(서론) 사이

TITLE_KO = ["역할 분리형 멀티에이전트 기반 장애 근본 원인 분석:", "LLM 진단과 학습 기반 결함 유형 판별의 결합"]
AUTHORS_KO = "손수민ᴼ · 허의남"
AFFIL_KO = "경희대학교 컴퓨터공학과"
EMAILS = "sumin0218@khu.ac.kr · johnhuh@khu.ac.kr"
TITLE_EN = ["A Role-Separated Multi-Agent System for Microservice Root Cause Analysis:",
            "Combining LLM Diagnosis with Learned Fault-Type Classification"]
AUTHORS_EN = "Sumin Sohnᴼ · Eui-Nam Huh"
AFFIL_EN = "School of Computing, Kyung Hee University"


def set_font(run, size=BODY, bold=None, color=None):
    run.font.name = FONT_EN   # ascii · hAnsi (영문 · 숫자)
    run._element.get_or_add_rPr().get_or_add_rFonts().set(qn("w:eastAsia"), FONT_KO)
    run.font.size = Pt(size)
    if bold is not None:
        run.bold = bold
    if color:
        run.font.color.rgb = RGBColor.from_string(color)


def east_asian_spacing(p):
    """한글 · 영문 · 숫자 사이에 Word가 자동으로 넣는 공백을 끈다 (띄어쓰기 간격이 들쭉날쭉해지는 원인).
    w:wordWrap=0(단어 중간 줄바꿈)은 영문 단어까지 쪼개므로 쓰지 않는다."""
    pPr = p._p.get_or_add_pPr()
    for tag, val in (("w:autoSpaceDE", "0"), ("w:autoSpaceDN", "0")):
        el = OxmlElement(tag)
        el.set(qn("w:val"), val)
        pPr.append(el)


def para(doc, text="", size=BODY, bold=False, align=WD_ALIGN_PARAGRAPH.JUSTIFY, indent=None, before=0, after=2,
         hanging=None, left=None, right=None, exact=None):
    """exact: 줄 간격(pt)을 고정한다. 한글(바탕)과 영문(Times)이 섞인 줄도 높이가 같아진다."""
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.alignment = align
    if exact:
        pf.line_spacing_rule = WD_LINE_SPACING.EXACTLY
        pf.line_spacing = Pt(exact)
    else:
        pf.line_spacing = 1.0
    pf.space_before, pf.space_after = Pt(before), Pt(after)
    east_asian_spacing(p)
    if indent is not None:
        pf.first_line_indent = Pt(indent)
    if hanging is not None:
        pf.left_indent, pf.first_line_indent = Pt(hanging), Pt(-hanging)
    if left is not None:
        pf.left_indent = Mm(left)
    if right is not None:
        pf.right_indent = Mm(right)
    add_text(p, text, size, bold)
    return p


URL = re.compile(r"https?://[^\s)]+")


def add_hyperlink(p, url, size, bold):
    """클릭 가능한 외부 링크 (PDF에서도 링크로 남는다)."""
    r_id = p.part.relate_to(url, "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink",
                            is_external=True)
    link = OxmlElement("w:hyperlink")
    link.set(qn("r:id"), r_id)
    run = p.add_run(url)
    set_font(run, size, bold, color="1F4E9E")
    run.font.underline = True
    link.append(run._r)
    p._p.append(link)


def add_text(p, text, size, bold=False):
    """**굵게**와 URL(링크)을 처리해 문단에 글자를 붙인다."""
    for i, piece in enumerate(re.split(r"\*\*", text)):
        if not piece:
            continue
        strong = bold or (i % 2 == 1)
        pos = 0
        for m in URL.finditer(piece):
            if m.start() > pos:
                set_font(p.add_run(piece[pos:m.start()]), size, strong)
            add_hyperlink(p, m.group(0), size, strong)
            pos = m.end()
        if pos < len(piece):
            set_font(p.add_run(piece[pos:]), size, strong)


def set_columns(section, num, space_mm=6):
    cols = section._sectPr.find(qn("w:cols"))
    if cols is None:
        cols = OxmlElement("w:cols")
        section._sectPr.append(cols)
    cols.set(qn("w:num"), str(num))
    cols.set(qn("w:space"), str(int(space_mm / 25.4 * 1440)))


def page_setup(section):
    section.page_width, section.page_height = Mm(210), Mm(297)
    section.top_margin, section.bottom_margin = Mm(30), Mm(20)
    section.left_margin, section.right_margin = Mm(10), Mm(10)


def shade(cell, fill):
    tcPr = cell._element.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    tcPr.append(shd)


COLUMN_MM = 90   # 2단 한 단 폭 (190mm - 단 간격 6mm) / 2 에서 여유를 뺀 값


def cell_margins(table, mm=1.0):
    """셀 좌우 여백을 줄여 좁은 단에서도 숫자가 줄바꿈되지 않게 한다."""
    tblPr = table._tbl.tblPr
    mar = OxmlElement("w:tblCellMar")
    for side in ("left", "right"):
        el = OxmlElement(f"w:{side}")
        el.set(qn("w:w"), str(int(mm / 25.4 * 1440)))
        el.set(qn("w:type"), "dxa")
        mar.append(el)
    tblPr.append(mar)


def add_table(doc, rows, widths=None, note=None):
    """widths: 열 너비(mm) 목록. 없으면 첫 열을 넓게 하고 나머지를 같게 나눈다."""
    ncols = len(rows[0])
    table = doc.add_table(rows=len(rows), cols=ncols)
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    cell_margins(table)
    if not widths:
        first = COLUMN_MM * (0.27 if ncols >= 6 else 0.33 if ncols == 5 else 0.34 if ncols == 4 else 0.5)
        widths = [first] + [(COLUMN_MM - first) / (ncols - 1)] * (ncols - 1)
    assert len(widths) == ncols, f"table has {ncols} columns but {len(widths)} widths"
    for r, row in enumerate(rows):
        tr = table.rows[r]._tr
        trPr = tr.get_or_add_trPr()
        cant = OxmlElement("w:cantSplit")
        trPr.append(cant)
        for c, text in enumerate(row):
            cell = table.cell(r, c)
            cell.width = Mm(widths[c])
            cell.paragraphs[0].text = ""
            p = cell.paragraphs[0]
            p.paragraph_format.keep_with_next = r < len(rows) - 1 or note is not None
            p.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT if c == 0 else WD_ALIGN_PARAGRAPH.CENTER
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing_rule = WD_LINE_SPACING.EXACTLY
            p.paragraph_format.line_spacing = Pt(LINE_SMALL)
            east_asian_spacing(p)
            for i, piece in enumerate(re.split(r"\*\*", text)):
                if piece:
                    set_font(p.add_run(piece), SMALL, r == 0 or i % 2 == 1)
            if r == 0:
                shade(cell, "EEF1F5")
    if note:   # 표 주석은 표와 같은 단 · 쪽에 붙인다
        para(doc, note, SMALL, False, WD_ALIGN_PARAGRAPH.LEFT, before=2, after=FLOAT_AFTER,
             exact=LINE_SMALL).paragraph_format.keep_together = True
    else:
        para(doc, "", size=4, after=0, exact=FLOAT_AFTER)   # 표 뒤 간격 (그림 캡션 뒤와 같게)


def parse(text):
    """원고를 (종류, 내용) 블록 목록으로 바꾼다."""
    blocks, buf = [], []

    def flush():
        if buf:
            blocks.append(("p", " ".join(s.strip() for s in buf)))
            buf.clear()

    lines = [ln for ln in text.splitlines() if not ln.strip().startswith("<!--")]
    i = 0
    while i < len(lines):
        ln = lines[i].rstrip()
        if not ln.strip():
            flush()
        elif ln.startswith("## "):
            flush()
            blocks.append(("h2", ln[3:].strip()))
        elif ln.startswith("# "):
            flush()
            blocks.append(("h1", ln[2:].strip()))
        elif m := re.match(r"!\[(.*)\]\((.*)\)\{#(\w+)(?:\s+w=([\d.]+))?\}", ln.strip()):
            flush()
            blocks.append(("fig", (m.group(1), m.group(2), m.group(3), float(m.group(4) or 8.6))))
        elif m := re.match(r"표 \{#(\w+)(?:\s+w=([\d.,]+))?\}:\s*(.*)", ln.strip()):
            flush()
            rows = []
            i += 1
            while i < len(lines) and lines[i].strip().startswith("|"):
                cells = [c.strip() for c in lines[i].strip().strip("|").split("|")]
                if not all(re.fullmatch(r":?-+:?", c) for c in cells):
                    rows.append(cells)
                i += 1
            widths = [float(x) for x in m.group(2).split(",")] if m.group(2) else None
            note = None
            if i < len(lines) and lines[i].strip().startswith("주:"):
                note = lines[i].strip()
                i += 1
            blocks.append(("tbl", (m.group(3), m.group(1), rows, widths, note)))
            continue
        elif re.match(r"\[\d+\]", ln.strip()):
            flush()
            blocks.append(("ref", ln.strip()))
        else:
            buf.append(ln)
        i += 1
    flush()
    return blocks


def number_labels(blocks):
    labels, fig, tbl = {}, 0, 0
    for kind, content in blocks:
        if kind == "fig":
            fig += 1
            labels["fig:" + content[2]] = f"그림 {fig}"
        elif kind == "tbl":
            tbl += 1
            labels["tbl:" + content[1]] = f"표 {tbl}"
    return labels


JOSA = {"은": ("은", "는"), "는": ("은", "는"), "이": ("이", "가"), "가": ("이", "가"), "을": ("을", "를"),
        "를": ("을", "를"), "과": ("과", "와"), "와": ("과", "와")}


def josa(number, particle):
    """숫자를 읽었을 때 받침에 맞는 조사. 받침 있음: 0 1 3 6 7 8 (영 일 삼 육 칠 팔), ㄹ 받침: 1 7 8."""
    last = number[-1]
    has_final = last in "013678"
    if particle in ("으로", "로"):
        return "으로" if has_final and last not in "178" else "로"
    with_final, without_final = JOSA[particle]
    return with_final if has_final else without_final


def resolve(text, labels):
    """@fig:id · @tbl:id를 "그림 n" · "표 n"으로 바꾸고, 바로 뒤 조사를 번호에 맞게 고친다."""
    def sub(m):
        key, particle = m.group(1), m.group(2)
        if key not in labels:
            raise KeyError(f"unknown label @{key}")
        name = labels[key]
        return name + (josa(name, particle) if particle else "")
    # 라벨은 영문 · 숫자만. 조사는 뒤에 한글이 더 붙지 않을 때만 (예: "이다"의 "이"는 건드리지 않음)
    return re.sub(r"@((?:fig|tbl):[A-Za-z0-9_]+)(?:(으로|은|는|이|가|을|를|과|와|로)(?![가-힣]))?", sub, text)


def build():
    blocks = parse(SRC.read_text(encoding="utf-8"))
    labels = number_labels(blocks)
    doc = docx.Document()
    normal = doc.styles["Normal"]
    normal.font.name = FONT_EN
    normal.element.get_or_add_rPr().get_or_add_rFonts().set(qn("w:eastAsia"), FONT_KO)
    normal.font.size = Pt(BODY)
    page_setup(doc.sections[0])
    set_columns(doc.sections[0], 1)

    # 1단: 제목 · 저자 · 영문 제목 · 요약
    for line in TITLE_KO:
        para(doc, line, 16, True, WD_ALIGN_PARAGRAPH.CENTER, after=0)
    para(doc, AUTHORS_KO, 10.5, True, WD_ALIGN_PARAGRAPH.CENTER, before=8, after=0)
    para(doc, AFFIL_KO, 10, False, WD_ALIGN_PARAGRAPH.CENTER, after=0)
    para(doc, EMAILS, 9.5, False, WD_ALIGN_PARAGRAPH.CENTER, after=8)
    for line in TITLE_EN:
        para(doc, line, 12, True, WD_ALIGN_PARAGRAPH.CENTER, after=0)
    para(doc, AUTHORS_EN, 10, False, WD_ALIGN_PARAGRAPH.CENTER, before=6, after=0)
    para(doc, AFFIL_EN, 9.5, False, WD_ALIGN_PARAGRAPH.CENTER, after=10)

    body = iter(blocks)
    kind, content = next(body)
    assert kind == "h1" and content.replace(" ", "") == "요약", "원고 첫 장은 '# 요약'이어야 한다"
    para(doc, "요   약", 10.5, True, WD_ALIGN_PARAGRAPH.CENTER, after=4)
    rest, last_abstract = [], None
    for kind, content in body:
        if kind == "p" and not rest:
            last_abstract = para(doc, resolve(content, labels), BODY, align=BODY_ALIGN, indent=10, after=PARA_AFTER,
                                 left=8, right=8, exact=LINE_BODY)
        else:
            rest.append((kind, content))
    # 요약과 서론 사이를 넓힌다: 연속 구역 경계에서는 다음 장 제목의 앞 간격이 무시되므로 요약 쪽 뒤 간격으로 띄운다
    if last_abstract is not None:
        last_abstract.paragraph_format.space_after = Pt(ABSTRACT_AFTER)

    # 2단: 본문 · 참고문헌 · 부록
    sec = doc.add_section(WD_SECTION.CONTINUOUS)
    page_setup(sec)
    set_columns(sec, 2, space_mm=6)
    for kind, content in rest:
        if kind == "h1":
            para(doc, content, H1_SIZE, True, WD_ALIGN_PARAGRAPH.LEFT, before=H1_BEFORE,
                 after=H1_AFTER).paragraph_format.keep_with_next = True
        elif kind == "h2":
            para(doc, content, H2_SIZE, True, WD_ALIGN_PARAGRAPH.LEFT, before=H2_BEFORE,
                 after=H2_AFTER).paragraph_format.keep_with_next = True
        elif kind == "p":
            para(doc, resolve(content, labels), BODY, align=BODY_ALIGN, indent=10, after=PARA_AFTER, exact=LINE_BODY)
        elif kind == "fig":
            caption, path, label, width = content
            p = para(doc, "", align=WD_ALIGN_PARAGRAPH.CENTER, before=FLOAT_BEFORE, after=3)
            p.paragraph_format.keep_with_next = True
            p.add_run().add_picture(str(ROOT / path), width=Cm(width))
            para(doc, f"{labels['fig:' + label]}. {resolve(caption, labels)}", SMALL, False,
                 WD_ALIGN_PARAGRAPH.CENTER, after=FLOAT_AFTER, exact=LINE_SMALL)
        elif kind == "tbl":
            caption, label, rows, widths, note = content
            cap = para(doc, f"{labels['tbl:' + label]}. {resolve(caption, labels)}", SMALL, False,
                       WD_ALIGN_PARAGRAPH.CENTER, before=FLOAT_BEFORE, after=3, exact=LINE_SMALL)
            cap.paragraph_format.keep_with_next = True
            add_table(doc, [[resolve(c, labels) for c in row] for row in rows], widths,
                      resolve(note, labels) if note else None)
        elif kind == "ref":
            para(doc, content, SMALL, False, WD_ALIGN_PARAGRAPH.LEFT, after=1.5, hanging=14, exact=LINE_REF)
    doc.save(OUT)
    print(f"wrote {OUT} ({sum(k == 'fig' for k, _ in blocks)} figures, {sum(k == 'tbl' for k, _ in blocks)} tables)")


def to_pdf():
    """Word로 PDF를 만들고 쪽수를 알려 준다. Word가 없으면 건너뛴다."""
    pdf = OUT.with_suffix(".pdf")
    script = (f"$w = New-Object -ComObject Word.Application; $w.Visible = $false; "
              f"$d = $w.Documents.Open('{OUT}'); $n = $d.ComputeStatistics(2); "
              f"$d.ExportAsFixedFormat('{pdf}', 17); $d.Close(0); $w.Quit(); Write-Output \"pages $n\"")
    try:
        result = subprocess.run(["powershell", "-NoProfile", "-Command", script], capture_output=True, text=True,
                                timeout=180)
    except (FileNotFoundError, subprocess.TimeoutExpired) as e:
        print(f"PDF skipped: {e}")
        return
    print(result.stdout.strip() or result.stderr.strip()[:500])
    if pdf.exists():
        print(f"wrote {pdf}")


if __name__ == "__main__":
    build()
    if "--no-pdf" not in sys.argv:
        to_pdf()
