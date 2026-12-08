// 졸업 프로젝트 최종 평가 발표 자료 (16:9, 15장). 수치는 모두 reports/최종보고서.pdf 기준.
// 실행: node presentation/builders/build_final.js  →  presentation/final/build/deck_raw.pptx
// 이어서 presentation/builders/finish_final.ps1 이 PowerPoint로 글꼴을 포함해 저장하고 PDF를 만든다.
const path = require("path");
const pptxgen = require("pptxgenjs");

const ROOT = path.resolve(__dirname, "..", "..");
const ASSETS = path.join(ROOT, "presentation", "final", "assets");
const OUT = path.join(ROOT, "presentation", "final", "build", "deck_raw.pptx");
const { applyTheme } = require("./apply_theme.js");

// 글꼴: Pretendard 정적 글꼴 (Regular / Medium / SemiBold / Bold=Regular+bold)
const F = { regular: "Pretendard", medium: "Pretendard Medium", semibold: "Pretendard SemiBold" };
// 색: 밝은 배경, 짙은 본문, 포인트 한 색. 기준 구성은 회색, 개선된 구성은 포인트 색
const K = { bg: "FFFFFF", ink: "1B2430", muted: "5F6B7A", base: "A3ACB8", accent: "2F6FD0", tint: "EAF1FB", line: "D3D9E0" };

const THEME = {
  name: "RCA Final",
  headFontFace: F.semibold,
  bodyFontFace: F.regular,
  colors: { dk1: K.ink, lt1: K.bg, dk2: "2B3644", lt2: "F3F5F8", accent1: K.accent, accent2: K.base, accent3: "6B8FCF",
            accent4: "8A94A3", accent5: "C8D9F3", accent6: "4A5563", hlink: K.accent, folHlink: "5B4BA8" },
};

const W = 13.333, X0 = 0.6, CW = W - 2 * X0;

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";
pres.title = "역할 분리형 멀티에이전트 기반 장애 근본 원인 분석";
pres.author = "손수민";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };

// ---------- 레이아웃 ----------
pres.defineSlideMaster({ title: "COVER", background: { color: K.bg }, objects: [] });
pres.defineSlideMaster({
  title: "CONTENT",
  background: { color: K.bg },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: X0, y: 0.42, w: CW, h: 1.15, fontFace: F.semibold,
                                fontSize: 32, color: K.ink, align: "left", valign: "top", margin: 0, lineSpacingMultiple: 1.05 }, text: "" } },
  ],
  slideNumber: { x: W - X0 - 0.6, y: 6.95, w: 0.6, h: 0.3, fontFace: F.regular, fontSize: 12, color: K.muted, align: "right" },
});
pres.defineSlideMaster({ title: "END", background: { color: K.bg }, objects: [] });

// ---------- 공통 ----------
function text(slide, str, o) {
  slide.addText(str, Object.assign({ isTextBox: true, margin: 0, fontFace: F.regular, color: K.ink, valign: "top" }, o));
}
function source(slide, str) {
  text(slide, str, { x: X0, y: 6.95, w: CW - 0.9, h: 0.3, fontSize: 12, color: K.muted, objectName: "출처" });
}
function content(sectionTitle, title) {
  const s = pres.addSlide({ masterName: "CONTENT", sectionTitle });
  s.addText(title, { placeholder: "title" });
  return s;
}
function box(slide, x, y, w, h, o = {}) {
  slide.addShape(pres.shapes.RECTANGLE, Object.assign({ x, y, w, h, fill: { color: K.bg }, line: { color: K.line, width: 1 } }, o));
}
function arrow(slide, x, y, w, h, o = {}) {
  slide.addShape(pres.shapes.LINE, Object.assign({ x, y, w, h, line: { color: K.muted, width: 1.5, endArrowType: "triangle" } }, o));
}
function plainLine(slide, x, y, w, h, o = {}) {
  slide.addShape(pres.shapes.LINE, Object.assign({ x, y, w, h, line: { color: K.muted, width: 1.5 } }, o));
}
// 노드: 제목 한 줄 + 설명 한 줄
function node(slide, x, y, w, h, title, sub, strong = false) {
  box(slide, x, y, w, h, strong ? { fill: { color: K.tint }, line: { color: K.accent, width: 2 } } : {});
  slide.addText([
    { text: title, options: { fontFace: F.semibold, fontSize: 19, color: strong ? K.accent : K.ink, breakLine: true } },
    { text: sub, options: { fontFace: F.regular, fontSize: 15, color: K.muted } },
  ], { x, y, w, h, isTextBox: true, margin: [0, 6, 0, 6], align: "center", valign: "middle", paraSpaceAfter: 2, objectName: title });
}
const chartText = { fontFace: "+mn-lt" };
function barOptions(extra) {
  return Object.assign({
    barDir: "bar", barGrouping: "clustered", catAxisOrientation: "maxMin",
    catAxisLabelFontFace: chartText.fontFace, catAxisLabelFontSize: 18, catAxisLabelColor: K.ink,
    catAxisLineShow: false, valAxisHidden: true, valGridLine: { style: "none" }, catGridLine: { style: "none" },
    showValue: true, dataLabelPosition: "outEnd", dataLabelFontFace: chartText.fontFace, dataLabelFontSize: 18,
    dataLabelColor: K.ink, showLegend: false, barGapWidthPct: 45,
  }, extra);
}

