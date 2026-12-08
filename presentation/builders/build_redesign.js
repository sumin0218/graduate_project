// 최종 발표 리디자인 (16:9, 16장): 파란 선과 프레임으로 정보 구조를 보여 주는 기술 발표.
// 내용 · 수치 · 앱 캡처 · 출처는 최종발표.pptx(build_final.js)와 같고, 발표자 노트는 build_final.js에서 그대로 읽어 온다.
// 실행: node presentation/builders/build_redesign.js → presentation/final/build/redesign_raw.pptx
//       이어서 presentation/builders/finish_redesign.ps1 (글꼴 포함 저장 + PDF)
const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");

const ROOT = path.resolve(__dirname, "..", "..");
const ASSETS = path.join(ROOT, "presentation", "final", "assets");
const OUT = path.join(ROOT, "presentation", "final", "build", "redesign_raw.pptx");
const { applyTheme } = require("./apply_theme.js");

// 기존 발표자 노트 (build_final.js의 addNotes 순서 그대로: 표지, 본문 13장, 감사)
const NOTES = [...fs.readFileSync(path.join(__dirname, "build_final.js"), "utf8").matchAll(/addNotes\("((?:[^"\\]|\\.)*)"\)/g)]
  .map((m) => JSON.parse(`"${m[1]}"`));
if (NOTES.length !== 15) throw new Error(`expected 15 notes, got ${NOTES.length}`);

const F = { regular: "Pretendard", medium: "Pretendard Medium", semibold: "Pretendard SemiBold" };
const C = {
  blue: "2459DF", navy: "10213D", light: "EEF4FF", border: "C9D5E8", bg: "FFFFFF", canvas: "F6F8FC",
  muted: "5B6B85",      // 보조 글자 (본문 배경에서 읽히는 청회색)
  inactive: "8696B0",   // 진행 표시의 다른 파트
  base: "9AA9C2",       // 그래프의 기준 구성
};
const THEME = {
  name: "RCA Line Frame", headFontFace: F.semibold, bodyFontFace: F.regular,
  colors: { dk1: C.navy, lt1: C.bg, dk2: "1B2F55", lt2: C.canvas, accent1: C.blue, accent2: C.base, accent3: "5C84E8",
            accent4: C.muted, accent5: C.border, accent6: "1B3F9E", hlink: C.blue, folHlink: "5B4BA8" },
};
const W = 13.333, H = 7.5, X0 = 0.6, CW = W - 2 * X0;
const PARTS = ["연구 배경", "시스템 설계", "실험 결과", "사례 및 구현", "논의 및 결론"];

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";
pres.title = "역할 분리형 멀티에이전트 기반 장애 근본 원인 분석";
pres.author = "손수민";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.defineSlideMaster({ title: "PLAIN", background: { color: C.bg }, objects: [] });
pres.defineSlideMaster({
  title: "CONTENT", background: { color: C.bg },
  objects: [{ placeholder: { options: { name: "title", type: "title", x: X0, y: 0.66, w: CW, h: 0.66, fontFace: F.semibold,
                                        fontSize: 30, color: C.navy, align: "left", valign: "middle", margin: 0 }, text: "" } }],
});

// ---------- 공통 요소 ----------
function text(slide, str, o) {
  slide.addText(str, Object.assign({ isTextBox: true, margin: 0, fontFace: F.regular, color: C.navy, valign: "top" }, o));
}
function line(slide, x, y, w, h, color = C.border, width = 1, o = {}) {
  slide.addShape(pres.shapes.LINE, Object.assign({ x, y, w, h, line: { color, width } }, o));
}
function arrow(slide, x, y, w, h, color = C.blue, width = 1.75, o = {}) {
  const { line: lineOpt, ...rest } = o;
  slide.addShape(pres.shapes.LINE, Object.assign({ x, y, w, h }, rest,
    { line: Object.assign({ color, width, endArrowType: "triangle" }, lineOpt || {}) }));
}
function rect(slide, x, y, w, h, o = {}) {
  slide.addShape(pres.shapes.RECTANGLE, Object.assign({ x, y, w, h, fill: { color: C.bg }, line: { color: C.border, width: 1 } }, o));
}
// 카드: 기본 테두리 1pt, accent면 상단 파란 포인트 선, strong이면 파란 2pt 외곽선 + 옅은 파랑
function card(slide, x, y, w, h, { accent = false, strong = false, fill } = {}) {
  rect(slide, x, y, w, h, { fill: { color: fill || (strong ? C.light : C.bg) },
                            line: { color: strong ? C.blue : C.border, width: strong ? 2 : 1 } });
  if (accent && !strong) line(slide, x, y, w, 0, C.blue, 2.5);
}
// 상단 진행 표시: 현재 파트는 파란 글자 + 파란 밑줄, 나머지는 청회색
function progress(slide, current) {
  const labels = typeof current === "number" ? PARTS : [current];
  const cw = 1.72;
  labels.forEach((name, i) => {
    const on = typeof current === "number" ? i === current : true;
    const x = X0 + i * cw;
    text(slide, name, { x, y: 0.22, w: cw - 0.1, h: 0.3, fontFace: on ? F.semibold : F.medium, fontSize: 13,
                        color: on ? C.blue : C.inactive, objectName: `진행 ${name}` });
    if (on) line(slide, x, 0.55, Math.min(cw - 0.25, 0.16 * name.length + 0.2), 0, C.blue, 2);
  });
}
let TOTAL = 0;
function footer(slide, page, src, dark = false) {
  text(slide, `${page} / ${TOTAL}`, { x: W - X0 - 1.2, y: 6.98, w: 1.2, h: 0.3, fontFace: F.medium, fontSize: 12,
                                      color: dark ? C.bg : C.navy, align: "right", objectName: "페이지" });
  if (src) text(slide, src, { x: X0, y: 6.98, w: CW - 1.4, h: 0.3, fontSize: 12, color: C.muted, objectName: "출처" });
}
const SECTIONS = new Set();
function contentSlide(part, title, page, src) {
  if (!SECTIONS.has(PARTS[part])) { pres.addSection({ title: PARTS[part] }); SECTIONS.add(PARTS[part]); }
  const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: PARTS[part] });
  progress(s, part);
  s.addText(title, { placeholder: "title" });
  line(s, X0, 1.45, CW, 0, C.blue, 1.5);           // 헤더 아래 파란 가로선
  footer(s, page, src);
  return s;
}
function panelTitle(slide, str, x, y, w) {
  text(slide, str, { x, y, w, h: 0.4, fontFace: F.semibold, fontSize: 19, color: C.navy });
}
function chip(slide, str, x, y, w, { strong = false, size = 16 } = {}) {
  rect(slide, x, y, w, 0.42, { fill: { color: strong ? C.light : C.bg }, line: { color: strong ? C.blue : C.border, width: strong ? 1.5 : 1 } });
  text(slide, str, { x, y, w, h: 0.42, fontFace: F.medium, fontSize: size, color: strong ? C.blue : C.navy, align: "center", valign: "middle" });
}
function bars(extra) {
  return Object.assign({
    barDir: "bar", barGrouping: "clustered", catAxisOrientation: "maxMin",
    catAxisLabelFontFace: "+mn-lt", catAxisLabelFontSize: 18, catAxisLabelColor: C.navy, catAxisLineShow: false,
    valAxisHidden: true, valGridLine: { style: "none" }, catGridLine: { style: "none" },
    showValue: true, dataLabelPosition: "outEnd", dataLabelFontFace: "+mn-lt", dataLabelFontSize: 18, dataLabelColor: C.navy,
    showLegend: false, barGapWidthPct: 45,
  }, extra);
}
// 흐름도 노드: 상단 포인트 선 + 제목 + 설명
function node(slide, x, y, w, h, title, sub, { strong = false, accent = true } = {}) {
  card(slide, x, y, w, h, { accent, strong });
  slide.addText([
    { text: title, options: { fontFace: F.semibold, fontSize: 18, color: strong ? C.blue : C.navy, breakLine: true } },
    { text: sub, options: { fontFace: F.regular, fontSize: 14, color: C.muted } },
  ], { x, y: y + 0.04, w, h: h - 0.04, isTextBox: true, margin: [0, 4, 0, 4], align: "center", valign: "middle", paraSpaceAfter: 2,
       objectName: title });
}