// ---------- 1. 표지 ----------
pres.addSection({ title: "도입" });
{
  const s = pres.addSlide({ masterName: "COVER", sectionTitle: "도입" });
  text(s, "역할 분리형 멀티에이전트 기반 장애 근본 원인 분석:\n장애 감지부터 결함 유형 판별, 사람 승인까지",
    { x: X0, y: 1.75, w: CW, h: 1.5, fontFace: F.regular, bold: true, fontSize: 36, lineSpacingMultiple: 1.15, objectName: "제목" });
  text(s, "A Role-Separated Multi-Agent System for Microservice Root Cause Analysis:\nFrom Failure Detection to Fault-Type Classification and Human Approval",
    { x: X0, y: 3.4, w: CW, h: 0.8, fontSize: 18, color: K.muted, lineSpacingMultiple: 1.1, objectName: "영문 제목" });
  // 발표자 표시 ᴼ는 Pretendard에 없는 글자라 위 첨자 O로 쓴다
  text(s, [{ text: "손수민" }, { text: "O", options: { superscript: true } }, { text: " · 허의남" }],
    { x: X0, y: 4.75, w: CW, h: 0.45, fontFace: F.medium, fontSize: 22 });
  text(s, "경희대학교 컴퓨터공학과", { x: X0, y: 5.25, w: CW, h: 0.4, fontSize: 20 });
  text(s, "sumin0218@khu.ac.kr · johnhuh@khu.ac.kr", { x: X0, y: 5.7, w: CW, h: 0.35, fontSize: 16, color: K.muted });
  s.addNotes("졸업 프로젝트 최종 발표를 시작하겠습니다. 마이크로서비스 장애가 났을 때 원인 서비스와 결함 유형을 찾아 근거와 함께 운영자에게 보여 주는 멀티에이전트 시스템입니다.");
}

// ---------- 2. 문제 정의 ----------
pres.addSection({ title: "문제와 설계" });
{
  const s = content("문제와 설계", "운영자는 장애 하나에서 '어느 서비스에서'와 '어떤 결함이'를 함께 알아야 한다");
  s.addImage({ path: path.join(ASSETS, "anomaly_order.png"), x: X0, y: 1.85, w: 6.3, h: 6.3 * 520 / 888, objectName: "이상 발생 순서 화면" });
  text(s, "관측된 장애: 여러 서비스의 지표가 차례로 변한다\nSock Shop 장애 re1-ss-0030, 앱 분석 화면의 '서비스별 이상 발생 순서'",
    { x: X0, y: 5.65, w: 6.3, h: 0.7, fontSize: 16, color: K.muted, lineSpacingMultiple: 1.1 });
  const x = 7.6;
  text(s, "어느 서비스에서", { x, y: 2.0, w: 5.1, h: 0.4, fontFace: F.medium, fontSize: 20, color: K.muted });
  text(s, "user 서비스", { x, y: 2.45, w: 5.1, h: 0.8, fontFace: F.semibold, fontSize: 40 });
  text(s, "어떤 결함이", { x, y: 3.55, w: 5.1, h: 0.4, fontFace: F.medium, fontSize: 20, color: K.muted });
  text(s, "디스크 과부하", { x, y: 4.0, w: 5.1, h: 0.8, fontFace: F.semibold, fontSize: 40, color: K.accent });
  text(s, "'무엇이' 문제인지(CPU 과부하인지 네트워크 지연인지)를 알아야 조치를 정할 수 있다",
    { x, y: 5.15, w: 5.1, h: 0.9, fontSize: 18, lineSpacingMultiple: 1.15 });
  source(s, "출처: 최종보고서 1장 · 그림 3 (데스크톱 앱 장애 분석 화면)");
  s.addNotes("장애가 나면 증상은 여러 서비스 지표에 차례로 나타납니다. 운영자는 그중 원인 서비스와 결함 유형 두 가지를 알아야 조치를 정할 수 있고, 이 발표의 핵심 지표도 이 둘을 함께 맞혔는지로 봅니다.");
}

// ---------- 3. 단일 LLM의 한계 ----------
{
  const s = content("문제와 설계", "단일 LLM은 원인 서비스를 85.5% 맞혔지만, 디스크 과부하와 패킷 손실은 한 건도 맞히지 못했다");
  text(s, "85.5%", { x: X0, y: 2.0, w: 4.2, h: 1.0, fontFace: F.semibold, fontSize: 60 });
  text(s, "원인 서비스 정확도", { x: X0, y: 3.0, w: 4.2, h: 0.4, fontSize: 20, color: K.muted });
  text(s, "51.7%", { x: X0, y: 3.85, w: 4.2, h: 1.0, fontFace: F.semibold, fontSize: 60, color: K.muted });
  text(s, "결함 유형 정확도", { x: X0, y: 4.85, w: 4.2, h: 0.4, fontSize: 20, color: K.muted });
  text(s, "Haiku 단독 (첫 진단이 직접 말한 결함 유형)", { x: X0, y: 5.6, w: 4.2, h: 0.7, fontSize: 16, color: K.muted });
  text(s, "결함 유형별 정확도 (Haiku 단독)", { x: 5.4, y: 1.95, w: 7.3, h: 0.4, fontFace: F.medium, fontSize: 20 });
  s.addChart(pres.charts.BAR, [{
    name: "Haiku 단독", labels: ["CPU 과부하 (74)", "메모리 과다 (75)", "디스크 과부하 (75)", "네트워크 지연 (75)", "패킷 손실 (74)"],
    values: [96, 97, 0, 65, 0],
  }], barOptions({ x: 5.3, y: 2.45, w: 7.4, h: 4.2, chartColors: [K.base], valAxisMinVal: 0, valAxisMaxVal: 110,
                   dataLabelFormatCode: '0"%"', objectName: "유형별 정확도 차트" }));
  source(s, "출처: 최종보고서 표 4 · 그림 5 | RE1 373건, 주입 시각 비공개 조건, 1회 실행 (괄호는 유형별 사례 수)");
  s.addNotes("같은 Haiku 진단에서 원인 서비스는 85.5%를 맞혔지만 결함 유형은 51.7%였습니다. 디스크 과부하 75건은 CPU 과부하로, 패킷 손실 74건은 네트워크 지연으로 답해 둘 다 0%였고, 이 관찰이 결함 유형을 별도 역할로 떼어 낸 근거입니다.");
}