const SLIDES = [];   // 각 장을 함수로 모아 전체 장 수를 먼저 센다
const pageOf = (name) => SLIDES.findIndex((f) => f.key === name) + 1;
function def(key, part, fn) { const f = (page) => fn(page); f.key = key; f.part = part; SLIDES.push(f); }

// ---------- 1. 표지 ----------
def("cover", null, (page) => {
  pres.addSection({ title: "표지" });
  const s = pres.addSlide({ masterName: "PLAIN", sectionTitle: "표지" });
  const pw = 4.5;
  rect(s, 0, 0, pw, H, { fill: { color: C.blue }, line: { type: "none" }, objectName: "표지 파란 면" });
  for (let i = 0; i < 10; i++) line(s, 0.6, 3.9 + i * 0.27, pw - 1.2, 0, C.bg, 0.75, { line: { color: C.bg, width: 0.75, transparency: 45 } });
  text(s, "표지", { x: X0, y: 0.22, w: 1.5, h: 0.3, fontFace: F.semibold, fontSize: 13, color: C.bg });
  line(s, X0, 0.55, 0.52, 0, C.bg, 2);
  text(s, "졸업 프로젝트\n최종 평가", { x: X0, y: 1.25, w: pw - 1.2, h: 1.0, fontFace: F.semibold, fontSize: 24, color: C.bg, lineSpacingMultiple: 1.15 });
  text(s, "경희대학교 컴퓨터공학과", { x: X0, y: 6.55, w: pw - 1.0, h: 0.35, fontFace: F.medium, fontSize: 15, color: C.bg });
  const x = 5.3, w = W - x - X0;
  rect(s, x - 0.3, 0.75, w + 0.3, 5.95, { fill: { type: "none" }, line: { color: C.border, width: 1 }, objectName: "표지 프레임" });
  text(s, "역할 분리형 멀티에이전트 기반\n장애 근본 원인 분석", { x, y: 1.35, w: w - 0.3, h: 1.45, fontFace: F.regular, bold: true,
                                                    fontSize: 36, lineSpacingMultiple: 1.12, objectName: "제목" });
  text(s, "장애 감지부터 결함 유형 판별, 사람 승인까지", { x, y: 2.95, w: w - 0.3, h: 0.5, fontFace: F.medium, fontSize: 22, color: C.blue });
  text(s, "A Role-Separated Multi-Agent System for Microservice Root Cause Analysis:\nFrom Failure Detection to Fault-Type Classification and Human Approval",
    { x, y: 3.6, w: w - 0.3, h: 0.7, fontSize: 14, color: C.muted, lineSpacingMultiple: 1.1 });
  line(s, x, 4.65, 1.2, 0, C.blue, 2);
  text(s, [{ text: "손수민" }, { text: "O", options: { superscript: true } }, { text: " · 허의남" }],
    { x, y: 4.9, w: w - 0.3, h: 0.45, fontFace: F.medium, fontSize: 22 });
  text(s, "경희대학교 컴퓨터공학과", { x, y: 5.4, w: w - 0.3, h: 0.4, fontSize: 18 });
  text(s, "sumin0218@khu.ac.kr · johnhuh@khu.ac.kr", { x, y: 5.85, w: w - 0.3, h: 0.35, fontSize: 15, color: C.muted });
  footer(s, page);
  s.addNotes(NOTES[0]);
});

// ---------- 2. 목차 ----------
def("toc", null, (page) => {
  pres.addSection({ title: "목차" });
  const s = pres.addSlide({ masterName: "PLAIN", sectionTitle: "목차" });
  progress(s, "목차");
  text(s, "목차", { x: X0, y: 0.66, w: CW, h: 0.66, fontFace: F.semibold, fontSize: 30, valign: "middle" });
  line(s, X0, 1.45, CW, 0, C.blue, 1.5);
  const starts = ["background", "design", "results", "case", "discussion"].map(pageOf);
  const y0 = 1.95, rh = 0.88;
  PARTS.forEach((name, i) => {
    const y = y0 + i * rh;
    text(s, String(i + 1).padStart(2, "0"), { x: X0 + 0.1, y, w: 1.0, h: rh, fontFace: F.semibold, fontSize: 24, color: C.blue, valign: "middle" });
    text(s, name, { x: X0 + 1.3, y, w: 7.0, h: rh, fontFace: F.medium, fontSize: 26, valign: "middle" });
    text(s, String(starts[i]).padStart(2, "0"), { x: W - X0 - 1.6, y, w: 1.5, h: rh, fontFace: F.medium, fontSize: 22, color: C.muted,
                                                  align: "right", valign: "middle" });
    line(s, X0, y + rh, CW, 0, C.blue, 0.75);
  });
  line(s, X0, y0, CW, 0, C.blue, 0.75);
  footer(s, page);
  s.addNotes("발표는 연구 배경, 시스템 설계, 실험 결과, 사례 및 구현, 논의 및 결론 순서로 진행합니다. 핵심 결과는 7쪽의 단계별 진단 성능입니다.");
});