// ---------- 4. 시스템 구조 ----------
{
  const s = content("문제와 설계", "결함 유형은 학습 분류기가 정하고, 불확실한 사례만 Supervisor와 독립 검증으로 보낸다");
  const y1 = 2.2, h = 1.05, y2 = 4.55;
  node(s, 0.6, y1, 1.8, h, "장애 감지", "선별 모델");
  arrow(s, 2.4, y1 + h / 2, 1.85, 0);
  text(s, "경보", { x: 2.4, y: y1 + h / 2 - 0.42, w: 1.85, h: 0.35, fontSize: 16, color: K.muted, align: "center" });
  text(s, "운영자가 분석 시작", { x: 2.4, y: y1 + h / 2 + 0.1, w: 1.85, h: 0.35, fontSize: 16, color: K.muted, align: "center" });
  node(s, 4.25, y1, 1.9, h, "진단", "Haiku\n(필요 시 Opus)");
  arrow(s, 6.15, y1 + h / 2, 0.4, 0);
  node(s, 6.55, y1, 2.1, h, "결함 유형 분류", "학습 분류기", true);
  arrow(s, 8.65, y1 + h / 2, 0.4, 0);
  node(s, 9.05, y1, 1.75, h, "규칙 관문", "확률 ≥ 0.9\n의문 없음");
  arrow(s, 10.8, y1 + h / 2, 0.45, 0);
  text(s, "확실한 사례", { x: 10.55, y: y1 - 0.42, w: 1.3, h: 0.35, fontSize: 16, color: K.muted, align: "center" });
  node(s, 11.25, y1, 1.5, h, "운영자", "승인 · 반려");
  // 그 외 사례: 관문 → Supervisor ↔ 독립 검증, Supervisor → 운영자
  arrow(s, 9.925, y1 + h, 0, y2 - y1 - h);
  text(s, "그 외 사례", { x: 10.05, y: 3.55, w: 1.3, h: 0.35, fontSize: 16, color: K.muted });
  node(s, 9.05, y2, 1.75, h, "Supervisor", "검증 · 재진단 · 승급");
  node(s, 6.55, y2, 2.1, h, "독립 검증", "다른 회사 LLM (GPT)");
  s.addShape(pres.shapes.LINE, { x: 8.65, y: y2 + h / 2, w: 0.4, h: 0, line: { color: K.muted, width: 1.5, beginArrowType: "triangle", endArrowType: "triangle" } });
  plainLine(s, 10.8, y2 + h / 2, 1.2, 0);
  arrow(s, 12.0, y1 + h, 0, y2 + h / 2 - y1 - h, { flipV: true });
  text(s, "재진단은 최대 2회, 사례당 비용 상한은 코드로 강제한다. 운영자 화면은 데스크톱 앱이다.",
    { x: X0, y: 6.1, w: CW, h: 0.4, fontSize: 18, color: K.muted });
  source(s, "출처: 최종보고서 그림 1 · 표 2 · 5장");
  s.addNotes("경보가 나면 운영자가 분석을 시작하고, 진단(Haiku)이 원인 서비스와 시각을 찾은 뒤 분류기가 결함 유형을 정합니다. 분류 확률이 0.9 이상이고 의문이 없으면 바로 운영자에게 가고, 나머지만 Supervisor가 검증, 재진단, Opus 승급을 결정합니다.");
}

// ---------- 5. 평가 설계 ----------
{
  const s = content("문제와 설계", "같은 RE1 사례를 주입 시각 공개 · 비공개 두 조건으로 평가했다");
  const bx = 0.6, bw = 5.6;
  // 공개 조건
  text(s, "주입 시각 공개 (표준 조건)", { x: bx, y: 1.95, w: bw, h: 0.4, fontFace: F.medium, fontSize: 20 });
  box(s, bx, 2.45, bw, 0.4, { fill: { color: "F3F5F8" }, line: { color: K.line, width: 1 } });
  s.addShape(pres.shapes.LINE, { x: bx + bw * 0.5, y: 2.35, w: 0, h: 0.6, line: { color: K.ink, width: 2.5 } });
  text(s, "주입 시각 제공", { x: bx + bw * 0.5 + 0.1, y: 2.95, w: 2.5, h: 0.35, fontSize: 16, color: K.muted });
  text(s, "제출: 원인 서비스 순위", { x: bx, y: 3.35, w: bw, h: 0.4, fontSize: 18 });
  // 비공개 조건
  text(s, "주입 시각 비공개 (주 평가)", { x: bx, y: 4.1, w: bw, h: 0.4, fontFace: F.medium, fontSize: 20 });
  box(s, bx, 4.6, bw, 0.4, { fill: { color: "F3F5F8" }, line: { color: K.line, width: 1 } });
  box(s, bx + bw * 0.2, 4.6, bw * 0.6, 0.4, { fill: { color: K.tint }, line: { color: K.accent, width: 1, dashType: "dash" } });
  text(s, "주입 시점은 구간의 20~80% 어딘가 (숨김)", { x: bx + bw * 0.2, y: 5.1, w: bw * 0.8, h: 0.35, fontSize: 16, color: K.muted });
  text(s, "제출: 원인 서비스 · 결함 유형 · 장애 시각", { x: bx, y: 5.5, w: bw, h: 0.4, fontSize: 18 });
  // 사례 집합
  const rx = 6.9, rw = 5.85;
  box(s, rx, 1.95, rw, 3.95, { line: { color: K.muted, width: 1 } });
  text(s, "RE1 373건", { x: rx + 0.3, y: 2.15, w: rw - 0.6, h: 0.5, fontFace: F.semibold, fontSize: 24 });
  text(s, "3개 시스템 × 서비스 5개 × 결함 유형 5종 (데이터 결함 2건 제외)\n실험 1 공개 조건 · 실험 2 비공개 조건 · 실험 3 감지\n학습하는 모델은 5겹 분할로 시험 사례를 학습에서 제외",
    { x: rx + 0.3, y: 2.7, w: rw - 0.6, h: 1.3, fontSize: 16, color: K.ink, lineSpacingMultiple: 1.2 });
  box(s, rx + 0.3, 4.2, rw - 0.6, 1.45, { line: { color: K.accent, width: 1.5 } });
  text(s, "eval90 90건", { x: rx + 0.55, y: 4.35, w: rw - 1.1, h: 0.45, fontFace: F.semibold, fontSize: 20, color: K.accent });
  text(s, "구성 비교 · 3회 반복 · Opus 단독 비교 (비용 때문에)", { x: rx + 0.55, y: 4.85, w: rw - 1.1, h: 0.7, fontSize: 16, lineSpacingMultiple: 1.15 });
  // 핵심 지표 정의
  text(s, [
    { text: "동시 정답률", options: { fontFace: F.semibold, color: K.accent } },
    { text: " = 원인 서비스와 결함 유형을 모두 맞힌 비율" },
  ], { x: X0, y: 6.15, w: CW, h: 0.45, fontSize: 20 });
  source(s, "출처: 최종보고서 3장 (데이터셋 · 평가 조건 · 평가 데이터의 역할)");
  s.addNotes("주 결과는 주입 시각을 숨긴 조건입니다. 에이전트가 장애 시각도 스스로 찾아야 하고 결함 유형까지 맞혀야 합니다. Opus 비교와 반복 실험은 비용 때문에 eval90 90건에서만 했고, 이후 슬라이드마다 어느 집합인지 아래에 적었습니다.");
}