// ---------- 3. 장애 대응의 두 질문 ----------
def("background", 0, (page) => {
  const s = contentSlide(0, "장애 대응의 두 질문", page, "출처: 최종보고서 1장 · 그림 3 (데스크톱 앱 장애 분석 화면)");
  const iw = 6.2, ih = iw * 520 / 888, ix = X0, iy = 1.85;
  rect(s, ix - 0.06, iy - 0.06, iw + 0.12, ih + 0.12, { fill: { type: "none" }, line: { color: C.blue, width: 1 } });
  s.addImage({ path: path.join(ASSETS, "anomaly_order.png"), x: ix, y: iy, w: iw, h: ih, objectName: "이상 발생 순서 화면" });
  text(s, "관측: 여러 서비스 지표가 차례로 변함", { x: ix, y: iy + ih + 0.2, w: iw, h: 0.4, fontFace: F.medium, fontSize: 18 });
  text(s, "Sock Shop 장애 re1-ss-0030 · 앱의 '서비스별 이상 발생 순서'", { x: ix, y: iy + ih + 0.6, w: iw, h: 0.35, fontSize: 15, color: C.muted });
  const cx = 7.35, cw = W - X0 - cx, ch = 1.95;
  [["어느 서비스에서", "user 서비스", C.navy], ["어떤 결함이", "디스크 과부하", C.blue]].forEach(([q, a, col], i) => {
    const y = 1.85 + i * (ch + 0.3);
    card(s, cx, y, cw, ch, { accent: true });
    text(s, q, { x: cx + 0.35, y: y + 0.3, w: cw - 0.7, h: 0.4, fontFace: F.medium, fontSize: 20, color: C.muted });
    text(s, a, { x: cx + 0.35, y: y + 0.85, w: cw - 0.7, h: 0.8, fontFace: F.semibold, fontSize: 40, color: col });
  });
  line(s, cx, 6.2, cw, 0, C.border, 1);
  text(s, "조치를 정하려면 두 질문 모두 필요\n(예: CPU 과부하인지, 네트워크 지연인지)", { x: cx, y: 6.27, w: cw, h: 0.62, fontSize: 16, color: C.muted, lineSpacingMultiple: 1.05 });
  s.addNotes(NOTES[1]);
});

// ---------- 4. 단일 LLM의 한계 ----------
def("llm", 0, (page) => {
  const s = contentSlide(0, "단일 LLM의 한계", page, "출처: 최종보고서 표 4 · 그림 5 | RE1 373건, 주입 시각 비공개 조건, 1회 실행 (괄호는 유형별 사례 수)");
  const cw = 3.75;
  [["85.5%", "원인 서비스 정확도", C.navy], ["51.7%", "결함 유형 정확도", C.muted]].forEach(([v, l, col], i) => {
    const y = 1.85 + i * 2.15;
    card(s, X0, y, cw, 1.9, { accent: true });
    text(s, v, { x: X0 + 0.3, y: y + 0.3, w: cw - 0.6, h: 0.95, fontFace: F.semibold, fontSize: 54, color: col });
    text(s, l, { x: X0 + 0.3, y: y + 1.3, w: cw - 0.6, h: 0.4, fontSize: 19, color: C.muted });
  });
  text(s, "Haiku 단독 (첫 진단이 직접 말한 결함 유형)", { x: X0, y: 6.15, w: cw, h: 0.6, fontSize: 15, color: C.muted, lineSpacingMultiple: 1.1 });
  const px = 4.75, pw = W - X0 - px;
  rect(s, px, 1.85, pw, 4.9, { line: { color: C.border, width: 1 } });
  panelTitle(s, "결함 유형별 정확도 · Haiku 단독", px + 0.3, 2.05, pw - 3.2);
  chip(s, "디스크 과부하 · 패킷 손실 0건", px + pw - 3.6, 2.02, 3.3, { strong: true });
  s.addChart(pres.charts.BAR, [{
    name: "Haiku 단독", labels: ["CPU 과부하 (74)", "메모리 과다 (75)", "디스크 과부하 (75)", "네트워크 지연 (75)", "패킷 손실 (74)"],
    values: [96, 97, 0, 65, 0] }],
    bars({ x: px + 0.15, y: 2.6, w: pw - 0.3, h: 4.0, chartColors: [C.base], valAxisMinVal: 0, valAxisMaxVal: 110,
           dataLabelFormatCode: '0"%"', objectName: "유형별 정확도 차트" }));
  s.addNotes(NOTES[2]);
});

// ---------- 5. 역할 분리형 RCA 구조 ----------
def("design", 1, (page) => {
  const s = contentSlide(1, "역할 분리형 RCA 구조", page, "출처: 최종보고서 그림 1 · 표 2 · 5장");
  const y1 = 1.95, h = 1.1, my = y1 + h / 2;
  node(s, 0.6, y1, 1.75, h, "장애 감지", "선별 모델");
  arrow(s, 2.35, my, 1.65, 0);
  text(s, "경보", { x: 2.35, y: my - 0.42, w: 1.65, h: 0.32, fontSize: 15, color: C.blue, align: "center", fontFace: F.medium });
  text(s, "운영자가 분석 시작", { x: 2.3, y: my + 0.1, w: 1.75, h: 0.32, fontSize: 14, color: C.muted, align: "center" });
  node(s, 4.0, y1, 1.85, h, "진단", "Haiku\n(필요 시 Opus)");
  arrow(s, 5.85, my, 0.35, 0);
  node(s, 6.2, y1, 2.05, h, "결함 유형 분류", "학습 분류기", { strong: true });
  arrow(s, 8.25, my, 0.35, 0);
  node(s, 8.6, y1, 1.75, h, "규칙 관문", "확률 ≥ 0.9\n의문 없음");
  arrow(s, 10.35, my, 0.6, 0);
  text(s, "확실한 사례", { x: 9.95, y: 1.55, w: 1.4, h: 0.32, fontSize: 14, color: C.blue, align: "center", fontFace: F.medium });
  node(s, 10.95, y1, 1.78, h, "운영자", "승인 · 반려", { strong: false });
  // 추가 검증 영역
  const ry = 3.75, rh = 2.55, rx = 4.0, rw = 8.73;
  rect(s, rx, ry, rw, rh, { fill: { color: C.light }, line: { color: C.border, width: 1, dashType: "dash" }, objectName: "추가 검증 영역" });
  text(s, "추가 검증 · 판별이 불확실한 사례", { x: 5.15, y: ry + 0.15, w: 5.0, h: 0.35, fontFace: F.semibold, fontSize: 16, color: C.blue });
  const ny = ry + 0.65, nh = 1.0;
  node(s, 6.2, ny, 2.05, nh, "독립 검증", "다른 회사 LLM (GPT)", { accent: false });
  node(s, 8.6, ny, 1.75, nh, "Supervisor", "검증 · 재진단 · 승급", { accent: false });
  s.addShape(pres.shapes.LINE, { x: 8.25, y: ny + nh / 2, w: 0.35, h: 0, line: { color: C.navy, width: 1.25, beginArrowType: "triangle", endArrowType: "triangle" } });
  // 관문 → Supervisor (분기)
  arrow(s, 9.475, y1 + h, 0, ny - y1 - h, C.navy, 1.25);
  text(s, "그 외 사례", { x: 9.6, y: 3.2, w: 1.2, h: 0.32, fontSize: 14, color: C.navy, fontFace: F.medium });
  // Supervisor → 진단 (재진단 · 승급)
  const by = ry + rh - 0.35;
  line(s, 9.475, ny + nh, 0, by - ny - nh, C.navy, 1.25);
  line(s, 4.925, by, 9.475 - 4.925, 0, C.navy, 1.25);
  arrow(s, 4.925, y1 + h, 0, by - (y1 + h), C.navy, 1.25, { flipV: true });
  text(s, "재진단 · Opus 승급", { x: 5.05, y: by - 0.38, w: 2.2, h: 0.32, fontSize: 14, color: C.navy });
  // Supervisor → 운영자
  line(s, 10.35, ny + nh / 2, 1.49, 0, C.navy, 1.25);
  arrow(s, 11.84, y1 + h, 0, ny + nh / 2 - (y1 + h), C.navy, 1.25, { flipV: true });
  // 범례
  line(s, X0, 6.62, 0.5, 0, C.blue, 1.75);
  text(s, "기본 경로", { x: X0 + 0.6, y: 6.5, w: 1.3, h: 0.3, fontSize: 14, color: C.muted });
  line(s, X0 + 1.95, 6.62, 0.5, 0, C.navy, 1.25);
  text(s, "추가 검증 경로 · 재진단 최대 2회와 사례당 비용 상한은 코드로 강제", { x: X0 + 2.55, y: 6.5, w: 8.0, h: 0.3, fontSize: 14, color: C.muted });
  s.addNotes(NOTES[3]);
});