// ---------- 6. 핵심 결과 ----------
pres.addSection({ title: "결과" });
{
  const s = content("결과", "결함 유형 분류기를 붙이자 동시 정답률이 33.2%p 올랐다");
  const cols = [
    { x: 0.6, v: 49.1, label: "Haiku 단독", color: K.muted, bar: K.base },
    { x: 4.95, v: 82.3, label: "첫 진단 + 분류기", color: K.accent, bar: K.accent },
    { x: 9.3, v: 84.7, label: "최종 구성", color: K.accent, bar: K.accent },
  ];
  const nw = 3.4;
  cols.forEach((c) => {
    text(s, `${c.v.toFixed(1)}%`, { x: c.x, y: 2.2, w: nw, h: 1.2, fontFace: F.semibold, fontSize: 66, color: c.color, objectName: c.label });
    s.addShape(pres.shapes.RECTANGLE, { x: c.x, y: 3.55, w: nw, h: 0.16, fill: { color: "EDF0F3" }, line: { type: "none" } });
    s.addShape(pres.shapes.RECTANGLE, { x: c.x, y: 3.55, w: nw * c.v / 100, h: 0.16, fill: { color: c.bar }, line: { type: "none" } });
    text(s, c.label, { x: c.x, y: 3.9, w: nw, h: 0.45, fontFace: F.medium, fontSize: 22 });
  });
  arrow(s, 3.9, 3.05, 0.85, 0);
  text(s, "+33.2%p", { x: 3.62, y: 2.5, w: 1.32, h: 0.4, fontFace: F.medium, fontSize: 20, color: K.accent, align: "center" });
  arrow(s, 8.25, 3.05, 0.85, 0);
  text(s, "+2.4%p", { x: 8.1, y: 2.5, w: 1.15, h: 0.4, fontFace: F.medium, fontSize: 20, color: K.accent, align: "center" });
  text(s, [
    { text: "후속 단계", options: { fontFace: F.medium } },
    { text: ": 오답 9건 정정, 기존 정답이 오답으로 바뀐 사례 0건 (McNemar p=0.004)" },
  ], { x: X0, y: 4.85, w: CW, h: 0.45, fontSize: 20 });
  text(s, "후속 단계 = 규칙 관문 · Supervisor · 독립 검증 · 재진단 전체. 세 값은 같은 실행 기록에서 뽑은 단계별 답이다.",
    { x: X0, y: 5.45, w: CW, h: 0.45, fontSize: 18, color: K.muted });
  text(s, "분류기 결합 단계에서는 130건이 정답으로, 6건이 오답으로 바뀌었다.",
    { x: X0, y: 5.9, w: CW, h: 0.45, fontSize: 18, color: K.muted });
  source(s, "출처: 최종보고서 표 4 · 그림 4 · 6.2절 | RE1 373건, 주입 시각 비공개 조건, 1회 실행");
  s.addNotes("왼쪽부터 같은 실행 기록에서 뽑은 세 단계의 동시 정답률입니다. 분류기를 붙인 단계에서 49.1%에서 82.3%로 오른 것이 가장 큰 변화이고, 관문 이후 단계가 2.4%p를 더했습니다. 후속 단계는 오답 9건을 고쳤고, 맞던 답을 틀리게 바꾼 사례는 없었습니다.");
}