// ---------- 6. 평가 설계 ----------
def("eval", 1, (page) => {
  const s = contentSlide(1, "평가 설계", page, "출처: 최종보고서 3장 (데이터셋 · 평가 조건 · 평가 데이터의 역할)");
  const lx = X0, lw = 6.0, ly = 1.8, lh = 3.95;
  rect(s, lx, ly, lw, lh);
  panelTitle(s, "평가 조건", lx + 0.3, ly + 0.2, lw - 0.6);
  const bx = lx + 0.3, bw = lw - 0.6;
  text(s, "주입 시각 공개 (표준 조건)", { x: bx, y: ly + 0.75, w: bw, h: 0.35, fontFace: F.medium, fontSize: 17 });
  rect(s, bx, ly + 1.15, bw, 0.32, { fill: { color: C.canvas } });
  line(s, bx + bw * 0.5, ly + 1.07, 0, 0.48, C.navy, 2.5);
  text(s, "제출: 원인 서비스 순위", { x: bx, y: ly + 1.6, w: bw, h: 0.35, fontSize: 16, color: C.muted });
  line(s, bx, ly + 2.1, bw, 0, C.border, 0.75);
  text(s, "주입 시각 비공개 (주 평가)", { x: bx, y: ly + 2.3, w: bw, h: 0.35, fontFace: F.medium, fontSize: 17, color: C.blue });
  rect(s, bx, ly + 2.7, bw, 0.32, { fill: { color: C.canvas } });
  rect(s, bx + bw * 0.2, ly + 2.7, bw * 0.6, 0.32, { fill: { color: C.light }, line: { color: C.blue, width: 1, dashType: "dash" } });
  text(s, "주입 시점: 구간의 20~80% 어딘가 (숨김)", { x: bx, y: ly + 3.1, w: bw, h: 0.3, fontSize: 15, color: C.muted, align: "center" });
  text(s, "제출: 원인 서비스 · 결함 유형 · 장애 시각", { x: bx, y: ly + 3.45, w: bw, h: 0.35, fontSize: 16, color: C.muted });
  const rx = 6.95, rw = W - X0 - rx;
  card(s, rx, ly, rw, lh, { accent: true });
  text(s, "RE1 373건", { x: rx + 0.3, y: ly + 0.25, w: rw - 0.6, h: 0.5, fontFace: F.semibold, fontSize: 24 });
  text(s, "3개 시스템 × 서비스 5개 × 결함 유형 5종\n데이터 결함 2건 제외 · 실험 1 · 2 · 3\n학습하는 모델은 5겹 분할로 시험 사례 제외",
    { x: rx + 0.3, y: ly + 0.85, w: rw - 0.6, h: 1.2, fontSize: 16, lineSpacingMultiple: 1.2 });
  card(s, rx + 0.3, ly + 2.25, rw - 0.6, 1.4, { strong: true });
  text(s, "eval90 90건", { x: rx + 0.55, y: ly + 2.4, w: rw - 1.1, h: 0.45, fontFace: F.semibold, fontSize: 20, color: C.blue });
  text(s, "구성 비교 · 3회 반복 · Opus 단독 비교", { x: rx + 0.55, y: ly + 2.9, w: rw - 1.1, h: 0.6, fontSize: 16 });
  rect(s, X0, 6.0, CW, 0.62, { fill: { color: C.light }, line: { color: C.blue, width: 1.5 } });
  text(s, [{ text: "동시 정답률", options: { fontFace: F.semibold, color: C.blue } }, { text: "  원인 서비스와 결함 유형을 모두 맞힌 비율" }],
    { x: X0 + 0.3, y: 6.0, w: CW - 0.6, h: 0.62, fontSize: 20, valign: "middle" });
  s.addNotes(NOTES[4]);
});

// ---------- 7. 단계별 진단 성능 (핵심) ----------
def("results", 2, (page) => {
  const s = contentSlide(2, "단계별 진단 성능", page, "출처: 최종보고서 표 4 · 그림 4 · 6.2절 | RE1 373건, 주입 시각 비공개 조건, 1회 실행");
  text(s, [{ text: "원인 서비스와 결함 유형을 모두 맞힌 비율", options: { fontFace: F.semibold } },
           { text: "  ·  주입 시각 비공개 373건", options: { color: C.muted } }],
    { x: X0, y: 1.72, w: CW, h: 0.5, fontSize: 22 });
  const cw = 3.2, ch = 2.95, cy = 2.65, xs = [X0, 5.0, 9.53];
  const items = [
    { v: 49.1, label: "Haiku 단독", col: C.muted, bar: C.base, opt: { accent: true } },
    { v: 82.3, label: "첫 진단 + 분류기", col: C.blue, bar: C.blue, opt: { strong: true } },
    { v: 84.7, label: "최종 구성", col: C.blue, bar: C.blue, opt: { accent: true } },
  ];
  items.forEach((it, i) => {
    const x = xs[i];
    card(s, x, cy, cw, ch, it.opt);
    text(s, it.label, { x: x + 0.3, y: cy + 0.3, w: cw - 0.6, h: 0.4, fontFace: F.medium, fontSize: 20 });
    text(s, `${it.v.toFixed(1)}%`, { x: x + 0.3, y: cy + 0.85, w: cw - 0.6, h: 1.1, fontFace: F.semibold, fontSize: 60, color: it.col, objectName: it.label });
    rect(s, x + 0.3, cy + 2.25, cw - 0.6, 0.16, { fill: { color: "E3E9F3" }, line: { type: "none" } });
    rect(s, x + 0.3, cy + 2.25, (cw - 0.6) * it.v / 100, 0.16, { fill: { color: it.bar }, line: { type: "none" } });
  });
  // 연결선과 향상 폭: 첫 번째 향상(분류기)을 크게
  const my = cy + ch / 2;
  arrow(s, xs[0] + cw, my, xs[1] - xs[0] - cw, 0, C.blue, 2.25);
  rect(s, xs[0] + cw + 0.03, my - 0.95, 1.14, 0.6, { fill: { color: C.blue }, line: { type: "none" } });
  text(s, "+33.2%p", { x: xs[0] + cw + 0.03, y: my - 0.95, w: 1.14, h: 0.6, fontFace: F.semibold, fontSize: 19, color: C.bg, align: "center", valign: "middle", wrap: false });
  arrow(s, xs[1] + cw, my, xs[2] - xs[1] - cw, 0, C.blue, 1.25);
  rect(s, xs[1] + cw + 0.14, my - 0.82, 1.05, 0.46, { fill: { color: C.bg }, line: { color: C.blue, width: 1 } });
  text(s, "+2.4%p", { x: xs[1] + cw + 0.14, y: my - 0.82, w: 1.05, h: 0.46, fontFace: F.medium, fontSize: 16, color: C.blue, align: "center", valign: "middle", wrap: false });
  line(s, X0, 5.95, CW, 0, C.border, 0.75);
  text(s, [{ text: "후속 단계", options: { fontFace: F.semibold } },
           { text: " (관문 · Supervisor · 독립 검증 · 재진단)   오답 9건 정정 · 정답→오답 0건 · McNemar p=0.004" }],
    { x: X0, y: 6.1, w: CW, h: 0.4, fontSize: 18 });
  s.addNotes(NOTES[5]);
});

// ---------- 8. 결함 유형별 정확도 ----------
def("types", 2, (page) => {
  const s = contentSlide(2, "결함 유형별 정확도", page, "출처: 최종보고서 그림 5 · 6.3절 | RE1 373건, 주입 시각 비공개 조건 (괄호는 유형별 사례 수)");
  const pw = 8.35;
  rect(s, X0, 1.8, pw, 4.95);
  const labels = ["CPU 과부하 (74)", "메모리 과다 (75)", "디스크 과부하 (75)", "네트워크 지연 (75)", "패킷 손실 (74)"];
  s.addChart(pres.charts.BAR, [{ name: "Haiku 단독", labels, values: [96, 97, 0, 65, 0] }, { name: "최종 구성", labels, values: [89, 97, 92, 84, 85] }],
    bars({ x: X0 + 0.15, y: 1.95, w: pw - 0.3, h: 4.7, chartColors: [C.base, C.blue], valAxisMinVal: 0, valAxisMaxVal: 112,
           dataLabelFormatCode: '0"%"', dataLabelFontSize: 16, barGapWidthPct: 35, showLegend: true, legendPos: "t",
           legendFontFace: "+mn-lt", legendFontSize: 18, legendColor: C.navy, objectName: "유형별 정확도 비교 차트" }));
  const x = X0 + pw + 0.35, w = W - X0 - x;
  [["디스크 과부하", "0% → 92%"], ["패킷 손실", "0% → 85%"]].forEach(([k, v], i) => {
    const y = 1.8 + i * 1.75;
    card(s, x, y, w, 1.55, { strong: true });
    text(s, k, { x: x + 0.25, y: y + 0.2, w: w - 0.5, h: 0.35, fontFace: F.medium, fontSize: 18 });
    text(s, v, { x: x + 0.25, y: y + 0.6, w: w - 0.5, h: 0.75, fontFace: F.semibold, fontSize: 34, color: C.blue });
  });
  card(s, x, 5.3, w, 1.45, { accent: true });
  text(s, "CPU 과부하", { x: x + 0.25, y: 5.45, w: w - 0.5, h: 0.35, fontFace: F.medium, fontSize: 18 });
  text(s, "96% → 89%", { x: x + 0.25, y: 5.85, w: w - 0.5, h: 0.6, fontFace: F.semibold, fontSize: 28, color: C.muted });
  s.addNotes(NOTES[6]);
});

// ---------- 9. Opus 단독 비교 ----------
def("opus", 2, (page) => {
  const s = contentSlide(2, "Opus 단독 비교", page, "출처: 최종보고서 표 4 · 6.2절 | eval90 90건, 주입 시각 비공개 조건");
  chip(s, "같은 90건", X0, 1.78, 1.6);
  chip(s, "주입 시각 비공개", X0 + 1.75, 1.78, 2.25);
  const B = { pt: 1, color: C.border };
  const head = (t) => ({ text: t, options: { fontFace: F.semibold, fontSize: 19, color: C.bg, fill: { color: C.navy }, align: "center",
                                              border: [{ pt: 1, color: C.navy }, { pt: 1, color: "3A4C6E" }, { pt: 1, color: C.navy }, { pt: 1, color: "3A4C6E" }] } });
  const cell = (t, o = {}) => ({ text: t, options: Object.assign({ fontSize: 22, align: "center", color: C.navy, border: [B, B, B, B] }, o) });
  const hl = { fill: { color: C.light } };
  const rows = [
    [head("구성"), head("원인 서비스"), head("동시 정답률"), head("장애당 API 비용"), head("실행 조건")],
    [cell("Opus 단독"), cell("90.0%"), cell("54.4%", { color: C.muted }), cell("$0.098", { color: C.muted }),
     cell("Opus 1회 실행", { align: "left", fontSize: 16, color: C.muted })],
    [cell("최종 구성", Object.assign({ fontFace: F.semibold }, hl)), cell("86.7%", hl),
     cell("82.2%", Object.assign({ fontFace: F.semibold, color: C.blue }, hl)), cell("$0.031", Object.assign({ fontFace: F.semibold, color: C.blue }, hl)),
     cell("373건 실행 중 같은 90건", Object.assign({ align: "left", fontSize: 16, color: C.muted }, hl))],
  ];
  s.addTable(rows, { x: X0, y: 2.5, w: CW, colW: [2.3, 2.15, 2.15, 2.4, 3.13], rowH: [0.62, 0.85, 0.85], fontFace: F.regular,
                     valign: "middle", objectName: "Opus 비교 표" });
  rect(s, X0, 2.5 + 0.62 + 0.85, CW, 0.85, { fill: { type: "none" }, line: { color: C.blue, width: 2 }, objectName: "최종 구성 행 강조" });
  line(s, X0, 5.75, CW, 0, C.border, 0.75);
  text(s, [{ text: "원인 서비스", options: { fontFace: F.semibold } }, { text: "  Opus 단독이 3.3%p 높음" },
           { text: "      동시 정답률", options: { fontFace: F.semibold } }, { text: "  최종 구성이 27.8%p 높음 · API 비용 약 1/3" }],
    { x: X0, y: 5.95, w: CW, h: 0.4, fontSize: 18 });
  s.addNotes(NOTES[7]);
});