// ---------- 7. 유형별 변화 ----------
{
  const s = content("결과", "디스크 과부하는 0%→92%, 패킷 손실은 0%→85%가 됐고, CPU 과부하는 96%→89%로 낮아졌다");
  s.addChart(pres.charts.BAR, [
    { name: "Haiku 단독", labels: ["CPU 과부하 (74)", "메모리 과다 (75)", "디스크 과부하 (75)", "네트워크 지연 (75)", "패킷 손실 (74)"], values: [96, 97, 0, 65, 0] },
    { name: "최종 구성", labels: ["CPU 과부하 (74)", "메모리 과다 (75)", "디스크 과부하 (75)", "네트워크 지연 (75)", "패킷 손실 (74)"], values: [89, 97, 92, 84, 85] },
  ], barOptions({ x: 0.5, y: 1.85, w: 8.3, h: 4.9, chartColors: [K.base, K.accent], valAxisMinVal: 0, valAxisMaxVal: 112,
                  dataLabelFormatCode: '0"%"', dataLabelFontSize: 16, barGapWidthPct: 35,
                  showLegend: true, legendPos: "t", legendFontFace: chartText.fontFace, legendFontSize: 18, legendColor: K.ink,
                  objectName: "유형별 정확도 비교 차트" }));
  const x = 9.3, w = 3.45;
  text(s, "92%", { x, y: 2.0, w, h: 0.9, fontFace: F.semibold, fontSize: 52, color: K.accent });
  text(s, "디스크 과부하 (0%에서)", { x, y: 2.9, w, h: 0.4, fontSize: 18 });
  text(s, "85%", { x, y: 3.55, w, h: 0.9, fontFace: F.semibold, fontSize: 52, color: K.accent });
  text(s, "패킷 손실 (0%에서)", { x, y: 4.45, w, h: 0.4, fontSize: 18 });
  text(s, "CPU 과부하는 96%에서 89%로 낮아졌다. 분류기가 일부를 디스크 과부하로 판정했다.",
    { x, y: 5.15, w, h: 1.2, fontSize: 18, color: K.muted, lineSpacingMultiple: 1.15 });
  source(s, "출처: 최종보고서 그림 5 · 6.3절 | RE1 373건, 주입 시각 비공개 조건 (괄호는 유형별 사례 수)");
  s.addNotes("회색은 Haiku가 직접 말한 유형, 파란색은 분류기를 포함한 최종 구성입니다. 디스크 과부하와 패킷 손실이 0%에서 크게 올랐고, 반대로 CPU 과부하는 분류기가 일부를 디스크 과부하로 판정해 7%p 낮아졌습니다.");
}

// ---------- 8. Opus 단독과 비교 ----------
{
  const s = content("결과", "같은 90건에서 최종 구성의 동시 정답률은 Opus 단독보다 27.8%p 높았고, API 비용은 약 1/3이었다");
  const hdr = (t, align = "center") => ({ text: t, options: { fontFace: F.semibold, fontSize: 20, color: K.muted, align,
    border: [{ type: "none" }, { type: "none" }, { pt: 1.5, color: K.ink }, { type: "none" }] } });
  const cell = (t, o = {}) => ({ text: t, options: Object.assign({ fontSize: 24, align: "center", color: K.ink,
    border: [{ type: "none" }, { type: "none" }, { pt: 0.75, color: K.line }, { type: "none" }] }, o) });
  const rows = [
    [hdr("구성", "left"), hdr("원인 서비스"), hdr("동시 정답률"), hdr("장애당 API 비용")],
    [cell("Opus 단독", { align: "left" }), cell("90.0%"), cell("54.4%", { color: K.muted }), cell("$0.098", { color: K.muted })],
    [cell("최종 구성", { align: "left", fontFace: F.semibold }), cell("86.7%"),
     cell("82.2%", { fontFace: F.semibold, color: K.accent }), cell("$0.031", { fontFace: F.semibold, color: K.accent })],
  ];
  s.addTable(rows, { x: X0, y: 2.1, w: 10.4, colW: [3.2, 2.4, 2.4, 2.4], rowH: [0.6, 0.75, 0.75], fontFace: F.regular,
                     valign: "middle", objectName: "Opus 비교 표" });
  text(s, "원인 서비스 정확도는 Opus 단독이 3.3%p 높았다. Opus 단독은 결함 유형을 놓쳐 동시 정답률이 낮았다.",
    { x: X0, y: 4.55, w: 10.4, h: 0.8, fontSize: 20, lineSpacingMultiple: 1.15 });
  source(s, "출처: 최종보고서 표 4 · 6.2절 | eval90 90건, 주입 시각 비공개 조건. Opus 단독 1회 실행, 최종 구성은 373건 실행 중 같은 90건");
  s.addNotes("Opus 단독은 비용 때문에 eval90 90건에서만 실행했고, 최종 구성 값은 373건 실행에서 같은 90건을 모은 것입니다. 원인 서비스는 Opus가 3.3%p 더 잘 찾았지만, 결함 유형을 놓쳐 동시 정답률은 54.4%였습니다.");
}

// ---------- 9. Opus + 분류기 ----------
{
  const s = content("결과", "Opus에 분류기를 붙인 구성과의 정확도 차이는 유의하지 않았고, API 비용은 1/3이었다");
  const labels = ["Opus + 분류기", "최종 구성*"];
  text(s, "동시 정답률", { x: X0, y: 1.95, w: 5.8, h: 0.4, fontFace: F.medium, fontSize: 20 });
  s.addChart(pres.charts.BAR, [{ name: "동시 정답률", labels, values: [84.4, 82.2] }],
    barOptions({ x: 0.5, y: 2.4, w: 5.9, h: 2.4, chartColors: [K.base, K.accent], valAxisMinVal: 0, valAxisMaxVal: 118,
                 dataLabelFormatCode: '0.0"%"', objectName: "동시 정답률 차트" }));
  text(s, "장애당 API 비용", { x: 6.95, y: 1.95, w: 5.8, h: 0.4, fontFace: F.medium, fontSize: 20 });
  s.addChart(pres.charts.BAR, [{ name: "API 비용", labels, values: [0.099, 0.033] }],
    barOptions({ x: 6.85, y: 2.4, w: 5.9, h: 2.4, chartColors: [K.base, K.accent], valAxisMinVal: 0, valAxisMaxVal: 0.14,
                 dataLabelFormatCode: '"$"0.000', objectName: "API 비용 차트" }));
  text(s, "동시 정답률은 2.2%p 낮았으나 차이는 통계적으로 유의하지 않았다.",
    { x: X0, y: 5.1, w: CW, h: 0.45, fontSize: 20 });
  text(s, "* 최종 구성 값은 Supervisor 실행 3회 기록에 관문 규칙을 적용해 재현한 평균이다 (실제 실행 값은 표 4의 82.2%, $0.031).",
    { x: X0, y: 5.65, w: CW, h: 0.45, fontSize: 16, color: K.muted });
  source(s, "출처: 최종보고서 표 5 · 6.4절 | eval90 90건, 주입 시각 비공개 조건. Opus + 분류기는 1회 실행");
  s.addNotes("이번에는 분류기의 도움을 Opus에도 똑같이 준 경우와 비교했습니다. 동시 정답률은 2.2%p 낮았지만 통계적으로 유의한 차이는 아니었고, API 비용은 약 3분의 1입니다. 최종 구성의 $0.033은 기록 재현 평균이라는 점을 함께 말씀드립니다.");
}

// ---------- 10. 장애 감지 ----------
{
  const s = content("결과", "학습 선별 모델은 시간당 오경보를 4.0회에서 1.8회로 줄였고, 탐지는 28초 늦어졌다");
  const labels = ["엄격 통계 (기준 50)", "학습 선별 모델"];
  text(s, "시간당 오경보", { x: X0, y: 1.95, w: 4.4, h: 0.4, fontFace: F.medium, fontSize: 20 });
  s.addChart(pres.charts.BAR, [{ name: "시간당 오경보", labels, values: [4.0, 1.8] }],
    barOptions({ x: 0.5, y: 2.4, w: 4.6, h: 2.3, chartColors: [K.base, K.accent], valAxisMinVal: 0, valAxisMaxVal: 5.6,
                 dataLabelFormatCode: '0.0"회"', objectName: "오경보 차트" }));
  text(s, "탐지 지연 (중앙값)", { x: 5.35, y: 1.95, w: 4.4, h: 0.4, fontFace: F.medium, fontSize: 20 });
  s.addChart(pres.charts.BAR, [{ name: "탐지 지연", labels, values: [20, 48] }],
    barOptions({ x: 5.25, y: 2.4, w: 4.6, h: 2.3, chartColors: [K.base, K.accent], valAxisMinVal: 0, valAxisMaxVal: 66,
                 dataLabelFormatCode: '0"초"', objectName: "탐지 지연 차트" }));
  text(s, "탐지율은 두 방식 모두 90%다. 학습 선별 모델은 의심 뒤 30초를 더 보고 경보를 정한다.",
    { x: X0, y: 5.0, w: 9.3, h: 0.8, fontSize: 18, lineSpacingMultiple: 1.15 });
  const rx = 10.3;
  text(s, "77.2%", { x: rx, y: 2.2, w: 2.45, h: 0.9, fontFace: F.semibold, fontSize: 48 });
  text(s, "감지 → 진단 연결 (288/373)", { x: rx, y: 3.1, w: 2.45, h: 0.75, fontSize: 18, lineSpacingMultiple: 1.1 });
  text(s, "두 실험을 사례별로 대응시킨 근사치. 실시간 종단 간 측정이 아니다.",
    { x: rx, y: 3.95, w: 2.45, h: 1.3, fontSize: 16, color: K.muted, lineSpacingMultiple: 1.15 });
  source(s, "출처: 최종보고서 표 7 · 6.6절 | RE1 373개 스트림 재생, 정상 구간 50.85시간. 오경보 · 지연은 30초 확인 후 경보 시점 기준");
  s.addNotes("두 방식 모두 탐지율은 90%로 같고, 학습 선별 모델은 오경보를 절반 이하로 줄인 대신 확인 시간 때문에 경보가 28초 늦습니다. 오른쪽 77.2%는 감지 실험과 진단 실험의 사례를 맞춘 근사치이며, 경보 직후 데이터로 진단까지 실제로 재생한 값은 아닙니다.");
}

// ---------- 11. 정정 사례 ----------
{
  const s = content("결과", "re1-ss-0051: 독립 검증이 첫 진단의 원인 서비스를 바로잡았다");
  const steps = [
    { x: 0.6, head: "첫 진단 (Haiku)", verdict: "queue-master", tag: "오답", tagColor: K.muted,
      why: "CPU 계단 상승 시점을 장애로 봄\n그 시점은 주입보다 129초 늦음" },
    { x: 4.75, head: "독립 검증 (GPT)", verdict: "기각 → carts", tag: "", tagColor: K.muted,
      why: "carts의 CPU · 메모리가 주입 2초 뒤에 먼저 변하고, 그 뒤 지연이 오름" },
    { x: 8.9, head: "최종 (분류기 재계산)", verdict: "carts · 디스크 과부하", tag: "정답", tagColor: K.accent,
      why: "carts 지표로 분류기를 다시 계산\n디스크 과부하 확률 0.86" },
  ];
  const sw = 3.75;
  steps.forEach((st, i) => {
    text(s, st.head, { x: st.x, y: 2.0, w: sw, h: 0.4, fontFace: F.medium, fontSize: 20, color: K.muted });
    text(s, st.verdict, { x: st.x, y: 2.5, w: sw, h: 0.7, fontFace: F.semibold, fontSize: 30, color: i === 2 ? K.accent : K.ink });
    if (st.tag) text(s, st.tag, { x: st.x, y: 3.2, w: sw, h: 0.4, fontFace: F.medium, fontSize: 18, color: st.tagColor });
    plainLine(s, st.x, 3.75, sw, 0, { line: { color: K.line, width: 1 } });
    text(s, "근거", { x: st.x, y: 3.9, w: sw, h: 0.35, fontSize: 16, color: K.muted });
    text(s, st.why, { x: st.x, y: 4.3, w: sw, h: 1.3, fontSize: 19, lineSpacingMultiple: 1.2 });
  });
  arrow(s, 4.3, 2.85, 0.32, 0);
  arrow(s, 8.45, 2.85, 0.32, 0);
  text(s, "첫 진단 뒤 분류기 쪽에서 의문이 표시돼 관문을 통과하지 못했고, Supervisor가 검증을 요청했다. 결함 유형은 검증 모델(CPU 과부하로 봄)이 아니라 분류기가 정했다.",
    { x: X0, y: 5.75, w: CW, h: 0.8, fontSize: 18, color: K.muted, lineSpacingMultiple: 1.15 });
  source(s, "출처: 최종보고서 표 8 · 6.8절 | Sock Shop, 정답 carts · 디스크 과부하. 이 사례의 API 비용 $0.137, 처리 108초");
  s.addNotes("첫 진단은 queue-master의 CPU 변화를 원인으로 봤지만 그 시점은 주입보다 129초 늦었습니다. 검증 모델은 carts가 주입 2초 뒤에 먼저 변한 것을 근거로 기각했고, 결함 유형은 검증 모델이 아니라 분류기가 carts 지표로 다시 계산해 디스크 과부하로 정했습니다.");
}