// ---------- 10. Opus + 분류기 비교 ----------
def("opuscls", 2, (page) => {
  const s = contentSlide(2, "Opus + 분류기 비교", page, "출처: 최종보고서 표 5 · 6.4절 | eval90 90건, 주입 시각 비공개 조건. Opus + 분류기는 1회 실행");
  const labels = ["Opus + 분류기", "최종 구성*"];
  const half = CW / 2, lx = X0, rx = X0 + half;
  rect(s, X0, 1.8, CW, 4.2);
  line(s, rx, 1.8, 0, 4.2, C.border, 1);
  panelTitle(s, "동시 정답률", lx + 0.3, 2.0, half - 0.6);
  s.addChart(pres.charts.BAR, [{ name: "동시 정답률", labels, values: [84.4, 82.2] }],
    bars({ x: lx + 0.1, y: 2.5, w: half - 0.3, h: 2.3, chartColors: [C.base, C.blue], valAxisMinVal: 0, valAxisMaxVal: 118,
           dataLabelFormatCode: '0.0"%"', objectName: "동시 정답률 차트" }));
  chip(s, "차이 −2.2%p · 통계적으로 유의하지 않음", lx + 0.3, 5.2, half - 0.6);
  panelTitle(s, "장애당 API 비용", rx + 0.3, 2.0, half - 0.6);
  s.addChart(pres.charts.BAR, [{ name: "API 비용", labels, values: [0.099, 0.033] }],
    bars({ x: rx + 0.1, y: 2.5, w: half - 0.3, h: 2.3, chartColors: [C.base, C.blue], valAxisMinVal: 0, valAxisMaxVal: 0.14,
           dataLabelFormatCode: '"$"0.000', objectName: "API 비용 차트" }));
  chip(s, "최종 구성: Opus + 분류기의 약 1/3", rx + 0.3, 5.2, half - 0.6, { strong: true });
  text(s, "* 최종 구성 값(82.2%, $0.033)은 Supervisor 실행 3회 기록에 관문 규칙을 적용해 재현한 평균 (최종보고서 표 5)",
    { x: X0, y: 6.2, w: CW, h: 0.4, fontSize: 15, color: C.muted });
  s.addNotes(NOTES[8]);
});

// ---------- 11. 장애 감지 성능 ----------
def("detect", 2, (page) => {
  const s = contentSlide(2, "장애 감지 성능", page, "출처: 최종보고서 표 7 · 6.6절 | RE1 373개 스트림 재생, 정상 구간 50.85시간. 오경보 · 지연은 30초 확인 후 경보 시점 기준");
  chip(s, "탐지율: 두 방식 모두 90%", X0, 1.78, 3.4, { strong: true });
  const labels = ["엄격 통계 (기준 50)", "학습 선별 모델"];
  const pw = 4.55, py = 2.45, ph = 3.4;
  [["시간당 오경보", [4.0, 1.8], 5.6, '0.0"회"'], ["탐지 지연 (중앙값)", [20, 48], 66, '0"초"']].forEach(([t, vals, max, fmt], i) => {
    const x = X0 + i * (pw + 0.25);
    rect(s, x, py, pw, ph);
    panelTitle(s, t, x + 0.25, py + 0.2, pw - 0.5);
    s.addChart(pres.charts.BAR, [{ name: t, labels, values: vals }],
      bars({ x: x + 0.05, y: py + 0.75, w: pw - 0.15, h: 2.45, chartColors: [C.base, C.blue], valAxisMinVal: 0, valAxisMaxVal: max,
             dataLabelFormatCode: fmt, catAxisLabelFontSize: 16, dataLabelFontSize: 18, objectName: `${t} 차트` }));
  });
  text(s, "학습 선별 모델은 의심 뒤 30초를 더 보고 경보를 정한다", { x: X0, y: 6.1, w: 9.35, h: 0.4, fontSize: 17, color: C.muted });
  const cx = X0 + 2 * (pw + 0.25), cw = W - X0 - cx;
  card(s, cx, py, cw, ph, { accent: true });
  text(s, "감지 → 진단 연결", { x: cx + 0.25, y: py + 0.25, w: cw - 0.5, h: 0.4, fontFace: F.medium, fontSize: 17 });
  text(s, "77.2%", { x: cx + 0.25, y: py + 0.7, w: cw - 0.5, h: 0.9, fontFace: F.semibold, fontSize: 48 });
  text(s, "288 / 373", { x: cx + 0.25, y: py + 1.6, w: cw - 0.5, h: 0.4, fontSize: 18, color: C.muted });
  rect(s, cx + 0.25, py + 2.1, cw - 0.5, 1.1, { fill: { color: C.light }, line: { color: C.blue, width: 1 } });
  text(s, "두 실험을 사례별로 대응시킨 근사치 · 실시간 측정 아님", { x: cx + 0.35, y: py + 2.12, w: cw - 0.7, h: 1.06,
       fontSize: 14, color: C.blue, valign: "middle", lineSpacingMultiple: 1.1 });
  s.addNotes(NOTES[9]);
});