// ---------- 12. 데스크톱 앱 ----------
pres.addSection({ title: "구현과 정리" });
{
  const s = content("구현과 정리", "운영자는 경보를 보고 분석을 시작하고, 판정을 승인하거나 반려한다");
  // 경보 상자와 판정 영역을 크게 위아래로 놓고, 핵심 위치에 테두리를 둔다
  const iw = 9.3, ix = X0, sc = iw / 1536, sv = iw / 1538;
  const ay = 2.2, ah = 232 * sc, vy = 4.3, vh = 358 * sv;
  text(s, "경보 확인 → 원인 분석 시작", { x: ix, y: 1.75, w: iw, h: 0.4, fontFace: F.medium, fontSize: 20 });
  s.addImage({ path: path.join(ASSETS, "alert.png"), x: ix, y: ay, w: iw, h: ah, objectName: "경보 화면" });
  s.addShape(pres.shapes.RECTANGLE, { x: ix + 22 * sc, y: ay + 146 * sc, w: 178 * sc, h: 62 * sc,
    fill: { type: "none" }, line: { color: K.accent, width: 2.5 }, objectName: "분석 시작 버튼 표시" });
  text(s, "판정 확인 → 승인 · 반려", { x: ix, y: 3.85, w: iw, h: 0.4, fontFace: F.medium, fontSize: 20 });
  s.addImage({ path: path.join(ASSETS, "verdict.png"), x: ix, y: vy, w: iw, h: vh, objectName: "장애 분석 화면" });
  s.addShape(pres.shapes.RECTANGLE, { x: ix + 1228 * sv, y: vy + 74 * sv, w: 308 * sv, h: 66 * sv,
    fill: { type: "none" }, line: { color: K.accent, width: 2.5 }, objectName: "승인 반려 위치 표시" });
  s.addShape(pres.shapes.RECTANGLE, { x: ix + 2 * sv, y: vy + 200 * sv, w: 1534 * sv, h: 156 * sv,
    fill: { type: "none" }, line: { color: K.accent, width: 2.5 }, objectName: "최종 판정 위치 표시" });
  const tx = 10.25, tw = W - X0 - tx;
  text(s, "경보 시각, 장애 시작 추정, 의심 서비스를 보여 주고 운영자가 분석을 시작한다",
    { x: tx, y: ay, w: tw, h: 1.4, fontSize: 17, lineSpacingMultiple: 1.15 });
  text(s, "원인 서비스 · 결함 유형 · 장애 시각을 보고 승인 · 반려 · 재분석 결정을 기록한다",
    { x: tx, y: vy, w: tw, h: 1.3, fontSize: 17, lineSpacingMultiple: 1.15 });
  text(s, "구현 기능이다. 운영자 판단이 얼마나 나아지는지는 평가하지 않았다.",
    { x: tx, y: vy + 1.55, w: tw, h: 0.95, fontSize: 15, color: K.muted, lineSpacingMultiple: 1.15 });
  source(s, "출처: 최종보고서 그림 2 · 3 · 5.6절 | 데스크톱 앱 화면, Sock Shop 장애 re1-ss-0030 재생");
  s.addNotes("감시 화면에서 경보가 나면 추정 시작 시각과 의심 서비스가 표시되고, 운영자가 원인 분석 시작을 누릅니다. 분석 화면에서 판정과 근거를 보고 승인하거나 반려하며 이 결정이 기록됩니다. 이 기능이 운영자 판단을 얼마나 돕는지는 평가하지 않았습니다.");
}

// ---------- 13. 한계 ----------
{
  const s = content("구현과 정리", "이번 평가가 확인하지 못한 세 가지");
  text(s, "경보 직후 데이터만으로 진단까지 재생한 평가는 하지 않았다", { x: X0, y: 1.95, w: CW, h: 0.45, fontFace: F.medium, fontSize: 22 });
  const ax = 1.0, aw = 11.3, ay = 3.35, perMin = aw / 10;
  s.addShape(pres.shapes.LINE, { x: ax, y: ay, w: aw, h: 0, line: { color: K.muted, width: 1.5 } });
  box(s, ax + 2.6 * perMin, ay - 0.3, 7.4 * perMin, 0.3, { fill: { color: K.tint }, line: { color: K.accent, width: 1 } });
  [[0, "주입"], [0.8, "경보"], [3.8, ""]].forEach(([m, lab]) => {
    s.addShape(pres.shapes.LINE, { x: ax + m * perMin, y: ay - 0.45, w: 0, h: 0.6, line: { color: m === 3.8 ? K.accent : K.ink, width: 2 } });
  });
  text(s, "주입", { x: ax - 0.4, y: ay + 0.25, w: 0.8, h: 0.35, fontSize: 16, align: "center" });
  text(s, "경보 (중앙값 48초)", { x: ax + 0.8 * perMin - 0.2, y: ay + 0.25, w: 2.2, h: 0.35, fontSize: 16 });
  text(s, "진단에 쓴 데이터: 주입 뒤 2.6~10분 (중앙값 3.8분)", { x: ax + 2.6 * perMin, y: ay - 0.8, w: 7.4 * perMin, h: 0.4, fontSize: 18, color: K.accent });
  ["0분", "5분", "10분"].forEach((t, i) => text(s, t, { x: ax + i * 5 * perMin - 0.4, y: ay + 0.65, w: 0.8, h: 0.3, fontSize: 14, color: K.muted, align: "center" }));
  plainLine(s, X0, 4.6, CW, 0, { line: { color: K.line, width: 1 } });
  text(s, "RE1 단일 벤치마크", { x: X0, y: 4.8, w: 5.8, h: 0.45, fontFace: F.medium, fontSize: 22 });
  text(s, "지표만 있고, 시스템마다 장애 대상 서비스가 5개다. 결함 유형 오답 39건 중 21건이 지연 ↔ 패킷 손실 혼동이다 (비공개 조건).",
    { x: X0, y: 5.3, w: 5.8, h: 1.2, fontSize: 18, color: K.muted, lineSpacingMultiple: 1.15 });
  text(s, "운영자 사용자 평가 없음", { x: 6.95, y: 4.8, w: 5.8, h: 0.45, fontFace: F.medium, fontSize: 22 });
  text(s, "승인 · 반려는 구현 기능이다. 운영자의 판단 시간이나 정확도가 나아지는지는 측정하지 않았다.",
    { x: 6.95, y: 5.3, w: 5.8, h: 1.2, fontSize: 18, color: K.muted, lineSpacingMultiple: 1.15 });
  source(s, "출처: 최종보고서 3.2절 · 6.6절 · 7장");
  s.addNotes("첫째, 진단은 주입 뒤 데이터가 2.6~10분 쌓인 구간에서 평가했기 때문에 경보 직후 데이터만으로 끝까지 돌린 성능은 아직 모릅니다. 둘째, RE1 하나의 벤치마크이고 지표만 있어 지연과 패킷 손실을 가르기 어렵습니다. 셋째, 운영자 대상 사용자 평가는 하지 않았습니다.");
}

// ---------- 14. 결론 ----------
{
  const s = content("구현과 정리", "결론");
  const lines = [
    "단일 LLM이 놓친 디스크 과부하 · 패킷 손실을 과거 장애로 학습한 분류기가 보완했다.",
    "분류가 불확실한 사례에만 Supervisor와 독립 검증을 적용해, 추가 비용을 그 사례에 한정했다.",
    "감지부터 운영자의 승인 · 반려 기록까지를 데스크톱 앱 하나로 연결했다.",
  ];
  lines.forEach((t, i) => {
    plainLine(s, X0, 2.05 + i * 1.35, CW, 0, { line: { color: K.line, width: 1 } });
    text(s, t, { x: X0, y: 2.3 + i * 1.35, w: CW, h: 0.9, fontFace: i === 0 ? F.semibold : F.regular, fontSize: 26,
                 color: K.ink, lineSpacingMultiple: 1.15 });
  });
  source(s, "출처: 최종보고서 8장");
  s.addNotes("이 연구의 기여는 역할 수를 늘린 것이 아니라, 측정한 오답 유형을 맞는 도구에 맡기고 비싼 판단은 불확실한 사례에만 쓴 배치에 있습니다. 다음 단계는 경보 시점 데이터만으로 끝까지 재생하는 평가와 로그 · 트레이스가 있는 데이터로의 확장입니다.");
}

// ---------- 15. 감사합니다 ----------
{
  const s = pres.addSlide({ masterName: "END", sectionTitle: "구현과 정리" });
  text(s, "감사합니다", { x: 0, y: 3.05, w: W, h: 1.2, fontFace: F.semibold, fontSize: 54, align: "center", valign: "middle" });
  s.addNotes("들어 주셔서 감사합니다. 질문 받겠습니다.");
}

// 테마의 한글(동아시아) 글꼴을 Pretendard로 바꾼다. 차트 글자는 테마 글꼴(+mn-lt)을 따르는데,
// 기본 테마는 한글을 맑은 고딕으로 지정해 차트 안 한글만 맑은 고딕으로 나온다.
async function patchThemeFonts(file) {
  const fs = require("fs");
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
  // 한글 단어가 줄 끝에서 쪼개지지 않게 한다. PowerPoint는 글자의 언어가 한국어(ko-KR)일 때만 어절 단위로
  // 줄을 바꾸므로(pptxgenjs 기본은 en-US) 언어를 바꾸고, 동아시아 단어 중간 줄바꿈 금지(eaLnBrk="0")도 단다.
  for (const name of Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))) {
    let xml = await zip.file(name).async("string");
    xml = xml.replace(/ lang="en-US"/g, ' lang="ko-KR" altLang="en-US"')
      .replace(/<a:pPr(?![^>]*eaLnBrk)/g, '<a:pPr eaLnBrk="0"').replace(/<a:p>(?!<a:pPr)/g, '<a:p><a:pPr eaLnBrk="0"/>');
    zip.file(name, xml);
  }
  // 폴더 항목 없이 파일만 다시 묶는다 (폴더 항목이 있으면 클라우드 공동 편집에서 열리지 않을 수 있다)
  const clean = new JSZip();
  for (const [name, entry] of Object.entries(zip.files)) {
    if (!entry.dir) clean.file(name, await entry.async("uint8array"), { createFolders: false });
  }
  fs.writeFileSync(file, await clean.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
}

(async () => {
  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  await patchThemeFonts(OUT);
  console.log("wrote", OUT);
})();