// ---------- 12. 진단 정정 사례 ----------
def("case", 3, (page) => {
  const s = contentSlide(3, "진단 정정 사례", page, "출처: 최종보고서 표 8 · 6.8절 | 이 사례의 API 비용 $0.137, 처리 108초");
  text(s, [{ text: "re1-ss-0051", options: { fontFace: F.semibold } }, { text: "  ·  Sock Shop  ·  정답 carts · 디스크 과부하", options: { color: C.muted } }],
    { x: X0, y: 1.72, w: CW, h: 0.45, fontSize: 20 });
  const cw = 3.55, ch = 3.35, cy = 2.4, xs = [X0, 4.89, 9.18];
  const steps = [
    { role: "첫 진단 · Haiku", verdict: "queue-master", tag: "오답", why: "CPU 계단 상승 시점 = 주입 +129초", opt: { accent: true } },
    { role: "독립 검증 · GPT", verdict: "기각 → carts", tag: "", why: "carts의 CPU · 메모리가 주입 +2초에 먼저 변함", opt: { accent: true } },
    { role: "최종 판정 · 분류기 재계산", verdict: "carts · 디스크 과부하", tag: "정답", why: "carts 지표로 재계산, 확률 0.86", opt: { strong: true } },
  ];
  steps.forEach((st, i) => {
    const x = xs[i];
    card(s, x, cy, cw, ch, st.opt);
    text(s, st.role, { x: x + 0.3, y: cy + 0.3, w: cw - 0.6, h: 0.35, fontFace: F.medium, fontSize: 17, color: C.muted });
    text(s, st.verdict, { x: x + 0.3, y: cy + 0.8, w: cw - 0.6, h: 1.0, fontFace: F.semibold, fontSize: i === 2 ? 25 : 28,
                          color: i === 2 ? C.blue : C.navy, lineSpacingMultiple: 1.05 });
    if (st.tag) text(s, st.tag, { x: x + 0.3, y: cy + 1.75, w: cw - 0.6, h: 0.35, fontFace: F.semibold, fontSize: 16, color: i === 2 ? C.blue : C.muted });
    line(s, x + 0.3, cy + 2.25, cw - 0.6, 0, C.border, 0.75);
    text(s, st.why, { x: x + 0.3, y: cy + 2.4, w: cw - 0.6, h: 0.8, fontSize: 17, lineSpacingMultiple: 1.15 });
  });
  arrow(s, xs[0] + cw, cy + ch / 2, xs[1] - xs[0] - cw, 0, C.blue, 1.75);
  arrow(s, xs[1] + cw, cy + ch / 2, xs[2] - xs[1] - cw, 0, C.blue, 1.75);
  text(s, "분류기 의문 표시 → Supervisor가 검증 요청 · 결함 유형은 검증 모델(CPU 과부하로 봄)이 아니라 분류기가 결정",
    { x: X0, y: 6.05, w: CW, h: 0.4, fontSize: 16, color: C.muted });
  s.addNotes(NOTES[10]);
});

// ---------- 13. 데스크톱 앱 ----------
def("app", 3, (page) => {
  const s = contentSlide(3, "데스크톱 앱", page, "출처: 최종보고서 그림 2 · 3 · 5.6절 | 데스크톱 앱 화면, Sock Shop 장애 re1-ss-0030 재생");
  const iw = 8.9, ix = X0 + 0.06, sc = iw / 1536, sv = iw / 1538;
  const ay = 1.85, ah = 232 * sc, vy = 3.85, vh = 358 * sv;
  const frame = (y, h, name) => rect(s, ix - 0.06, y - 0.06, iw + 0.12, h + 0.12, { fill: { type: "none" }, line: { color: C.blue, width: 1 }, objectName: name });
  s.addImage({ path: path.join(ASSETS, "alert.png"), x: ix, y: ay, w: iw, h: ah, objectName: "경보 화면" });
  frame(ay, ah, "경보 화면 프레임");
  s.addImage({ path: path.join(ASSETS, "verdict.png"), x: ix, y: vy, w: iw, h: vh, objectName: "장애 분석 화면" });
  frame(vy, vh, "분석 화면 프레임");
  // 핵심 위치 표시 + 짧은 지시선 + 라벨
  const lx = 10.15, lw = W - X0 - lx;
  const mark = (x, y, w, h, label, ly, name) => {
    rect(s, x, y, w, h, { fill: { type: "none" }, line: { color: C.blue, width: 2 }, objectName: name });
    const fx = ix + iw + 0.06;   // 캡처 프레임 오른쪽 바깥에서 시작해 화면 내용을 가리지 않는다
    line(s, fx, ly, lx - 0.1 - fx, 0, C.blue, 1.25);
    s.addShape(pres.shapes.OVAL, { x: lx - 0.15, y: ly - 0.05, w: 0.1, h: 0.1, fill: { color: C.blue }, line: { type: "none" } });
    text(s, label[0], { x: lx, y: ly - 0.22, w: lw, h: 0.4, fontFace: F.semibold, fontSize: 18, color: C.blue });
    text(s, label[1], { x: lx, y: ly + 0.18, w: lw, h: 0.6, fontSize: 14, color: C.muted, lineSpacingMultiple: 1.1 });
  };
  mark(ix + 22 * sc, ay + 146 * sc, 178 * sc, 62 * sc, ["경보", "시작 추정 · 의심 서비스 → 원인 분석 시작"], ay + 177 * sc, "경보 위치");
  mark(ix + 1228 * sv, vy + 74 * sv, 308 * sv, 66 * sv, ["승인 · 반려", "재분석 · 승인 · 반려 결정 기록"], vy + 107 * sv, "승인 반려 위치");
  mark(ix + 2 * sv, vy + 200 * sv, 1534 * sv, 156 * sv, ["최종 판정", "원인 서비스 · 결함 유형 · 장애 시각"], vy + 278 * sv + 0.15, "최종 판정 위치");
  line(s, X0, 6.4, CW, 0, C.border, 0.75);
  text(s, "구현 기능 · 운영자 판단이 얼마나 나아지는지는 평가하지 않음", { x: X0, y: 6.5, w: CW, h: 0.35, fontSize: 15, color: C.muted });
  s.addNotes(NOTES[11]);
});

// ---------- 14. 평가 범위와 한계 ----------
def("discussion", 4, (page) => {
  const s = contentSlide(4, "평가 범위와 한계", page, "출처: 최종보고서 3.2절 · 6.6절 · 7장");
  const py = 1.8, ph = 2.35;
  card(s, X0, py, CW, ph, { accent: true });
  panelTitle(s, "경보 직후 데이터만으로 진단까지 재생한 평가는 하지 않음", X0 + 0.3, py + 0.2, CW - 0.6);
  const ax = 1.15, aw = 11.0, ay = py + 1.45, per = aw / 10;
  line(s, ax, ay, aw, 0, C.muted, 1.25);
  rect(s, ax + 2.6 * per, ay - 0.3, 7.4 * per, 0.3, { fill: { color: C.light }, line: { color: C.blue, width: 1 } });
  [[0, C.navy], [0.8, C.navy], [3.8, C.blue]].forEach(([m, col]) => line(s, ax + m * per, ay - 0.42, 0, 0.56, col, 2));
  text(s, "진단에 쓴 데이터: 주입 뒤 2.6~10분 (중앙값 3.8분)", { x: ax + 2.6 * per, y: ay - 0.72, w: 7.4 * per, h: 0.35, fontSize: 16, color: C.blue, fontFace: F.medium });
  text(s, "주입", { x: ax - 0.4, y: ay + 0.18, w: 0.8, h: 0.3, fontSize: 15, align: "center" });
  text(s, "경보 (중앙값 48초)", { x: ax + 0.8 * per - 0.15, y: ay + 0.18, w: 2.2, h: 0.3, fontSize: 15 });
  ["0분", "5분", "10분"].forEach((t, i) => text(s, t, { x: ax + i * 5 * per - 0.4, y: ay + 0.5, w: 0.8, h: 0.28, fontSize: 13, color: C.muted, align: "center" }));
  const cy = 4.45, cw = (CW - 0.3) / 2, chh = 2.25;
  [["RE1 단일 벤치마크", "지표만 있고 시스템마다 장애 대상 서비스가 5개\n결함 유형 오답 39건 중 21건이 지연 ↔ 패킷 손실 혼동 (비공개 조건)"],
   ["운영자 사용자 평가 없음", "승인 · 반려는 구현 기능\n운영자의 판단 시간 · 정확도 개선은 측정하지 않음"]].forEach(([t, b], i) => {
    const x = X0 + i * (cw + 0.3);
    card(s, x, cy, cw, chh, { accent: true });
    text(s, t, { x: x + 0.3, y: cy + 0.25, w: cw - 0.6, h: 0.4, fontFace: F.semibold, fontSize: 20 });
    text(s, b, { x: x + 0.3, y: cy + 0.8, w: cw - 0.6, h: 1.3, fontSize: 16, color: C.muted, lineSpacingMultiple: 1.25 });
  });
  s.addNotes(NOTES[12]);
});

// ---------- 15. 결론 ----------
def("conclusion", 4, (page) => {
  const s = contentSlide(4, "결론", page, "출처: 최종보고서 8장");
  const rows = [
    ["결함 유형", "단일 LLM이 놓친 디스크 과부하 · 패킷 손실을 과거 장애로 학습한 분류기가 보완했다."],
    ["추가 검증", "분류가 불확실한 사례에만 Supervisor와 독립 검증을 적용해, 추가 비용을 그 사례에 한정했다."],
    ["구현", "감지부터 운영자의 승인 · 반려 기록까지를 데스크톱 앱 하나로 연결했다."],
  ];
  const y0 = 1.95, rh = 1.45;
  rows.forEach(([k, v], i) => {
    const y = y0 + i * rh;
    text(s, k, { x: X0, y, w: 2.3, h: rh, fontFace: F.semibold, fontSize: 22, color: C.blue, valign: "middle" });
    text(s, v, { x: X0 + 2.5, y, w: CW - 2.5, h: rh, fontFace: i === 0 ? F.semibold : F.regular, fontSize: 23, valign: "middle", lineSpacingMultiple: 1.15 });
    line(s, X0, y + rh, CW, 0, C.blue, 0.75);
  });
  line(s, X0, y0, CW, 0, C.blue, 0.75);
  s.addNotes(NOTES[13]);
});

// ---------- 16. 감사합니다 ----------
def("end", null, (page) => {
  pres.addSection({ title: "마무리" });
  const s = pres.addSlide({ masterName: "PLAIN", sectionTitle: "마무리" });
  const px = W - 4.5;
  rect(s, px, 0, 4.5, H, { fill: { color: C.blue }, line: { type: "none" }, objectName: "마무리 파란 면" });
  for (let i = 0; i < 10; i++) line(s, px + 0.6, 0.9 + i * 0.27, 3.3, 0, C.bg, 0.75, { line: { color: C.bg, width: 0.75, transparency: 45 } });
  progress(s, "마무리");
  rect(s, X0 - 0.3, 0.75, px - X0 - 0.3, 5.95, { fill: { type: "none" }, line: { color: C.border, width: 1 }, objectName: "마무리 프레임" });
  text(s, "감사합니다", { x: X0, y: 2.75, w: px - X0 - 0.9, h: 1.2, fontFace: F.semibold, fontSize: 54, align: "center", valign: "middle" });
  line(s, (X0 + px - 0.9) / 2 - 0.6, 4.15, 1.2, 0, C.blue, 2);
  text(s, "역할 분리형 멀티에이전트 기반 장애 근본 원인 분석", { x: X0, y: 4.4, w: px - X0 - 0.9, h: 0.4, fontSize: 16, color: C.muted, align: "center" });
  footer(s, page, null, true);
  s.addNotes(NOTES[14]);
});

// ---------- 생성 ----------
TOTAL = SLIDES.length;
if (TOTAL > 20) throw new Error("20장 이내여야 한다");
SLIDES.forEach((fn, i) => fn(i + 1));

async function patchDeck(file) {
  const JSZip = require("jszip");
  const zip = await JSZip.loadAsync(fs.readFileSync(file));
  for (const name of Object.keys(zip.files).filter((n) => /^ppt\/theme\/theme\d+\.xml$/.test(n))) {
    let xml = await zip.file(name).async("string");
    for (const [tag, face] of [["majorFont", F.semibold], ["minorFont", F.regular]]) {
      xml = xml.replace(new RegExp(`<a:${tag}>[\\s\\S]*?</a:${tag}>`), (block) => block
        .replace(/<a:ea typeface="[^"]*"\/>/, `<a:ea typeface="${face}"/>`)
        .replace(/<a:font script="Hang" typeface="[^"]*"\/>/, `<a:font script="Hang" typeface="${face}"/>`));
    }
    zip.file(name, xml);
  }
  // 한국어로 표시해 어절 단위로 줄을 바꾸게 하고, 동아시아 단어 중간 줄바꿈을 막는다
  for (const name of Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))) {
    let xml = await zip.file(name).async("string");
    xml = xml.replace(/ lang="en-US"/g, ' lang="ko-KR" altLang="en-US"')
      .replace(/<a:pPr(?![^>]*eaLnBrk)/g, '<a:pPr eaLnBrk="0"').replace(/<a:p>(?!<a:pPr)/g, '<a:p><a:pPr eaLnBrk="0"/>');
    zip.file(name, xml);
  }
  const clean = new JSZip();
  for (const [name, entry] of Object.entries(zip.files)) {
    if (!entry.dir) clean.file(name, await entry.async("uint8array"), { createFolders: false });
  }
  fs.writeFileSync(file, await clean.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
}

(async () => {
  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  await patchDeck(OUT);
  console.log("wrote", OUT, `(${TOTAL} slides)`);
})();
